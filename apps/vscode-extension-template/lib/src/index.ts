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

// Moved to @ryangreenup/editor-layout; re-exported so this API stays the same.
export {
  clamp,
  createAnimator,
  easeInOutCubic,
  leafRatio,
  lerp,
  nextPreset,
  systemClock,
  withLeafRatio,
} from "@ryangreenup/editor-layout";
export type {
  AnimationRequest,
  Animator,
  AnimatorOptions,
  ClampInput,
  Clock,
  EditorLayout,
  LayoutNode,
  LeafRatioInput,
  LerpInput,
  WithLeafRatioInput,
} from "@ryangreenup/editor-layout";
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
