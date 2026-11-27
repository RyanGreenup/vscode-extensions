import type { RangerDataSource } from "../data-source";
import type { Announce } from "../lib/announce";
import type { SortKey, VaultNode } from "../types";
import type { ColumnStore } from "./columns";
import type { CrudActions } from "./crud-actions";
import type { RangerSignals } from "./signals";
import type { RangerDerived } from "./state";
import type { MutationCapabilities } from "./types";

import { toErrorMessage } from "./columns";
import { pluralItems } from "./constants";
import { detach } from "./helpers";

/** What the utility actions read and write. */
interface UtilContext {
  sig: RangerSignals;
  der: RangerDerived;
  store: ColumnStore;
  source: RangerDataSource;
  crud: CrudActions;
  can: MutationCapabilities;
  announce: Announce;
  onSortKeyChange: ((key: SortKey) => void) | undefined;
}

/** Sort, marks, bulk delete, and cut and paste. */
interface UtilActions {
  cycleSortKey: () => void;
  clearMarks: () => void;
  requestBulkDelete: () => void;
  confirmBulkDelete: () => void;
  cancelBulkDelete: () => void;
  cut: () => void;
  clearCut: () => void;
  paste: () => Promise<void>;
}

/** A paste that passed the checks that need no fetch. */
interface PastePlan {
  ids: string[];
  firstId: string;
  target: string | null;
}

/**
 * Creates the sort and marks actions.
 * @param ctx The utility context.
 * @returns The sort key cycle and the marks and bulk delete actions.
 */
const createMarkActions = (
  ctx: UtilContext,
): Pick<
  UtilActions,
  | "cycleSortKey"
  | "clearMarks"
  | "requestBulkDelete"
  | "confirmBulkDelete"
  | "cancelBulkDelete"
> => {
  const { sig, crud, can } = ctx;

  const cycleSortKey = (): void => {
    const next = sig.setSortKey((ky) => {
      if (ky === "name") {
        return "updated";
      }
      if (ky === "updated") {
        return "size";
      }
      return "name";
    });
    ctx.onSortKeyChange?.(next);
  };

  const clearMarks = (): void => {
    sig.setMarked(new Set<string>());
  };

  /* Bulk delete confirm flow (SPEC item 16): the bar arms, then Enter or
   * the confirm button executes; Escape disarms (cascade item 22). */
  const requestBulkDelete = (): void => {
    if (can.remove && sig.marked().size > 0) {
      sig.setBulkConfirming(true);
    }
  };

  const confirmBulkDelete = (): void => {
    detach(crud.deleteNodes([...sig.marked()]));
  };

  const cancelBulkDelete = (): void => {
    sig.setBulkConfirming(false);
  };

  return {
    cycleSortKey,
    clearMarks,
    requestBulkDelete,
    confirmBulkDelete,
    cancelBulkDelete,
  };
};

/**
 * Creates the cut actions.
 * @param ctx The utility context.
 * @returns The cut action and the action that clears the cut state.
 */
const createCutActions = (
  ctx: UtilContext,
): Pick<UtilActions, "cut" | "clearCut"> => {
  const { sig, der, can, announce } = ctx;

  /* Cut (SPEC item 20): the marked set when non-empty, else the focused
   * item. Each id's parent folder is recorded at cut time so paste can
   * invalidate the source folders. */
  const cut = (): void => {
    if (!can.move) {
      return;
    }
    const ids =
      sig.marked().size > 0
        ? [...sig.marked()]
        : [der.selectedNode()?.id].filter(
            (id): id is string => id !== undefined,
          );
    if (ids.length === 0) {
      return;
    }
    sig.cutParents.clear();
    for (const id of ids) {
      sig.cutParents.set(id, der.parentOf(id) ?? der.currentFolderId());
    }
    sig.setCutIds(new Set(ids));
    announce(`${pluralItems(ids.length)} cut`);
  };

  const clearCut = (): void => {
    sig.setCutIds(new Set<string>());
    sig.cutParents.clear();
  };

  return { cut, clearCut };
};

