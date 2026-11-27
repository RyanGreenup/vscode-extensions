// Composition root: builds the counter dialog, registers it with VS Code, and
// registers every entry of the command table.

import type { ExtensionContext } from "vscode";

import { commands, window } from "vscode";

import type { Services } from "./commands.js";

import { commandTable } from "./commands.js";
import { createCounterDialog, VIEW_TYPE } from "./vscode/counter-dialog.js";
import { createWorkbenchFocuser } from "./vscode/layout.js";

/** The part of the extension context that activate() uses. */
export type ActivationContext = Pick<
  ExtensionContext,
  "extensionUri" | "subscriptions"
>;

/**
 * Start the extension. VS Code calls this the first time one of the
 * extension's commands is run, or to restore the panel after a reload.
 *
 * @param context - The extension context, which owns the registrations.
 */
export const activate = (context: ActivationContext): void => {
  const services: Services = {
    counterDialog: createCounterDialog({
      extensionUri: context.extensionUri,
      focuser: createWorkbenchFocuser(),
    }),
  };
  const registrations = Object.entries(commandTable).map(([id, factory]) =>
    commands.registerCommand(id, factory(services)),
  );

  context.subscriptions.push(
    // Without this, the panel is gone after a window reload. The page's
    // setState survives the reload either way.
    window.registerWebviewPanelSerializer(VIEW_TYPE, {
      deserializeWebviewPanel: async (panel) => {
        services.counterDialog.restore(panel);
        await Promise.resolve();
      },
    }),
    ...registrations,
    services.counterDialog,
  );
};

/** Stop the extension. The context disposes of everything activate() made. */
export const deactivate = (): void => {
  // Nothing to do: see the subscriptions pushed in activate().
};
