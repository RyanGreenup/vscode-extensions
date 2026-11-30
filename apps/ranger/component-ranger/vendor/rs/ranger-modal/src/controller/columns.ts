import type { Accessor } from "solid-js";

import type { RangerDataSource } from "../data-source";
import type { VaultNode } from "../types";
import type { RangerCore, RangerState, TabData } from "./store";

import { detach } from "./helpers";

/**
 * One slot of the navigation stack (SPEC A.0.2). Focus is not stored
 * here: per-folder focus memory lives in the selection signals so it
 * survives column truncation and refetches.
 */
interface RangerColumn {
  /* Whose children this column shows; null means root. */
  parentId: string | null;
  items: VaultNode[];
  loading: boolean;
  error: string | null;
}

/** Writes the columns of one tab, in a draft of the controller store. */
type ColumnsSetter = (fn: (cols: RangerColumn[]) => void) => void;

/** The navigation stack of one tab and the actions that change it. */
interface ColumnStore {
  readonly columns: RangerColumn[];
  activeDepth: Accessor<number>;
  loadDepth: (depth: number, parentId: string | null) => Promise<void>;
  prefetch: (depth: number, folderId: string) => void;
  truncateFrom: (depth: number) => void;
  descend: (folderId: string) => void;
  ascend: () => void;
  activateDepth: (depth: number) => void;
  invalidate: (parentId: string | null) => Promise<void>;
  invalidateAll: () => Promise<void>;
  whenIdle: (parentId: string | null) => Promise<void>;
}

/** What the fetch helpers of one store share. */
interface FetchDeps {
  source: RangerDataSource;
  columns: () => RangerColumn[];
  setColumns: ColumnsSetter;
  /*
   * Per-depth monotonically increasing fetch tokens (SPEC A.0.3): a
   * resolving fetch whose token is no longer current for its depth slot
   * is discarded silently.
   */
  tokens: number[];
  /*
   * Per-folder refetch serialization (SPEC A.0.3): an invalidation for a
   * folder chains on any pending request for the same folder so refetches
   * never interleave.
   */
  pending: Map<string | null, Promise<void>>;
}

/**
 * Turns a thrown value into a message for the UI.
 * @param err The thrown value.
 * @returns The message of an Error, otherwise the value as a string.
 */
function toErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

/**
 * A waiter only needs an earlier request to be over; whether that request
 * failed is the business of whoever started it.
 */
const ignoreFailure = (): void => {
  /* Intentionally empty. */
};

/** Drops the array `Promise.all` resolves with. */
const toVoid = (): void => {
  /* Intentionally empty. */
};

/**
 * Creates the fetch of one depth slot.
 * @param deps The store parts the fetch reads and writes.
 * @returns The `loadDepth` action.
 */
function createLoadDepth(deps: FetchDeps): ColumnStore["loadDepth"] {
  const { source, setColumns, tokens, pending } = deps;

  /* Writes fetched items into their slot unless a newer fetch owns it. */
  const applyItems = async (
    fetched: Promise<VaultNode[]>,
    depth: number,
    token: number,
  ): Promise<void> => {
    const items = await fetched;
    if (tokens[depth] !== token) {
      return;
    }
    setColumns((cols) => {
      const col = cols[depth];
      if (col !== undefined) {
        col.items = items;
        col.loading = false;
        col.error = null;
      }
    });
  };

  /* Runs a fetch to its end. A failure becomes the error of the slot, so
   * the request itself never rejects. */
  const settle = async (
    fetched: Promise<VaultNode[]>,
    depth: number,
    token: number,
  ): Promise<void> => {
    try {
      await applyItems(fetched, depth, token);
    } catch (error) {
      if (tokens[depth] !== token) {
        return;
      }
      const message = toErrorMessage(error);
      setColumns((cols) => {
        const col = cols[depth];
        if (col !== undefined) {
          col.loading = false;
          col.error = message;
        }
      });
    }
  };

  return async (depth, parentId) => {
    const token = (tokens[depth] ?? 0) + 1;
    tokens[depth] = token;
    setColumns((cols) => {
      const prev = cols[depth];
      if (prev === undefined) {
        cols[depth] = { parentId, items: [], loading: true, error: null };
        return;
      }
      /* Written leaf by leaf, so a refetch of the same folder only wakes
       * the readers of `loading`, and keeps the column and its stale items
       * visible. */
      if (prev.parentId !== parentId) {
        prev.parentId = parentId;
        prev.items = [];
      }
      prev.loading = true;
      prev.error = null;
    });
    const request = settle(source.getChildren(parentId), depth, token);
    pending.set(parentId, request);
    await request;
  };
}