/**
 * Runs the paste checks that need no fetch: the move must be possible,
 * something must be cut, and the cut items must not already be in the
 * target folder (a same-folder no-op is rejected with a message).
 * @param ctx The utility context.
 * @returns The plan of the paste, or undefined when there is nothing to do.
 */
const planPaste = (ctx: UtilContext): PastePlan | undefined => {
  const { sig, der, source, can } = ctx;
  if (!can.move || source.move === undefined) {
    return undefined;
  }
  const ids = [...sig.cutIds()];
  const firstId = ids.at(0);
  if (firstId === undefined) {
    return undefined;
  }
  sig.setMutationError();
  const target = der.currentFolderId();
  if (ids.every((id) => sig.cutParents.get(id) === target)) {
    sig.setMutationError("Items are already in this folder");
    return undefined;
  }
  return { ids, firstId, target };
};

/**
 * Rejects a target inside a cut folder's own subtree.
 * @param sig The controller signals.
 * @param target The folder to paste into.
 * @param trail The ancestors of the target, root first.
 * @returns True when the move is illegal. The error signal is set.
 */
const rejectOwnSubtree = (
  sig: RangerSignals,
  target: string,
  trail: readonly VaultNode[],
): boolean => {
  const cutSet = sig.cutIds();
  if (cutSet.has(target) || trail.some((node) => cutSet.has(node.id))) {
    sig.setMutationError("Cannot move a folder into its own subtree");
    return true;
  }
  return false;
};

/**
 * Creates the paste action (SPEC item 20). Illegal moves are rejected
 * before calling the source: a same-folder no-op, or a target inside a
 * cut folder's own subtree (checked through source.getPathTo; a root
 * target needs no check).
 * @param ctx The utility context.
 * @param clearCut The action that clears the cut state.
 * @returns The paste action.
 */
const createPaste = (
  ctx: UtilContext,
  clearCut: () => void,
): UtilActions["paste"] => {
  const { sig, store, source, announce } = ctx;

  /* Runs after a successful move: repairs the UI state, then refetches
   * the source folders and the target. */
  const finishPaste = (
    plan: PastePlan,
    sourceParents: ReadonlySet<string | null>,
  ): Promise<unknown> => {
    clearCut();
    sig.setSel(plan.target, plan.firstId);
    announce(`Moved ${pluralItems(plan.ids.length)}`);
    return Promise.all(
      [...new Set([...sourceParents, plan.target])].map(async (parentId) => {
        await store.invalidate(parentId);
      }),
    );
  };

  return async () => {
    const plan = planPaste(ctx);
    if (plan === undefined || source.move === undefined) {
      return;
    }
    const { ids, target } = plan;
    if (target !== null) {
      let trail!: VaultNode[];
      try {
        trail = await source.getPathTo(target);
      } catch (error) {
        sig.setMutationError(toErrorMessage(error));
        return;
      }
      if (rejectOwnSubtree(sig, target, trail)) {
        return;
      }
    }
    const sourceParents = new Set(
      ids.map((id) => sig.cutParents.get(id) ?? null),
    );
    await store.whenIdle(target);
    try {
      await source.move(ids, target);
    } catch (error) {
      sig.setMutationError(toErrorMessage(error));
      return;
    }
    await finishPaste(plan, sourceParents);
  };
};

/**
 * Creates the utility actions of one controller.
 * @param ctx The signals, store, data source and mutations to work on.
 * @returns The sort, marks, bulk delete, cut and paste actions.
 */
function createUtilActions(ctx: UtilContext): UtilActions {
  const marks = createMarkActions(ctx);
  const cuts = createCutActions(ctx);
  return { ...marks, ...cuts, paste: createPaste(ctx, cuts.clearCut) };
}

export { createUtilActions };
export type { UtilActions, UtilContext };
