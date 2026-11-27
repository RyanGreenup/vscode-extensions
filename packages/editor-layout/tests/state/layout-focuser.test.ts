import { describe, expect, it, vi } from "vitest";

import type { EditorLayout } from "../../src/index.js";

import {
  createAnimator,
  createLayoutFocuser,
  leafRatio,
} from "../../src/index.js";
import { createFakeClock, createFakeLayoutHost } from "./fakes.js";

vi.setConfig({ testTimeout: 5000 });

const layout: EditorLayout = {
  groups: [{ size: 500 }, { size: 500 }],
  orientation: 0,
};

const setup = (): ReturnType<typeof createFakeLayoutHost> & {
  focuser: ReturnType<typeof createLayoutFocuser>;
} => {
  const fake = createFakeLayoutHost(layout);
  const animator = createAnimator({ clock: createFakeClock(), frameMs: 25 });
  return {
    ...fake,
    focuser: createLayoutFocuser({ animator, host: fake.host }),
  };
};

const firstShare = (applied: EditorLayout | undefined): number =>
  applied === undefined
    ? Number.NaN
    : (leafRatio({ layout: applied, leafIndex: 0 }) ?? Number.NaN);

describe("createLayoutFocuser", () => {
  it("grows the group while the body runs, through in-between frames", async () => {
    const { applied, focuser, state } = setup();
    const during: number[] = [];

    await focuser.whileFocused(0, () => {
      during.push(firstShare(state.layout));
    });

    expect(during).toHaveLength(1);
    expect(during[0]).toBeCloseTo(0.99);
    // Frames at 0, 25, 50, 75 and 100 ms of 100: the middle one is half way.
    expect(firstShare(applied[2])).toBeCloseTo(0.745);
  });

  it("restores the noted layout and passes the body's value on", async () => {
    const { focuser, state } = setup();

    const result = await focuser.whileFocused(1, () => "done");

    expect(result).toStrictEqual({ end: "restored", value: "done" });
    expect(state.layout).toStrictEqual(layout);
  });

  it("restores the layout when the body throws", async () => {
    const { focuser, state } = setup();

    await expect(
      focuser.whileFocused(0, () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(state.layout).toStrictEqual(layout);
  });

  it("does not restore after a group was opened or closed", async () => {
    const { focuser, state } = setup();

    const result = await focuser.whileFocused(0, () => {
      state.groups = 3;
    });

    expect(result.end).toBe("unrestorable");
    expect(firstShare(state.layout)).toBeCloseTo(0.99);
  });
});
