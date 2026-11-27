// The one place that lists every command the extension exposes.
// To add a command: add its id to CommandId, add an entry to commandTable,
// and declare the same id under contributes.commands in package.json. A unit
// test fails when the table and the manifest differ.

import type { SplitResizer } from "@ryangreenup/vscode-extension-template-lib";

import {
  showErrorMessage,
  showHelloMessage,
  showNoSplitMessage,
  splitEditorRight,
} from "./vscode/workbench.js";

// The optional argument lets a keybinding pass a fixed ratio through "args".
const resizeWith =
  (resizer: SplitResizer): CommandHandler =>
  async (ratio) => {
    const result = await resizer.resize(
      typeof ratio === "number" ? ratio : undefined,
    );
    if (result === "no-split") {
      await showNoSplitMessage();
    }
  };

/** The stateful objects that command handlers may use. Built in activate(). */
export interface Services {
  /** Resizes with the TypeScript logic of the library. */
  resizer: SplitResizer;
  /** Resizes with frames planned by the Rust binary. */
  rustResizer: SplitResizer;
}

export type CommandId =
  | "vscode-extension-template.createSplit"
  | "vscode-extension-template.helloWorld"
  | "vscode-extension-template.resizeSplit"
  | "vscode-extension-template.resizeSplit-rs";

/** The function VS Code calls when a command runs. */
export type CommandHandler = (...args: readonly unknown[]) => unknown;

/** Receives the services and returns the handler for one command. */
export type CommandFactory = (services: Services) => CommandHandler;

/** Every command of the extension, keyed by the id that VS Code knows it by. */
export const commandTable: Readonly<Record<CommandId, CommandFactory>> = {
  "vscode-extension-template.createSplit": () => splitEditorRight,

  "vscode-extension-template.helloWorld": () => showHelloMessage,

  "vscode-extension-template.resizeSplit": ({ resizer }) => resizeWith(resizer),

  // The same command, with the frames planned by the Rust binary. Running a
  // process can fail (a missing binary, say), so the error is shown.
  "vscode-extension-template.resizeSplit-rs":
    ({ rustResizer }) =>
    async (ratio) => {
      try {
        await resizeWith(rustResizer)(ratio);
      } catch (error: unknown) {
        const reason = error instanceof Error ? error.message : String(error);
        await showErrorMessage(`The Rust resize planner failed: ${reason}`);
      }
    },
};