/**
 * Creates the prefetch of the folder that the selection rests on.
 *
 * It writes nothing until the fetch lands: the preview shows a folder as
 * loading while its slot holds another folder, so a loading placeholder
 * would only make the effect that starts a prefetch write the columns it
 * reads, and wake every reader of the stack a second time in that flush.
 * @param deps The store parts the prefetch reads and writes.
 * @returns The `prefetch` action.
 */
function createPrefetch(deps: FetchDeps): ColumnStore["prefetch"] {
  const { source, setColumns, tokens, pending } = deps;

  /* Writes the landed column unless a newer load owns the slot. */
  const land = (depth: number, token: number, column: RangerColumn): void => {
    if (tokens[depth] !== token) {
      return;
    }
    setColumns((cols) => {
      const prev = cols[depth];
      if (prev === undefined) {
        cols[depth] = column;
        return;
      }
      prev.parentId = column.parentId;
      prev.items = column.items;
      prev.loading = false;
      prev.error = column.error;
    });
  };

  const run = async (
    depth: number,
    folderId: string,
    token: number,
  ): Promise<void> => {
    try {
      const items = await source.getChildren(folderId);
      land(depth, token, {
        parentId: folderId,
        items,
        loading: false,
        error: null,
      });
    } catch (error) {
      land(depth, token, {
        parentId: folderId,
        items: [],
        loading: false,
        error: toErrorMessage(error),
      });
    }
  };

  return (depth, folderId) => {
    /* The draft is read, not `columns`: a descend in the same task has
     * queued its columns there. Nothing is written. */
    let cached = false;
    setColumns((cols) => {
      cached = cols[depth]?.parentId === folderId;
    });
    if (cached) {
      return;
    }
    const token = (tokens[depth] ?? 0) + 1;
    tokens[depth] = token;
    const request = run(depth, folderId, token);
    pending.set(folderId, request);
    detach(request);
  };
}

/**
 * Creates the refetch actions of one store.
 * @param deps The store parts the actions read and write.
 * @param loadDepth The fetch of one depth slot.
 * @returns The invalidation actions and the idle waiter.
 */
function createInvalidation(
  deps: FetchDeps,
  loadDepth: ColumnStore["loadDepth"],
): Pick<ColumnStore, "invalidate" | "invalidateAll" | "whenIdle"> {
  const { columns, pending } = deps;

  /*
   * TIMING: the four functions below keep their promise chains as written.
   * Each `async` wrapper and each `.then` is one more microtask hop, and
   * those hops decide when a refetch queued behind a pending request
   * starts, and when a mutation that waits in `whenIdle` calls the data
   * source. Rewriting them with `await` removes hops, so the same work
   * would start one to three microtasks earlier.
   */

  // oxlint-disable-next-line eslint/require-await -- see TIMING above
  const refetchMatching = async (parentId: string | null): Promise<void> => {
    const jobs: Promise<void>[] = [];
    for (const [depth, col] of columns().entries()) {
      if (col.parentId === parentId) {
        jobs.push(loadDepth(depth, parentId));
      }
    }
    return Promise.all(jobs).then(toVoid);
  };

  // oxlint-disable-next-line eslint/require-await -- see TIMING above
  const invalidate = async (parentId: string | null): Promise<void> => {
    const prior = pending.get(parentId);
    const chained =
      prior === undefined
        ? refetchMatching(parentId)
        : prior
            // oxlint-disable-next-line promise/prefer-await-to-then -- see TIMING above
            .catch(ignoreFailure)
            // oxlint-disable-next-line promise/prefer-await-to-then, eslint/require-await -- see TIMING above
            .then(async () => refetchMatching(parentId));
    pending.set(parentId, chained);
    return chained;
  };

  /* Mutation serialization (plan 03 step 1.4): actions await any pending
   * fetch/refetch for the target folder before firing a mutation on it so
   * a mutation never races a refetch of the same folder. */
  const whenIdle = async (parentId: string | null): Promise<void> => {
    const prior = pending.get(parentId);
    if (prior !== undefined) {
      await prior.catch(ignoreFailure);
    }
  };

  // oxlint-disable-next-line eslint/require-await -- see TIMING above
  const invalidateAll = async (): Promise<void> => {
    const parentIds = new Set(columns().map((col) => col.parentId));
    return Promise.all(
      [...parentIds].map((parentId) => invalidate(parentId)),
    ).then(toVoid);
  };

  return { invalidate, invalidateAll, whenIdle };
}

