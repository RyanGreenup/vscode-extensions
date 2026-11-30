// Composition root: builds the stateful objects, hands them their VS Code
// adapters, and registers every entry of the command table.

import type { ExtensionContext } from "vscode";

import {
  createCursorInspector,
  createOrgMode,
} from "@ryangreenup/markdown-cursor-info-lib";
import { commands } from "vscode";

import type { Services } from "./commands.js";

import { commandTable } from "./commands.js";
import { createWorkbenchOrgHost } from "./vscode/org-host.js";
import { createRegionEditor } from "./vscode/region-editor.js";
import { watchTableContext } from "./vscode/table-context.js";
import { workbenchCursor } from "./vscode/workbench.js";

/** The part of the extension context that activate() uses. */
export type ActivationContext = Pick<ExtensionContext, "subscriptions">;

/**
 * Start the extension. VS Code calls this when a markdown file opens or one
 * of the extension's commands runs.
 *
 * @param context - The extension context, which owns the registrations.
 */
export const activate = (context: ActivationContext): void => {
  const regions = createRegionEditor();
  const services: Services = {
    inspector: createCursorInspector(workbenchCursor),
    org: createOrgMode({ host: createWorkbenchOrgHost(regions) }),
    regions,
  };
  const registrations = Object.entries(commandTable).map(([id, factory]) =>
    commands.registerCommand(id, factory(services)),
  );

  context.subscriptions.push(regions, ...watchTableContext(), ...registrations);
};

/** Stop the extension. The context disposes of everything activate() made. */
export const deactivate = (): void => {
  // Nothing to do: see the subscriptions pushed in activate().
};
