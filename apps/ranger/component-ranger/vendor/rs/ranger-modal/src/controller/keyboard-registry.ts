import type { VaultNode } from "../types";
import type { BuiltinAction } from "./keymap";
import type { ControllerParts } from "./parts";
import type { RangerCore } from "./store";
import type { MutationCapabilities } from "./types";

import { isFolder } from "../types";
import { detach, getCreateKind } from "./helpers";
import { setMode } from "./store";

type NavigationAction = (ctx: ControllerParts, ev: KeyboardEvent) => void;

/** One entry of the builtin action registry. */
interface KeyboardActionEntry {
  execute: NavigationAction;
  preventDefault?: boolean;
  /* Feature detection (SPEC A.0.1): a mutation key whose source method is
   * absent is inert, and the event falls through untouched. */
  can?: (can: MutationCapabilities) => boolean;
}

/**
 * Moves focus back to the parent column.
 * @param ctx The modules of the controller.
 */
function navigateToParent(ctx: ControllerParts): void {
  ctx.store.ascend();
}

/**
 * Puts the keyboard focus in the filter input.
 * @param ctx The modules of the controller.
 */
function focusFilterAction(ctx: ControllerParts): void {
  ctx.core.elements.filter?.focus();
}

/**
 * `l` / ArrowRight: folders descend; an empty folder shows the empty
 * state (SPEC item 4); notes do nothing.
 * @param ctx The modules of the controller.
 * @param ev The keydown event.
 */
function descendAction(ctx: ControllerParts, ev: KeyboardEvent): void {
  const sel = ctx.der.selectedNode();
  if (sel === undefined) {
    return;
  }
  if (isFolder(sel)) {
    ctx.store.descend(sel.id);
  }
  ev.preventDefault();
}

/**
 * `open` (Enter): folders descend like `descend`; notes open through the
 * consumer callback and close the modal.
 * @param ctx The modules of the controller.
 * @param ev The keydown event.
 */
function openAction(ctx: ControllerParts, ev: KeyboardEvent): void {
  const sel = ctx.der.selectedNode();
  if (sel === undefined) {
    return;
  }
  if (isFolder(sel)) {
    ctx.store.descend(sel.id);
  } else {
    ctx.options.onOpenNote?.(sel);
    ctx.options.onClose();
  }
  ev.preventDefault();
}

const getSelectedActionNode = (ctx: ControllerParts): VaultNode | undefined =>
  ctx.der.selectedNode();

function toggleMark(id: string, core: RangerCore): void {
  core.setState((draft) => {
    if (draft.marked[id] === true) {
      // oxlint-disable-next-line typescript/no-dynamic-delete -- the marks are keyed by id
      delete draft.marked[id];
    } else {
      draft.marked[id] = true;
    }
  });
}

/**
 * Toggles the mark of the focused item.
 * @param ctx The modules of the controller.
 */
function markSelectedForAction(ctx: ControllerParts): void {
  const sel = getSelectedActionNode(ctx);
  if (sel !== undefined) {
    toggleMark(sel.id, ctx.core);
  }
}

/**
 * Opens the rename input on the focused item.
 * @param ctx The modules of the controller.
 */
function renameSelectedForAction(ctx: ControllerParts): void {
  const sel = getSelectedActionNode(ctx);
  if (sel !== undefined) {
    setMode(ctx.core, { kind: "rename", id: sel.id });
  }
}

/**
 * Asks to confirm the delete of the focused item.
 * @param ctx The modules of the controller.
 */
function deleteSelectedForAction(ctx: ControllerParts): void {
  const sel = getSelectedActionNode(ctx);
  if (sel !== undefined) {
    setMode(ctx.core, { kind: "confirmDelete", id: sel.id });
  }
}

const beginCreateAction: NavigationAction = (ctx) => {
  setMode(ctx.core, {
    kind: "create",
    node: getCreateKind(false),
    invalid: false,
  });
};

const beginCreateFolderAction: NavigationAction = (ctx) => {
  setMode(ctx.core, { kind: "create", node: "folder", invalid: false });
};

/**
 * Builtin action registry (SPEC item 24): one entry per BuiltinAction;
 * which key triggers which entry is decided by the resolved keymap, never
 * by literals here. The resolved keymap has no tab keys while tabs are off. `jumpFirst` doubles as the gg
 * chord prefix and is intercepted by the dispatcher before this table.
 */
const ACTIONS: Record<BuiltinAction, KeyboardActionEntry> = {
  moveNext: {
    execute: (ctx) => {
      ctx.focus.focusNext();
    },
    preventDefault: true,
  },
  movePrev: {
    execute: (ctx) => {
      ctx.focus.focusPrev();
    },
    preventDefault: true,
  },
  ascend: {
    execute: navigateToParent,
    preventDefault: true,
  },
  descend: { execute: descendAction },
  open: { execute: openAction },
  jumpFirst: {
    execute: (ctx) => {
      ctx.focus.focusFirst();
    },
    preventDefault: true,
  },
  jumpLast: {
    execute: (ctx) => {
      ctx.focus.focusLast();
    },
    preventDefault: true,
  },
  filter: {
    execute: focusFilterAction,
    preventDefault: true,
  },
  sort: {
    execute: (ctx) => {
      ctx.util.cycleSortKey();
    },
    preventDefault: true,
  },
  mark: {
    execute: markSelectedForAction,
    preventDefault: true,
  },
  rename: {
    execute: renameSelectedForAction,
    preventDefault: true,
    can: (can) => can.rename,
  },
  delete: {
    execute: deleteSelectedForAction,
    preventDefault: true,
    can: (can) => can.remove,
  },
  createNote: {
    execute: beginCreateAction,
    preventDefault: true,
    can: (can) => can.createNote,
  },
  createFolder: {
    execute: beginCreateFolderAction,
    preventDefault: true,
    can: (can) => can.createFolder,
  },
  cut: {
    execute: (ctx) => {
      ctx.util.cut();
    },
    preventDefault: true,
    can: (can) => can.move,
  },
  paste: {
    execute: (ctx) => {
      detach(ctx.util.paste());
    },
    preventDefault: true,
    can: (can) => can.move,
  },
  newTab: {
    execute: (ctx) => {
      ctx.tabs.newTab();
    },
    preventDefault: true,
  },
  prevTab: {
    execute: (ctx) => {
      ctx.tabs.prevTab();
    },
    preventDefault: true,
  },
  nextTab: {
    execute: (ctx) => {
      ctx.tabs.nextTab();
    },
    preventDefault: true,
  },
  closeTab: {
    execute: (ctx) => {
      ctx.tabs.closeTab();
    },
    preventDefault: true,
  },
};

export { ACTIONS };
export type { KeyboardActionEntry };
