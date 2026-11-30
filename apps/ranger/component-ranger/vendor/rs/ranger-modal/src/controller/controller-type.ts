import type { Store } from "solid-js";

import type { Announcer } from "../lib/announce";
import type { ColumnStore } from "./columns";
import type { FocusActions } from "./focus-actions";
import type { ResolvedKeymap } from "./keymap";
import type { RevealAction } from "./reveal";
import type { RangerDerived } from "./state";
import type { RangerElements, RangerState } from "./store";
import type { TabActions } from "./tabs";
import type { ColumnHandlers, MutationCapabilities } from "./types";
import type { UtilActions } from "./util-actions";

/**
 * The column stack actions the controller exposes. The rest of the column
 * store is fetch bookkeeping, so this one stays a list.
 */
type ControllerStore = Pick<
  ColumnStore,
  "descend" | "ascend" | "activateDepth" | "invalidate" | "invalidateAll"
>;

/**
 * The headless controller of one ranger modal: the derived state and the
 * focus, utility and tab actions as their modules define them, plus the
 * members below.
 */
interface RangerController
  extends
    ControllerStore,
    RangerDerived,
    FocusActions,
    UtilActions,
    TabActions,
    Announcer {
  /**
   * Every reactive value of the controller. Read it in a tracking scope
   * like any store; change it only through the actions here.
   */
  readonly state: Store<RangerState>;
  /** The DOM elements the keys act on. The view sets them. */
  elements: RangerElements;
  setFilter: (value: string) => void;
  setFilterFocused: (focused: boolean) => void;
  reveal: RevealAction;
  maxVisibleColumns: () => number;
  can: MutationCapabilities;
  /** Reads the text of a note, when the data source can. */
  readFile: ((id: string) => Promise<string | undefined>) | undefined;
  tabsEnabled: boolean;
  keymap: ResolvedKeymap["resolved"];
  /** Asks the host to close the modal (the `onClose` option). */
  close: () => void;
  onBackdropMouseDown: (ev: MouseEvent) => void;
  columnHandlers: (depth: number) => ColumnHandlers;
}

export type { RangerController };
