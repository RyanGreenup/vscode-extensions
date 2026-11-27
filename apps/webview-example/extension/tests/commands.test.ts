import { describe, expect, it, vi } from "vitest";

import type { CounterDialog } from "../src/vscode/counter-dialog.js";

import manifest from "../package.json" with { type: "json" };
import { commandTable } from "../src/commands.js";

vi.setConfig({ testTimeout: 5000 });

const createCounterDialog = (): CounterDialog => ({
  dispose: vi.fn<() => void>(),
  reset: vi.fn<() => Promise<void>>(async () => {
    // Nothing to reset in a test.
  }),
  restore: vi.fn<() => void>(),
  showCount: vi.fn<() => Promise<number>>(() => Promise.resolve(0)),
  toggle: vi.fn<() => Promise<void>>(async () => {
    // Nothing to toggle in a test.
  }),
});

describe("commandTable", () => {
  it("lists the same commands as contributes.commands in package.json", () => {
    const declared = manifest.contributes.commands.map(
      (entry) => entry.command,
    );

    expect(new Set(Object.keys(commandTable))).toStrictEqual(new Set(declared));
    expect(declared).toHaveLength(Object.keys(commandTable).length);
  });

  it("shows the reset button only on the counter panel", () => {
    const [entry] = manifest.contributes.menus["editor/title"];

    expect(entry?.when).toBe(
      "activeWebviewPanelId == 'webview-example.counter'",
    );
  });

  it("toggles the counter dialog", async () => {
    const counterDialog = createCounterDialog();

    await commandTable["webview-example.toggle"]({ counterDialog })();

    expect(counterDialog.toggle).toHaveBeenCalledOnce();
  });

  it("resets the counter", async () => {
    const counterDialog = createCounterDialog();

    await commandTable["webview-example.reset"]({ counterDialog })();

    expect(counterDialog.reset).toHaveBeenCalledOnce();
  });

  it("shows the count", async () => {
    const counterDialog = createCounterDialog();

    await commandTable["webview-example.showCount"]({ counterDialog })();

    expect(counterDialog.showCount).toHaveBeenCalledOnce();
  });
});
