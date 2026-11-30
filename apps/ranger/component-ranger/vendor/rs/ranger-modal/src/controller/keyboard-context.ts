import type { RangerController } from "./controller-type";
import type { CreateRangerControllerOptions } from "./options";
import type { ControllerParts } from "./parts";
import type { KeyboardContext } from "./types";

import { detach } from "./helpers";

/** What the keyboard context is built from. */
interface KeyboardContextInput {
  options: CreateRangerControllerOptions;
  parts: ControllerParts;
  keyToAction: KeyboardContext["keyToAction"];
  getController: () => RangerController;
}

/**
 * Builds the context the key handlers work on.
 * @param input The options and modules of the controller, the key lookup
 *   and the late-bound controller getter.
 * @returns The keyboard context.
 */
function createKeyboardContext(input: KeyboardContextInput): KeyboardContext {
  const { options, parts } = input;
  const { core, crud, util, tabsState } = parts;
  const confirmDelete = (): void => {
    const { mode } = core.state;
    if (mode.kind === "confirmDelete") {
      detach(crud.deleteNodes([mode.id]));
    }
  };
  return {
    core,
    tab: tabsState.tab,
    der: parts.der,
    store: parts.store,
    focus: parts.focus,
    can: parts.can,
    keyToAction: input.keyToAction,
    extraBindings: options.extraBindings ?? [],
    getController: input.getController,
    tabs: parts.tabsEnabled
      ? {
          newTab: tabsState.newTab,
          closeTab: tabsState.closeTab,
          nextTab: tabsState.nextTab,
          prevTab: tabsState.prevTab,
        }
      : undefined,
    onClose: options.onClose,
    onOpenNote: options.onOpenNote,
    confirmDelete,
    confirmBulkDelete: util.confirmBulkDelete,
    cut: util.cut,
    paste: util.paste,
    cycleSortKey: util.cycleSortKey,
  };
}

export { createKeyboardContext };
