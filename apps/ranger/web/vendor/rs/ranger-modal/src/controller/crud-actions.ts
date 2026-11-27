import type { RangerDataSource } from "../data-source";
import type { Announce } from "../lib/announce";
import type { VaultNode } from "../types";
import type { ColumnStore } from "./columns";
import type { RangerSignals } from "./signals";
import type { RangerDerived } from "./state";

import { toErrorMessage } from "./columns";
import { pluralItems } from "./constants";

/* v2 M3 (plan 03): every mutation routes through the data source with
 * refetch-after-mutation (SPEC A.0.1). Actions own serialization
 * (whenIdle), source calls, invalidation, selection repair, and
 * error-preserving state on rejection: a failed mutation leaves the
 * transient UI (rename input, create row, marks) open for retry and
 * surfaces the failure through `mutationError`. */

/** What the mutations read and write. */
interface CrudContext {
  sig: RangerSignals;
  der: RangerDerived;
  store: ColumnStore;
  source: RangerDataSource;
  announce: Announce;
}

/** The mutations that go through the data source. */
interface CrudActions {
  renameNode: (id: string, newName: string) => Promise<void>;
  deleteNodes: (ids: string[]) => Promise<void>;
  createInCurrent: (kind: "folder" | "note", name: string) => Promise<void>;
}

/**
 * Focus neighbor for a delete (SPEC item 19), computed BEFORE the
 * refetch: the next visible item after the (last) deleted one, else the
 * previous one, else none.
 * @param visible The visible items of the active column.
 * @param ids The ids about to be deleted.
 * @returns The id to focus after the delete, if any item is left.
 */
function findDeleteNeighbor(
  visible: VaultNode[],
  ids: string[],
): string | undefined {
  const idSet = new Set(ids);
  const indices = visible.flatMap((node, index) =>
    idSet.has(node.id) ? [index] : [],
  );
  const firstIndex = indices.at(0);
  const lastIndex = indices.at(-1);
  if (firstIndex === undefined || lastIndex === undefined) {
    return undefined;
  }
  const after = visible
    .slice(lastIndex + 1)
    .find((node) => !idSet.has(node.id));
  if (after !== undefined) {
    return after.id;
  }
  const before = visible
    .slice(0, firstIndex)
    .findLast((node) => !idSet.has(node.id));
  return before?.id;
}

/**
 * Records a failed mutation on the visible error signal.
 * @param sig The controller signals.
 * @param error The value the data source rejected with.
 */
const fail = (sig: RangerSignals, error: unknown): void => {
  sig.setMutationError(toErrorMessage(error));
};

/**
 * Creates the rename action.
 * @param ctx The mutation context.
 * @returns The rename action.
 */
const createRenameNode =
  ({ sig, der, store, source }: CrudContext): CrudActions["renameNode"] =>
  async (id, newName) => {
    if (source.rename === undefined) {
      sig.setRenameId();
      return;
    }
    /* Unchanged name commits as a no-op without a source call (SPEC item
     * 18); the Escape-in-input path commits the original name and lands
     * here too. */
    const current = der.activeColumn().items.find((it) => it.id === id);
    if (current !== undefined && current.name === newName) {
      sig.setRenameId();
      return;
    }
    sig.setMutationError();
    const parentId = der.currentFolderId();
    await store.whenIdle(parentId);
    try {
      await source.rename(id, newName);
    } catch (error) {
      fail(sig, error);
      return;
    }
    sig.setRenameId();
    await store.invalidate(parentId);
  };

/**
 * Affected parents of a delete: the active folder plus wherever else the
 * stack is showing a deleted id (marks survive navigation, SPEC item 15).
 * @param der The derived state.
 * @param ids The ids about to be deleted.
 * @param activeParentId The folder of the active column.
 * @returns The folders to refetch after the delete.
 */
const affectedParents = (
  der: RangerDerived,
  ids: readonly string[],
  activeParentId: string | null,
): Set<string | null> => {
  const parents = new Set<string | null>([activeParentId]);
  for (const id of ids) {
    const parent = der.parentOf(id);
    if (parent !== undefined) {
      parents.add(parent);
    }
  }
  return parents;
};

/**
 * Drops deleted ids from the marks and the cut state, and closes both
 * delete confirmations.
 * @param sig The controller signals.
 * @param ids The ids that were deleted.
 */
const forgetDeleted = (sig: RangerSignals, ids: readonly string[]): void => {
  const idSet = new Set(ids);
  sig.setMarked((prev) => new Set([...prev].filter((id) => !idSet.has(id))));
  sig.setCutIds((prev) => new Set([...prev].filter((id) => !idSet.has(id))));
  for (const id of ids) {
    sig.cutParents.delete(id);
  }
  sig.setConfirmDeleteId();
  sig.setBulkConfirming(false);
};

/**
 * Creates the delete action.
 * @param ctx The mutation context.
 * @returns The delete action.
 */
const createDeleteNodes =
  ({
    sig,
    der,
    store,
    source,
    announce,
  }: CrudContext): CrudActions["deleteNodes"] =>
  async (ids) => {
    if (source.remove === undefined || ids.length === 0) {
      return;
    }
    sig.setMutationError();
    const activeParentId = der.currentFolderId();
    const neighborId = findDeleteNeighbor(der.visibleCurrent(), ids);
    const parents = affectedParents(der, ids, activeParentId);
    await store.whenIdle(activeParentId);
    try {
      await source.remove(ids);
    } catch (error) {
      /* Keep marks and confirm state recoverable (SPEC item 16). */
      fail(sig, error);
      return;
    }
    forgetDeleted(sig, ids);
    if (neighborId !== undefined) {
      sig.setSel(activeParentId, neighborId);
    }
    announce(`Deleted ${pluralItems(ids.length)}`);
    await Promise.all(
      [...parents].map(async (parentId) => {
        await store.invalidate(parentId);
      }),
    );
  };

/**
 * Creates the create action.
 * @param ctx The mutation context.
 * @returns The create action.
 */
const createCreateInCurrent =
  ({ sig, der, store, source }: CrudContext): CrudActions["createInCurrent"] =>
  async (kind, name) => {
    const method = kind === "folder" ? source.createFolder : source.createNote;
    if (method === undefined) {
      sig.setCreating();
      return;
    }
    /* Empty and whitespace-only names are rejected inline: the create row
     * stays open and marks itself invalid (SPEC item 17). */
    const trimmed = name.trim();
    if (trimmed === "") {
      sig.setCreateInvalid(true);
      return;
    }
    sig.setCreateInvalid(false);
    sig.setMutationError();
    const parentId = der.currentFolderId();
    await store.whenIdle(parentId);
    let created!: VaultNode;
    try {
      created = await method(parentId, trimmed);
    } catch (error) {
      fail(sig, error);
      return;
    }
    sig.setCreating();
    sig.setSel(parentId, created.id);
    await store.invalidate(parentId);
  };

/**
 * Creates the mutations of one controller.
 * @param ctx The signals, store and data source the mutations work on.
 * @returns The rename, delete and create actions.
 */
function createCrudActions(ctx: CrudContext): CrudActions {
  return {
    renameNode: createRenameNode(ctx),
    deleteNodes: createDeleteNodes(ctx),
    createInCurrent: createCreateInCurrent(ctx),
  };
}

export { createCrudActions };
export type { CrudActions, CrudContext };
