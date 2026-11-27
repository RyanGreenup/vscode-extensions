import { beforeEach, describe, expect, it, vi } from "vitest";
import { commands, Uri, window } from "vscode";

import type { ActivationContext } from "../src/extension.js";

import { commandTable } from "../src/commands.js";
import { activate, deactivate } from "../src/extension.js";
import { VIEW_ID } from "../src/vscode/counter-view.js";

vi.setConfig({ testTimeout: 5000 });

const createContext = (): ActivationContext => ({
  extensionUri: Uri.file("/extension"),
  subscriptions: [],
});

describe("activate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers every command in the table", () => {
    activate(createContext());

    const registered = vi
      .mocked(commands.registerCommand)
      .mock.calls.map(([id]) => id);

    expect(registered).toStrictEqual(Object.keys(commandTable));
  });

  it("keeps the webview alive while it is hidden", () => {
    activate(createContext());

    expect(window.registerWebviewViewProvider).toHaveBeenCalledWith(
      VIEW_ID,
      expect.anything(),
      { webviewOptions: { retainContextWhenHidden: true } },
    );
  });

  it("hands every registration to the context, plus the view", () => {
    const context = createContext();

    activate(context);

    expect(context.subscriptions).toHaveLength(
      Object.keys(commandTable).length + 2,
    );
  });
});

describe("deactivate", () => {
  it("has nothing to clean up", () => {
    expect(() => {
      deactivate();
    }).not.toThrow();
  });
});
