// The one place that lists every command the extension exposes.
// To add a command: add its id to CommandId, add an entry to commandTable,
// and declare the same id under contributes.commands in package.json. A unit
// test fails when the table and the manifest differ.

import type { SplitResizer } from "@ryangreenup/vscode-extension-template-lib";

import {
  showHelloMessage,
  showNoSplitMessage,
  splitEditorRight,
} from "./vscode/workbench.js";

/** The stateful objects that command handlers may use. Built in activate(). */
export interface Services {
  resizer: SplitResizer;
}

export type CommandId =
  | "vscode-extension-template.createSplit"
  | "vscode-extension-template.helloWorld"
  | "vscode-extension-template.resizeSplit";

/** The function VS Code calls when a command runs. */
export type CommandHandler = (...args: readonly unknown[]) => unknown;

/** Receives the services and returns the handler for one command. */
export type CommandFactory = (services: Services) => CommandHandler;

/** Every command of the extension, keyed by the id that VS Code knows it by. */
export const commandTable: Readonly<Record<CommandId, CommandFactory>> = {
  "vscode-extension-template.createSplit": () => splitEditorRight,

  "vscode-extension-template.helloWorld": () => showHelloMessage,

  // The optional argument lets a keybinding pass a fixed ratio through "args".
  "vscode-extension-template.resizeSplit":
    ({ resizer }) =>
    async (ratio) => {
      const result = await resizer.resize(
        typeof ratio === "number" ? ratio : undefined,
      );
      if (result === "no-split") {
        await showNoSplitMessage();
      }
    },
};
