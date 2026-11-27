import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";

import type {
  EditorHost,
  ResizePlanner,
  ResizePlanRequest,
  SplitResizer,
} from "../../src/index.js";

import {
  createAnimator,
  createPlannedSplitResizer,
  withLeafRatio,
} from "../../src/index.js";
import { createFakeClock, createFakeHost } from "./fakes.js";

vi.setConfig({ testTimeout: 5000 });

/** Plans a straight line from the current layout to the requested ratio. */
const linearPlanner: ResizePlanner = {
  plan: async (request: ResizePlanRequest) => {
    await Promise.resolve();
    const to = request.ratio ?? 0.7;

    return {
      frames: Array.from({ length: request.frames }, (_unused, index) =>
        withLeafRatio({
          layout: request.layout,
          leafIndex: request.leafIndex,
          ratio: 0.5 + ((to - 0.5) * (index + 1)) / request.frames,
        }),
      ),
      from: 0.5,
      status: "planned",
      to,
    };
  },
};

const createResizer = (
  host: EditorHost,
  planner: ResizePlanner = linearPlanner,
): SplitResizer =>
  createPlannedSplitResizer({
    animator: createAnimator({ clock: createFakeClock(), frameMs: 25 }),
    frameMs: 25,
    host,
    planner,
  });

describe("createPlannedSplitResizer", () => {
  it("asks the planner for one frame per tick of the animation", async () => {
    const { host } = createFakeHost(100);
    const plan = vi.fn<ResizePlanner["plan"]>(linearPlanner.plan);

    await createResizer(host, { plan }).resize(0.7);

    expect(plan).toHaveBeenCalledWith(
      expect.objectContaining({ frames: 4, leafIndex: 0, ratio: 0.7 }),
    );
  });

  it("plays the planned frames and ends on the last one", async () => {
    const { host, state } = createFakeHost(100);

    const result = await createResizer(host).resize(0.7);

    expect(result).toBe("resized");
    expect(state.applied[0]).toBe(Math.min(...state.applied));
    expect(state.applied.at(-1)).toBeCloseTo(0.7);
  });

  it("leaves the ratio out of the request when none is given", async () => {
    const { host } = createFakeHost(0);
    const plan = vi.fn<ResizePlanner["plan"]>(linearPlanner.plan);

    await createResizer(host, { plan }).resize();

    expect(plan.mock.calls[0]?.[0]).not.toHaveProperty("ratio");
  });

  it("reports when the planner finds no split", async () => {
    const { host, state } = createFakeHost(100);
    const planner: ResizePlanner = {
      plan: vi
        .fn<ResizePlanner["plan"]>()
        .mockResolvedValue({ status: "no-split" }),
    };

    const result = await createResizer(host, planner).resize();

    expect(result).toBe("no-split");
    expect(state.applied).toStrictEqual([]);
  });

  it("drops a plan when a group was closed while planning", async () => {
    const { host, state } = createFakeHost(100);
    const planner: ResizePlanner = {
      plan: (request) => {
        state.groups = 1;

        return linearPlanner.plan(request);
      },
    };

    const result = await createResizer(host, planner).resize(0.7);

    expect(result).toBe("cancelled");
    expect(state.applied).toStrictEqual([]);
  });

  it("applies nothing when the plan has no frames", async () => {
    const { host, state } = createFakeHost(0);
    const planner: ResizePlanner = {
      plan: vi.fn<ResizePlanner["plan"]>().mockResolvedValue({
        frames: [],
        from: 0.5,
        status: "planned",
        to: 0.7,
      }),
    };

    const result = await createResizer(host, planner).resize(0.7);

    expect(result).toBe("resized");
    expect(state.applied).toStrictEqual([]);
  });

  it("stops the running resize when cancelled", async () => {
    const { host } = createFakeHost(100);
    const resizer = createPlannedSplitResizer({ host, planner: linearPlanner });
    const running = resizer.resize(0.7);

    await sleep(20);
    resizer.cancel();

    await expect(running).resolves.toBe("cancelled");
  });
});
