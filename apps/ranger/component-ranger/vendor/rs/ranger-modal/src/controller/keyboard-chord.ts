import type { ControllerParts } from "./parts";

import { G_TIMEOUT_MS } from "./constants";

/**
 * Cancels a pending gg chord prefix and its timer.
 * @param ctx The modules of the controller.
 */
function clearPendingG(ctx: ControllerParts): void {
  const { chord } = ctx.core;
  if (chord.timer !== undefined) {
    clearTimeout(chord.timer);
    chord.timer = undefined;
  }
  chord.pending = false;
}

/**
 * Arms the gg chord prefix; it expires after the chord timeout.
 * @param ctx The modules of the controller.
 */
function armPendingG(ctx: ControllerParts): void {
  clearPendingG(ctx);
  const { chord } = ctx.core;
  chord.pending = true;
  chord.timer = setTimeout(() => {
    chord.pending = false;
    chord.timer = undefined;
  }, G_TIMEOUT_MS);
}

/**
 * gg chord (SPEC item 6): the first prefix arms, a second within the
 * timeout jumps to the top.
 * @param ctx The modules of the controller.
 * @param ev The keydown event of the chord prefix key.
 * @param hadPendingG Whether a prefix was pending before this key.
 */
function handleChordJump(
  ctx: ControllerParts,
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
