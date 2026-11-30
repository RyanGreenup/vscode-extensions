// Everything that calls the VS Code API lives here. It holds no logic beyond
// translating between that API and the ports the library expects.

import type { TabHost } from "@ryangreenup/maximized-tab-lib";
import type { Tab } from "vscode";

import { commands, TabInputText, ViewColumn, window, workspace } from "vscode";

const findTab = (id: string): Tab | undefined =>
  window.tabGroups.all
    .flatMap((group) => group.tabs)
    .find(
      (tab) =>
        tab.input instanceof TabInputText && tab.input.uri.toString() === id,
    );

/**
 * The tab host backed by the running VS Code window. A tab is identified by
 * the URI of its document.
 */
export const workbenchTabs: TabHost = {
  closeTab: (id) => {
    const tab = findTab(id);

    // A dirty untitled tab asks to save first; close() is false on cancel.
    return tab === undefined
      ? Promise.resolve(true)
      : window.tabGroups.close(tab);
  },
  isTabOpen: (id) => findTab(id) !== undefined,
  openMaximizedTab: async () => {
    // A new group holds only the new tab, so maximizing the group shows that
    // tab alone. Closing the tab later removes the group, which also ends the
    // maximized state and brings the old layout back.
    await commands.executeCommand("workbench.action.newGroupRight");
    const document = await workspace.openTextDocument({ content: "" });
    await window.showTextDocument(document, {
      preview: false,
      viewColumn: ViewColumn.Active,
    });
    await commands.executeCommand("workbench.action.toggleMaximizeEditorGroup");

    return document.uri.toString();
  },
};
