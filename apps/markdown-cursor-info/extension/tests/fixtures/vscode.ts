// Stands in for the `vscode` module in unit tests (see vitest.config.ts). The
// real module only exists inside the extension host.

import { vi } from "vitest";

type Mock = ReturnType<typeof vi.fn>;

/** The parts of a text editor that the adapter reads. */
export interface FakeTextEditor {
  document: { getText: () => string; languageId: string };
  selection: { active: { character: number; line: number } };
}

export const commands: { executeCommand: Mock; registerCommand: Mock } = {
  executeCommand: vi.fn<() => unknown>(),
  registerCommand: vi.fn<() => unknown>(),
};

export const window: {
  activeTextEditor: FakeTextEditor | undefined;
  showErrorMessage: Mock;
  showInformationMessage: Mock;
} = {
  activeTextEditor: undefined,
  showErrorMessage: vi.fn<() => unknown>(),
  // Like the real one, it settles once the notification closes.
  showInformationMessage: vi.fn<() => Promise<void>>(() => Promise.resolve()),
};
