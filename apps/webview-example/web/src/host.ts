// The page's view of the extension: the typed channel, plus the webview state
// that VS Code keeps across reloads. Under `vite dev` or in tests there is no
// extension, so a stand-in keeps the state in memory.

import type { Transport, WebviewChannel } from "@ryangreenup/webview-channel";

import {
  createTransportPair,
  createWebviewChannel,
  vsCodeApiTransport,
} from "@ryangreenup/webview-channel";

import { counterProtocol } from "./protocol";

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
  readonly channel: WebviewChannel<typeof counterProtocol>;
  readonly getState: () => unknown;
  readonly setState: (state: unknown) => void;
}

/**
 * Make a host that has no extension behind it.
 *
 * @param initial - The state that getState returns until setState is called.
 * @param transport - The page's end of the channel. Tests pass one end of
 * createTransportPair() and play the extension on the other.
 * @returns A host that keeps state in memory.
 */
const createMemoryHost = (
  initial?: unknown,
  transport: Transport = createTransportPair()[1],
): Host => {
  let state = initial;
  return {
    channel: createWebviewChannel(counterProtocol, transport),
    getState: () => state,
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
    channel: createWebviewChannel(
      counterProtocol,
      vsCodeApiTransport(api, globalThis),
    ),
    getState: () => api.getState(),
    setState: (state) => {
      api.setState(state);
    },
  };
};

export { acquireHost, createMemoryHost, type Host };
