import type { Accessor } from "solid-js";

import { snapshot, untrack } from "solid-js";

import type { RangerDataSource } from "../data-source";
import type { ColumnStore, RangerColumn } from "./columns";
import type { RangerCore, TabData } from "./store";

import { createColumnStore } from "./columns";
import { detach } from "./helpers";
import { activeTabOf } from "./store";

/* Tabs (SPEC item 21): a tab owns per-context state, the column stack
 * with its activeDepth, the per-folder focus memory, and the filter. All
 * of it is plain data in the controller store (`state.tabs`).
 *
 * The fetch bookkeeping of a tab is not reactive, so it stays out of the
 * store: one column store per tab, keyed by tab id. Downstream modules get
 * `store`, which acts on the active tab's column store.
 *
 * Deviation from the plan doc, on purpose: `invalidate`, `invalidateAll`
 * and `whenIdle` fan out across ALL tabs so a mutation never leaves a
 * sibling tab stale (cut in tab 1, paste in tab 2 removes the item from
 * tab 1's view too). With a single tab the fan-out is free. */

/** The active tab and the tab actions. */
interface TabActions {
  /** The active tab: its column stack, focus memory and filter. */
  tab: Accessor<TabData>;
  newTab: () => void;
  closeTab: (index?: number) => boolean;
  activateTab: (index: number) => void;
  nextTab: () => void;
  prevTab: () => void;
}

/** The tab actions and the column store over the active tab. */
interface RangerTabs {
  actions: TabActions;
  /** Acts on the active tab's column stack; invalidation fans out. */
  store: ColumnStore;
  /** The column store of the active tab itself. */
  activeStore: Accessor<ColumnStore>;
}

/**
 * New active index after removing `target`: shift left when the active
 * tab was to its right, or was the target itself (activate the left
 * neighbor); unchanged when the active tab was to its left.
 * @param active The active index before the removal.
 * @param target The index that is removed.
 * @returns The active index after the removal.
 */
function indexAfterClose(active: number, target: number): number {
  if (active > target) {
    return active - 1;
  }
  if (active === target) {
    return Math.max(0, target - 1);
  }
  return active;
}

/* A plain copy of a column, detached from the store it was read from.
 * Item arrays may be shared: a load assigns a new array, never mutates one
 * in place. */
const copyColumn = (col: RangerColumn): RangerColumn => ({
  parentId: col.parentId,
  items: col.items,
  loading: col.loading,
  error: col.error,
});

/**
 * The column store that follows the active tab: reads resolve the active
 * tab per access, invalidation fans out (see the module comment).
 * @param stores The column store of every tab.
 * @param active The column store of the active tab.
 * @returns A column store that follows the active tab.
 */
const createStoreFacade = (
  stores: ReadonlyMap<string, ColumnStore>,
  active: Accessor<ColumnStore>,
): ColumnStore => {
  const all = (): ColumnStore[] => [...stores.values()];
  return {
    get columns() {
      return active().columns;
    },
    activeDepth: () => active().activeDepth(),
    loadDepth: async (depth, parentId) => {
      await active().loadDepth(depth, parentId);
    },
    prefetch: (depth, folderId) => {
      active().prefetch(depth, folderId);
    },
    truncateFrom: (depth) => {
      active().truncateFrom(depth);
    },
    descend: (folderId) => {
      active().descend(folderId);
    },
    ascend: () => {
      active().ascend();
    },
    activateDepth: (depth) => {
      active().activateDepth(depth);
    },
    invalidate: async (parentId) => {
      await Promise.all(
        all().map(async (st) => {
          await st.invalidate(parentId);
        }),
      );
    },
    invalidateAll: async () => {
      await Promise.all(
        all().map(async (st) => {
          await st.invalidateAll();
        }),
      );
    },
    whenIdle: async (parentId) => {
      await Promise.all(
        all().map(async (st) => {
          await st.whenIdle(parentId);
        }),
      );
    },
  };
};

/**
 * Creates the tab actions of one controller. The store starts with one tab
 * at root.
 * @param source The data source every tab loads from.
 * @param core The controller store.
 * @returns The tab actions, the active tab and the column store over it.
 */
function createTabs(source: RangerDataSource, core: RangerCore): RangerTabs {
  const { state, setState } = core;
  const stores = new Map<string, ColumnStore>();
  /* Setup reads the starting tabs once; nothing here should rerun. */
  for (const id of untrack(() => state.tabs.map((it) => it.id))) {
    stores.set(id, createColumnStore(source, core, id));
  }
  /* A plain function, not a memo: a memo would hold a store proxy as its
   * value. Reads through it are tracked field by field anyway. */
  const tab = (): TabData => activeTabOf(state);
  const active = (): ColumnStore => {
    const found = stores.get(tab().id);
    if (found === undefined) {
      throw new Error("ranger: the active tab has no column store");
    }
    return found;
  };

  /* Clone the active tab's location (column snapshots, activeDepth, and
   * focus memory; the filter starts empty) and activate the clone as the
   * right-hand neighbor. */
  const newTab = (): void => {
    const from = tab();
    const id = core.nextTabId();
    const columns = snapshot(from.columns).map((col) => copyColumn(col));
    const at = state.activeTabIndex + 1;
    setState((draft) => {
      draft.tabs.splice(at, 0, {
        id,
        columns,
        activeDepth: from.activeDepth,
        focus: { ...snapshot(from.focus) },
        filter: "",
      });
      draft.activeTabIndex = at;
    });
    const store = createColumnStore(source, core, id);
    stores.set(id, store);
    /* A column captured mid-fetch would resolve only into the tab it was
     * cloned from; reload any unfinished slot. */
    for (const [depth, col] of columns.entries()) {
      if (col.loading || col.error !== null) {
        detach(store.loadDepth(depth, col.parentId));
      }
    }
  };

  /* Close a tab (default: the active one). The last tab never closes;
   * closing the active tab activates its left neighbor (which is also
   * the new last when the rightmost tab closes). Returns whether a tab
   * was closed, so the Ctrl+w alias can guard its preventDefault. */
  const closeTab = (index?: number): boolean => {
    if (state.tabs.length <= 1) {
      return false;
    }
    const current = state.activeTabIndex;
    const target = index ?? current;
    const closing = state.tabs.at(target);
    if (closing === undefined) {
      return false;
    }
    setState((draft) => {
      draft.tabs.splice(target, 1);
      draft.activeTabIndex = indexAfterClose(current, target);
    });
    stores.delete(closing.id);
    return true;
  };

  /* Mouse path for the tab bar: activate a tab by index. */
  const activateTab = (index: number): void => {
    setState((draft) => {
      draft.activeTabIndex = Math.max(
        0,
        Math.min(index, draft.tabs.length - 1),
      );
    });
  };

  const nextTab = (): void => {
    setState((draft) => {
      draft.activeTabIndex = (draft.activeTabIndex + 1) % draft.tabs.length;
    });
  };

  const prevTab = (): void => {
    setState((draft) => {
      const count = draft.tabs.length;
      draft.activeTabIndex = (draft.activeTabIndex - 1 + count) % count;
    });
  };

  return {
    actions: { tab, newTab, closeTab, activateTab, nextTab, prevTab },
    store: createStoreFacade(stores, active),
    activeStore: active,
  };
}

export { createTabs };
export type { RangerTabs, TabActions };
