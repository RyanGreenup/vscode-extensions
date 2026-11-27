// The data exchanged with an external resize planner, such as the Rust CLI.
// Pure: types, and a parser that checks untrusted JSON before it is used.

import type { EditorLayout } from "@ryangreenup/editor-layout";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isLayout = (value: unknown): value is EditorLayout =>
  isRecord(value) &&
  Array.isArray(value["groups"]) &&
  (value["orientation"] === 0 || value["orientation"] === 1);

const isLayoutList = (value: unknown): value is EditorLayout[] =>
  Array.isArray(value) && value.every((item: unknown) => isLayout(item));

/** What to resize, and how. */
export interface ResizePlanRequest {
  /** Number of animation frames to plan. */
  frames: number;
  /** The layout as it is now. */
  layout: EditorLayout;
  /** Position of the editor group, counting leaves depth first. */
  leafIndex: number;
  /** Share of its split (0 to 1) the group should take. Omit for the next preset. */
  ratio?: number;
}

/** The layouts that take an editor group from one share to another. */
export interface ResizePlan {
  /** One layout per animation frame. The last one is the final layout. */
  frames: readonly EditorLayout[];
  from: number;
  status: "planned";
  to: number;
}

/** The answer of a planner: a plan, or the news that nothing can be resized. */
export type ResizePlanOutcome = ResizePlan | { status: "no-split" };

/**
 * Check a decoded JSON value and narrow it to a resize plan outcome.
 *
 * @param value - The value to check, as decoded from a planner's output.
 * @returns The same data, typed.
 * @throws {TypeError} When the value is not a resize plan outcome.
 */
export const parseResizePlanOutcome = (value: unknown): ResizePlanOutcome => {
  if (isRecord(value) && value["status"] === "no-split") {
    return { status: "no-split" };
  }
  if (isRecord(value) && value["status"] === "planned") {
    const { frames, from, to } = value;
    if (
      typeof from === "number" &&
      typeof to === "number" &&
      isLayoutList(frames)
    ) {
      return { frames, from, status: "planned", to };
    }
  }

  throw new TypeError("The value is not a resize plan outcome.");
};
