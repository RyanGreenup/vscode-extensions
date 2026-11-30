import type { Announcer } from "../lib/announce";
import type { ColumnStore } from "./columns";
import type { CrudActions } from "./crud-actions";
import type { FocusActions } from "./focus-actions";
import type { CreateRangerControllerOptions } from "./options";
import type { RangerDerived } from "./state";
import type { RangerCore } from "./store";
import type { RangerTabs } from "./tabs";
import type { MutationCapabilities } from "./types";
import type { UtilActions } from "./util-actions";

import { createAnnouncer } from "../lib/announce";
import { createCrudActions } from "./crud-actions";
import { createFocusActions } from "./focus-actions";
import { createDerivedState } from "./state";
import { createRangerCore } from "./store";
import { createTabs } from "./tabs";
import { createUtilActions } from "./util-actions";

/** The modules one controller is assembled from. */
interface ControllerParts {
  can: MutationCapabilities;
  tabsEnabled: boolean;
  announcer: Announcer;
  core: RangerCore;
  tabsState: RangerTabs;
  store: ColumnStore;
  der: RangerDerived;
  focus: FocusActions;
  crud: CrudActions;
  util: UtilActions;
}

/**
 * Creates the modules of one controller, in dependency order: the store,
 * tabs, derived state, then the actions.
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
  const core = createRangerCore(options.initialSortKey);
  const tabsState = createTabs(source, core);
  const { store } = tabsState;
  const der = createDerivedState(
    core.state,
    tabsState.tab,
    tabsState.activeStore,
  );
  const focus = createFocusActions(core, der);
  const crud = createCrudActions({ core, der, store, source, announce });
  const util = createUtilActions({
    core,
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
    core,
    tabsState,
    store,
    der,
    focus,
    crud,
    util,
  };
}

export { createControllerParts };
export type { ControllerParts };
