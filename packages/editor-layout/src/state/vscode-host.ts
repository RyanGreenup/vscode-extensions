// A LayoutHost backed by the running VS Code window. It takes the `vscode`
// module structurally, so this package never imports it and its tests need
// no extension host.

import type { EditorLayout } from "../core/layout.js";
import type { LayoutHost } from "./layout-focuser.js";

/** The parts of the `vscode` module that the layout host uses. */
export interface VsCodeLayoutApi {
  readonly commands: {
    readonly executeCommand: <T>(
      command: string,
      ...rest: unknown[]
    ) => PromiseLike<T>;
  };
  readonly window: {
    readonly tabGroups: { readonly all: readonly unknown[] };
  };
}

/**
 * Build a LayoutHost on the editor layout commands of VS Code.
 *
 * @param api - The `vscode` module, or anything shaped like it.
 * @param animationDurationMs - Read before every transition, so a setting
 * change applies to the next one.
 * @returns The host.
 */
export const vsCodeLayoutHost = (
  api: VsCodeLayoutApi,
  animationDurationMs: () => number,
): LayoutHost => ({
  animationDurationMs,
  getLayout: () =>
    api.commands.executeCommand<EditorLayout>("vscode.getEditorLayout"),
  groupCount: () => api.window.tabGroups.all.length,
  setLayout: async (layout) => {
    await api.commands.executeCommand<unknown>(
      "vscode.setEditorLayout",
      layout,
    );
  },
});
