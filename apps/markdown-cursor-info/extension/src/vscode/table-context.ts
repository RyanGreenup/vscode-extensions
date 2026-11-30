// The `markdown-cursor-info.inTable` context key, which keeps Tab, S-Tab and
// the table-growing keys to table rows. The plugin asked treesitter on each key
// press; a VS Code keybinding has to know before the key is pressed, so the
// key follows the cursor instead, using only the cursor's line.

import type { Disposable, TextEditor } from "vscode";

import { looksLikeTableRow } from "@ryangreenup/markdown-cursor-info-lib";
import { commands, window } from "vscode";

/** The context key the table keybindings are guarded by. */
const IN_TABLE_CONTEXT = "markdown-cursor-info.inTable";

const isOnTableRow = (editor: Readonly<TextEditor> | undefined): boolean =>
  editor !== undefined &&
  editor.document.languageId === "markdown" &&
  looksLikeTableRow(editor.document.lineAt(editor.selection.active.line).text);

const update = (editor: Readonly<TextEditor> | undefined): void => {
  const set = commands.executeCommand(
    "setContext",
    IN_TABLE_CONTEXT,
    isOnTableRow(editor),
  );
  // oxlint-disable-next-line promise/prefer-await-to-then
  Promise.resolve(set).catch(() => {
    // Only fails while the window is shutting down.
  });
};

/**
 * Keep the context key in step with the cursor.
 *
 * @returns The listeners; dispose of them to stop.
 */
const watchTableContext = (): Disposable[] => {
  update(window.activeTextEditor);
  return [
    window.onDidChangeActiveTextEditor(update),
    window.onDidChangeTextEditorSelection((event) => {
      update(event.textEditor);
    }),
  ];
};

/**
 * What Tab or S-Tab does when it is not stepping between cells: whatever it
 * does in VS Code without this extension.
 *
 * @param direction - 1 for Tab, -1 for S-Tab.
 */
const fallThroughTab = async (direction: -1 | 1): Promise<void> => {
  await commands.executeCommand(direction > 0 ? "tab" : "outdent");
};

export { IN_TABLE_CONTEXT, fallThroughTab, watchTableContext };
