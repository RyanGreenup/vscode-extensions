// Composition root. The pack's settings and keybindings are declared in
// package.json; this code covers what a manifest cannot: settings that VS Code
// will not take as defaults, the path of the bundled Neovim init file, and the
// Open in Neovide command.

import type { ExtensionContext } from "vscode";

import { setTimeout } from "node:timers/promises";
import { commands, window } from "vscode";

import { openInNeovide } from "./vscode/neovide.js";
import { pointNeovimAtInit, seedUnappliedDefaults } from "./vscode/settings.js";

/** Command IDs, as declared under contributes.commands in package.json. */
const COMMANDS = {
  openInNeovide: "ryans-extensions.openInNeovide",
} as const;

const WRITE_ATTEMPTS = 5;
const WRITE_RETRY_MS = 2000;

const output = window.createOutputChannel("Ryan's Extensions");

/**
 * Start the extension. VS Code calls this once startup has finished.
 *
 * @param context - The extension context, which owns the registrations.
 */
const activate = async (context: ExtensionContext): Promise<void> => {
  context.subscriptions.push(
    output,
    commands.registerCommand(COMMANDS.openInNeovide, openInNeovide),
  );
  // At startup other extensions write settings.json too, and VS Code refuses
  // a write while the file is mid-change. So try a few times.
  for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt += 1) {
    try {
      // oxlint-disable-next-line no-await-in-loop
      const seeded = await seedUnappliedDefaults(context);
      if (seeded.length > 0) {
        output.appendLine(`Wrote to user settings: ${seeded.join(", ")}`);
      }
      // oxlint-disable-next-line no-await-in-loop
      await pointNeovimAtInit(context);
      return;
    } catch (error) {
      output.appendLine(
        `Could not write user settings (attempt ${String(attempt)}): ${String(error)}`,
      );
      // oxlint-disable-next-line no-await-in-loop
      await setTimeout(WRITE_RETRY_MS);
    }
  }
};

/** Stop the extension. The context disposes of everything activate() made. */
const deactivate = (): void => {
  // Nothing to do: see the subscriptions pushed in activate().
};

export { activate, COMMANDS, deactivate };
