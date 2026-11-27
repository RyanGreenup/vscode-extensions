import type { Component } from "solid-js";

import { createSignal, onSettled } from "solid-js";

import type { Host } from "./host";

import { Counter } from "./components/counter";
import { toPageState } from "./protocol";

/**
 * Make the page: a counter that survives the webview being hidden or
 * reloaded. The host is fixed for the life of the page, so it is bound here
 * rather than passed as a (reactive) prop.
 *
 * The extension keeps the webview alive while it is hidden
 * (retainContextWhenHidden), so the signal itself survives a hide. The count
 * is also written to the webview state, which VS Code keeps across a window
 * reload.
 *
 * @param host - The extension, or a stand-in for it.
 * @returns The root component.
 */
const createApp = (host: Host): Component => {
  const { channel } = host;
  // The extension cannot see where keyboard focus is inside the webview,
  // so the page tells it; the toggle command decides on that.
  const onFocus = (): void => {
    channel.send("focus", { focused: true });
  };
  const onBlur = (): void => {
    channel.send("focus", { focused: false });
  };

  return () => {
    const [count, setCount] = createSignal(toPageState(host.getState()).count);

    const save = (next: number): void => {
      setCount(next);
      host.setState({ count: next });
    };

    onSettled(() => {
      const stops = [
        channel.on("reset", () => {
          save(0);
        }),
        // Solid applies signal writes on the next microtask, so a request
        // that arrives right after a reset would read the old count. The
        // saved state is written at once, so answer from that.
        channel.handle("getCount", () => toPageState(host.getState()).count),
      ];
      globalThis.addEventListener("focus", onFocus);
      globalThis.addEventListener("blur", onBlur);
      // Handlers are in place: let the extension's queued messages through.
      channel.ready();
      return () => {
        for (const stop of stops) {
          stop();
        }
        globalThis.removeEventListener("focus", onFocus);
        globalThis.removeEventListener("blur", onBlur);
      };
    });

    return (
      <main>
        <h1>Webview Example</h1>
        <Counter
          count={count()}
          onIncrement={() => {
            save(count() + 1);
          }}
        />
        <p>Hide this view and open it again: the count is still here.</p>
      </main>
    );
  };
};

export { createApp };
