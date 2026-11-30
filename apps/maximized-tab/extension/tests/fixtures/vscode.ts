// Stands in for the `vscode` module in unit tests (see vitest.config.ts). The
// real module only exists inside the extension host.

import { vi } from "vitest";

type Mock = ReturnType<typeof vi.fn>;

interface FakeUri {
  toString: () => string;
}

export class TabInputText {
  public readonly uri: FakeUri;

  public constructor(uri: FakeUri) {
    this.uri = uri;
  }
}

export interface FakeTab {
  input: unknown;
}

export const ViewColumn = { Active: -1, Beside: -2 } as const;

export const commands: { executeCommand: Mock; registerCommand: Mock } = {
  executeCommand: vi.fn<() => unknown>(),
  registerCommand: vi.fn<() => unknown>(),
};

export const window: {
  showTextDocument: Mock;
  tabGroups: { all: { tabs: FakeTab[] }[]; close: Mock };
} = {
  showTextDocument: vi.fn<() => unknown>(),
  tabGroups: { all: [], close: vi.fn<() => Promise<boolean>>() },
};

export const workspace: { openTextDocument: Mock } = {
  openTextDocument: vi.fn<() => unknown>(),
};
