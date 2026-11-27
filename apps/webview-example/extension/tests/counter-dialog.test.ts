import type { LayoutFocuser } from "@ryangreenup/editor-layout";
import type { Transport, WebviewChannel } from "@ryangreenup/webview-channel";
import type { WebviewPanel } from "vscode";

import { createWebviewChannel } from "@ryangreenup/webview-channel";
import { counterProtocol } from "@ryangreenup/webview-example-web/protocol";
import { setTimeout } from "node:timers/promises";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { commands, Uri, ViewColumn, window } from "vscode";

import type { CounterDialog } from "../src/vscode/counter-dialog.js";

import { createCounterDialog } from "../src/vscode/counter-dialog.js";

vi.setConfig({ testTimeout: 5000 });

type Listener = (message: unknown) => void;

const settle = async (): Promise<void> => {
  // Let the channel's deliveries and validations run.
  await setTimeout(0);
};

const deliver = (listeners: ReadonlySet<Listener>, message: unknown): void => {
  queueMicrotask(() => {
    for (const listener of listeners) {
      listener(structuredClone(message));
    }
  });
};

/**
 * A WebviewPanel double in the second editor group. Its webview is wired to
 * `pageTransport`, so a real page-side channel can stand on the other end.
 */
class FakePanel {
  public active = true;

  public iconPath: unknown;

  public readonly reveal = vi.fn<(column?: number, keep?: boolean) => void>();

  public readonly viewColumn = 2;

  private readonly toExtension = new Set<Listener>();

  private readonly toPage = new Set<Listener>();

  private readonly disposal = new Set<() => void>();

  public readonly pageTransport: Transport = {
    listen: (listener) => {
      this.toPage.add(listener);
      return () => {
        this.toPage.delete(listener);
      };
    },
    post: (message) => {
      deliver(this.toExtension, message);
    },
  };

  public readonly webview = {
    asWebviewUri: (uri: Readonly<Uri>): Readonly<Uri> => uri,
    cspSource: "https://webview.test",
    html: "",
    onDidReceiveMessage: (listener: Listener): { dispose: () => void } => {
      this.toExtension.add(listener);
      return { dispose: vi.fn<() => void>() };
    },
    options: {},
    postMessage: (message: unknown): Promise<boolean> => {
      deliver(this.toPage, message);
      return Promise.resolve(true);
    },
  };

  public dispose(): void {
    for (const listener of this.disposal) {
      listener();
    }
  }

  public onDidDispose(listener: () => void): { dispose: () => void } {
    this.disposal.add(listener);
    return { dispose: vi.fn<() => void>() };
  }
}

// The doubles cover only what counter-dialog.ts uses.
const asPanel = (fake: FakePanel): WebviewPanel =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  fake as unknown as WebviewPanel;

const firstPanel = (panels: readonly FakePanel[]): FakePanel => {
  const [panel] = panels;
  if (panel === undefined) {
    throw new Error("no panel was created");
  }
  return panel;
};

/** A focuser that grows nothing but records each focus and its end. */
interface FakeFocuser {
  readonly focuser: LayoutFocuser;
  readonly leaves: number[];
  readonly state: { focused: boolean };
}

const createFakeFocuser = (): FakeFocuser => {
  const leaves: number[] = [];
  const state = { focused: false };
  return {
    focuser: {
      cancel: vi.fn<() => void>(),
      whileFocused: async (leafIndex, body) => {
        leaves.push(leafIndex);
        state.focused = true;
        const value = await body();
        state.focused = false;
        return { end: "restored", value };
      },
    },
    leaves,
    state,
  };
};

interface Setup {
  readonly dialog: CounterDialog;
  readonly fake: FakeFocuser;
  readonly panels: FakePanel[];
}

const setup = (): Setup => {
  const panels: FakePanel[] = [];
  vi.mocked(window.createWebviewPanel).mockImplementation(() => {
    const panel = new FakePanel();
    panels.push(panel);
    return asPanel(panel);
  });
  const fake = createFakeFocuser();
  const dialog = createCounterDialog({
    extensionUri: Uri.file("/ext"),
    focuser: fake.focuser,
  });
  return { dialog, fake, panels };
};

const pageOf = (panel: FakePanel): WebviewChannel<typeof counterProtocol> =>
  createWebviewChannel(counterProtocol, panel.pageTransport);

