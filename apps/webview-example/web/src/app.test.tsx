import type { HostChannel } from "@ryangreenup/webview-channel";

import {
  createHostChannel,
  createTransportPair,
} from "@ryangreenup/webview-channel";
import { fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";

import type { Host } from "./host";

import { createApp } from "./app";
import { createMemoryHost } from "./host";
import { counterProtocol } from "./protocol";

vi.setConfig({ testTimeout: 5000 });

interface Mounted {
  readonly button: HTMLElement;
  readonly extension: HostChannel<typeof counterProtocol>;
  readonly host: Host;
}

/** Render the page, with a host channel playing the extension. */
const mount = (initial?: unknown): Mounted => {
  const [extensionEnd, pageEnd] = createTransportPair();
  const extension = createHostChannel(counterProtocol);
  extension.attach(extensionEnd);
  const host = createMemoryHost(initial, pageEnd);
  const App = createApp(host);
  const screen = render(() => <App />);
  flush();
  return { button: screen.getByRole("button"), extension, host };
};

describe("createApp", () => {
  it("starts from the saved count", () => {
    expect(mount({ count: 5 }).button.textContent).toBe("Clicks: 5");
  });

  it("saves the count on every click", () => {
    const { button, host } = mount();

    fireEvent.click(button);
    flush();

    expect(button.textContent).toBe("Clicks: 1");
    expect(host.getState()).toStrictEqual({ count: 1 });
  });

  it("answers the extension's count request", async () => {
    const { button, extension } = mount({ count: 2 });
    fireEvent.click(button);
    flush();

    await expect(extension.request("getCount")).resolves.toBe(3);
  });

  it("resets when the extension says so", async () => {
    const { button, extension, host } = mount({ count: 9 });

    extension.send("reset");
    // The count request is answered after the reset, in order.
    await expect(extension.request("getCount")).resolves.toBe(0);
    flush();

    expect(button.textContent).toBe("Clicks: 0");
    expect(host.getState()).toStrictEqual({ count: 0 });
  });
});
