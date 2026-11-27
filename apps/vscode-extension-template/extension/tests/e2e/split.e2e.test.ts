// Runs under mocha inside a real VS Code window (see vscode-test.config.mjs), with
// the built extension loaded. `describe` and `it` are mocha's globals here.

import type { EditorLayout } from "@ryangreenup/vscode-extension-template-lib";

import { leafRatio } from "@ryangreenup/vscode-extension-template-lib";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { commands, window, workspace } from "vscode";

const TARGET_RATIO = 0.65;
const RUST_TARGET_RATIO = 0.35;
const TOLERANCE = 0.02;
const POLL_MS = 10;

const activeRatio = async (): Promise<number> => {
  const layout = await commands.executeCommand<EditorLayout>(
    "vscode.getEditorLayout",
  );
  const leafIndex = window.tabGroups.all.indexOf(
    window.tabGroups.activeTabGroup,
  );

  return leafRatio({ layout, leafIndex }) ?? Number.NaN;
};

const sampleUntil = async (
  isDone: () => boolean,
  samples: readonly number[] = [],
): Promise<readonly number[]> => {
  if (isDone()) {
    return samples;
  }
  const ratio = await activeRatio();
  await sleep(POLL_MS);

  return sampleUntil(isDone, [...samples, ratio]);
};

const isBetween =
  (low: number, high: number) =>
  (ratio: number): boolean =>
    ratio > low && ratio < high;

describe("split commands", () => {
  it("createSplit adds an editor group", async () => {
    await commands.executeCommand("workbench.action.closeAllEditors");
    const document = await workspace.openTextDocument({ content: "hello" });
    await window.showTextDocument(document);

    await commands.executeCommand("vscode-extension-template.createSplit");

    assert.equal(window.tabGroups.all.length, 2);
  });

  it("resizeSplit animates the active group to the requested ratio", async () => {
    const before = await activeRatio();
    const state = { done: false };

    const resize = (async (): Promise<void> => {
      await commands.executeCommand(
        "vscode-extension-template.resizeSplit",
        TARGET_RATIO,
      );
      state.done = true;
    })();
    const frames = await sampleUntil(() => state.done);
    await resize;
    const after = await activeRatio();

    assert.ok(Math.abs(after - TARGET_RATIO) < TOLERANCE, `ended on ${after}`);
    assert.ok(
      frames.some(isBetween(before + TOLERANCE, after)),
      `no intermediate frame in ${frames.join(", ")}`,
    );
    assert.equal(window.tabGroups.all.length, 2);
  });

  it("resizeSplit-rs animates it with frames planned by the Rust binary", async () => {
    const before = await activeRatio();
    const state = { done: false };

    const resize = (async (): Promise<void> => {
      await commands.executeCommand(
        "vscode-extension-template.resizeSplit-rs",
        RUST_TARGET_RATIO,
      );
      state.done = true;
    })();
    const frames = await sampleUntil(() => state.done);
    await resize;
    const after = await activeRatio();

    assert.ok(
      Math.abs(after - RUST_TARGET_RATIO) < TOLERANCE,
      `ended on ${after}`,
    );
    assert.ok(
      frames.some(isBetween(after, before - TOLERANCE)),
      `no intermediate frame in ${frames.join(", ")}`,
    );
    assert.equal(window.tabGroups.all.length, 2);
  });
});
