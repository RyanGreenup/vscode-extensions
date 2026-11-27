import type { WebviewView } from "vscode";

import { beforeEach, describe, expect, it, vi } from "vitest";
import { commands, Uri } from "vscode";

import type { CounterView } from "../src/vscode/counter-view.js";

import { createCounterView, VIEW_ID } from "../src/vscode/counter-view.js";

vi.setConfig({ testTimeout: 5000 });

type Listener = (value?: unknown) => void;

/** A WebviewView double that records listeners so tests can fire them. */
class FakeView {
  public readonly postMessage = vi
    .fn<(message: unknown) => Promise<boolean>>()
    .mockResolvedValue(true);

  public readonly webview = {
    asWebviewUri: (uri: Readonly<Uri>): Readonly<Uri> => uri,
    cspSource: "https://webview.test",
    html: "",
    onDidReceiveMessage: (listener: Listener) => this.on("message", listener),
    options: {},
    postMessage: this.postMessage,
  };

  public visible = true;

  private readonly listeners = new Map<string, Listener>();

  public fire(event: string, value?: unknown): void {
    this.listeners.get(event)?.(value);
  }

  public onDidChangeVisibility(listener: Listener): { dispose: () => void } {
    return this.on("visibility", listener);
  }

  public onDidDispose(listener: Listener): { dispose: () => void } {
    return this.on("dispose", listener);
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.fire("visibility");
  }

  private on(event: string, listener: Listener): { dispose: () => void } {
    this.listeners.set(event, listener);
    return { dispose: vi.fn<() => void>() };
  }
}

const show = (counterView: CounterView): FakeView => {
  const fake = new FakeView();
  // The double covers only what counter-view.ts uses.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  counterView.resolveWebviewView(fake as unknown as WebviewView);
  return fake;
};

describe("createCounterView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("writes a page that loads the built assets", () => {
    const fake = show(createCounterView(Uri.file("/ext")));

    expect(fake.webview.html).toContain("/ext/dist/webview/webview.js");
    expect(fake.webview.html).toContain("/ext/dist/webview/webview.css");
  });

  it("reveals the view when it has not been shown", async () => {
    await createCounterView(Uri.file("/ext")).toggle();

    expect(commands.executeCommand).toHaveBeenCalledWith(`${VIEW_ID}.focus`);
  });

  it("hides the view once the page reports focus", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const fake = show(counterView);
    fake.fire("message", { focused: true, type: "focus" });

    await counterView.toggle();

    expect(commands.executeCommand).toHaveBeenCalledWith(
      "workbench.action.closePanel",
    );
  });

  it("forgets focus when the view is hidden", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const fake = show(counterView);
    fake.fire("message", { focused: true, type: "focus" });
    fake.setVisible(false);
    fake.setVisible(true);

    await counterView.toggle();

    expect(commands.executeCommand).toHaveBeenCalledWith(`${VIEW_ID}.focus`);
  });

  it("holds a reset until the page is ready", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const fake = show(counterView);

    await counterView.reset();

    expect(fake.postMessage).not.toHaveBeenCalled();

    fake.fire("message", { type: "ready" });

    expect(fake.postMessage).toHaveBeenCalledExactlyOnceWith({
      type: "reset",
    });
  });

  it("reveals a closed view to reset it", async () => {
    await createCounterView(Uri.file("/ext")).reset();

    expect(commands.executeCommand).toHaveBeenCalledWith(`${VIEW_ID}.focus`);
  });

  it("ignores messages that are not in the protocol", async () => {
    const counterView = createCounterView(Uri.file("/ext"));
    const fake = show(counterView);
    fake.fire("message", { type: "focus" });

    await counterView.toggle();

    expect(commands.executeCommand).toHaveBeenCalledWith(`${VIEW_ID}.focus`);
  });
});
