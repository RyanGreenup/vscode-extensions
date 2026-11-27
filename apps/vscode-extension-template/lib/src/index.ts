export interface FormatMessageInput {
  name: string;
  punctuation?: string;
}

/**
 * Build the greeting that the CLI prints.
 *
 * @param input - Who to greet, and the punctuation to close the greeting with.
 * @returns The greeting, ready to write to stdout.
 */
export const formatMessage = (input: FormatMessageInput): string => {
  const { name, punctuation = "!" } = input;

  return `Hello, ${name}${punctuation}`;
};

/**
 * Sum two numbers. A placeholder for real library logic, kept so the test suite
 * and the coverage thresholds have something to exercise.
 *
 * @param left - First addend.
 * @param right - Second addend.
 * @returns The total of both addends.
 */
export const add = (left: number, right: number): number => left + right;

export { leafRatio, withLeafRatio } from "./core/layout.js";
export type {
  EditorLayout,
  LayoutNode,
  LeafRatioInput,
  WithLeafRatioInput,
} from "./core/layout.js";
export { clamp, easeInOutCubic, lerp, nextPreset } from "./core/math.js";
export type { ClampInput, LerpInput } from "./core/math.js";
export { createAnimator, systemClock } from "./state/animator.js";
export type {
  AnimationRequest,
  Animator,
  AnimatorOptions,
  Clock,
} from "./state/animator.js";
export { createSplitResizer } from "./state/split-resizer.js";
export type {
  EditorHost,
  ResizeResult,
  SplitResizer,
  SplitResizerOptions,
} from "./state/split-resizer.js";
export { parseResizePlanOutcome } from "./core/resize-plan.js";
export type {
  ResizePlan,
  ResizePlanOutcome,
  ResizePlanRequest,
} from "./core/resize-plan.js";
export { createPlannedSplitResizer } from "./state/planned-split-resizer.js";
export type {
  PlannedSplitResizerOptions,
  ResizePlanner,
} from "./state/planned-split-resizer.js";
