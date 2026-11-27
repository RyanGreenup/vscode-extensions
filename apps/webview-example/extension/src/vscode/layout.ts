// The layout focuser for this window, with its timing from the settings.

import type { LayoutFocuser } from "@ryangreenup/editor-layout";

import {
  createLayoutFocuser,
  vsCodeLayoutHost,
} from "@ryangreenup/editor-layout";
import { commands, window, workspace } from "vscode";

const CONFIG_SECTION = "webview-example";
const DEFAULT_DURATION_MS = 200;

const animationDurationMs = (): number => {
  // `auto` follows the OS setting, which the extension host cannot read, so
  // only `on` is honoured.
  const reduceMotion = workspace
    .getConfiguration("workbench")
    .get<string>("reduceMotion");

  return reduceMotion === "on"
    ? 0
    : workspace
        .getConfiguration(CONFIG_SECTION)
        .get("animationDuration", DEFAULT_DURATION_MS);
};

/**
 * Build the focuser that grows an editor group of this window.
 *
 * @returns The focuser.
 */
export const createWorkbenchFocuser = (): LayoutFocuser =>
  createLayoutFocuser({
    host: vsCodeLayoutHost({ commands, window }, animationDurationMs),
  });
