import type { Announcer } from "../lib/announce";
import type { ColumnStore } from "./columns";
import type { CrudActions } from "./crud-actions";
import type { FocusActions } from "./focus-actions";
import type { CreateRangerControllerOptions } from "./options";
import type { RangerSignals } from "./signals";
import type { RangerDerived } from "./state";
import type { RangerTabs } from "./tabs";
import type { MutationCapabilities } from "./types";
import type { UtilActions } from "./util-actions";

import { createAnnouncer } from "../lib/announce";
import { createCrudActions } from "./crud-actions";
import { createFocusActions } from "./focus-actions";
import { createSignals } from "./signals";
import { createDerivedState } from "./state";
import { createTabs } from "./tabs";
import { createUtilActions } from "./util-actions";

/** The modules one controller is assembled from. */
interface ControllerParts {
  can: MutationCapabilities;
  tabsEnabled: boolean;
  announcer: Announcer;
  tabsState: RangerTabs;
  sig: RangerSignals;
  store: ColumnStore;
  der: RangerDerived;
  focus: FocusActions;
  crud: CrudActions;
  util: UtilActions;
}

/**
 * Creates the modules of one controller, in dependency order: tabs, signals,
 * derived state, then the actions.
 * @param options The options of the controller.
 * @returns The modules.
 */
function createControllerParts(
  options: CreateRangerControllerOptions,
): ControllerParts {
  const source = options.dataSource;
  /* Feature detection (SPEC A.0.1): absent source method = inert key and
   * hidden affordance. */
  const can: MutationCapabilities = {
    rename: source.rename !== undefined,
    remove: source.remove !== undefined,
    move: source.move !== undefined,
    createNote: source.createNote !== undefined,
    createFolder: source.createFolder !== undefined,
  };
  const tabsEnabled = options.tabs !== false;
  const announcer = createAnnouncer();
  const { announce } = announcer;
  const tabsState = createTabs(source);
  const sig = createSignals({
    initialSortKey: options.initialSortKey,
    tabs: tabsState,
  });
  const { store } = tabsState;
  const der = createDerivedState(sig, store, () => tabsState.activeTab().store);
  const focus = createFocusActions(sig, der);
  const crud = createCrudActions({ sig, der, store, source, announce });
  const util = createUtilActions({
    sig,
    der,
    store,
    source,
    crud,
    can,
    announce,
    onSortKeyChange: options.onSortKeyChange,
  });
  return {
    can,
    tabsEnabled,
    announcer,
    tabsState,
    sig,
    store,
    der,
    focus,
    crud,
    util,
  };
}

export { createControllerParts };
export type { ControllerParts };
