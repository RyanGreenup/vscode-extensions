import { fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";

import type { Host } from "./host";

import { createApp } from "./app";
import { createMemoryHost } from "./host";

vi.setConfig({ testTimeout: 5000 });

interface SpyHost extends Host {
  readonly send: ReturnType<typeof vi.fn<Host["send"]>>;
  readonly setState: ReturnType<typeof vi.fn<Host["setState"]>>;
}

const spyHost = (initial?: unknown): SpyHost => {
  const memory = createMemoryHost(initial);
  return {
    getState: () => memory.getState(),
    send: vi.fn<Host["send"]>(),
    setState: vi.fn<Host["setState"]>((state) => {
      memory.setState(state);
    }),
  };
};

const mount = (host: Host): HTMLElement => {
  const App = createApp(host);
  const screen = render(() => <App />);
  flush();
  return screen.getByRole("button");
};

describe("createApp", () => {
  it("starts from the saved count", () => {
    expect(mount(spyHost({ count: 5 })).textContent).toBe("Clicks: 5");
  });

  it("saves the count on every click", () => {
    const host = spyHost();
    const button = mount(host);

    fireEvent.click(button);
    flush();

    expect(button.textContent).toBe("Clicks: 1");
    expect(host.setState).toHaveBeenLastCalledWith({ count: 1 });
  });

  it("tells the extension it is ready", () => {
    const host = spyHost();
    mount(host);

    expect(host.send).toHaveBeenCalledWith({ type: "ready" });
  });

  it("resets when the extension says so", () => {
    const host = spyHost({ count: 9 });
    const button = mount(host);

    globalThis.dispatchEvent(
      new MessageEvent("message", { data: { type: "reset" } }),
    );
    flush();

    expect(button.textContent).toBe("Clicks: 0");
    expect(host.setState).toHaveBeenLastCalledWith({ count: 0 });
  });
});
