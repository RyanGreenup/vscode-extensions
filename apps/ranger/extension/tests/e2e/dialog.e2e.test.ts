// Runs under mocha inside a real VS Code window (see vscode-test.config.mjs),
// with the built extension loaded. `describe` and `it` are mocha's globals.

import type { EditorLayout } from "@ryangreenup/editor-layout";
import type { TextDocument } from "vscode";

import { leafRatio } from "@ryangreenup/editor-layout";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import {
  commands,
  ConfigurationTarget,
  TabInputWebview,
  ViewColumn,
  window,
  workspace,
} from "vscode";

import { POLL_MS, waitFor } from "./helpers.js";

const TOGGLE = "ranger.toggle";
const VIEW_TYPE = "ranger.browser";
const EVEN = 0.5;
const GROWN = 0.8;
const TOLERANCE = 0.02;
// The default is instant; these tests check the animation, so they slow it.
const TEST_DURATION_MS = 200;

const firstRatio = async (): Promise<number> => {
  const layout = await commands.executeCommand<EditorLayout>(
    "vscode.getEditorLayout",
  );
  return leafRatio({ layout, leafIndex: 0 }) ?? Number.NaN;
};

const sampleUntil = async (
  isDone: () => boolean,
  samples: readonly number[] = [],
): Promise<readonly number[]> => {
  if (isDone()) {
    return samples;
  }
  const ratio = await firstRatio();
  await sleep(POLL_MS);
  return sampleUntil(isDone, [...samples, ratio]);
};

/** Run a command and record the first group's share while it runs. */
const runSampling = async (command: string): Promise<readonly number[]> => {
  const state = { done: false };
  const run = (async (): Promise<void> => {
    await commands.executeCommand(command);
    state.done = true;
  })();
  const frames = await sampleUntil(() => state.done);
  await run;
  return frames;
};

const isBrowser = (input: unknown): boolean =>
  input instanceof TabInputWebview && input.viewType.endsWith(VIEW_TYPE);

const browserTabs = (): readonly string[] =>
  window.tabGroups.all.flatMap((group) =>
    group.tabs
      .filter((tab) => isBrowser(tab.input))
      .map(() => String(group.viewColumn)),
  );

const browserIsActive = (): boolean =>
  isBrowser(window.tabGroups.activeTabGroup.activeTab?.input);

/** Whether any sampled share lies strictly between two values. */
const hasFrameBetween = (
  frames: readonly number[],
  low: number,
  high: number,
): boolean => frames.some((ratio) => ratio > low && ratio < high);

const near = (actual: number, expected: number): boolean =>
  Math.abs(actual - expected) < TOLERANCE;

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
    await workspace
      .getConfiguration("ranger")
      .update(
        "animationDuration",
        TEST_DURATION_MS,
        ConfigurationTarget.Global,
      );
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

  after(async () => {
    await workspace
      .getConfiguration("ranger")
      .update("animationDuration", undefined, ConfigurationTarget.Global);
  });

  it("opens in the active group, grows it smoothly and takes focus", async () => {
    const before = await firstRatio();

    const frames = await runSampling(TOGGLE);
    const after = await firstRatio();

    assert.ok(near(before, EVEN), `started on ${String(before)}`);
    assert.ok(after > GROWN, `grew only to ${String(after)}`);
    assert.ok(
      hasFrameBetween(frames, before + TOLERANCE, after),
      `no intermediate frame in ${frames.join(", ")}`,
    );
    assert.deepEqual(browserTabs(), ["1"]);
    assert.ok(browserIsActive(), "the browser tab is not active");
  });

  it("dismisses: restores the layout and focus, and keeps the page", async () => {
    const frames = await runSampling(TOGGLE);
    const after = await firstRatio();

    assert.ok(near(after, EVEN), `ended on ${String(after)}`);
    assert.ok(
      hasFrameBetween(frames, EVEN + TOLERANCE, GROWN),
      `no intermediate frame in ${frames.join(", ")}`,
    );
    assert.equal(window.activeTextEditor?.document, docs.left);
    assert.deepEqual(browserTabs(), ["1"]);
  });

  it("reopens the same tab", async () => {
    await commands.executeCommand(TOGGLE);

    assert.ok((await firstRatio()) > GROWN);
    assert.deepEqual(browserTabs(), ["1"]);
    assert.ok(browserIsActive(), "the browser tab is not active");
  });

  it("focuses the dialog again when it lost focus, before dismissing", async () => {
    await window.showTextDocument(opened(docs.right), ViewColumn.Two);

    await commands.executeCommand(TOGGLE);

    assert.ok(
      await waitFor(browserIsActive),
      "toggle did not focus the browser",
    );
    assert.ok((await firstRatio()) > GROWN);

    await commands.executeCommand(TOGGLE);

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
  });
});
