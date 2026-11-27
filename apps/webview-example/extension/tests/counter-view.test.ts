import type { Transport, WebviewChannel } from "@ryangreenup/webview-channel";
import type { WebviewView } from "vscode";

import { createWebviewChannel } from "@ryangreenup/webview-channel";
import { counterProtocol } from "@ryangreenup/webview-example-web/protocol";
import { setTimeout } from "node:timers/promises";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { commands, Uri, window } from "vscode";

import type { CounterView } from "../src/vscode/counter-view.js";

import { createCounterView, VIEW_ID } from "../src/vscode/counter-view.js";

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
 * A WebviewView double. Its webview is wired to `pageTransport`, so a real
 * page-side channel can stand on the other end.
 */
class FakeView {
  public visible = true;

  private readonly toExtension = new Set<Listener>();

  private readonly toPage = new Set<Listener>();

  private readonly visibility = new Set<() => void>();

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

  public onDidChangeVisibility(listener: () => void): { dispose: () => void } {
    this.visibility.add(listener);
    return { dispose: vi.fn<() => void>() };
  }

  public dispose(): void {
    for (const listener of this.disposal) {
      listener();
    }
  }

  public onDidDispose(listener: () => void): { dispose: () => void } {
    this.disposal.add(listener);
    return { dispose: vi.fn<() => void>() };
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    for (const listener of this.visibility) {
      listener();
    }
  }
}

interface Shown {
  readonly fake: FakeView;
  readonly page: WebviewChannel<typeof counterProtocol>;
}

/** Resolve the view, and put a page channel at the other end. */
const show = (counterView: CounterView): Shown => {
  const fake = new FakeView();
  // The double covers only what counter-view.ts uses.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  counterView.resolveWebviewView(fake as unknown as WebviewView);
  const page = createWebviewChannel(counterProtocol, fake.pageTransport);
  return { fake, page };
};

describe("createCounterView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("writes a page that loads the built assets", () => {
    const { fake } = show(createCounterView(Uri.file("/ext")));

    expect(fake.webview.html).toContain("/ext/dist/webview/webview.js");
    expect(fake.webview.html).toContain("/ext/dist/webview/webview.css");
  });

  it("reveals the view when it has not been shown", async () => {
    await createCounterView(Uri.file("/ext")).toggle();

    expect(commands.executeCommand).toHaveBeenCalledWith(`${VIEW_ID}.focus`);
  });

  it("hides the view once the page reports focus", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const { page } = show(counterView);
    page.send("focus", { focused: true });
    await settle();

    await counterView.toggle();

    expect(commands.executeCommand).toHaveBeenCalledWith(
      "workbench.action.closePanel",
    );
  });

  it("forgets focus when the view is hidden", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const { fake, page } = show(counterView);
    page.send("focus", { focused: true });
    await settle();
    fake.setVisible(false);
    fake.setVisible(true);

    await counterView.toggle();

    expect(commands.executeCommand).toHaveBeenCalledWith(`${VIEW_ID}.focus`);
  });

  it("forgets the page when the view is disposed", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const { fake, page } = show(counterView);
    page.send("focus", { focused: true });
    await settle();
    fake.dispose();

    await counterView.toggle();

    expect(commands.executeCommand).toHaveBeenCalledWith(`${VIEW_ID}.focus`);
  });

  it("holds a reset until the page is ready", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const { page } = show(counterView);
    const reset = vi.fn<() => void>();
    page.on("reset", reset);

    await counterView.reset();
    await settle();

    expect(reset).not.toHaveBeenCalled();

    page.ready();
    await settle();

    expect(reset).toHaveBeenCalledOnce();
  });

  it("reveals a closed view to reset it", async () => {
    await createCounterView(Uri.file("/ext")).reset();

    expect(commands.executeCommand).toHaveBeenCalledWith(`${VIEW_ID}.focus`);
  });

  it("shows the count that the page reports", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const { page } = show(counterView);
    page.handle("getCount", () => 4);
    page.ready();

    await counterView.showCount();

    expect(window.showInformationMessage).toHaveBeenCalledWith("Count: 4");
  });

  it("explains when the page cannot answer", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const { page } = show(counterView);
    page.ready();

    await counterView.showCount();

    expect(window.showErrorMessage).toHaveBeenCalledWith(
      'Could not read the count: No handler for request "getCount"',
    );
  });
});
