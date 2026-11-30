import type { RangerController } from "./controller-type";
import type { CreateRangerControllerOptions } from "./options";

import { setupAnnouncements } from "./announcements";
import { buildController } from "./facade";
import { setupKeyboard } from "./keyboard";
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
  const reveal = startNavigation(parts);
  setupAnnouncements(parts);
  const controller = buildController(parts, reveal);
  /* Last, so the extension bindings get the finished controller. The
   * listener itself is added on mount. */
  setupKeyboard(parts, controller);
  return controller;
}

export { createRangerController };
