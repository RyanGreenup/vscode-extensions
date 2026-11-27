import { setTimeout } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";

import type { MessageTarget, WebviewLike } from "../src/index.js";

import { vsCodeApiTransport, webviewTransport } from "../src/index.js";

vi.setConfig({ testTimeout: 5000 });

describe("webviewTransport", () => {
  it("posts to the webview and listens on onDidReceiveMessage", () => {
    const dispose = vi.fn<() => void>();
    const listeners: ((message: unknown) => void)[] = [];
    const webview: WebviewLike = {
      onDidReceiveMessage: (listener) => {
        listeners.push(listener);
        return { dispose };
      },
      postMessage: vi.fn<WebviewLike["postMessage"]>(() =>
        Promise.resolve(true),
      ),
    };
    const transport = webviewTransport(webview);
    const seen = vi.fn<(message: unknown) => void>();

    const stop = transport.listen(seen);
    listeners[0]?.("hello");
    transport.post("out");
    stop();

    expect(seen).toHaveBeenCalledWith("hello");
    expect(webview.postMessage).toHaveBeenCalledWith("out");
    expect(dispose).toHaveBeenCalledOnce();
  });

  it("swallows a post to a disposed webview", async () => {
    const transport = webviewTransport({
      onDidReceiveMessage: () => ({ dispose: vi.fn<() => void>() }),
      postMessage: () => Promise.reject(new Error("Webview is disposed")),
    });

    expect(() => {
      transport.post("late");
    }).not.toThrow();

    // An unhandled rejection would fail the run once the microtasks drain.
    await setTimeout(0);
  });
});

describe("vsCodeApiTransport", () => {
  it("posts with the api and listens on the window", () => {
    type Listener = (event: { readonly data: unknown }) => void;
    const listeners = new Set<Listener>();
    const target: MessageTarget = {
      addEventListener: (_type, listener) => {
        listeners.add(listener);
      },
      removeEventListener: (_type, listener) => {
        listeners.delete(listener);
      },
    };
    const dispatch = (data: unknown): void => {
      for (const listener of listeners) {
        listener({ data });
      }
    };
    const api = { postMessage: vi.fn<(message: unknown) => void>() };
    const transport = vsCodeApiTransport(api, target);
    const seen = vi.fn<(message: unknown) => void>();

    const stop = transport.listen(seen);
    dispatch(1);
    stop();
    dispatch(2);
    transport.post("out");

    expect(seen).toHaveBeenCalledExactlyOnceWith(1);
    expect(api.postMessage).toHaveBeenCalledWith("out");
  });
});
