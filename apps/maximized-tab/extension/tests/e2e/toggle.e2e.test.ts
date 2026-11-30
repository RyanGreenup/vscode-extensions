// Runs under mocha inside a real VS Code window (see vscode-test.config.mjs), with
// the built extension loaded. `describe` and `it` are mocha's globals here.

import assert from "node:assert/strict";
import { commands, window, workspace } from "vscode";

const activeDocumentUri = (): string | undefined =>
  window.activeTextEditor?.document.uri.toString();

describe("maximized-tab.toggle", () => {
  it("opens a new tab in its own group, then closes it again", async () => {
    await commands.executeCommand("workbench.action.closeAllEditors");
    const document = await workspace.openTextDocument({ content: "keep me" });
    await window.showTextDocument(document);
    const groupsBefore = window.tabGroups.all.length;

    await commands.executeCommand("maximized-tab.toggle");

    assert.equal(window.tabGroups.all.length, groupsBefore + 1);
    assert.equal(window.tabGroups.activeTabGroup.tabs.length, 1);
    assert.notEqual(activeDocumentUri(), document.uri.toString());

    await commands.executeCommand("maximized-tab.toggle");

    assert.equal(window.tabGroups.all.length, groupsBefore);
    assert.equal(activeDocumentUri(), document.uri.toString());
  });

  it("opens a new tab when the last one was closed by hand", async () => {
    await commands.executeCommand("maximized-tab.toggle");
    const opened = activeDocumentUri();
    await commands.executeCommand("workbench.action.closeActiveEditor");

    await commands.executeCommand("maximized-tab.toggle");

    assert.ok(activeDocumentUri() !== undefined);
    assert.notEqual(activeDocumentUri(), opened);

    await commands.executeCommand("maximized-tab.toggle");
  });
});
