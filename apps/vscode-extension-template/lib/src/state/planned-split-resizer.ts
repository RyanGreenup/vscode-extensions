// A split resizer that asks a planner for every frame up front, then plays
// them back. The planner is a port, so the frames may come from another
// process or another language.

import type {
  ResizePlanOutcome,
  ResizePlanRequest,
} from "../core/resize-plan.js";
import type { Animator } from "./animator.js";
import type { EditorHost, SplitResizer } from "./split-resizer.js";

import { clamp } from "../core/math.js";
import { createAnimator } from "./animator.js";

const DEFAULT_FRAME_MS = 16;

/** Something that can plan the frames of a resize. An adapter implements it. */
export interface ResizePlanner {
  plan: (request: ResizePlanRequest) => Promise<ResizePlanOutcome>;
}

export interface PlannedSplitResizerOptions {
  animator?: Animator;
  /** Milliseconds per frame, used to decide how many frames to ask for. */
  frameMs?: number;
  host: EditorHost;
  planner: ResizePlanner;
}

/**
 * Create a split resizer that plays back frames made by a planner.
 *
 * @param options - The editor host and the planner, plus optional tuning.
 * @returns The resizer.
 */
export const createPlannedSplitResizer = (
  options: PlannedSplitResizerOptions,
): SplitResizer => {
  const {
    animator = createAnimator({ frameMs: options.frameMs ?? DEFAULT_FRAME_MS }),
    frameMs = DEFAULT_FRAME_MS,
    host,
    planner,
  } = options;

  return {
    cancel: () => {
      animator.cancel();
    },
    resize: async (ratio) => {
      animator.cancel();
      const groupCount = host.groupCount();
      const durationMs = host.animationDurationMs();
      const outcome = await planner.plan({
        frames: Math.max(1, Math.round(durationMs / frameMs)),
        layout: await host.getLayout(),
        leafIndex: host.activeGroupIndex(),
        ...(ratio === undefined ? {} : { ratio }),
      });
      if (outcome.status === "no-split") {
        return "no-split";
      }
      const { frames } = outcome;
      // Planning takes time. Applying a plan made for other groups would bring
      // the old groups back.
      const isStale = (): boolean => host.groupCount() !== groupCount;
      if (isStale()) {
        return "cancelled";
      }
      const finished = await animator.run({
        durationMs,
        frame: async (progress) => {
          const index = clamp({
            max: frames.length - 1,
            min: 0,
            value: Math.ceil(progress * frames.length) - 1,
          });
          const frame = frames[index];
          if (frame !== undefined) {
            await host.setLayout(frame);
          }
        },
        shouldAbort: isStale,
      });

      return finished ? "resized" : "cancelled";
    },
  };
};
