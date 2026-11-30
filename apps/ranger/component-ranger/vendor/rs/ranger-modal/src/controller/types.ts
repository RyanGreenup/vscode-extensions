import type { VaultNode } from "../types";
import type { RangerController } from "./controller-type";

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
