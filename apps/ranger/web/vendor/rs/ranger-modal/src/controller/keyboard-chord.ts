import type { KeyboardContext } from "./types";

import { G_TIMEOUT_MS } from "./constants";

/**
 * Cancels a pending gg chord prefix and its timer.
 * @param ctx The keyboard context.
 */
function clearPendingG(ctx: KeyboardContext): void {
  if (ctx.sig.gTimerRef.current !== undefined) {
    clearTimeout(ctx.sig.gTimerRef.current);
    ctx.sig.gTimerRef.current = undefined;
  }
  ctx.sig.setPendingG(false);
}

/**
 * Arms the gg chord prefix; it expires after the chord timeout.
 * @param ctx The keyboard context.
 */
function armPendingG(ctx: KeyboardContext): void {
  clearPendingG(ctx);
  ctx.sig.setPendingG(true);
  ctx.sig.gTimerRef.current = setTimeout(() => {
    ctx.sig.setPendingG(false);
    ctx.sig.gTimerRef.current = undefined;
  }, G_TIMEOUT_MS);
}

/**
 * gg chord (SPEC item 6): the first prefix arms, a second within the
 * timeout jumps to the top.
 * @param ctx The keyboard context.
 * @param ev The keydown event of the chord prefix key.
 * @param hadPendingG Whether a prefix was pending before this key.
 */
function handleChordJump(
  ctx: KeyboardContext,
  ev: KeyboardEvent,
  hadPendingG: boolean,
): void {
  if (hadPendingG) {
    clearPendingG(ctx);
    ctx.focus.focusFirst();
  } else {
    armPendingG(ctx);
  }
  ev.preventDefault();
}

export { clearPendingG, handleChordJump };
