// Stands in for the `vscode` module in unit tests (see vitest.config.ts). The
// real module only exists inside the extension host.

import { vi } from "vitest";

type Mock = ReturnType<typeof vi.fn>;

interface FakeConfiguration {
  get: Mock;
}

const configuration: FakeConfiguration = { get: vi.fn<() => unknown>() };

export const commands: { executeCommand: Mock; registerCommand: Mock } = {
  executeCommand: vi.fn<() => unknown>(),
  registerCommand: vi.fn<() => unknown>(),
};

export const window: {
  showErrorMessage: Mock;
  showInformationMessage: Mock;
  tabGroups: { activeTabGroup: string; all: string[] };
} = {
  showErrorMessage: vi.fn<() => unknown>(),
  showInformationMessage: vi.fn<() => unknown>(),
  tabGroups: { activeTabGroup: "second", all: ["first", "second"] },
};

export const workspace: {
  configuration: FakeConfiguration;
  getConfiguration: Mock;
} = {
  configuration,
  getConfiguration: vi.fn<() => FakeConfiguration>(() => configuration),
};
