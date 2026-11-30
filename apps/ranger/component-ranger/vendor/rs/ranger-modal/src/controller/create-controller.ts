import type { RangerController } from "./controller-type";
import type { CreateRangerControllerOptions } from "./options";

import { setupAnnouncements } from "./announcements";
import { buildController } from "./facade";
import { createColumnHandlersFactory } from "./handlers";
import { setupKeyboard } from "./keyboard";
import { createKeyboardContext } from "./keyboard-context";
import { resolveKeymap } from "./keymap";
import { startNavigation } from "./navigation";
import { createControllerParts } from "./parts";

/**
 * Creates the headless controller of a ranger modal: the column stack, the
 * tabs, the keyboard handling and the actions, with no markup.
 *
 * Call it inside a reactive owner (a component or a root). It registers a
 * window keydown listener on mount and starts loading the root column at
 * once.
 * @param options The data source, the open state and the host callbacks.
 * @returns The controller.
 */
function createRangerController(
  options: CreateRangerControllerOptions,
): RangerController {
  const parts = createControllerParts(options);
  const { core, store, crud } = parts;
  const columnHandlers = createColumnHandlersFactory({
    core,
    store,
    crud,
    onClose: options.onClose,
    onOpenNote: options.onOpenNote,
  });
  const { keyToAction, resolved } = resolveKeymap(
    options.keymap,
    parts.tabsEnabled,
  );
  /* Late-bound so extension bindings can reach the controller object,
   * which does not exist until this function returns; a key event cannot
   * fire before creation completes synchronously. */
  const controllerRef: { current: RangerController | undefined } = {
    current: undefined,
  };
  const getController = (): RangerController => {
    if (controllerRef.current === undefined) {
      throw new Error("ranger: the controller is not created yet");
    }
    return controllerRef.current;
  };
  setupKeyboard(
    options.open,
    () => options.suppressKeys?.() ?? false,
    createKeyboardContext({ options, parts, keyToAction, getController }),
  );
  const reveal = startNavigation(options, parts);
  setupAnnouncements(parts);

  const controller = buildController({
    options,
    parts,
    reveal,
    keymap: resolved,
    columnHandlers,
  });
  controllerRef.current = controller;
  return controller;
}

export { createRangerController };
