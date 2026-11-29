import type { Accessor, Setter } from "solid-js";

import { createMemo, createSignal, onCleanup, snapshot } from "solid-js";

import type { RangerDataSource } from "../data-source";
import type { ColumnStore, RangerColumn } from "./columns";
import type { TabState } from "./tab-state";

import { createTabState } from "./tab-state";

/* Tabs (SPEC item 21): a tab owns per-context state, the column stack
 * with its activeDepth, the per-folder focus memory, and the filter.
 * Everything else, marks, cut state, sort key, and the modal UI signals,
 * is global across tabs by design and stays in signals.ts.
 *
 * Downstream modules keep their (sig, store) shape: `createTabs` exposes
 * a delegating facade whose members resolve the active tab on every
 * access, so derived state re-tracks automatically on tab switch.
 *
 * Deviation from the plan doc, on purpose: `invalidate`, `invalidateAll`
 * and `whenIdle` fan out across ALL tabs so a mutation never leaves a
 * sibling tab stale (cut in tab 1, paste in tab 2 removes the item from
 * tab 1's view too). With a single tab the fan-out is free. */

/** The tab list, the tab actions and the facade over the active tab. */
interface RangerTabs extends Pick<
  TabState,
  "selByFolder" | "getSel" | "setSel" | "filter" | "setFilter"
> {
  tabs: Accessor<TabState[]>;
  activeTabIndex: Accessor<number>;
  activeTab: Accessor<TabState>;
  newTab: () => void;
  closeTab: (index?: number) => boolean;
  activateTab: (index: number) => void;
  nextTab: () => void;
  prevTab: () => void;
  store: ColumnStore;
}

/** The signals the tab actions read and write. */
interface TabListState {
  source: RangerDataSource;
  tabs: Accessor<TabState[]>;
  setTabs: Setter<TabState[]>;
  activeTabIndex: Accessor<number>;
  setActiveTabIndex: Setter<number>;
  activeTab: Accessor<TabState>;
}

type TabActions = Pick<
  RangerTabs,
  "newTab" | "closeTab" | "activateTab" | "nextTab" | "prevTab"
>;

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

/* A plain copy of a column, detached from the store it was read from. */
const copyColumn = (col: RangerColumn): RangerColumn => ({
  parentId: col.parentId,
  items: col.items,
  loading: col.loading,
  error: col.error,
});

/**
 * Creates the actions that open and close tabs.
 * @param state The tab list signals.
 * @returns The `newTab` and `closeTab` actions.
 */
const createTabLifecycle = (
  state: TabListState,
): Pick<TabActions, "newTab" | "closeTab"> => {
  const { source, tabs, setTabs, activeTabIndex, setActiveTabIndex } = state;

  /* Clone the active tab's location (column snapshots, activeDepth, and
   * focus memory; the filter starts empty) and activate the clone as the
   * right-hand neighbor. */
  const newTab = (): void => {
    const active = state.activeTab();
    const copies = snapshot(active.store.columns).map((col) => copyColumn(col));
    const tab = createTabState(source, {
      columns: copies,
      activeDepth: active.store.activeDepth(),
      selByFolder: { ...active.selByFolder() },
    });
    const at = activeTabIndex() + 1;
    const next = [...tabs()];
    next.splice(at, 0, tab);
    setTabs(next);
    setActiveTabIndex(at);
  };

  /* Close a tab (default: the active one). The last tab never closes;
   * closing the active tab activates its left neighbor (which is also
   * the new last when the rightmost tab closes). Returns whether a tab
   * was closed, so the Ctrl+w alias can guard its preventDefault. */
  const closeTab = (index?: number): boolean => {
    const list = tabs();
    if (list.length <= 1) {
      return false;
    }
    const active = activeTabIndex();
    const target = index ?? active;
    const tab = list.at(target);
    if (tab === undefined) {
      return false;
    }
    setTabs(list.filter((_, i) => i !== target));
    setActiveTabIndex(indexAfterClose(active, target));
    tab.dispose();
    return true;
  };

  return { newTab, closeTab };
};

