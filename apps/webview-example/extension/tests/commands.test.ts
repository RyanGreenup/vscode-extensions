import { describe, expect, it, vi } from "vitest";

import type { CounterView } from "../src/vscode/counter-view.js";

import manifest from "../package.json" with { type: "json" };
import { commandTable } from "../src/commands.js";

vi.setConfig({ testTimeout: 5000 });

const createCounterView = (): CounterView => ({
  dispose: vi.fn<() => void>(),
  reset: vi.fn<() => Promise<void>>(async () => {
    // Nothing to reset in a test.
  }),
  resolveWebviewView: vi.fn<() => void>(),
  showCount: vi.fn<() => Promise<void>>(async () => {
    // Nothing to show in a test.
  }),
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

  it("declares the view that the code registers", () => {
    const views = manifest.contributes.views["webview-example"].map(
      (view) => view.id,
    );

    expect(views).toContain("webview-example.counter");
  });

  it("toggles the counter view", async () => {
    const counterView = createCounterView();

    await commandTable["webview-example.toggle"]({ counterView })();

    expect(counterView.toggle).toHaveBeenCalledOnce();
  });

  it("resets the counter", async () => {
    const counterView = createCounterView();

    await commandTable["webview-example.reset"]({ counterView })();

    expect(counterView.reset).toHaveBeenCalledOnce();
  });

  it("shows the count", async () => {
    const counterView = createCounterView();

    await commandTable["webview-example.showCount"]({ counterView })();

    expect(counterView.showCount).toHaveBeenCalledOnce();
  });
});
