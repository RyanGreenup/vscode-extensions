import { createEffect, onSettled } from "solid-js";

import type { CreateRangerControllerOptions } from "./options";
import type { ControllerParts } from "./parts";
import type { RevealAction } from "./reveal";

import { detach } from "./helpers";
import { createRevealAction } from "./reveal";

/**
 * Creates the reveal action and starts the first loads.
 *
 * Initial load: the root column always fetches; a deep initialFolderId
 * is a reveal that enters the folder (reveal reuses the already-loading
 * root column, so this stays a single root fetch). While mounted, a
 * non-null `revealId` reveals that node (SPEC item 10).
 * @param options The options of the controller.
 * @param parts The modules of the controller.
 * @returns The reveal action.
 */
function startNavigation(
  options: CreateRangerControllerOptions,
  parts: Pick<ControllerParts, "core" | "store" | "announcer">,
): RevealAction {
  const { core, store } = parts;
  const reveal = createRevealAction({
    source: options.dataSource,
    store,
    core,
    announce: parts.announcer.announce,
  });
  /* The load writes the store, which the scope that creates the controller
   * must not do: it starts once that scope has settled. The root column is
   * created in its loading state, so nothing shows in between. */
  onSettled(() => {
    detach(store.loadDepth(0, null));
  });
  if (options.initialFolderId !== undefined) {
    detach(reveal(options.initialFolderId, { enter: true }));
  }

  const revealThenReport = async (id: string): Promise<void> => {
    await reveal(id);
    options.onRevealHandled?.();
  };

  /* Deep-link while mounted (SPEC item 10). */
  createEffect(
    () => {
      const id = options.revealId?.();
      if (id === null || id === undefined || !options.open()) {
        return null;
      }
      return id;
    },
    (id) => {
      if (id !== null) {
        detach(revealThenReport(id));
      }
    },
  );

  return reveal;
}

export { startNavigation };
