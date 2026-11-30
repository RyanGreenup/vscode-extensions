// Stands in for the `vscode` module in unit tests (see vitest.config.ts). The
// real module only exists inside the extension host. Every name `src/`
// imports from "vscode" must be exported here, or the import fails to link.

import { vi } from "vitest";

type Mock = ReturnType<typeof vi.fn>;

/** The parts of a text editor that the adapters read and write. */
export interface FakeTextEditor {
  document: {
    getText: () => string;
    languageId: string;
    lineAt?: (line: number) => { text: string };
    uri?: { path: string; toString: () => string };
  };
  revealRange?: Mock;
  selection: {
    active: { character: number; line: number };
    end?: { character: number; line: number };
    isEmpty?: boolean;
    start?: { character: number; line: number };
  };
}

const disposable = (): { dispose: Mock } => ({ dispose: vi.fn<() => void>() });

export const commands: { executeCommand: Mock; registerCommand: Mock } = {
  executeCommand: vi.fn<() => Promise<unknown>>(() => Promise.resolve()),
  registerCommand: vi.fn<() => unknown>(disposable),
};

export const window: {
  activeTextEditor: FakeTextEditor | undefined;
  onDidChangeActiveTextEditor: Mock;
  onDidChangeTextEditorSelection: Mock;
  showErrorMessage: Mock;
  showInformationMessage: Mock;
  showInputBox: Mock;
  showQuickPick: Mock;
  showTextDocument: Mock;
  showWarningMessage: Mock;
  tabGroups: {
    all: { tabs: unknown[] }[];
    close: Mock;
    onDidChangeTabs: Mock;
  };
} = {
  activeTextEditor: undefined,
  onDidChangeActiveTextEditor: vi.fn<() => unknown>(disposable),
  onDidChangeTextEditorSelection: vi.fn<() => unknown>(disposable),
  showErrorMessage: vi.fn<() => unknown>(),
  // Like the real one, it settles once the notification closes.
  showInformationMessage: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  showInputBox: vi.fn<() => Promise<string | undefined>>(),
  showQuickPick: vi.fn<() => Promise<string | undefined>>(),
  showTextDocument: vi.fn<() => Promise<unknown>>(() => Promise.resolve({})),
  showWarningMessage: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  tabGroups: {
    all: [],
    close: vi.fn<() => Promise<boolean>>(() => Promise.resolve(true)),
    onDidChangeTabs: vi.fn<() => unknown>(disposable),
  },
};

export const workspace: {
  applyEdit: Mock;
  getConfiguration: Mock;
  onDidCloseTextDocument: Mock;
  openTextDocument: Mock;
  registerFileSystemProvider: Mock;
  textDocuments: unknown[];
} = {
  applyEdit: vi.fn<() => Promise<boolean>>(() => Promise.resolve(true)),
  getConfiguration: vi.fn<() => unknown>(() => ({
    get: <T>(_key: string, fallback: T): T => fallback,
  })),
  onDidCloseTextDocument: vi.fn<() => unknown>(disposable),
  openTextDocument: vi.fn<() => Promise<unknown>>(() => Promise.resolve({})),
  registerFileSystemProvider: vi.fn<() => unknown>(disposable),
  textDocuments: [],
};

export class EventEmitter {
  public readonly dispose: Mock = vi.fn<() => void>();

  public readonly event: Mock =
    vi.fn<(listener: (value: unknown) => void) => unknown>(disposable);

  public readonly fire: Mock = vi.fn<(value: unknown) => void>();
}

export class Range {
  public readonly endCharacter: number;

  public readonly endLine: number;

  public readonly startCharacter: number;

  public readonly startLine: number;

  public constructor(
    startLine: number,
    startCharacter: number,
    endLine: number,
    endCharacter: number,
  ) {
    this.startLine = startLine;
    this.startCharacter = startCharacter;
    this.endLine = endLine;
    this.endCharacter = endCharacter;
  }
}

export class Selection extends Range {}

export class TabInputText {
  public readonly uri: { toString: () => string };

  public constructor(uri: { toString: () => string }) {
    this.uri = uri;
  }
}

export class WorkspaceEdit {
  public readonly replacements: unknown[][] = [];

  public replace(...args: unknown[]): void {
    this.replacements.push(args);
  }
}

interface FakeUri {
  path: string;
  scheme: string;
  toString: () => string;
}

export const Uri: {
  from: (parts: { path: string; scheme: string }) => FakeUri;
  parse: (value: string) => FakeUri;
} = {
  from: (parts) => ({
    path: parts.path,
    scheme: parts.scheme,
    toString: () => `${parts.scheme}:${parts.path}`,
  }),
  parse: (value) => ({ path: value, scheme: "file", toString: () => value }),
};

export const FileSystemError: Record<string, (detail: unknown) => Error> = {
  FileNotFound: (uri) => new Error(`not found: ${String(uri)}`),
  NoPermissions: (message) => new Error(String(message)),
  Unavailable: (message) => new Error(String(message)),
};

export const FileChangeType = { Changed: 1, Created: 2, Deleted: 3 } as const;
export const FileType = { Directory: 2, File: 1 } as const;
export const TextEditorRevealType = { InCenterIfOutsideViewport: 2 } as const;
export const ViewColumn = { Active: -1 } as const;
