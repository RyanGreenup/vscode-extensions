import { describe, expect, it, vi } from "vitest";

import type { EditorHost, SplitResizer } from "../../src/index.js";

import {
  createAnimator,
  createSplitResizer,
  leafRatio,
} from "../../src/index.js";
import { createFakeClock, createFakeHost } from "./fakes.js";

vi.setConfig({ testTimeout: 5000 });

const createResizer = (host: EditorHost): SplitResizer =>
  createSplitResizer({
    animator: createAnimator({ clock: createFakeClock(), frameMs: 25 }),
    host,
  });

describe("createSplitResizer", () => {
  it("animates the active group to the requested ratio", async () => {
    const { host, state } = createFakeHost(100);

    const result = await createResizer(host).resize(0.7);

    expect(result).toBe("resized");
    expect(state.applied.length).toBeGreaterThan(2);
    expect(state.applied[0]).toBe(Math.min(...state.applied));
    expect(state.applied.at(-1)).toBe(Math.max(...state.applied));
    expect(state.applied.at(-1)).toBeCloseTo(0.7);
  });

  it("cycles through the presets when no ratio is given", async () => {
    const { host, state } = createFakeHost(0);
    const resizer = createResizer(host);

    await resizer.resize();
    await resizer.resize();
    await resizer.resize();

    expect(
      state.applied.map((ratio) => Number(ratio.toFixed(3))),
    ).toStrictEqual([0.7, 0.3, 0.5]);
  });

  it("clamps a ratio that is out of range", async () => {
    const { host, state } = createFakeHost(0);

    await createResizer(host).resize(5);

    expect(leafRatio({ layout: state.layout, leafIndex: 0 })).toBeCloseTo(0.9);
  });

  it("reports when there is no split", async () => {
    const { host, state } = createFakeHost(100);
    state.layout = { groups: [{ size: 1000 }], orientation: 0 };

    const result = await createResizer(host).resize();

    expect(result).toBe("no-split");
    expect(state.applied).toStrictEqual([]);
  });

  it("stops when a group is closed part-way", async () => {
    const { host, state } = createFakeHost(100);
    const resizer = createResizer({
      ...host,
      setLayout: async (layout) => {
        state.groups = 1;
        await host.setLayout(layout);
      },
    });

    const result = await resizer.resize(0.7);

    expect(result).toBe("cancelled");
    expect(state.applied).toHaveLength(1);
  });

  it("stops the running resize when cancelled", async () => {
    const { host } = createFakeHost(100);
    const resizer = createSplitResizer({ host });
    const running = resizer.resize(0.7);

    await Promise.resolve();
    await Promise.resolve();
    resizer.cancel();

    await expect(running).resolves.toBe("cancelled");
  });
});
