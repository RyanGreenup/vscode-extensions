import type { Accessor, Setter } from "solid-js";

import { createSignal } from "solid-js";

import type { CreatingState, SortKey } from "../types";
import type { TabState } from "./tab-state";

/* Marks are GLOBAL across tabs by design (SPEC item 21): mark in one
 * tab, bulk-act from another. Per-folder focus memory (SPEC item 8)
 * became per-tab state and lives in tabs.ts. */
interface SelectionSignals {
  marked: Accessor<Set<string>>;
  setMarked: Setter<Set<string>>;
}

function createSelectionSignals(): SelectionSignals {
  const [marked, setMarked] = createSignal(new Set<string>());

  return { marked, setMarked };
}

interface UiSignals {
  filterFocused: Accessor<boolean>;
  setFilterFocused: Setter<boolean>;
  renameId: Accessor<string | undefined>;
  setRenameId: Setter<string | undefined>;
  confirmDeleteId: Accessor<string | undefined>;
  setConfirmDeleteId: Setter<string | undefined>;
  creating: Accessor<CreatingState | undefined>;
  setCreating: Setter<CreatingState | undefined>;
  sortKey: Accessor<SortKey>;
  setSortKey: Setter<SortKey>;
  filterRef: { current: HTMLInputElement | undefined };
  previewRef: { current: HTMLElement | undefined };
}

function createUiSignals(options: SignalOptions): UiSignals {
  const [filterFocused, setFilterFocused] = createSignal(false);
  const [renameId, setRenameId] = createSignal<string | undefined>();
  const [confirmDeleteId, setConfirmDeleteId] = createSignal<
    string | undefined
  >();
  const [creating, setCreating] = createSignal<CreatingState | undefined>();
  /* The sort key is a user preference, not a location: shared by tabs. */
  const [sortKey, setSortKey] = createSignal<SortKey>(
    options.initialSortKey ?? "name",
  );
  const filterRef = { current: undefined as HTMLInputElement | undefined };
  /* Scrollable preview element, for the Ctrl+d / Ctrl+u / PageDown /
   * PageUp half-page scroll keys (SPEC item 11). */
  const previewRef = { current: undefined as HTMLElement | undefined };

  return {
    filterFocused,
    setFilterFocused,
    renameId,
    setRenameId,
    confirmDeleteId,
    setConfirmDeleteId,
    creating,
    setCreating,
    sortKey,
    setSortKey,
    filterRef,
    previewRef,
  };
}

interface MutationSignals {
  cutIds: Accessor<Set<string>>;
  setCutIds: Setter<Set<string>>;
  cutParents: Map<string, string | null>;
  bulkConfirming: Accessor<boolean>;
  setBulkConfirming: Setter<boolean>;
  mutationError: Accessor<string | undefined>;
  setMutationError: Setter<string | undefined>;
  createInvalid: Accessor<boolean>;
  setCreateInvalid: Setter<boolean>;
}

/* Mutation UI state (plan 03): cut/paste, bulk-delete confirm, transient
 * error surface (plan 05 replaces it with the announce utility), and the
 * empty-create invalid marker. `cutParents` records each cut id's parent
 * folder at cut time so paste can invalidate the source folders; it is a
 * plain map cleared together with `cutIds`. Cut state is global across
 * tabs (SPEC item 21): cut in one tab, paste in another. */
function createMutationSignals(): MutationSignals {
  const [cutIds, setCutIds] = createSignal(new Set<string>());
  const cutParents = new Map<string, string | null>();
  const [bulkConfirming, setBulkConfirming] = createSignal(false);
  const [mutationError, setMutationError] = createSignal<string | undefined>();
  const [createInvalid, setCreateInvalid] = createSignal(false);

  return {
    cutIds,
    setCutIds,
    cutParents,
    bulkConfirming,
    setBulkConfirming,
    mutationError,
    setMutationError,
    createInvalid,
    setCreateInvalid,
  };
}

interface KeyChordSignals {
  pendingG: Accessor<boolean>;
  setPendingG: Setter<boolean>;
  gTimerRef: { current: NodeJS.Timeout | undefined };
}

/* Pending `g` state for the gg chord (SPEC item 6). The timer handle
 * lives in a ref so the keyboard layer can cancel it. */
function createKeyChordSignals(): KeyChordSignals {
  const [pendingG, setPendingG] = createSignal(false);
  const gTimerRef: KeyChordSignals["gTimerRef"] = { current: undefined };

  return { pendingG, setPendingG, gTimerRef };
}

/* Per-tab state reaches the signal bundle as delegators that resolve the
 * active tab on every access (see tabs.ts); downstream consumers keep
 * reading `sig.filter()` / `sig.getSel(...)` unchanged. */
type TabDelegators = Pick<
  TabState,
  "selByFolder" | "getSel" | "setSel" | "filter" | "setFilter"
>;

/** What the signal bundle is built from. */
interface SignalOptions {
  initialSortKey: SortKey | undefined;
  tabs: TabDelegators;
}

/**
 * Creates the signal bundle of one controller: the global signals (marks,
 * modal UI state, cut state, key chord state) plus the per-tab delegators.
 * @param options The initial sort key and the per-tab delegators.
 * @returns The signal bundle.
 */
function createSignals(options: SignalOptions): RangerSignals {
  const { selByFolder, getSel, setSel, filter, setFilter } = options.tabs;
  return {
    ...createSelectionSignals(),
    ...createUiSignals(options),
    ...createMutationSignals(),
    ...createKeyChordSignals(),
    selByFolder,
    getSel,
    setSel,
    filter,
    setFilter,
  };
}

/** Every signal and ref the controller modules share. */
type RangerSignals = SelectionSignals &
  UiSignals &
  MutationSignals &
  KeyChordSignals &
  TabDelegators;

export { createSignals };
export type { RangerSignals, SignalOptions };
