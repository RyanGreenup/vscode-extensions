import { beforeEach, describe, expect, it, vi } from "vitest";
import { commands, Uri, window } from "vscode";

import type { ActivationContext } from "../src/extension.js";

import { commandTable } from "../src/commands.js";
import { activate, deactivate } from "../src/extension.js";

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

  it("does not restore the browser after a window reload", () => {
    activate(createContext());

    expect(window.registerWebviewPanelSerializer).not.toHaveBeenCalled();
  });

  it("hands every registration to the context, plus the dialog", () => {
    const context = createContext();

    activate(context);

    expect(context.subscriptions).toHaveLength(
      Object.keys(commandTable).length + 1,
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
