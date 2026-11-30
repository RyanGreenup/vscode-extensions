// Composition root: builds the file browser dialog and registers every entry
// of the command table.

import type { ExtensionContext } from "vscode";

import { commands } from "vscode";

import type { Services } from "./commands.js";

import { commandTable } from "./commands.js";
import { createFileBrowser } from "./core/file-browser.js";
import { createFileFinder } from "./core/file-finder.js";
import { createFilePreview } from "./core/file-preview.js";
import { createRangerDialog } from "./vscode/ranger-dialog.js";
import { createWorkspaceFiles } from "./vscode/workspace-files.js";

/** The part of the extension context that activate() uses. */
export type ActivationContext = Pick<
  ExtensionContext,
  "extensionUri" | "subscriptions"
>;

/**
 * Start the extension. VS Code calls this the first time one of the
 * extension's commands is run.
 *
 * @param context - The extension context, which owns the registrations.
 */
export const activate = (context: ActivationContext): void => {
  const port = createWorkspaceFiles();
  const services: Services = {
    rangerDialog: createRangerDialog({
      extensionUri: context.extensionUri,
      files: {
        ...createFileBrowser(port),
        ...createFileFinder(port),
        ...createFilePreview(port),
      },
    }),
  };
  const registrations = Object.entries(commandTable).map(([id, factory]) =>
    commands.registerCommand(id, factory(services)),
  );

  // No panel serializer: after a window reload the browser is simply gone,
  // and the next toggle opens a fresh one.
  context.subscriptions.push(...registrations, services.rangerDialog);
};

/** Stop the extension. The context disposes of everything activate() made. */
export const deactivate = (): void => {
  // Nothing to do: see the subscriptions pushed in activate().
};
