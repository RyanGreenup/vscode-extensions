// The port the org-mode commands reach the editor through. In the neovim
// plugin this was the LSP connection plus the Lua client; here an adapter in
// the extension implements it with the VS Code API.

import type { Interpreter } from "../core/org/code-execution.js";
import type { Position, TextEdit } from "../core/org/text-edit.js";

/** A non-empty selection, 0-based, the end exclusive. */
interface OrgSelection {
  end: Position;
  start: Position;
}

/** The document in the active editor, as the commands see it. */
interface OrgDocument {
  /** The cursor, 0-based. */
  cursor: Position;
  /** An identifier the host can find the document by again, such as its URI. */
  id: string;
  isMarkdown: boolean;
  /** The document's path with `/` separators, for naming a region's tab. */
  path: string;
  /** The selection, or undefined when nothing is selected. */
  selection: OrgSelection | undefined;
  text: string;
}

/** How a run's output is written back: see OUTPUT_FORMATTERS. */
type OutputMode = "combined" | "separate" | "stdout";

/** The settings the neovim plugin took in its setup table. */
interface OrgSettings {
  /** Callout types offered when inserting an admonition, in menu order. */
  admonitionTypes: readonly string[];
  /** Milliseconds a code block may run before it is killed. */
  executeTimeoutMs: number;
  /** Hex characters of a footnote's content hash used as its key. */
  footnoteKeyLength: number;
  /** Per-language overrides of how a code block is run. */
  interpreters: Readonly<Record<string, Interpreter>>;
  /** Refuse a promote that would take a list item out of its list. */
  keepWithinList: boolean;
  /** Write new links as references with a definition below the block. */
  linkReference: boolean;
  outputMode: OutputMode;
}

const DEFAULT_ORG_SETTINGS: Readonly<OrgSettings> = {
  admonitionTypes: ["NOTE", "TIP", "IMPORTANT", "WARNING", "CAUTION"],
  executeTimeoutMs: 10_000,
  footnoteKeyLength: 7,
  interpreters: {},
  keepWithinList: true,
  linkReference: true,
  outputMode: "stdout",
};

/** What the region editor needs to open a tab and write it back. */
interface RegionRequest {
  /** Where the cursor was in the source, to put it back on close. */
  cursor: Position;
  /** The tab's path; its extension decides the language mode. */
  path: string;
  /**
   * Write the tab's text back into the source document.
   *
   * @returns False when the write was refused; the host keeps the tab open.
   */
  save: (text: string) => Promise<boolean>;
  /** The source document's id. */
  sourceId: string;
  /** The region's text, dedented and unquoted. */
  text: string;
}

/** Where to put the cursor after an edit, and whether typing starts there. */
interface CursorPlacement {
  position: Position;
  /**
   * The key was pressed in a modal editor's normal mode, and the edit wrote
   * something to type into, so the editor should enter insert mode. Off for
   * a non-modal editor, which is always inserting.
   */
  startInsert: boolean;
}

/** What the org-mode commands need from the editor. */
interface OrgHost {
  /** The document in the active editor, if any. */
  activeDocument: () => OrgDocument | undefined;
  /**
   * Apply edits to a document as one undo step.
   *
   * @returns False when the editor refused them.
   */
  applyEdits: (id: string, edits: readonly TextEdit[]) => PromiseLike<boolean>;
  /** Ask for a line of text; undefined when the prompt was dismissed. */
  ask: (prompt: string, value: string) => PromiseLike<string | undefined>;
  /** The current text of a document, if it is still open. */
  documentText: (id: string) => string | undefined;
  /** Open a region in its own maximized tab; see RegionRequest. */
  openRegion: (request: RegionRequest) => PromiseLike<void>;
  /** Pick one of several items; undefined when the picker was dismissed. */
  pick: (
    prompt: string,
    items: readonly string[],
  ) => PromiseLike<string | undefined>;
  /** Move the cursor in a document, if it is still the active one. */
  placeCursor: (id: string, placement: Readonly<CursorPlacement>) => void;
  settings: () => OrgSettings;
  /** Tell the user why nothing happened. Must not wait for dismissal. */
  warn: (message: string) => void;
}

/** Per-call facts about how a command was invoked. */
interface Invocation {
  /** True when the key was pressed in a modal editor's normal mode. */
  modal?: boolean | undefined;
}

export { DEFAULT_ORG_SETTINGS };
export type {
  CursorPlacement,
  Invocation,
  OrgDocument,
  OrgHost,
  OrgSelection,
  OrgSettings,
  OutputMode,
  RegionRequest,
};
