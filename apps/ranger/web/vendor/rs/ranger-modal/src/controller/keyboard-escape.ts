import type { KeyboardContext } from "./types";

import { clearPendingG } from "./keyboard-chord";

type EscapeAction = (() => void) | undefined;

function getRenameEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.sig.renameId() !== undefined) {
    return () => {
      ctx.sig.setRenameId();
    };
  }
  return undefined;
}

function getCreateEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.sig.creating() !== undefined) {
    return () => {
      ctx.sig.setCreating();
      ctx.sig.setCreateInvalid(false);
    };
  }
  return undefined;
}

function getDeleteEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.sig.confirmDeleteId() !== undefined) {
    return () => {
      ctx.sig.setConfirmDeleteId();
    };
  }
  return undefined;
}

function getBulkDeleteEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.sig.bulkConfirming()) {
    return () => {
      ctx.sig.setBulkConfirming(false);
    };
  }
  return undefined;
}

function getCutEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.sig.cutIds().size > 0) {
    return () => {
      ctx.sig.setCutIds(new Set<string>());
      ctx.sig.cutParents.clear();
    };
  }
  return undefined;
}

function getMarksEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.sig.marked().size > 0) {
    return () => {
      ctx.sig.setMarked(new Set<string>());
    };
  }
  return undefined;
}

function getFilterBlurEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.sig.filterFocused()) {
    return () => {
      ctx.sig.filterRef.current?.blur();
    };
  }
  return undefined;
}

function getFilterClearEscapeAction(ctx: KeyboardContext): EscapeAction {
  if (ctx.sig.filter() !== "") {
    return () => {
      ctx.sig.setFilter("");
    };
  }
  return undefined;
}

/* Escape resolves exactly one state per press, in this priority order
 * (SPEC item 22): rename -> create -> per-item delete confirm -> bulk
 * delete confirm -> clear cut -> clear marks -> blur filter -> clear
 * filter -> close (in handleKeyboardEscape). */
function createEscapeAction(ctx: KeyboardContext): EscapeAction {
  const actions = [
    getRenameEscapeAction(ctx),
    getCreateEscapeAction(ctx),
    getDeleteEscapeAction(ctx),
    getBulkDeleteEscapeAction(ctx),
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
