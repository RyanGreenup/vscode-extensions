import type { RangerDataSource } from "../data-source";
import type { Announce } from "../lib/announce";
import type { SortKey, VaultNode } from "../types";
import type { ColumnStore } from "./columns";
import type { CrudActions } from "./crud-actions";
import type { RangerDerived } from "./state";
import type { RangerCore } from "./store";
import type { MutationCapabilities } from "./types";

import { toErrorMessage } from "./columns";
import { pluralItems } from "./constants";
import { detach } from "./helpers";
import { endMode, setError, setMode, setSel } from "./store";

/** What the utility actions read and write. */
interface UtilContext {
  core: RangerCore;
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
  const { core, der, crud, can } = ctx;

  const cycleSortKey = (): void => {
    /* Read in the draft: it has any change queued earlier in this task. */
    let next: SortKey = "name";
    core.setState((draft) => {
      if (draft.sortKey === "name") {
        next = "updated";
      } else if (draft.sortKey === "updated") {
        next = "size";
      }
      draft.sortKey = next;
    });
    ctx.onSortKeyChange?.(next);
  };

  const clearMarks = (): void => {
    core.setState((draft) => {
      draft.marked = {};
    });
  };

  /* Bulk delete confirm flow (SPEC item 16): the bar arms, then Enter or
   * the confirm button executes; Escape disarms (cascade item 22). */
  const requestBulkDelete = (): void => {
    if (can.remove && der.markedIds().length > 0) {
      setMode(core, { kind: "bulkConfirm" });
    }
  };

  const confirmBulkDelete = (): void => {
    detach(crud.deleteNodes(der.markedIds()));
  };

  const cancelBulkDelete = (): void => {
    endMode(core, "bulkConfirm");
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
  const { core, der, can, announce } = ctx;

  /* Cut (SPEC item 20): the marked set when non-empty, else the focused
   * item. Each id's parent folder is recorded at cut time so paste can
   * invalidate the source folders. */
  const cut = (): void => {
    if (!can.move) {
      return;
    }
    const marked = der.markedIds();
    const ids =
      marked.length > 0
        ? marked
        : [der.selectedNode()?.id].filter(
            (id): id is string => id !== undefined,
          );
    if (ids.length === 0) {
      return;
    }
    const cut = Object.fromEntries(
      ids.map((id) => [id, der.parentOf(id) ?? der.currentFolderId()]),
    );
    core.setState((draft) => {
      draft.cut = cut;
    });
    announce(`${pluralItems(ids.length)} cut`);
  };

  const clearCut = (): void => {
    core.setState((draft) => {
      draft.cut = {};
    });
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
  const { core, der, source, can } = ctx;
  if (!can.move || source.move === undefined) {
    return undefined;
  }
  const ids = der.cutIds();
  const firstId = ids.at(0);
  if (firstId === undefined) {
    return undefined;
  }
  setError(core, undefined);
  const target = der.currentFolderId();
  if (ids.every((id) => core.state.cut[id] === target)) {
    setError(core, "Items are already in this folder");
    return undefined;
  }
  return { ids, firstId, target };
};

/**
 * Rejects a target inside a cut folder's own subtree.
 * @param core The controller store.
 * @param target The folder to paste into.
 * @param trail The ancestors of the target, root first.
 * @returns True when the move is illegal. The error is set.
 */
const rejectOwnSubtree = (
  core: RangerCore,
  target: string,
  trail: readonly VaultNode[],
): boolean => {
  const isCut = (id: string): boolean => id in core.state.cut;
  if (isCut(target) || trail.some((node) => isCut(node.id))) {
    setError(core, "Cannot move a folder into its own subtree");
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
  const { core, store, source, announce } = ctx;

  /* Runs after a successful move: repairs the UI state, then refetches
   * the source folders and the target. */
  const finishPaste = (
    plan: PastePlan,
    sourceParents: ReadonlySet<string | null>,
  ): Promise<unknown> => {
    clearCut();
    setSel(core, plan.target, plan.firstId);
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
        setError(core, toErrorMessage(error));
        return;
      }
      if (rejectOwnSubtree(core, target, trail)) {
        return;
      }
    }
    const sourceParents = new Set(ids.map((id) => core.state.cut[id] ?? null));
    await store.whenIdle(target);
    try {
      await source.move(ids, target);
    } catch (error) {
      setError(core, toErrorMessage(error));
      return;
    }
    await finishPaste(plan, sourceParents);
  };
};

/**
 * Creates the utility actions of one controller.
 * @param ctx The store, column stack, data source and mutations to work on.
 * @returns The sort, marks, bulk delete, cut and paste actions.
 */
function createUtilActions(ctx: UtilContext): UtilActions {
  const marks = createMarkActions(ctx);
  const cuts = createCutActions(ctx);
  return { ...marks, ...cuts, paste: createPaste(ctx, cuts.clearCut) };
}

export { createUtilActions };
export type { UtilActions, UtilContext };
