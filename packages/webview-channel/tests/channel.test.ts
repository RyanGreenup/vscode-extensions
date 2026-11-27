import { setTimeout } from "node:timers/promises";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { z } from "zod/mini";

import type {
  ChannelError,
  HostChannel,
  WebviewChannel,
} from "../src/index.js";

import {
  createHostChannel,
  defineProtocol,
  createTransportPair,
  createWebviewChannel,
} from "../src/index.js";

vi.setConfig({ testTimeout: 5000 });

/** A small protocol with every kind of message, used across the tests. */
const testProtocol = defineProtocol({
  host: {
    events: { focus: z.object({ focused: z.boolean() }) },
    requests: {
      add: {
        params: z.object({ a: z.number(), b: z.number() }),
        result: z.number(),
      },
    },
  },
  webview: {
    events: { reset: z.undefined() },
    requests: { getCount: { params: z.undefined(), result: z.number() } },
  },
});

const settle = async (): Promise<void> => {
  // Let queued microtasks and the transport deliveries run.
  await setTimeout(0);
};

interface Connected {
  readonly host: HostChannel<typeof testProtocol>;
  readonly onError: ReturnType<typeof vi.fn<(error: ChannelError) => void>>;
  readonly webview: WebviewChannel<typeof testProtocol>;
}

const connect = (): Connected => {
  const onError = vi.fn<(error: ChannelError) => void>();
  const [hostEnd, webviewEnd] = createTransportPair();
  const host = createHostChannel(testProtocol, { onError, timeoutMs: 50 });
  const webview = createWebviewChannel(testProtocol, webviewEnd, {
    onError,
    timeoutMs: 50,
  });
  host.attach(hostEnd);
  return { host, onError, webview };
};

describe("events", () => {
  it("delivers a typed event from the webview to the host", async () => {
    const { host, webview } = connect();
    const seen = vi.fn<(focused: boolean) => void>();
    host.on("focus", (payload) => {
      expectTypeOf(payload).toEqualTypeOf<{ focused: boolean }>();
      seen(payload.focused);
    });

    webview.send("focus", { focused: true });
    await settle();

    expect(seen).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("holds host events until the page is ready", async () => {
    const { host, webview } = connect();
    const reset = vi.fn<() => void>();
    webview.on("reset", reset);

    host.send("reset");
    await settle();

    expect(reset).not.toHaveBeenCalled();
    expect(host.isOpen()).toBe(false);

    webview.ready();
    await settle();

    expect(reset).toHaveBeenCalledOnce();
    expect(host.isOpen()).toBe(true);
  });

  it("stops delivering after unsubscribe", async () => {
    const { host, webview } = connect();
    const seen = vi.fn<() => void>();
    const off = host.on("focus", seen);
    off();

    webview.send("focus", { focused: false });
    await settle();

    expect(seen).not.toHaveBeenCalled();
  });

  it("drops and reports an invalid payload", async () => {
    const onError = vi.fn<(error: ChannelError) => void>();
    const host = createHostChannel(testProtocol, { onError });
    const seen = vi.fn<() => void>();
    host.on("focus", seen);
    const [hostEnd, page] = createTransportPair();
    host.attach(hostEnd);

    // What a misbehaving page could send, past the compile-time types.
    page.post({
      kind: "event",
      payload: { focused: "yes" },
      tag: "webview-channel",
      type: "focus",
    });
    await settle();

    expect(seen).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledOnce();
  });
});

describe("requests", () => {
  it("answers a request with the validated result", async () => {
    const { host, webview } = connect();
    webview.handle("getCount", () => 7);
    webview.ready();

    const count = host.request("getCount");

    expectTypeOf(count).toEqualTypeOf<Promise<number>>();
    await expect(count).resolves.toBe(7);
  });

  it("passes typed params to the handler", async () => {
    const { host, webview } = connect();
    host.handle("add", ({ a, b }) => a + b);

    await expect(webview.request("add", { a: 2, b: 3 })).resolves.toBe(5);
  });

  it("rejects when the handler throws", async () => {
    const { host, webview } = connect();
    host.handle("add", () => {
      throw new Error("no maths today");
    });

    await expect(webview.request("add", { a: 1, b: 1 })).rejects.toThrow(
      "no maths today",
    );
  });

  it("rejects when nobody handles the request", async () => {
    const { webview } = connect();

    await expect(webview.request("add", { a: 1, b: 1 })).rejects.toThrow(
      'No handler for request "add"',
    );
  });

  it("rejects a result that fails its schema", async () => {
    const { host, webview } = connect();
    // A handler that breaks the contract at runtime, past the types.
    // @ts-expect-error The result must be a number.
    webview.handle("getCount", () => "seven");
    webview.ready();

    await expect(host.request("getCount")).rejects.toThrow("Invalid result");
  });

  it("times out when the page never becomes ready", async () => {
    const { host } = connect();

    await expect(host.request("getCount")).rejects.toThrow("timed out");
  });

  it("fails waiting requests when the webview goes away", async () => {
    const { host, webview } = connect();
    webview.handle("getCount", async () => {
      await settle();
      return 1;
    });
    webview.ready();
    await settle();
    const count = host.request("getCount");

    host.detach();

    await expect(count).rejects.toThrow("went away");
  });
});

describe("types", () => {
  it("rejects unknown names and wrong payloads at compile time", async () => {
    const { host, webview } = connect();

    // @ts-expect-error The host does not send "focus"; it receives it.
    host.send("focus", { focused: true });
    // @ts-expect-error The payload must match the schema.
    webview.send("focus", { focused: "yes" });
    host.handle("add", ({ a, b }) => a + b);
    // @ts-expect-error "add" needs params.
    const missing = webview.request("add");

    await expect(missing).rejects.toThrow("Invalid");
  });
});
