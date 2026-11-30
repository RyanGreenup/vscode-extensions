// A use case. It reaches the editor only through the CursorHost port, so it
// never imports `vscode`; the extension supplies an adapter.

import type { MarkdownElement, SourcePoint } from "../core/elements.js";

import { describeElements, elementsAt } from "../core/elements.js";

/** The document the user is editing, and where their cursor is in it. */
export interface CursorSnapshot {
  /** The cursor, with line and column counted from 1. */
  readonly cursor: SourcePoint;
  /** Whether the document is markdown. */
  readonly isMarkdown: boolean;
  readonly text: string;
}

/** What the inspector needs from the editor. An adapter implements it. */
export interface CursorHost {
  /** The focused document and cursor, or undefined when nothing is open. */
  readonly currentCursor: () => CursorSnapshot | undefined;
  /**
   * Show an information notification to the user. It returns at once: it
   * does not wait for the user to close the notification.
   */
  readonly showInformation: (message: string) => void;
}

/** The outcome of one inspection. */
export interface Inspection {
  /** The elements at the cursor, outermost first. */
  readonly elements: readonly MarkdownElement[];
  /** The text that was shown. */
  readonly message: string;
}

/** Reports the markdown elements under the cursor. */
export interface CursorInspector {
  /**
   * Describe the elements at the cursor in a notification.
   *
   * @returns What was found and shown.
   */
  readonly inspect: () => Inspection;
}

/** Shown when there is no markdown document to inspect. */
export const NOT_MARKDOWN_MESSAGE =
  "Open a markdown file to see the element under the cursor.";

/**
 * Create an inspector bound to one editor.
 *
 * @param host - The editor to read the cursor from and notify through.
 * @returns The inspector.
 */
export const createCursorInspector = (
  host: Readonly<CursorHost>,
): CursorInspector => ({
  inspect: () => {
    const snapshot = host.currentCursor();
    const elements =
      snapshot?.isMarkdown === true
        ? elementsAt(snapshot.text, snapshot.cursor)
        : [];
    const message =
      snapshot?.isMarkdown === true
        ? describeElements(elements, snapshot.cursor)
        : NOT_MARKDOWN_MESSAGE;
    host.showInformation(message);
    return { elements, message };
  },
});