/**
 * Creates the actions that switch between tabs.
 * @param state The tab list signals.
 * @returns The `activateTab`, `nextTab` and `prevTab` actions.
 */
const createTabSwitching = (
  state: TabListState,
): Pick<TabActions, "activateTab" | "nextTab" | "prevTab"> => {
  const { tabs, setActiveTabIndex } = state;

  /* Mouse path for the tab bar: activate a tab by index. */
  const activateTab = (index: number): void => {
    const last = tabs().length - 1;
    setActiveTabIndex(Math.max(0, Math.min(index, last)));
  };

  const nextTab = (): void => {
    setActiveTabIndex((i) => (i + 1) % tabs().length);
  };

  const prevTab = (): void => {
    setActiveTabIndex((i) => (i - 1 + tabs().length) % tabs().length);
  };

  return { activateTab, nextTab, prevTab };
};

/**
 * The facade every downstream module receives as `store`: reads resolve
 * the active tab per access, invalidation fans out (see the module
 * comment).
 * @param tabs The tab list.
 * @param activeTab The active tab.
 * @returns A column store that follows the active tab.
 */
const createStoreFacade = (
  tabs: Accessor<TabState[]>,
  activeTab: Accessor<TabState>,
): ColumnStore => ({
  get columns() {
    return activeTab().store.columns;
  },
  activeDepth: () => activeTab().store.activeDepth(),
  loadDepth: async (depth, parentId) => {
    await activeTab().store.loadDepth(depth, parentId);
  },
  prefetch: (depth, folderId) => {
    activeTab().store.prefetch(depth, folderId);
  },
  truncateFrom: (depth) => {
    activeTab().store.truncateFrom(depth);
  },
  descend: (folderId) => {
    activeTab().store.descend(folderId);
  },
  ascend: () => {
    activeTab().store.ascend();
  },
  activateDepth: (depth) => {
    activeTab().store.activateDepth(depth);
  },
  invalidate: async (parentId) => {
    await Promise.all(
      tabs().map(async (tab) => {
        await tab.store.invalidate(parentId);
      }),
    );
  },
  invalidateAll: async () => {
    await Promise.all(
      tabs().map(async (tab) => {
        await tab.store.invalidateAll();
      }),
    );
  },
  whenIdle: async (parentId) => {
    await Promise.all(
      tabs().map(async (tab) => {
        await tab.store.whenIdle(parentId);
      }),
    );
  },
});

/**
 * Creates the tab list of one controller. It starts with one tab at root.
 * @param source The data source every tab loads from.
 * @returns The tab list, the tab actions and the facade over the active
 *   tab.
 */
function createTabs(source: RangerDataSource): RangerTabs {
  const [tabs, setTabs] = createSignal<TabState[]>([createTabState(source)]);
  const [activeTabIndex, setActiveTabIndex] = createSignal(0);
  const activeTab = createMemo((): TabState => {
    const tab = tabs()[activeTabIndex()] ?? tabs()[0];
    /* The tab list is seeded with one tab and closing never empties it. */
    if (tab === undefined) {
      throw new Error("ranger: tab list is empty");
    }
    return tab;
  });

  /* createTabs runs during controller setup (owned scope), so this tears
   * every tab root down with the modal. */
  onCleanup(() => {
    for (const tab of tabs()) {
      tab.dispose();
    }
  });

  const state: TabListState = {
    source,
    tabs,
    setTabs,
    activeTabIndex,
    setActiveTabIndex,
    activeTab,
  };

  return {
    tabs,
    activeTabIndex,
    activeTab,
    ...createTabLifecycle(state),
    ...createTabSwitching(state),
    store: createStoreFacade(tabs, activeTab),
    selByFolder: (): Record<string, string> => activeTab().selByFolder(),
    getSel: (parentId: string | null): string | undefined =>
      activeTab().getSel(parentId),
    setSel: (parentId: string | null, id: string): void => {
      activeTab().setSel(parentId, id);
    },
    filter: (): string => activeTab().filter(),
    setFilter: (value: string): void => {
      activeTab().setFilter(value);
    },
  };
}

export { createTabs };
export type { RangerTabs };
