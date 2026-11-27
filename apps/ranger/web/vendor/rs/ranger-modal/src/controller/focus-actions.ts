import type { RangerSignals } from "./signals";
import type { RangerDerived } from "./state";

import { DIRECTION_UP, PATH_DEPTH_MIN } from "./constants";

/** Vertical focus movement in the active column. */
interface FocusActions {
  focusNext: () => void;
  focusPrev: () => void;
  focusFirst: () => void;
  focusLast: () => void;
}

/**
 * Vertical focus movement in the active column (SPEC item 3): clamped at
 * both ends, no wrap; a movement in an empty column is a no-op.
 * @param sig The controller signals; focus is written to the focus memory.
 * @param der The derived state; the visible items and the focused node.
 * @returns The four focus actions.
 */
function createFocusActions(
  sig: RangerSignals,
  der: RangerDerived,
): FocusActions {
  const focusIndex = (idx: number): void => {
    const item = der.visibleCurrent().at(idx);
    if (item === undefined) {
      return;
    }
    sig.setSel(der.activeColumn().parentId, item.id);
  };

  const moveFocus = (dir: number): void => {
    const sel = der.selectedNode();
    if (sel === undefined) {
      return;
    }
    const items = der.visibleCurrent();
    const idx = items.findIndex((ch) => ch.id === sel.id);
    const last = items.length - PATH_DEPTH_MIN;
    focusIndex(Math.max(0, Math.min(last, idx + dir)));
  };

  return {
    focusNext: (): void => {
      moveFocus(PATH_DEPTH_MIN);
    },
    focusPrev: (): void => {
      moveFocus(DIRECTION_UP);
    },
    focusFirst: (): void => {
      focusIndex(0);
    },
    focusLast: (): void => {
      focusIndex(der.visibleCurrent().length - PATH_DEPTH_MIN);
    },
  };
}

export { createFocusActions };
export type { FocusActions };
