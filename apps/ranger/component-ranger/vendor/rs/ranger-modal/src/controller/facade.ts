import type { RangerDataSource } from "../data-source";
import type { RangerController } from "./controller-type";
import type { CreateRangerControllerOptions } from "./options";
import type { ControllerParts } from "./parts";

import { DEFAULT_MAX_VISIBLE_COLUMNS } from "./constants";
import { createColumnHandlersFactory } from "./handlers";
import { setFilter } from "./store";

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

/* The data source's reader, called on the source so a class keeps `this`. */
const bindReadFile = (
  source: RangerDataSource,
): RangerController["readFile"] => {
  if (source.readFile === undefined) {
    return undefined;
  }
  return async (id) => source.readFile?.(id);
};

/**
 * Assembles the public controller object from the modules. The derived
 * state and the focus, utility and tab actions are public as they are, so
 * they are spread in; `RangerController` is derived from the same types.
 * @param parts The modules of the controller.
 * @param reveal The reveal action.
 * @returns The controller.
 */
function buildController(
  parts: ControllerParts,
  reveal: RangerController["reveal"],
): RangerController {
  const { options, core, store } = parts;
  const close = (): void => {
    options.onClose();
  };
  return {
    ...parts.der,
    ...parts.focus,
    ...parts.util,
    ...parts.tabs,
    /* Live region (SPEC item 28): the shell mounts Region; announce is
     * exposed for consumers and tests. */
    ...parts.announcer,
    state: core.state,
    elements: core.elements,
    setFilter: (value: string): void => {
      setFilter(core, value);
    },
    setFilterFocused: (focused: boolean): void => {
      core.setState((draft) => {
        draft.filterFocused = focused;
      });
    },
    descend: store.descend,
    ascend: store.ascend,
    reveal,
    activateDepth: store.activateDepth,
    invalidate: store.invalidate,
    invalidateAll: store.invalidateAll,
    maxVisibleColumns: createMaxVisibleColumns(options),
    can: parts.can,
    readFile: bindReadFile(parts.source),
    tabsEnabled: parts.tabsEnabled,
    /* Resolved keymap (SPEC item 24): footer hints render from this so
     * overrides show through (SPEC item 25). */
    keymap: parts.keymap.resolved,
    close,
    onBackdropMouseDown: (ev: MouseEvent): void => {
      if (ev.target === ev.currentTarget) {
        close();
      }
    },
    columnHandlers: createColumnHandlersFactory(parts),
  };
}

export { buildController };
