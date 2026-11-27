// The resize use case. It owns an Animator and talks to the editor only
// through the EditorHost port, so it never imports an editor API.

import type { EditorLayout } from "../core/layout.js";
import type { Animator } from "./animator.js";

import { leafRatio, withLeafRatio } from "../core/layout.js";
import { clamp, easeInOutCubic, lerp, nextPreset } from "../core/math.js";
import { createAnimator } from "./animator.js";

const EVEN_SHARE = 0.5;
const WIDE_SHARE = 0.7;
const NARROW_SHARE = 0.3;
const DEFAULT_PRESETS: readonly number[] = [
  EVEN_SHARE,
  WIDE_SHARE,
  NARROW_SHARE,
];
const DEFAULT_MIN_RATIO = 0.1;
const DEFAULT_MAX_RATIO = 0.9;

/** What the resizer needs from the editor. An adapter implements it. */
export interface EditorHost {
  /** Position of the focused group among all groups, in layout order. */
  activeGroupIndex: () => number;
  /** Milliseconds a resize should take. 0 resizes instantly. */
  animationDurationMs: () => number;
  getLayout: () => PromiseLike<EditorLayout>;
  groupCount: () => number;
  setLayout: (layout: EditorLayout) => PromiseLike<void>;
}

export interface SplitResizerOptions {
  animator?: Animator;
  host: EditorHost;
  maxRatio?: number;
  minRatio?: number;
  /** Shares that resize() cycles through when it is called without a ratio. */
  presets?: readonly number[];
}

export type ResizeResult = "cancelled" | "no-split" | "resized";

/** Resizes the active editor group within its split. */
export interface SplitResizer {
  /** Stop the resize that is running, if any. */
  cancel: () => void;
  /**
   * Resize the active editor group within its split.
   *
   * @param ratio - Share of the split (0 to 1) the group should take. Omit it
   * to cycle through the presets.
   */
  resize: (ratio?: number) => Promise<ResizeResult>;
}

/**
 * Create a split resizer bound to one editor host.
 *
 * @param options - The editor host, plus optional tuning and a custom animator.
 * @returns The resizer.
 */
export const createSplitResizer = (
  options: SplitResizerOptions,
): SplitResizer => {
  const {
    animator = createAnimator(),
    host,
    maxRatio = DEFAULT_MAX_RATIO,
    minRatio = DEFAULT_MIN_RATIO,
    presets = DEFAULT_PRESETS,
  } = options;

  return {
    cancel: () => {
      animator.cancel();
    },
    resize: async (ratio) => {
      // Stop a running resize first, so the layout measured is not moving.
      animator.cancel();
      const groupCount = host.groupCount();
      const leafIndex = host.activeGroupIndex();
      const layout = await host.getLayout();
      const from = leafRatio({ layout, leafIndex });
      if (from === undefined) {
        return "no-split";
      }
      const to = clamp({
        max: maxRatio,
        min: minRatio,
        value: ratio ?? nextPreset(from, presets),
      });
      const finished = await animator.run({
        durationMs: host.animationDurationMs(),
        frame: (progress) => {
          const eased = easeInOutCubic(progress);
          const target = lerp({ from, progress: eased, to });

          return host.setLayout(
            withLeafRatio({ layout, leafIndex, ratio: target }),
          );
        },
        // Applying the stale layout after a group was opened or closed would
        // bring the old groups back.
        shouldAbort: () => host.groupCount() !== groupCount,
      });

      return finished ? "resized" : "cancelled";
    },
  };
};
