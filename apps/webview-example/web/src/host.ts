// The page's view of the extension. Inside a webview this wraps the API from
// acquireVsCodeApi(); under `vite dev` or in tests there is no extension, so a
// stand-in keeps the state in memory and drops the messages.

import type { FromWebview } from "./protocol";

/** The API that VS Code gives every webview. */
interface VsCodeApi {
  readonly getState: () => unknown;
  readonly postMessage: (message: unknown) => void;
  readonly setState: (state: unknown) => void;
}

declare global {
  // Defined by VS Code in every webview. It may only be called once.
  // oxlint-disable-next-line no-var, vars-on-top
  var acquireVsCodeApi: (() => VsCodeApi) | undefined;
}

/** What the page needs from the webview. */
interface Host {
  readonly getState: () => unknown;
  readonly send: (message: FromWebview) => void;
  readonly setState: (state: unknown) => void;
}

/**
 * Make a host that has no extension behind it.
 *
 * @param initial - The state that getState returns until setState is called.
 * @returns A host that keeps state in memory and ignores messages.
 */
const createMemoryHost = (initial?: unknown): Host => {
  let state = initial;
  return {
    getState: () => state,
    send: () => {
      // No extension to tell.
    },
    setState: (next) => {
      state = next;
    },
  };
};

/**
 * Get the webview API, or a stand-in outside VS Code.
 *
 * @returns The host for this page.
 */
const acquireHost = (): Host => {
  const api = globalThis.acquireVsCodeApi?.();
  if (api === undefined) {
    return createMemoryHost();
  }
  return {
    getState: () => api.getState(),
    send: (message) => {
      // The webview API delivers to the extension; there is no origin.
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      api.postMessage(message);
    },
    setState: (state) => {
      api.setState(state);
    },
  };
};

export { acquireHost, createMemoryHost, type Host };
