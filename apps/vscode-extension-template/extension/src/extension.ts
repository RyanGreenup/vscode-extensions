// Composition root: builds the stateful objects, hands them their VS Code
// adapters, and registers every entry of the command table.

import type { ExtensionContext } from "vscode";

import {
  createPlannedSplitResizer,
  createSplitResizer,
} from "@ryangreenup/vscode-extension-template-lib";
import { commands } from "vscode";

import type { Services } from "./commands.js";

import { commandTable } from "./commands.js";
import { bundledBinaryPath, createRustPlanner } from "./rust/planner.js";
import { workbenchHost } from "./vscode/workbench.js";

/** The part of the extension context that activate() uses. */
export type ActivationContext = Pick<
  ExtensionContext,
  "extensionPath" | "subscriptions"
>;

/**
 * Start the extension. VS Code calls this the first time one of the
 * extension's commands is run.
 *
 * @param context - The extension context, which owns the registrations.
 */
export const activate = (context: ActivationContext): void => {
  const services: Services = {
    resizer: createSplitResizer({ host: workbenchHost }),
    rustResizer: createPlannedSplitResizer({
      host: workbenchHost,
      planner: createRustPlanner(bundledBinaryPath(context.extensionPath)),
    }),
  };
  const registrations = Object.entries(commandTable).map(([id, factory]) =>
    commands.registerCommand(id, factory(services)),
  );

  context.subscriptions.push(...registrations, {
    dispose: () => {
      services.resizer.cancel();
      services.rustResizer.cancel();
    },
  });
};

/** Stop the extension. The context disposes of everything activate() made. */
export const deactivate = (): void => {
  // Nothing to do: see the subscriptions pushed in activate().
};
