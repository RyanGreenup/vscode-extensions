// The page's view of the extension: the typed channel. Under `vite dev` or in
// tests there is no extension, so a stand-in channel talks to nobody unless a
// test plays the extension on the other end of a transport pair.

import type { Transport, WebviewChannel } from "@ryangreenup/webview-channel";

import {
  createTransportPair,
  createWebviewChannel,
  vsCodeApiTransport,
} from "@ryangreenup/webview-channel";

import { rangerProtocol } from "./protocol";

/** The API that VS Code gives every webview. */
interface VsCodeApi {
  readonly postMessage: (message: unknown) => void;
}

declare global {
  // Defined by VS Code in every webview. It may only be called once.
  // oxlint-disable-next-line no-var, vars-on-top
  var acquireVsCodeApi: (() => VsCodeApi) | undefined;
}

/** The channel to the extension. */
type HostChannel = WebviewChannel<typeof rangerProtocol>;

// Deleting or copying a large folder can take a while; the default ten
// seconds would fail a request that is still running.
const REQUEST_TIMEOUT_MS = 120_000;

/**
 * Make a channel that has no extension behind it.
 *
 * @param transport - The page's end. Tests pass one end of
 * createTransportPair() and play the extension on the other.
 * @returns The channel.
 */
const createMemoryChannel = (
  transport: Transport = createTransportPair()[1],
): HostChannel =>
  createWebviewChannel(rangerProtocol, transport, {
    timeoutMs: REQUEST_TIMEOUT_MS,
  });

/**
 * Get the channel to the extension, or a stand-in outside VS Code.
 *
 * @returns The channel for this page.
 */
const acquireChannel = (): HostChannel => {
  const api = globalThis.acquireVsCodeApi?.();
  if (api === undefined) {
    return createMemoryChannel();
  }
  return createWebviewChannel(
    rangerProtocol,
    vsCodeApiTransport(api, globalThis),
    { timeoutMs: REQUEST_TIMEOUT_MS },
  );
};

export { acquireChannel, createMemoryChannel, type HostChannel };
