import type { Accessor } from "solid-js";

import { createEffect, createMemo } from "solid-js";

import type { VaultFolder, VaultNode } from "../types";
import type { ColumnStore, RangerColumn } from "./columns";
import type { RangerState, TabData } from "./store";

import { isFolder, sortNodes } from "../types";
import { PATH_DEPTH_MIN } from "./constants";
import { getSel } from "./store";

/* Root placeholder while a reveal rebuilds the column stack. */
const EMPTY_ROOT_COLUMN: RangerColumn = {
  parentId: null,
  items: [],
  loading: true,
  error: null,
};

/** State derived from the store. */
interface RangerDerived {
  /** The ids of the marked items, in the order they were marked. */
  markedIds: Accessor<string[]>;
  /** The ids that wait for a paste. */
  cutIds: Accessor<string[]>;
  activeColumn: Accessor<RangerColumn>;
  currentFolderId: () => string | null;
  path: Accessor<VaultFolder[]>;
  itemsAt: (depth: number) => VaultNode[];
  visibleCurrent: Accessor<VaultNode[]>;
  parentOf: (id: string) => string | null | undefined;
  typing: Accessor<boolean>;
  selectedNode: Accessor<VaultNode | undefined>;
  activeIdAt: (depth: number) => string | undefined;
  parentSorted: Accessor<VaultNode[]>;
  parentActiveId: Accessor<string | undefined>;
  previewFolderItems: Accessor<VaultNode[] | undefined>;
}

type ColumnDerived = Pick<
  RangerDerived,
  | "markedIds"
  | "cutIds"
  | "activeColumn"
  | "currentFolderId"
  | "path"
  | "itemsAt"
  | "visibleCurrent"
  | "parentOf"
  | "typing"
>;

type SelectionDerived = Omit<RangerDerived, keyof ColumnDerived>;

/** What the derivations read. */
interface DerivedSource {
  state: RangerState;
  /** The active tab. */
  tab: () => TabData;
}

/**
 * Derivations that depend on the column stack alone: the active column, the
 * breadcrumb trail and the visible items.
 * @param src The store and the active tab.
 * @returns The column derivations.
 */
function createColumnDerived({ state, tab }: DerivedSource): ColumnDerived {
  const markedIds = createMemo(() => Object.keys(state.marked));
  const cutIds = createMemo(() => Object.keys(state.cut));
  const activeColumn = createMemo((): RangerColumn => {
    const { columns, activeDepth } = tab();
    return columns[activeDepth] ?? columns[0] ?? EMPTY_ROOT_COLUMN;
  });
  const currentFolderId = (): string | null => activeColumn().parentId;

  /* Breadcrumb trail derived from the stack (not a tree walk): for each
   * descended depth, the item in the previous column whose id is the next
   * column's parentId. The synthetic root crumb is composed by the shell
   * component (reworked in plan 02). */
  const path = createMemo((): VaultFolder[] => {
    const segments: VaultFolder[] = [];
    const { columns, activeDepth } = tab();
    for (let depth = PATH_DEPTH_MIN; depth <= activeDepth; depth += 1) {
      const parentId = columns.at(depth)?.parentId;
      const item = columns
        .at(depth - PATH_DEPTH_MIN)
        ?.items.find((it) => it.id === parentId);
      if (item !== undefined && isFolder(item)) {
        segments.push(item);
      }
    }
    return segments;
  });

  /* Sorted (and, for the active column, filtered) items at a depth. */
  const itemsAt = (depth: number): VaultNode[] => {
    const current = tab();
    const col = current.columns.at(depth);
    if (col === undefined) {
      return [];
    }
    let { items } = col;
    if (depth === current.activeDepth) {
      const query = current.filter.toLowerCase();
      if (query !== "") {
        items = items.filter((ch) => ch.name.toLowerCase().includes(query));
      }
    }
    return sortNodes(items, state.sortKey);
  };

  const visibleCurrent = createMemo(() => itemsAt(tab().activeDepth));

  /* Parent folder of an item currently held anywhere in the stack; used
   * by mutations to invalidate the right folders (cut/paste, bulk delete
   * of marks that live outside the active column). */
  const parentOf = (id: string): string | null | undefined => {
    const col = tab().columns.find((cl) => cl.items.some((it) => it.id === id));
    if (col === undefined) {
      return undefined;
    }
    return col.parentId;
  };

  /* True while any text input owns the keyboard (SPEC item 23): single
   * key bindings are inert so printable keys type normally. */
  const typing = createMemo(
    () =>
      state.filterFocused ||
      state.mode.kind === "rename" ||
      state.mode.kind === "create",
  );

  return {
    markedIds,
    cutIds,
    activeColumn,
    currentFolderId,
    path,
    itemsAt,
    visibleCurrent,
    parentOf,
    typing,
  };
}

