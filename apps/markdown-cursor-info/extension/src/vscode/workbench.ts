// Everything that calls the VS Code API lives here. It holds no logic beyond
// translating between that API and the ports the library expects.

import type { CursorHost } from "@ryangreenup/markdown-cursor-info-lib";

import { window } from "vscode";

/** The cursor host backed by the running VS Code window. */
export const workbenchCursor: CursorHost = {
  // VS Code counts lines and characters from 0; the library counts from 1,
  // as the status bar does.
  currentCursor: () => {
    const editor = window.activeTextEditor;
    return editor === undefined
      ? undefined
      : {
          cursor: {
            column: editor.selection.active.character + 1,
            line: editor.selection.active.line + 1,
          },
          isMarkdown: editor.document.languageId === "markdown",
          text: editor.document.getText(),
        };
  },
  // The promise settles only when the user closes the notification, so the
  // command does not wait for it.
  showInformation: (message) => {
    // oxlint-disable-next-line promise/prefer-await-to-then
    Promise.resolve(window.showInformationMessage(message)).catch(() => {
      // A notification that cannot be shown has nobody to tell.
    });
  },
};