/* Drop every column at `depth` and deeper. Reveal uses this to cut a
 * mismatched lineage before rebuilding the stack (SPEC item 10). */
function createTruncateFrom(
  setColumns: ColumnsSetter,
): ColumnStore["truncateFrom"] {
  return (depth: number): void => {
    setColumns((cols) => {
      if (depth < cols.length) {
        cols.splice(depth);
      }
    });
  };
}

/* The folder the active column of a tab shows. */
const activeFolderOf = (tab: TabData): string | null | undefined =>
  (tab.columns[tab.activeDepth] ?? tab.columns[0])?.parentId;

/* The tab with this id in a state or a draft. Undefined once it closed. */
const findTab = (state: RangerState, id: string): TabData | undefined =>
  state.tabs.find((tab) => tab.id === id);

/**
 * Creates the actions on the navigation stack of one tab. The stack itself
 * lives in the controller store; this adds the fetch bookkeeping, which is
 * not reactive.
 * @param source The data source the columns load from.
 * @param core The controller store.
 * @param tabId The tab whose stack this works on.
 * @returns The column store.
 */
function createColumnStore(
  source: RangerDataSource,
  core: RangerCore,
  tabId: string,
): ColumnStore {
  const NO_COLUMNS: RangerColumn[] = [];
  const columns = (): RangerColumn[] =>
    findTab(core.state, tabId)?.columns ?? NO_COLUMNS;
  /* Writes go through a draft of the whole store, so they see the queued
   * writes of the same task, as the column store did on its own.
   *
   * The filter is per active column (SPEC item 13): a write that leaves
   * the tab on another folder clears it in the same write, so no frame
   * shows the new folder through the old filter. A tab switch does not
   * come through here, so a filter survives switching away and back. */
  const writeTab = (fn: (tab: TabData) => void): void => {
    core.setState((draft) => {
      const tab = findTab(draft, tabId);
      if (tab !== undefined) {
        const before = activeFolderOf(tab);
        fn(tab);
        if (activeFolderOf(tab) !== before) {
          tab.filter = "";
        }
      }
    });
  };
  const setColumns: ColumnsSetter = (fn) => {
    writeTab((tab) => {
      fn(tab.columns);
    });
  };
  const activeDepth = (): number =>
    findTab(core.state, tabId)?.activeDepth ?? 0;
  const setActiveDepth = (fn: (depth: number) => number): void => {
    writeTab((tab) => {
      tab.activeDepth = fn(tab.activeDepth);
    });
  };
  const deps: FetchDeps = {
    source,
    columns,
    setColumns,
    tokens: [],
    pending: new Map(),
  };
  const loadDepth = createLoadDepth(deps);

  /* Push into a folder. When the next depth already shows this folder
   * (retained from an earlier visit or a preview prefetch) the cached
   * column is reused without a refetch; otherwise deeper columns are
   * replaced and the folder loads. */
  const descend = (folderId: string): void => {
    /* A write is not visible to a read until the next flush, but an updater
     * and a draft receive the queued state. A click activates a depth and
     * descends from it in one task, so the depth and the columns are read
     * there, not from `activeDepth()` and `columns`. */
    let next = 0;
    setActiveDepth((depth) => {
      next = depth + 1;
      return next;
    });
    const column = { cached: false };
    setColumns((cols) => {
      const existing = cols.at(next);
      column.cached = existing !== undefined && existing.parentId === folderId;
      if (!column.cached) {
        cols.splice(next);
      }
    });
    if (!column.cached) {
      detach(loadDepth(next, folderId));
    }
  };

  /* Pop focus back one level; deeper columns are retained in memory so a
   * re-descend restores instantly. At root this is a no-op. */
  const ascend = (): void => {
    setActiveDepth((depth) => Math.max(0, depth - 1));
  };

  const activateDepth = (depth: number): void => {
    /* The draft has the columns that loads queued in this task (a reveal
     * loads its trail, then activates the last depth); `columns.length`
     * would still be the count from before them. Nothing is written. */
    let last = 0;
    setColumns((cols) => {
      last = cols.length - 1;
    });
    setActiveDepth(() => Math.max(0, Math.min(depth, last)));
  };

  return {
    get columns() {
      return columns();
    },
    activeDepth,
    loadDepth,
    prefetch: createPrefetch(deps),
    truncateFrom: createTruncateFrom(setColumns),
    descend,
    ascend,
    activateDepth,
    ...createInvalidation(deps, loadDepth),
  };
}

export { createColumnStore, toErrorMessage };
export type { ColumnStore, RangerColumn };
