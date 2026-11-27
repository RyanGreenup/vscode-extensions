// Everything that calls the VS Code API lives here. It holds no logic beyond
// translating between that API and the ports the library expects.

import type {
  EditorHost,
  EditorLayout,
} from "@ryangreenup/vscode-extension-template-lib";

import { commands, window, workspace } from "vscode";

const CONFIG_SECTION = "vscode-extension-template";
const DEFAULT_RESIZE_DURATION_MS = 200;

/** The editor host backed by the running VS Code window. */
export const workbenchHost: EditorHost = {
  activeGroupIndex: () =>
    window.tabGroups.all.indexOf(window.tabGroups.activeTabGroup),
  animationDurationMs: () => {
    // `auto` follows the OS setting, which the extension host cannot read, so
    // only `on` is honoured.
    const reduceMotion = workspace
      .getConfiguration("workbench")
      .get<string>("reduceMotion");

    return reduceMotion === "on"
      ? 0
      : workspace
          .getConfiguration(CONFIG_SECTION)
          .get("resizeAnimationDuration", DEFAULT_RESIZE_DURATION_MS);
  },
  getLayout: () =>
    commands.executeCommand<EditorLayout>("vscode.getEditorLayout"),
  groupCount: () => window.tabGroups.all.length,
  setLayout: (layout) =>
    commands.executeCommand<undefined>("vscode.setEditorLayout", layout),
};

/**
 * Split the active editor to the right and focus the new group.
 *
 * @returns A promise that settles once VS Code has made the split.
 */
export const splitEditorRight = (): PromiseLike<void> =>
  commands.executeCommand<undefined>("workbench.action.splitEditorRight");

/**
 * Show the greeting of the hello-world command.
 *
 * @returns A promise that settles once the notification has closed.
 */
export const showHelloMessage = async (): Promise<void> => {
  await window.showInformationMessage(
    "Hello World from VSCode Extension Template!",
  );
};

/**
 * Show an error notification.
 *
 * @param message - The text to show.
 * @returns A promise that settles once the notification has closed.
 */
export const showErrorMessage = async (message: string): Promise<void> => {
  await window.showErrorMessage(message);
};

/**
 * Tell the user that there is no split for the resize command to act on.
 *
 * @returns A promise that settles once the notification has closed.
 */
export const showNoSplitMessage = async (): Promise<void> => {
  await window.showInformationMessage(
    'There is no split to resize. Run "Create Split" first.',
  );
};
