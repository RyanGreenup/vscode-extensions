// The one place that lists every command the extension exposes.
// To add a command: add its id to CommandId, add an entry to commandTable,
// and declare the same id under contributes.commands in package.json. A unit
// test fails when the table and the manifest differ.

import type { TabToggle } from "@ryangreenup/maximized-tab-lib";

/** The stateful objects that command handlers may use. Built in activate(). */
export interface Services {
  tabToggle: TabToggle;
}

export type CommandId = "maximized-tab.toggle";

/** The function VS Code calls when a command runs. */
export type CommandHandler = (...args: readonly unknown[]) => unknown;

/** Receives the services and returns the handler for one command. */
export type CommandFactory = (services: Services) => CommandHandler;

/** Every command of the extension, keyed by the id that VS Code knows it by. */
export const commandTable: Readonly<Record<CommandId, CommandFactory>> = {
  // State 0 opens a new maximized tab; state 1 closes it again.
  "maximized-tab.toggle":
    ({ tabToggle }) =>
    async () => {
      await tabToggle.toggle();
    },
};
