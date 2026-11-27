import { spawn } from "node:child_process";
import { once } from "node:events";
import { dirname } from "node:path";
import { window } from "vscode";

import { neovideArgs } from "../core/neovide.js";

/**
 * Open the active file in Neovide with the cursor where it is in the editor.
 * Neovide runs detached, so it stays open when VS Code closes.
 */
export const openInNeovide = async (): Promise<void> => {
  const editor = window.activeTextEditor;
  if (editor === undefined || editor.document.isUntitled) {
    await window.showErrorMessage("Open in Neovide: save the file first.");
    return;
  }
  const file = editor.document.uri.fsPath;
  const { line, character } = editor.selection.active;
  const child = spawn(
    // neovide comes from PATH on purpose: the codium wrapper in home-manager
    // puts it there.
    // oxlint-disable-next-line sonarjs/no-os-command-from-path
    "neovide",
    neovideArgs(file, { column: character + 1, line: line + 1 }),
    { cwd: dirname(file), detached: true, stdio: "ignore" },
  );
  child.unref();
  try {
    // Rejects with the "error" event, for example when neovide is missing.
    await once(child, "spawn");
  } catch (error) {
    await window.showErrorMessage(`Open in Neovide: ${String(error)}`);
  }
};
