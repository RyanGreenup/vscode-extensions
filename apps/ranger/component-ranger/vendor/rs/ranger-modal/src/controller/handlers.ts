import type { VaultNode, VaultNote } from "../types";
import type { ColumnStore } from "./columns";
import type { CrudActions } from "./crud-actions";
import type { RangerCore } from "./store";
import type { ColumnHandlers } from "./types";

import { isFolder } from "../types";
import { detach } from "./helpers";
import { endMode, setSel } from "./store";

/** What the column handlers work on. */
interface HandlerContext {
  core: RangerCore;
  store: ColumnStore;
  crud: CrudActions;
  onClose: () => void;
  onOpenNote: ((note: VaultNote) => void) | undefined;
}

/**
 * Mouse parity (SPEC item 12): every mouse action funnels through the
 * same store/selection paths the keys use. Handlers are built per depth
 * because v2 renders a windowed stack instead of two fixed panes.
 * @param ctx The store, column stack and actions the handlers call.
 * @returns A function that gives the handlers of a depth. The handlers of a
 *   depth are built once and reused.
 */
function createColumnHandlersFactory(
  ctx: HandlerContext,
): (depth: number) => ColumnHandlers {
  const cache = new Map<number, ColumnHandlers>();

  const findItem = (depth: number, id: string): VaultNode | undefined =>
    ctx.store.columns.at(depth)?.items.find((ch) => ch.id === id);

  const focusIn = (depth: number, id: string): void => {
    const col = ctx.store.columns.at(depth);
    if (col !== undefined) {
      setSel(ctx.core, col.parentId, id);
    }
  };

  const build = (depth: number): ColumnHandlers => ({
    onActivate: (id) => {
      if (ctx.store.activeDepth() !== depth) {
        ctx.store.activateDepth(depth);
      }
      focusIn(depth, id);
      const node = findItem(depth, id);
      if (node !== undefined && isFolder(node)) {
        ctx.store.descend(id);
      }
    },
    onContextOpen: (id) => {
      const node = findItem(depth, id);
      if (node === undefined) {
        return;
      }
      if (isFolder(node)) {
        if (ctx.store.activeDepth() !== depth) {
          ctx.store.activateDepth(depth);
        }
        focusIn(depth, id);
        ctx.store.descend(id);
        return;
      }
      ctx.onOpenNote?.(node);
      ctx.onClose();
    },
    onHover: (id) => {
      focusIn(depth, id);
    },
    onRename: (id, name) => {
      detach(ctx.crud.renameNode(id, name));
    },
    onConfirmDelete: () => {
      const { mode } = ctx.core.state;
      if (mode.kind === "confirmDelete") {
        detach(ctx.crud.deleteNodes([mode.id]));
      }
    },
    onCancelDelete: () => {
      endMode(ctx.core, "confirmDelete");
    },
    /* Empty names are not defaulted: createInCurrent rejects them inline
     * (SPEC item 17). */
    onCreateCommit: (name) => {
      const { mode } = ctx.core.state;
      detach(
        ctx.crud.createInCurrent(
          mode.kind === "create" ? mode.node : "note",
          name,
        ),
      );
    },
    onCreateCancel: () => {
      endMode(ctx.core, "create");
    },
  });

  return (depth: number): ColumnHandlers => {
    const cached = cache.get(depth);
    if (cached !== undefined) {
      return cached;
    }
    const handlers = build(depth);
    cache.set(depth, handlers);
    return handlers;
  };
}

export { createColumnHandlersFactory };
export type { HandlerContext };
