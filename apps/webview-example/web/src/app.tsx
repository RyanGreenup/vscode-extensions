import type { Component } from "solid-js";

import { createSignal, onSettled } from "solid-js";

import type { Host } from "./host";

import { Counter } from "./components/counter";
import { isToWebview, toPageState } from "./protocol";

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
  // The extension cannot see where keyboard focus is inside the webview,
  // so the page tells it; the toggle command decides on that.
  const onFocus = (): void => {
    host.send({ focused: true, type: "focus" });
  };
  const onBlur = (): void => {
    host.send({ focused: false, type: "focus" });
  };

  return () => {
    const [count, setCount] = createSignal(toPageState(host.getState()).count);

    const save = (next: number): void => {
      setCount(next);
      host.setState({ count: next });
    };
    const onMessage = (event: Readonly<MessageEvent<unknown>>): void => {
      if (isToWebview(event.data)) {
        save(0);
      }
    };

    onSettled(() => {
      globalThis.addEventListener("message", onMessage);
      globalThis.addEventListener("focus", onFocus);
      globalThis.addEventListener("blur", onBlur);
      host.send({ type: "ready" });
      return () => {
        globalThis.removeEventListener("message", onMessage);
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