/**
 * Derivations that follow the focused row: the focused node, the focused id
 * of every rendered depth, the parent pane and the folder preview.
 * @param src The store and the active tab.
 * @param col The column derivations these build on.
 * @returns The selection derivations.
 */
function createSelectionDerived(
  { state, tab }: DerivedSource,
  col: ColumnDerived,
): SelectionDerived {
  const { activeColumn, itemsAt, visibleCurrent } = col;

  const selectedNode = createMemo((): VaultNode | undefined => {
    const id = getSel(tab(), activeColumn().parentId);
    const exact = visibleCurrent().find((ch) => ch.id === id);
    if (exact !== undefined) {
      return exact;
    }
    return visibleCurrent().at(0);
  });

  /* Focused row id for any rendered depth: the active column follows the
   * live selection; other columns show their focus memory, falling back
   * to the folder the next column descended into (lineage highlight). */
  const activeIdAt = (depth: number): string | undefined => {
    const current = tab();
    if (depth === current.activeDepth) {
      return selectedNode()?.id;
    }
    const column = current.columns.at(depth);
    if (column === undefined) {
      return undefined;
    }
    return (
      getSel(current, column.parentId) ??
      current.columns.at(depth + PATH_DEPTH_MIN)?.parentId ??
      undefined
    );
  };

  /* v1-compat derivations for the parent pane. */
  const parentSorted = createMemo((): VaultNode[] => {
    const depth = tab().activeDepth;
    if (depth === 0) {
      return [];
    }
    return itemsAt(depth - PATH_DEPTH_MIN);
  });
  const parentActiveId = createMemo((): string | undefined => {
    const depth = tab().activeDepth;
    if (depth === 0) {
      return undefined;
    }
    return activeIdAt(depth - PATH_DEPTH_MIN);
  });

  /* Folder preview needs a fetch in v2: the focused folder's children are
   * prefetched into the next depth slot (which doubles as the descend
   * cache) and surface here once loaded. */
  const previewFolderItems = createMemo((): VaultNode[] | undefined => {
    const node = selectedNode();
    if (node === undefined || !isFolder(node)) {
      return undefined;
    }
    const current = tab();
    const next = current.columns.at(current.activeDepth + PATH_DEPTH_MIN);
    if (
      next === undefined ||
      next.parentId !== node.id ||
      next.loading ||
      next.error !== null
    ) {
      return undefined;
    }
    return sortNodes(next.items, state.sortKey);
  });

  return {
    selectedNode,
    activeIdAt,
    parentSorted,
    parentActiveId,
    previewFolderItems,
  };
}

/**
 * Creates the state derived from the store, and starts the effect that
 * prefetches the children of the focused folder.
 * @param state The controller store.
 * @param tab The active tab.
 * @param activeStore The column stack of the active tab itself. The effect
 *   reads it where it tracks, then loads through it: the tab facade
 *   resolves the active tab on each call, which is a reactive read.
 * @returns The derived state.
 */
function createDerivedState(
  state: RangerState,
  tab: () => TabData,
  activeStore: Accessor<ColumnStore>,
): RangerDerived {
  const src: DerivedSource = { state, tab };
  const col = createColumnDerived(src);
  const selection = createSelectionDerived(src, col);

  /* The per-column filter-clear effect lives per tab in tabs.ts (SPEC
   * items 13 and 21): scoped there, a tab switch cannot fire it. */

  createEffect(
    /* The folder to prefetch and the depth it loads into, or null. The
     * columns are not read here: `prefetch` skips a folder that is already
     * in its slot, and it writes the slot only when the fetch lands, so the
     * effect never feeds on its own write. */
    () => {
      const node = selection.selectedNode();
      if (node === undefined || !isFolder(node)) {
        return null;
      }
      return {
        depth: tab().activeDepth + PATH_DEPTH_MIN,
        folderId: node.id,
        target: activeStore(),
      };
    },
    (next) => {
      if (next !== null) {
        next.target.prefetch(next.depth, next.folderId);
      }
    },
  );

  return { ...col, ...selection };
}

export { createDerivedState };
export type { RangerDerived };
