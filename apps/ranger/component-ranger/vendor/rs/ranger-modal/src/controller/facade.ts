import type {
  ControllerDerived,
  ControllerSignals,
  ControllerTabs,
  ControllerUtil,
  RangerController,
} from "./controller-type";
import type { CreateRangerControllerOptions } from "./options";
import type { ControllerParts } from "./parts";

import { DEFAULT_MAX_VISIBLE_COLUMNS } from "./constants";

/** What the controller object is assembled from. */
interface FacadeInput {
  options: CreateRangerControllerOptions;
  parts: ControllerParts;
  reveal: RangerController["reveal"];
  keymap: RangerController["keymap"];
  columnHandlers: RangerController["columnHandlers"];
}

const signalMembers = (sig: ControllerParts["sig"]): ControllerSignals => ({
  filter: sig.filter,
  setFilter: sig.setFilter,
  setFilterFocused: sig.setFilterFocused,
  sortKey: sig.sortKey,
  marked: sig.marked,
  renameId: sig.renameId,
  confirmDeleteId: sig.confirmDeleteId,
  creating: sig.creating,
  filterRef: sig.filterRef,
  previewRef: sig.previewRef,
  cutIds: sig.cutIds,
  bulkConfirming: sig.bulkConfirming,
  mutationError: sig.mutationError,
  createInvalid: sig.createInvalid,
});

const derivedMembers = (der: ControllerParts["der"]): ControllerDerived => ({
  path: der.path,
  currentFolderId: der.currentFolderId,
  activeColumn: der.activeColumn,
  itemsAt: der.itemsAt,
  activeIdAt: der.activeIdAt,
  visibleCurrent: der.visibleCurrent,
  typing: der.typing,
  selectedNode: der.selectedNode,
  parentSorted: der.parentSorted,
  parentActiveId: der.parentActiveId,
  previewFolderItems: der.previewFolderItems,
});

const utilMembers = (util: ControllerParts["util"]): ControllerUtil => ({
  cycleSortKey: util.cycleSortKey,
  clearMarks: util.clearMarks,
  requestBulkDelete: util.requestBulkDelete,
  confirmBulkDelete: util.confirmBulkDelete,
  cancelBulkDelete: util.cancelBulkDelete,
  cut: util.cut,
  clearCut: util.clearCut,
  paste: util.paste,
});

const tabMembers = (
  tabsState: ControllerParts["tabsState"],
): ControllerTabs => ({
  tabs: tabsState.tabs,
  activeTabIndex: tabsState.activeTabIndex,
  newTab: tabsState.newTab,
  closeTab: tabsState.closeTab,
  activateTab: tabsState.activateTab,
  nextTab: tabsState.nextTab,
  prevTab: tabsState.prevTab,
});

/* The column cap: the configured number or accessor, truncated to an
 * integer of at least 1, else the default. */
const createMaxVisibleColumns =
  (options: CreateRangerControllerOptions) => (): number => {
    const configured =
      typeof options.maxVisibleColumns === "function"
        ? options.maxVisibleColumns()
        : options.maxVisibleColumns;
    if (configured === undefined || !Number.isFinite(configured)) {
      return DEFAULT_MAX_VISIBLE_COLUMNS;
    }
    return Math.max(1, Math.trunc(configured));
  };

/**
 * Assembles the public controller object from the modules.
 * @param input The options and modules of the controller, plus the reveal
 *   action, the resolved keymap and the column handler factory.
 * @returns The controller.
 */
function buildController(input: FacadeInput): RangerController {
  const { options, parts } = input;
  const { store, focus, announcer } = parts;
  return {
    ...signalMembers(parts.sig),
    /* Getter: the facade resolves the ACTIVE tab's column stack per
     * access; a plain property would freeze tab 0's store proxy. */
    get columns() {
      return store.columns;
    },
    activeDepth: store.activeDepth,
    descend: store.descend,
    ascend: store.ascend,
    reveal: input.reveal,
    activateDepth: store.activateDepth,
    invalidate: store.invalidate,
    invalidateAll: store.invalidateAll,
    focusNext: focus.focusNext,
    focusPrev: focus.focusPrev,
    focusFirst: focus.focusFirst,
    focusLast: focus.focusLast,
    ...derivedMembers(parts.der),
    maxVisibleColumns: createMaxVisibleColumns(options),
    can: parts.can,
    ...utilMembers(parts.util),
    ...tabMembers(parts.tabsState),
    tabsEnabled: parts.tabsEnabled,
    /* Live region (SPEC item 28): the shell mounts Region; announce is
     * exposed for consumers and tests. */
    announce: announcer.announce,
    Region: announcer.Region,
    /* Resolved keymap (SPEC item 24): footer hints render from this so
     * overrides show through (SPEC item 25). */
    keymap: input.keymap,
    onBackdropMouseDown: (ev: MouseEvent): void => {
      if (ev.target === ev.currentTarget) {
        options.onClose();
      }
    },
    columnHandlers: input.columnHandlers,
  };
}

export { buildController };
