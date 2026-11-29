import type { Announcer } from "../lib/announce";
import type { ColumnStore } from "./columns";
import type { ResolvedKeymap } from "./keymap";
import type { RevealAction } from "./reveal";
import type { RangerSignals } from "./signals";
import type { RangerDerived } from "./state";
import type { RangerTabs } from "./tabs";
import type { ColumnHandlers, MutationCapabilities } from "./types";
import type { UtilActions } from "./util-actions";

/** The signals the controller exposes. */
type ControllerSignals = Pick<
  RangerSignals,
  | "filter"
  | "setFilter"
  | "setFilterFocused"
  | "sortKey"
  | "marked"
  | "renameId"
  | "confirmDeleteId"
  | "creating"
  | "filterRef"
  | "previewRef"
  | "cutIds"
  | "bulkConfirming"
  | "mutationError"
  | "createInvalid"
>;

/** The column stack actions the controller exposes. */
type ControllerStore = Pick<
  ColumnStore,
  | "activeDepth"
  | "descend"
  | "ascend"
  | "activateDepth"
  | "invalidate"
  | "invalidateAll"
>;

/** The derived state the controller exposes. */
type ControllerDerived = Pick<
  RangerDerived,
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

/** The tab state and actions the controller exposes. */
type ControllerTabs = Pick<
  RangerTabs,
  | "tabs"
  | "activeTabIndex"
  | "newTab"
  | "closeTab"
  | "activateTab"
  | "nextTab"
  | "prevTab"
>;

/** The headless controller of one ranger modal. */
interface RangerController
  extends
    ControllerSignals,
    ControllerStore,
    ControllerDerived,
    ControllerUtil,
    ControllerTabs,
    Announcer {
  readonly columns: ColumnStore["columns"];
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
  ControllerSignals,
  ControllerStore,
  ControllerTabs,
  ControllerUtil,
  RangerController,
};
