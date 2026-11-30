import { beforeEach, describe, expect, it, vi } from "vitest";

import { workbenchTabs } from "../src/vscode/workbench.js";
// The same module that the `vscode` alias resolves to, with its fake types.
import {
  commands,
  TabInputText,
  window,
  workspace,
} from "./fixtures/vscode.js";

vi.setConfig({ testTimeout: 5000 });

const ID = "untitled:Untitled-1";
const document = { uri: { toString: () => ID } };
const tab = { input: new TabInputText({ toString: () => ID }) };

describe("workbenchTabs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.tabGroups.all = [];
  });

  it("opens an empty tab in a new group and maximizes that group", async () => {
    vi.mocked(workspace.openTextDocument).mockResolvedValue(document);

    await expect(workbenchTabs.openMaximizedTab()).resolves.toBe(ID);

    expect(vi.mocked(commands.executeCommand).mock.calls).toStrictEqual([
      ["workbench.action.newGroupRight"],
      ["workbench.action.toggleMaximizeEditorGroup"],
    ]);
    expect(window.showTextDocument).toHaveBeenCalledWith(
      document,
      expect.objectContaining({ preview: false }),
    );
  });

  it("finds a tab by the URI of its document", () => {
    expect(workbenchTabs.isTabOpen(ID)).toBe(false);

    window.tabGroups.all = [{ tabs: [{ input: undefined }, tab] }];

    expect(workbenchTabs.isTabOpen(ID)).toBe(true);
  });

  it("closes the tab, and reports a cancelled close", async () => {
    window.tabGroups.all = [{ tabs: [tab] }];
    vi.mocked(window.tabGroups.close).mockResolvedValue(false);

    await expect(workbenchTabs.closeTab(ID)).resolves.toBe(false);
    expect(window.tabGroups.close).toHaveBeenCalledWith(tab);
  });

  it("treats a tab that is already gone as closed", async () => {
    await expect(workbenchTabs.closeTab(ID)).resolves.toBe(true);
    expect(window.tabGroups.close).not.toHaveBeenCalled();
  });
});
