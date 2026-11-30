import type { Accessor, Store } from "solid-js";

import type { Announcer } from "../lib/announce";
import type { ColumnStore } from "./columns";
import type { ResolvedKeymap } from "./keymap";
import type { RevealAction } from "./reveal";
import type { RangerDerived } from "./state";
import type { RangerElements, RangerState, TabData } from "./store";
import type { RangerTabs } from "./tabs";
import type { ColumnHandlers, MutationCapabilities } from "./types";
import type { UtilActions } from "./util-actions";

/** The column stack actions the controller exposes. */
type ControllerStore = Pick<
  ColumnStore,
  "descend" | "ascend" | "activateDepth" | "invalidate" | "invalidateAll"
>;

/** The derived state the controller exposes. */
type ControllerDerived = Pick<
  RangerDerived,
  | "markedIds"
  | "cutIds"
  | "path"
  | "currentFolderId"
  | "activeColumn"
  | "itemsAt"
  | "activeIdAt"
  | "visibleCurrent"
  | "typing"
  | "selectedNode"
  | "parentSorted"
  | "parentActiveId"
  | "previewFolderItems"
>;

/** The utility actions the controller exposes. */
type ControllerUtil = Pick<
  UtilActions,
  | "cycleSortKey"
  | "clearMarks"
  | "requestBulkDelete"
  | "confirmBulkDelete"
  | "cancelBulkDelete"
  | "cut"
  | "clearCut"
  | "paste"
>;

/** The tab actions the controller exposes. */
type ControllerTabs = Pick<
  RangerTabs,
  "newTab" | "closeTab" | "activateTab" | "nextTab" | "prevTab"
>;

/** The headless controller of one ranger modal. */
interface RangerController
  extends
    ControllerStore,
    ControllerDerived,
    ControllerUtil,
    ControllerTabs,
    Announcer {
  /**
   * Every reactive value of the controller. Read it in a tracking scope
   * like any store; change it only through the actions here.
   */
  readonly state: Store<RangerState>;
  /** The active tab: its column stack, focus memory and filter. */
  tab: Accessor<TabData>;
  /** The DOM elements the keys act on. The view sets them. */
  elements: RangerElements;
  setFilter: (value: string) => void;
  setFilterFocused: (focused: boolean) => void;
  reveal: RevealAction;
  focusNext: () => void;
  focusPrev: () => void;
  focusFirst: () => void;
  focusLast: () => void;
  maxVisibleColumns: () => number;
  can: MutationCapabilities;
  tabsEnabled: boolean;
  keymap: ResolvedKeymap["resolved"];
  onBackdropMouseDown: (ev: MouseEvent) => void;
  columnHandlers: (depth: number) => ColumnHandlers;
}

export type {
  ControllerDerived,
  ControllerStore,
  ControllerTabs,
  ControllerUtil,
  RangerController,
};
