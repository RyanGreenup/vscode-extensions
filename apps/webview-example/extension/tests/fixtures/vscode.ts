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

export const commands: { executeCommand: Mock; registerCommand: Mock } = {
  executeCommand: vi.fn<() => unknown>(),
  registerCommand: vi.fn<() => FakeDisposable>(disposable),
};

export const window: {
  registerWebviewViewProvider: Mock;
  showErrorMessage: Mock;
  showInformationMessage: Mock;
} = {
  registerWebviewViewProvider: vi.fn<() => FakeDisposable>(disposable),
  showErrorMessage: vi.fn<() => unknown>(),
  showInformationMessage: vi.fn<() => unknown>(),
};
