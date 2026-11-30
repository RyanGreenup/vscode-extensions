// Runs under mocha inside a real VS Code window (see vscode-test.config.mjs),
// with the built extension loaded. `describe` and `it` are mocha's globals.

import type { TextDocument } from "vscode";

import assert from "node:assert/strict";
import {
  commands,
  TabInputWebview,
  ViewColumn,
  window,
  workspace,
} from "vscode";

import { waitFor } from "./helpers.js";

const TOGGLE = "ranger.toggle";
const VIEW_TYPE = "ranger.browser";
const EVEN = 0.5;
const TOLERANCE = 0.02;

/** The part of vscode.getEditorLayout that these tests read. */
interface Layout {
  readonly groups: readonly { readonly size: number }[];
}

const layoutSizes = async (): Promise<readonly number[]> => {
  const layout = await commands.executeCommand<Layout>(
    "vscode.getEditorLayout",
  );
  return layout.groups.map((group) => group.size);
};

const total = (sizes: readonly number[]): number =>
  sizes.reduce((sum, size) => sum + size, 0);

/** The first group's share of the editor area. */
const firstRatio = async (): Promise<number> => {
  const sizes = await layoutSizes();
  return (sizes[0] ?? Number.NaN) / total(sizes);
};

const isBrowser = (input: unknown): boolean =>
  input instanceof TabInputWebview && input.viewType.endsWith(VIEW_TYPE);

/** The column of every group that holds a browser tab. */
const browserTabs = (): readonly string[] =>
  window.tabGroups.all.flatMap((group) =>
    group.tabs
      .filter((tab) => isBrowser(tab.input))
      .map(() => String(group.viewColumn)),
  );

const browserIsActive = (): boolean =>
  isBrowser(window.tabGroups.activeTabGroup.activeTab?.input);

const near = (actual: number, expected: number): boolean =>
  Math.abs(actual - expected) < TOLERANCE;

/**
 * Whether the browser's group is maximized. A maximized group reports the
 * whole width of the editor area, while the hidden groups keep their old
 * sizes, so it is as wide as all the others together. Without maximizing,
 * the three groups share the width and it is narrower.
 *
 * @returns True when the browser's group is maximized.
 */
const browserIsMaximized = async (): Promise<boolean> => {
  const sizes = await layoutSizes();
  // The layout lists groups left to right, as viewColumn counts them;
  // tabGroups.all is in the order the groups were made.
  const column = window.tabGroups.all.find((group) =>
    group.tabs.some((tab) => isBrowser(tab.input)),
  )?.viewColumn;
  const browser = column === undefined ? 0 : (sizes[column - 1] ?? 0);
  return near(browser / (total(sizes) - browser), 1);
};

const groupCount = (): number => window.tabGroups.all.length;

// The two documents the tests switch between, opened in before().
const docs: { left?: TextDocument; right?: TextDocument } = {};

const opened = (doc: TextDocument | undefined): TextDocument => {
  if (doc === undefined) {
    throw new Error("before() did not open the documents");
  }
  return doc;
};

describe("file browser dialog", () => {
  before(async () => {
    await commands.executeCommand("workbench.action.closeAllEditors");
    docs.left = await workspace.openTextDocument({ content: "left" });
    docs.right = await workspace.openTextDocument({ content: "right" });
    await window.showTextDocument(docs.right, ViewColumn.Two);
    await window.showTextDocument(docs.left, ViewColumn.One);
    await commands.executeCommand("vscode.setEditorLayout", {
      groups: [{ size: EVEN }, { size: EVEN }],
      orientation: 0,
    });
  });

  it("opens in a new group of its own, maximized, with focus", async () => {
    assert.ok(near(await firstRatio(), EVEN));

    await commands.executeCommand(TOGGLE);

    assert.equal(groupCount(), 3);
    assert.deepEqual(browserTabs(), ["2"]);
    assert.equal(window.tabGroups.activeTabGroup.tabs.length, 1);
    assert.ok(browserIsActive(), "the browser tab is not active");
    const sizes = await layoutSizes();
    assert.ok(await browserIsMaximized(), `not maximized: ${sizes.join(", ")}`);
  });

  it("dismisses: closes its group, restores the layout and focus, and keeps the page", async () => {
    await commands.executeCommand(TOGGLE);

    assert.equal(groupCount(), 2);
    const after = await firstRatio();
    assert.ok(near(after, EVEN), `ended on ${String(after)}`);
    assert.equal(window.activeTextEditor?.document, docs.left);
    // The page stays as a background tab of the group it came from.
    assert.deepEqual(browserTabs(), ["1"]);
  });

  it("reopens the same tab in a new maximized group", async () => {
    await commands.executeCommand(TOGGLE);

    assert.equal(groupCount(), 3);
    assert.deepEqual(browserTabs(), ["2"]);
    assert.ok(browserIsActive(), "the browser tab is not active");
    assert.ok(await browserIsMaximized());
  });

  it("focuses the dialog again when it lost focus, before dismissing", async () => {
    // With the dialog open, the right document's group is the third.
    await window.showTextDocument(opened(docs.right), ViewColumn.Three);

    await commands.executeCommand(TOGGLE);

    assert.ok(
      await waitFor(browserIsActive),
      "toggle did not focus the browser",
    );
    assert.equal(groupCount(), 3);

    await commands.executeCommand(TOGGLE);

    assert.equal(groupCount(), 2);
    assert.ok(near(await firstRatio(), EVEN));
    assert.equal(window.activeTextEditor?.document, docs.left);
  });

  it("ends the dialog when its tab is closed", async () => {
    await commands.executeCommand(TOGGLE);
    await commands.executeCommand("workbench.action.closeActiveEditor");

    assert.ok(
      await waitFor(() => browserTabs().length === 0),
      "the browser tab is still open",
    );
    assert.ok(
      await waitFor(() => window.activeTextEditor?.document === docs.left),
      "focus did not return to the editor",
    );
    assert.equal(groupCount(), 2);
    assert.ok(near(await firstRatio(), EVEN));
  });
});