describe("createCounterDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(window, { activeTextEditor: undefined });
  });

  it("opens a panel in the active group and grows that group", async () => {
    const { dialog, fake, panels } = setup();

    await dialog.toggle();

    expect(window.createWebviewPanel).toHaveBeenCalledWith(
      "webview-example.counter",
      "Counter",
      { preserveFocus: false, viewColumn: ViewColumn.Active },
      expect.objectContaining({ retainContextWhenHidden: true }),
    );
    expect(fake.leaves).toStrictEqual([1]);
    expect(fake.state.focused).toBe(true);
    expect(panels[0]?.webview.html).toContain("/ext/dist/webview/webview.js");
  });

  it("dismisses when focused, and returns focus to the previous editor", async () => {
    const previous = { document: "doc", selection: "sel", viewColumn: 1 };
    Object.assign(window, { activeTextEditor: previous });
    const { dialog, fake } = setup();
    await dialog.toggle();

    await dialog.toggle();

    expect(fake.state.focused).toBe(false);
    expect(window.showTextDocument).toHaveBeenCalledWith("doc", {
      preserveFocus: false,
      selection: "sel",
      viewColumn: 1,
    });
  });

  it("falls back to the previous editor of the group", async () => {
    const { dialog } = setup();
    await dialog.toggle();

    await dialog.toggle();

    expect(commands.executeCommand).toHaveBeenCalledWith(
      "workbench.action.openPreviousRecentlyUsedEditorInGroup",
    );
  });

  it("focuses an open dialog that lost focus instead of dismissing it", async () => {
    const { dialog, fake, panels } = setup();
    await dialog.toggle();
    const panel = firstPanel(panels);
    panel.active = false;

    await dialog.toggle();

    expect(panel.reveal).toHaveBeenCalledWith(2, false);
    expect(fake.state.focused).toBe(true);
  });

  it("keeps the page alive between openings", async () => {
    const { dialog, fake, panels } = setup();
    await dialog.toggle();
    await dialog.toggle();

    await dialog.toggle();

    expect(panels).toHaveLength(1);
    expect(fake.leaves).toStrictEqual([1, 1]);
  });

  it("restores the layout when the tab is closed", async () => {
    const { dialog, fake, panels } = setup();
    await dialog.toggle();

    firstPanel(panels).dispose();
    await settle();

    expect(fake.state.focused).toBe(false);
  });

  it("reports a failed opening and can open again", async () => {
    const { dialog, fake } = setup();
    const whileFocused = vi
      .spyOn(fake.focuser, "whileFocused")
      .mockRejectedValueOnce(new Error("no layout"));

    await dialog.toggle();
    await settle();

    expect(window.showErrorMessage).toHaveBeenCalledWith(
      "The counter dialog failed: no layout",
    );

    whileFocused.mockRestore();
    await dialog.toggle();

    expect(fake.state.focused).toBe(true);
  });

  it("holds a reset until the page is ready", async () => {
    const { dialog, panels } = setup();
    await dialog.toggle();
    const page = pageOf(firstPanel(panels));
    const reset = vi.fn<() => void>();
    page.on("reset", reset);

    await dialog.reset();
    await settle();

    expect(reset).not.toHaveBeenCalled();

    page.ready();
    await settle();

    expect(reset).toHaveBeenCalledOnce();
  });

  it("opens the dialog to reset when there is no page", async () => {
    const { dialog, fake } = setup();

    await dialog.reset();

    expect(fake.state.focused).toBe(true);
  });

  it("shows the count that the page reports", async () => {
    const { dialog, panels } = setup();
    await dialog.toggle();
    const page = pageOf(firstPanel(panels));
    page.handle("getCount", () => 4);
    page.ready();

    await dialog.showCount();

    expect(window.showInformationMessage).toHaveBeenCalledWith("Count: 4");
  });

  it("explains when the page cannot answer", async () => {
    const { dialog, panels } = setup();
    await dialog.toggle();
    pageOf(firstPanel(panels)).ready();

    await dialog.showCount();

    expect(window.showErrorMessage).toHaveBeenCalledWith(
      'Could not read the count: No handler for request "getCount"',
    );
  });

  it("adopts a panel restored after a reload", async () => {
    const { dialog } = setup();
    const restored = new FakePanel();
    dialog.restore(asPanel(restored));

    await dialog.toggle();

    expect(window.createWebviewPanel).not.toHaveBeenCalled();
    expect(restored.reveal).toHaveBeenCalledWith(2, false);
  });
});
