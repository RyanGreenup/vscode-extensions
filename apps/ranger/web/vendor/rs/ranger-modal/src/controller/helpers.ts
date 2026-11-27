import type { CreatingState } from "../types";

/**
 * Picks the kind of node a create key starts.
 * @param shiftKey Whether Shift was held.
 * @returns "folder" with Shift, otherwise "note".
 */
function getCreateKind(shiftKey: boolean): CreatingState["kind"] {
  if (shiftKey) {
    return "folder";
  }
  return "note";
}

/**
 * Marks async work as started and deliberately not awaited. The controller
 * calls this from synchronous event handlers and reactive effects, where the
 * work reports its own outcome through signals and nothing can await it.
 * @param _work The promise that is left to settle by itself.
 */
function detach(_work: Promise<unknown>): void {
  /*
   * Nothing to do. No handler is attached, so a rejection surfaces the same
   * way it would for a bare `void work`.
   */
}

export { detach, getCreateKind };
