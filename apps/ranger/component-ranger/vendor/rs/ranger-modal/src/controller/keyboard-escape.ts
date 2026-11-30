import type { KeyboardContext } from "./types";

import { clearPendingG } from "./keyboard-chord";
import { BROWSE, setFilter } from "./store";

type EscapeAction = (() => void) | undefined;

/* Rename, create, a delete confirmation and the armed bulk bar are the
 * modes; only one is open at a time. */
function getModeEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.core.state.mode.kind !== "browse") {
    return () => {
      ctx.core.setState((draft) => {
        draft.mode = BROWSE;
      });
    };
  }
  return undefined;
}

function getCutEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.der.cutIds().length > 0) {
    return () => {
      ctx.core.setState((draft) => {
        draft.cut = {};
      });
    };
  }
  return undefined;
}

function getMarksEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.der.markedIds().length > 0) {
    return () => {
      ctx.core.setState((draft) => {
        draft.marked = {};
      });
    };
  }
  return undefined;
}

function getFilterBlurEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.core.state.filterFocused) {
    return () => {
      ctx.core.elements.filter?.blur();
    };
  }
  return undefined;
}

function getFilterClearEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.tab().filter !== "") {
    return () => {
      setFilter(ctx.core, "");
    };
  }
  return undefined;
}

/* Escape resolves exactly one state per press, in this priority order
 * (SPEC item 22): the open mode (rename, create, delete confirm, bulk
 * delete confirm) -> clear cut -> clear marks -> blur filter -> clear
 * filter -> close (in handleKeyboardEscape). */
function createEscapeAction(ctx: KeyboardContext): EscapeAction {
  const actions = [
    getModeEscapeAction(ctx),
    getCutEscapeAction(ctx),
    getMarksEscapeAction(ctx),
    getFilterBlurEscapeAction(ctx),
    getFilterClearEscapeAction(ctx),
  ];
  for (const action of actions) {
    if (action !== undefined) {
      return action;
    }
  }
  return undefined;
}

/**
 * Handles Escape: it leaves the innermost open state, or closes the modal
 * when nothing is open. The event is always consumed.
 * @param ctx The keyboard context.
 * @param ev The keydown event.
 */
function handleKeyboardEscape(ctx: KeyboardContext, ev: KeyboardEvent): void {
  clearPendingG(ctx);
  const action = createEscapeAction(ctx);
  if (action !== undefined) {
    action();
    ev.preventDefault();
    return;
  }
  ctx.onClose();
  ev.preventDefault();
}

export { handleKeyboardEscape };
