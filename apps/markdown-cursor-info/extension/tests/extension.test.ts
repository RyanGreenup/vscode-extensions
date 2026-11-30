import { beforeEach, describe, expect, it, vi } from "vitest";
import { commands } from "vscode";

import type { ActivationContext } from "../src/extension.js";

import { commandTable } from "../src/commands.js";
import { activate, deactivate } from "../src/extension.js";

vi.setConfig({ testTimeout: 5000 });

const createContext = (): ActivationContext => ({ subscriptions: [] });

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

  it("hands every registration to the context", () => {
    const context = createContext();

    activate(context);

    // The commands, the region file system, and two cursor listeners.
    expect(context.subscriptions).toHaveLength(
      Object.keys(commandTable).length + 3,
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
