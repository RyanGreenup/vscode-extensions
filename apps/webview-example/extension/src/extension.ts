// Composition root: builds the counter view, registers it with VS Code, and
// registers every entry of the command table.

import type { ExtensionContext } from "vscode";

import { commands, window } from "vscode";

import type { Services } from "./commands.js";

import { commandTable } from "./commands.js";
import { createCounterView, VIEW_ID } from "./vscode/counter-view.js";

/** The part of the extension context that activate() uses. */
export type ActivationContext = Pick<
  ExtensionContext,
  "extensionUri" | "subscriptions"
>;

/**
 * Start the extension. VS Code calls this the first time the view is shown or
 * one of the extension's commands is run.
 *
 * @param context - The extension context, which owns the registrations.
 */
export const activate = (context: ActivationContext): void => {
  const services: Services = {
    counterView: createCounterView(context.extensionUri),
  };
  const registrations = Object.entries(commandTable).map(([id, factory]) =>
    commands.registerCommand(id, factory(services)),
  );

  context.subscriptions.push(
    // Keep the page running while the view is hidden: the state survives and
    // showing the view again needs no reload.
    window.registerWebviewViewProvider(VIEW_ID, services.counterView, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    ...registrations,
    services.counterView,
  );
};

/** Stop the extension. The context disposes of everything activate() made. */
export const deactivate = (): void => {
  // Nothing to do: see the subscriptions pushed in activate().
};
