import type { Accessor } from "solid-js";

import { createEffect, createMemo, createRoot, createSignal } from "solid-js";

import type { RangerDataSource } from "../data-source";
import type { ColumnStore, RangerColumn } from "./columns";

import { createColumnStore } from "./columns";
import { ROOT_KEY } from "./constants";
import { detach } from "./helpers";

/** The state one tab owns. */
interface TabState {
  store: ColumnStore;
  /* Per-folder focus memory (SPEC item 8), scoped to this tab. */
  selByFolder: Accessor<Record<string, string>>;
  getSel: (parentId: string | null) => string | undefined;
  setSel: (parentId: string | null, id: string) => void;
  /* Per-column filter (SPEC item 13), scoped to this tab. */
  filter: Accessor<string>;
  setFilter: (value: string) => void;
  dispose: () => void;
}

/** The location a new tab is cloned from. */
interface TabSeed {
  columns: RangerColumn[];
  activeDepth: number;
  selByFolder: Record<string, string>;
}

const selKey = (parentId: string | null): string => parentId ?? ROOT_KEY;

/**
 * Each tab lives in its own root: `newTab` runs from an event handler
 * with no reactive owner, so the tab's signals and its filter-clear
 * effect are created under an explicit disposer that `closeTab` (or the
 * controller teardown) calls.
 * @param source The data source the tab's columns load from.
 * @param seed The location to clone. Without a seed the tab opens at root.
 * @returns The state of the new tab.
 */
function createTabState(source: RangerDataSource, seed?: TabSeed): TabState {
  const tab = createRoot((dispose): TabState => {
    const store = createColumnStore(
      source,
      seed === undefined
        ? undefined
        : { columns: seed.columns, activeDepth: seed.activeDepth },
    );
    const [selByFolder, setSelByFolder] = createSignal<Record<string, string>>(
      seed?.selByFolder ?? {},
    );
    const getSel = (parentId: string | null): string | undefined =>
      selByFolder()[selKey(parentId)];
    const setSel = (parentId: string | null, id: string): void => {
      setSelByFolder((st) => ({ ...st, [selKey(parentId)]: id }));
    };
    const [filter, setFilter] = createSignal("");

    /* The filter is per active column (SPEC item 13): clear it whenever
     * THIS tab's active folder changes. Scoping the effect to the tab's
     * own stack means a tab switch cannot fire it (per-tab filters
     * survive switching away and back). Deferred so mounting keeps any
     * value a consumer seeded before first render. */
    /* A memo, so the effect runs when the folder is another one, and not
     * when the same folder is read again (a refetch replaces its column). */
    const activeFolderId = createMemo(
      () =>
        (store.columns[store.activeDepth()] ?? store.columns[0])?.parentId ??
        null,
    );
    createEffect(
      activeFolderId,
      () => {
        setFilter("");
      },
      { defer: true },
    );

    return {
      store,
      selByFolder,
      getSel,
      setSel,
      filter,
      setFilter: (value: string): void => {
        setFilter(value);
      },
      dispose,
    };
  });

  /* A seeded column captured mid-fetch would resolve only into the
   * store it was cloned from; reload any unfinished slot here. This runs
   * after the root is made: a load writes the store, which the scope that
   * creates the tab must not do. */
  if (seed !== undefined) {
    for (const [depth, col] of seed.columns.entries()) {
      if (col.loading || col.error !== null) {
        detach(tab.store.loadDepth(depth, col.parentId));
      }
    }
  }
  return tab;
}

/**
 * Display label for a tab: the name of its active folder, derived from
 * the tab's own stack.
 * @param tab The tab to label.
 * @returns The folder name, or undefined at root; the consumer supplies a
 *   root label.
 */
function tabLabel(tab: TabState): string | undefined {
  const depth = tab.store.activeDepth();
  const parentId =
    (tab.store.columns.at(depth) ?? tab.store.columns[0])?.parentId ?? null;
  if (parentId === null) {
    return undefined;
  }
  const owner = tab.store.columns
    .at(depth - 1)
    ?.items.find((it) => it.id === parentId);
  return owner?.name;
}

export { createTabState, tabLabel };
export type { TabSeed, TabState };
