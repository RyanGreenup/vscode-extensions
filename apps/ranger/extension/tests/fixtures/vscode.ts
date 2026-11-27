// Stands in for the `vscode` module in unit tests (see vitest.config.ts). The
// real module only exists inside the extension host.

import { vi } from "vitest";

type Mock = ReturnType<typeof vi.fn>;

interface FakeDisposable {
  dispose: () => void;
}

const disposable = (): FakeDisposable => ({ dispose: vi.fn<() => void>() });

/** Enough of vscode.Uri for path joins. */
export class Uri {
  public readonly path: string;

  private constructor(path: string) {
    this.path = path;
  }

  public static file(path: string): Uri {
    return new Uri(path);
  }

  public static joinPath(
    base: Readonly<Uri>,
    ...parts: readonly string[]
  ): Uri {
    return new Uri([base.path, ...parts].join("/"));
  }

  public toString(): string {
    return `file://${this.path}`;
  }
}

export const ViewColumn = { Active: -1, Beside: -2, One: 1, Two: 2 } as const;

export const commands: { executeCommand: Mock; registerCommand: Mock } = {
  executeCommand: vi.fn<() => unknown>(),
  registerCommand: vi.fn<() => FakeDisposable>(disposable),
};

export const window: {
  activeTextEditor: unknown;
  createWebviewPanel: Mock;
  registerWebviewPanelSerializer: Mock;
  showErrorMessage: Mock;
  showInformationMessage: Mock;
  showTextDocument: Mock;
  tabGroups: {
    activeTabGroup: { viewColumn: number };
    all: { viewColumn: number }[];
  };
} = {
  activeTextEditor: undefined,
  createWebviewPanel: vi.fn<() => unknown>(),
  registerWebviewPanelSerializer: vi.fn<() => FakeDisposable>(disposable),
  showErrorMessage: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  showInformationMessage: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  showTextDocument: vi.fn<() => unknown>(),
  tabGroups: {
    activeTabGroup: { viewColumn: 2 },
    all: [{ viewColumn: 1 }, { viewColumn: 2 }],
  },
};

export const workspace: { getConfiguration: Mock } = {
  getConfiguration: vi.fn<() => { get: Mock }>(() => ({
    get: vi.fn<(key: string, fallback?: unknown) => unknown>(
      (_key, fallback) => fallback,
    ),
  })),
};
