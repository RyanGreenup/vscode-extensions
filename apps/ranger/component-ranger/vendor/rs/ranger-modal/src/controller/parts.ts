import type { RangerDataSource } from "../data-source";
import type { Announcer } from "../lib/announce";
import type { ColumnStore } from "./columns";
import type { CrudActions } from "./crud-actions";
import type { FocusActions } from "./focus-actions";
import type { ResolvedKeymap } from "./keymap";
import type { CreateRangerControllerOptions } from "./options";
import type { RangerDerived } from "./state";
import type { RangerCore } from "./store";
import type { TabActions } from "./tabs";
import type { MutationCapabilities } from "./types";
import type { UtilActions } from "./util-actions";

import { createAnnouncer } from "../lib/announce";
import { createCrudActions } from "./crud-actions";
import { createFocusActions } from "./focus-actions";
import { resolveKeymap } from "./keymap";
import { createDerivedState } from "./state";
import { createRangerCore } from "./store";
import { createTabs } from "./tabs";
import { createUtilActions } from "./util-actions";

/**
 * The modules one controller is assembled from. Every module takes this
 * object, or a `Pick` of it that names what the module uses.
 */
interface ControllerParts {
  /** The options the controller was made with, host callbacks included. */
  options: CreateRangerControllerOptions;
  source: RangerDataSource;
  can: MutationCapabilities;
  tabsEnabled: boolean;
  /** The resolved keymap and the key to action lookup (SPEC item 24). */
  keymap: ResolvedKeymap;
  announcer: Announcer;
  core: RangerCore;
  /** The active tab and the tab actions. */
  tabs: TabActions;
  /** Acts on the active tab's column stack; invalidation fans out. */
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
  const core = createRangerCore(options.initialSortKey);
  const { actions: tabs, store, activeStore } = createTabs(source, core);
  const der = createDerivedState(core.state, tabs.tab, activeStore);
  const base = {
    options,
    source,
    can,
    tabsEnabled,
    keymap: resolveKeymap(options.keymap, tabsEnabled),
    announcer: createAnnouncer(),
    core,
    tabs,
    store,
    der,
    focus: createFocusActions(core, der),
  };
  const crud = createCrudActions(base);
  return { ...base, crud, util: createUtilActions({ ...base, crud }) };
}

export { createControllerParts };
export type { ControllerParts };
