import type { Accessor } from "solid-js";

import type { RangerDataSource } from "../data-source";
import type { SortKey, VaultNote } from "../types";
import type { RangerKeymap } from "./keymap";
import type { ExtraBinding } from "./types";

/*
 * The optional fields below keep `| undefined` on purpose. This package
 * compiles with `exactOptionalPropertyTypes`, and a host passes its own
 * optional props straight through (`keymap: props.keymap`), so an explicit
 * `undefined` has to stay legal. Dropping either half changes the exported
 * type.
 */
/* oxlint-disable sonarjs/no-redundant-optional -- public contract accepts both a missing key and an explicit undefined */
/** Options of `createRangerController`. */
interface CreateRangerControllerOptions {
  open: Accessor<boolean>;
  onClose: () => void;
  /* When true, the entire keyboard listener is a no-op, including Escape.
   * For a host embedding a sibling overlay (e.g. a command palette) that
   * should have full claim on the keyboard while it is open. */
  suppressKeys?: Accessor<boolean> | undefined;
  dataSource: RangerDataSource;
  /* Folder to open with as the active column; resolved through the data
   * source's getPathTo, so deep ids work (SPEC item 10). */
  initialFolderId?: string | undefined;
  /* Deep-link target: a non-null id triggers reveal(id); consumers reset
   * it to null from onRevealHandled (SPEC item 10). */
  revealId?: Accessor<string | null> | undefined;
  onRevealHandled?: (() => void) | undefined;
  /* A number preserves the original public API; an accessor allows hosts to
   * update the column cap without recreating the controller. */
  maxVisibleColumns?: number | Accessor<number> | undefined;
  /* Seed for the sort key signal (SPEC item 14). */
  initialSortKey?: SortKey | undefined;
  /* Persistence hook: fires with the new key on every cycle. */
  onSortKeyChange?: ((key: SortKey) => void) | undefined;
  onOpenNote?: ((note: VaultNote) => void) | undefined;
  /* Tabs (SPEC item 21). Default true; false disables the tab keys and
   * the tab bar, not the controller tab API. */
  tabs?: boolean | undefined;
  /* Per-controller keymap overrides (SPEC item 24): a string rebinds a
   * builtin action, null disables it. */
  keymap?: RangerKeymap | undefined;
  /* Consumer extension bindings, run after built-ins (SPEC item 24). */
  extraBindings?: ExtraBinding[] | undefined;
}
/* oxlint-enable sonarjs/no-redundant-optional */

export type { CreateRangerControllerOptions };
