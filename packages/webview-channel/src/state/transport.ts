// A transport moves plain values between the two sides. The channel puts
// envelopes on it; it knows nothing of protocols. The adapters below take
// the VS Code objects structurally, so this package never imports `vscode`.

/** Moves values to the other side and reports what arrives. */
export interface Transport {
  readonly post: (message: unknown) => void;
  /** Start listening. Returns the function that stops it. */
  readonly listen: (listener: (message: unknown) => void) => () => void;
}

/** The part of a vscode.Webview that the host side needs. */
export interface WebviewLike {
  readonly postMessage: (message: unknown) => PromiseLike<boolean>;
  readonly onDidReceiveMessage: (listener: (message: unknown) => void) => {
    readonly dispose: () => unknown;
  };
}

/** The part of acquireVsCodeApi() that the webview side needs. */
export interface VsCodeApiLike {
  readonly postMessage: (message: unknown) => void;
}

/** The part of a window that delivers messages to the webview. */
export interface MessageTarget {
  readonly addEventListener: (
    type: "message",
    listener: (event: { readonly data: unknown }) => void,
  ) => void;
  readonly removeEventListener: (
    type: "message",
    listener: (event: { readonly data: unknown }) => void,
  ) => void;
}

/**
 * The host end: talk to a webview from the extension.
 *
 * @param webview - The `webview` of a WebviewView or WebviewPanel.
 * @returns The transport.
 */
export const webviewTransport = (webview: WebviewLike): Transport => ({
  listen: (listener) => {
    const subscription = webview.onDidReceiveMessage(listener);
    return () => {
      subscription.dispose();
    };
  },
  post: (message) => {
    // A webview's postMessage has no target origin, unlike window.postMessage.
    // It rejects only once the webview is gone, when nobody is left to read.
    // oxlint-disable-next-line unicorn/require-post-message-target-origin, promise/prefer-await-to-then
    Promise.resolve(webview.postMessage(message)).catch(() => {
      // Nothing to deliver to.
    });
  },
});

/**
 * The webview end: talk to the extension from the page.
 *
 * @param api - What acquireVsCodeApi() returned.
 * @param target - Where host messages arrive; the page's window.
 * @returns The transport.
 */
export const vsCodeApiTransport = (
  api: VsCodeApiLike,
  target: MessageTarget,
): Transport => ({
  listen: (listener) => {
    const onMessage = (event: { readonly data: unknown }): void => {
      listener(event.data);
    };
    target.addEventListener("message", onMessage);
    return () => {
      target.removeEventListener("message", onMessage);
    };
  },
  post: (message) => {
    // The webview API delivers to the extension; there is no origin.
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    api.postMessage(message);
  },
});

/**
 * Two transports joined to each other, for tests and for running a page
 * without VS Code. Delivery is asynchronous, as it is in a real webview.
 *
 * @returns The host end and the webview end.
 */
export const createTransportPair = (): readonly [Transport, Transport] => {
  const listeners: [
    Set<(message: unknown) => void>,
    Set<(message: unknown) => void>,
  ] = [new Set(), new Set()];
  const end = (mine: number): Transport => ({
    listen: (listener) => {
      listeners[mine]?.add(listener);
      return () => {
        listeners[mine]?.delete(listener);
      };
    },
    post: (message) => {
      // A copy, as structured clone makes one across a real boundary.
      const copy: unknown = structuredClone(message);
      queueMicrotask(() => {
        for (const listener of listeners[1 - mine] ?? []) {
          listener(copy);
        }
      });
    },
  });
  return [end(0), end(1)];
};
