import type { Store, StoreSetter } from "solid-js";

import { createStore } from "solid-js";

import type { CreatingState, SortKey } from "../types";
import type { RangerColumn } from "./columns";

import { ROOT_KEY } from "./constants";

/**
 * The state one tab owns: its place in the tree. Marks, cut state, the sort
 * key and the edit mode are global across tabs by design (SPEC item 21):
 * mark in one tab, bulk-act from another.
 */
interface TabData {
  /** Stable for the life of the tab. Keys the fetch bookkeeping of the tab. */
  id: string;
  /** The navigation stack (SPEC A.0.2). */
  columns: RangerColumn[];
  activeDepth: number;
  /** Per-folder focus memory (SPEC item 8): folder key to focused id. */
  focus: Record<string, string>;
  /** Per-column filter (SPEC item 13). */
  filter: string;
}

/**
 * What the keyboard is editing. One mode at a time: starting one replaces
 * the other, and Escape returns to `browse`.
 */
type RangerMode =
  | { kind: "browse" }
  | { kind: "rename"; id: string }
  | { kind: "confirmDelete"; id: string }
  | { kind: "bulkConfirm" }
  | {
      kind: "create";
      node: CreatingState["kind"];
      /** Set after an attempt to create a node with no name. */
      invalid: boolean;
    };

/** Every reactive value of one controller. */
interface RangerState {
  /** A user preference, shared by the tabs (SPEC item 14). */
  sortKey: SortKey;
  /** Never empty. */
  tabs: TabData[];
  activeTabIndex: number;
  /** The marked ids (SPEC item 15). */
  marked: Record<string, true>;
  /**
   * The ids that wait for a paste (SPEC item 20), each with the folder it
   * was cut from, so a paste can refetch the source folders.
   */
  cut: Record<string, string | null>;
  mode: RangerMode;
  /** True while the filter input has the focus. */
  filterFocused: boolean;
  /** The message of the last change that failed. */
  error: string | undefined;
}

/** DOM elements the keys act on. The view sets them. */
interface RangerElements {
  filter: HTMLInputElement | undefined;
  /** The scrollable preview, for the half-page scroll keys (SPEC item 11). */
  preview: HTMLElement | undefined;
}

/** The pending `g` of the gg chord (SPEC item 6). Nothing renders it. */
interface ChordState {
  pending: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
}

/** The store and the plain state next to it, shared by every module. */
interface RangerCore {
  state: Store<RangerState>;
  setState: StoreSetter<RangerState>;
  elements: RangerElements;
  chord: ChordState;
  /** Makes the id of a new tab. */
  nextTabId: () => string;
}

const BROWSE: RangerMode = { kind: "browse" };

/** The column a new stack starts with: root, loading. */
const rootColumn = (): RangerColumn => ({
  // The data source reads null as the root
  // oxlint-disable-next-line unicorn/no-null
  parentId: null,
  items: [],
  loading: true,
  error: null,
});

/**
 * The key of a folder in the focus memory.
 * @param parentId The folder, or null for the root.
 * @returns The key.
 */
const selKey = (parentId: string | null): string => parentId ?? ROOT_KEY;

/**
 * Creates the store of one controller, with one tab at the root.
 * @param initialSortKey The sort key to start with.
 * @returns The store, the elements and the chord state.
 */
function createRangerCore(initialSortKey: SortKey | undefined): RangerCore {
  let count = 0;
  const nextTabId = (): string => {
    count += 1;
    return `tab-${String(count)}`;
  };
  const [state, setState] = createStore<RangerState>({
    sortKey: initialSortKey ?? "name",
    tabs: [
      {
        id: nextTabId(),
        columns: [rootColumn()],
        activeDepth: 0,
        focus: {},
        filter: "",
      },
    ],
    activeTabIndex: 0,
    marked: {},
    cut: {},
    mode: BROWSE,
    filterFocused: false,
    error: undefined,
  });
  return {
    state,
    setState,
    elements: { filter: undefined, preview: undefined },
    chord: { pending: false, timer: undefined },
    nextTabId,
  };
}

/**
 * The active tab of a state or of a draft. The tab list is never empty.
 * @param state The state, or a draft of it.
 * @returns The active tab.
 */
function activeTabOf(state: RangerState): TabData {
  const tab = state.tabs[state.activeTabIndex] ?? state.tabs[0];
  if (tab === undefined) {
    throw new Error("ranger: tab list is empty");
  }
  return tab;
}

/**
 * Remembers the focused item of a folder in the active tab.
 * @param core The controller store.
 * @param parentId The folder.
 * @param id The id to focus in it.
 */
function setSel(core: RangerCore, parentId: string | null, id: string): void {
  core.setState((draft) => {
    activeTabOf(draft).focus[selKey(parentId)] = id;
  });
}

/**
 * Sets the filter of the active tab.
 * @param core The controller store.
 * @param value The new filter.
 */
function setFilter(core: RangerCore, value: string): void {
  core.setState((draft) => {
    activeTabOf(draft).filter = value;
  });
}

/**
 * Enters a mode, replacing the one before it.
 * @param core The controller store.
 * @param mode The mode to enter.
 */
function setMode(core: RangerCore, mode: RangerMode): void {
  core.setState((draft) => {
    draft.mode = mode;
  });
}

/**
 * Returns to browsing, but only from the given mode, so an async action
 * that finishes late cannot close a mode the person has since opened.
 * @param core The controller store.
 * @param kind The mode to leave.
 */
function endMode(core: RangerCore, kind: RangerMode["kind"]): void {
  core.setState((draft) => {
    if (draft.mode.kind === kind) {
      draft.mode = BROWSE;
    }
  });
}

/**
 * Sets or clears the message of a failed change.
 * @param core The controller store.
 * @param message The message, or undefined to clear it.
 */
function setError(core: RangerCore, message: string | undefined): void {
  core.setState((draft) => {
    draft.error = message;
  });
}

/**
 * The focused id that a tab remembers for a folder.
 * @param tab The tab.
 * @param parentId The folder.
 * @returns The remembered id, if any.
 */
const getSel = (tab: TabData, parentId: string | null): string | undefined =>
  tab.focus[selKey(parentId)];

/**
 * Display label for a tab: the name of its active folder, derived from
 * the tab's own stack.
 * @param tab The tab to label.
 * @returns The folder name, or undefined at root; the consumer supplies a
 *   root label.
 */
function tabLabel(tab: TabData): string | undefined {
  const depth = tab.activeDepth;
  const parentId = (tab.columns.at(depth) ?? tab.columns[0])?.parentId ?? null;
  if (parentId === null) {
    return undefined;
  }
  const owner = tab.columns
    .at(depth - 1)
    ?.items.find((it) => it.id === parentId);
  return owner?.name;
}

export {
  activeTabOf,
  BROWSE,
  createRangerCore,
  endMode,
  getSel,
  rootColumn,
  setError,
  setFilter,
  setMode,
  setSel,
  tabLabel,
};
export type {
  ChordState,
  RangerCore,
  RangerElements,
  RangerMode,
  RangerState,
  TabData,
};
