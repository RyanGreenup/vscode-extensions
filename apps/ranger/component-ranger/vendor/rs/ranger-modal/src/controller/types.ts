import type { VaultNode, VaultNote } from "../types";
import type { ColumnStore } from "./columns";
import type { RangerController } from "./controller-type";
import type { FocusActions } from "./focus-actions";
import type { BuiltinAction } from "./keymap";
import type { RangerDerived } from "./state";
import type { RangerCore, TabData } from "./store";

export interface ColumnHandlers {
  onActivate: (id: string) => void;
  onContextOpen: (id: string) => void;
  onHover: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onCreateCommit: (name: string) => void;
  onCreateCancel: () => void;
}

/* Feature detection (SPEC A.0.1): each flag mirrors the presence of the
 * matching optional data source method. Absent method means the key and
 * the affordance are inert, never a runtime error. */
export interface MutationCapabilities {
  rename: boolean;
  remove: boolean;
  move: boolean;
  createNote: boolean;
  createFolder: boolean;
}

/* Tab actions on the keyboard context (SPEC item 21); absent until the
 * tabs module is wired in, which keeps the tab keys inert. */
export interface TabActions {
  newTab: () => void;
  closeTab: (index?: number) => boolean;
  nextTab: () => void;
  prevTab: () => void;
}

/* Context passed to an extension binding's run callback (SPEC item 24). */
export interface RangerKeyContext {
  focused: VaultNode | undefined;
  activeFolderId: string | null;
  controller: RangerController;
}

/* A consumer-registered key binding (SPEC item 24). `run` returning true
 * consumes the event (preventDefault); `when` defaults to 'notTyping' so
 * printable keys still type inside inputs unless the binding opts in. */
export interface ExtraBinding {
  key: string;
  when?: "always" | "notTyping";
  /*
   * `boolean | void` is the public contract: a binding that consumes nothing
   * may return nothing at all.
   */
  // oxlint-disable-next-line typescript/no-invalid-void-type -- see the comment above; narrowing it changes the exported type
  run: (ctx: RangerKeyContext) => boolean | void;
}

export interface KeyboardContext {
  core: RangerCore;
  /** The active tab. */
  tab: () => TabData;
  der: RangerDerived;
  store: ColumnStore;
  focus: FocusActions;
  can: MutationCapabilities;
  /* Runtime lookup built from the resolved keymap (SPEC item 24). */
  keyToAction: ReadonlyMap<string, BuiltinAction>;
  /* Consumer extension bindings, run after built-ins (SPEC item 24). */
  extraBindings: ExtraBinding[];
  /* Late-bound: the controller object, available after creation. */
  getController: () => RangerController;
  tabs: TabActions | undefined;
  onClose: () => void;
  onOpenNote: ((note: VaultNote) => void) | undefined;
  /* Enter while a delete confirmation is pending commits the delete. */
  confirmDelete: () => void;
  /* Enter while the bulk bar is armed commits the bulk delete. */
  confirmBulkDelete: () => void;
  /* `x` / `p` cut and paste (SPEC item 20). */
  cut: () => void;
  paste: () => Promise<void>;
  /* `s` cycles the sort key (SPEC item 14). */
  cycleSortKey: () => void;
}
