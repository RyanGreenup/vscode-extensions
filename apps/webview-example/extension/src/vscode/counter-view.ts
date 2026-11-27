// The webview view that shows the counter page, and the actions the commands
// run on it. Everything here talks to the VS Code API; the decisions live in
// src/core, and the messaging in @ryangreenup/webview-channel.

import type { Disposable, Webview, WebviewView } from "vscode";

import {
  createHostChannel,
  webviewTransport,
} from "@ryangreenup/webview-channel";
import { counterProtocol } from "@ryangreenup/webview-example-web/protocol";
import { randomBytes } from "node:crypto";
import { commands, Uri, window } from "vscode";

import { pageHtml } from "../core/html.js";
import { toggleAction } from "../core/toggle.js";

/** The view id, as declared under contributes.views in package.json. */
const VIEW_ID = "webview-example.counter";

const NONCE_BYTES = 16;

/** The counter view: a provider for VS Code, and the actions on it. */
interface CounterView {
  /** Stop talking to the page. VS Code disposes the view itself. */
  readonly dispose: () => void;
  /** Set the count back to zero, showing the view if it is closed. */
  readonly reset: () => Promise<void>;
  /** Called by VS Code the first time the view is shown. */
  readonly resolveWebviewView: (view: WebviewView) => void;
  /** Ask the page for its count and show it in a notification. */
  readonly showCount: () => Promise<void>;
  /** Focus the view, or hide it when it already has focus. */
  readonly toggle: () => Promise<void>;
}

const reveal = (): Thenable<unknown> =>
  commands.executeCommand(`${VIEW_ID}.focus`);

const writePage = (webview: Webview, assetRoot: Uri): void => {
  const asset = (name: string): string =>
    webview.asWebviewUri(Uri.joinPath(assetRoot, name)).toString();
  webview.options = { enableScripts: true, localResourceRoots: [assetRoot] };
  webview.html = pageHtml({
    cspSource: webview.cspSource,
    nonce: randomBytes(NONCE_BYTES).toString("base64url"),
    scriptUri: asset("webview.js"),
    styleUri: asset("webview.css"),
  });
};

/**
 * Build the counter view.
 *
 * Register it with retainContextWhenHidden, so hiding the view keeps the page
 * running and showing it again is instant. The channel outlives the view:
 * what it sends before the page is ready waits for it.
 *
 * @param extensionUri - Where the extension is installed.
 * @returns The view.
 */
const createCounterView = (extensionUri: Readonly<Uri>): CounterView => {
  const assetRoot = Uri.joinPath(extensionUri, "dist", "webview");
  const channel = createHostChannel(counterProtocol);
  const state: { view: WebviewView | undefined; focused: boolean } = {
    focused: false,
    view: undefined,
  };
  let listeners: Disposable[] = [];

  channel.on("focus", ({ focused }) => {
    state.focused = focused;
  });

  const forget = (): void => {
    for (const listener of listeners) {
      listener.dispose();
    }
    listeners = [];
    channel.detach();
    Object.assign(state, { focused: false, view: undefined });
  };

  const showIfClosed = async (): Promise<void> => {
    if (state.view === undefined) {
      await reveal();
    }
  };

  return {
    dispose: () => {
      forget();
      channel.dispose();
    },
    reset: async () => {
      channel.send("reset");
      await showIfClosed();
    },
    resolveWebviewView: (view) => {
      forget();
      state.view = view;
      channel.attach(webviewTransport(view.webview));
      writePage(view.webview, assetRoot);
      listeners = [
        view.onDidChangeVisibility(() => {
          if (!view.visible) {
            state.focused = false;
          }
        }),
        view.onDidDispose(forget),
      ];
    },
    showCount: async () => {
      const count = channel.request("getCount");
      await showIfClosed();
      try {
        await window.showInformationMessage(`Count: ${String(await count)}`);
      } catch (error: unknown) {
        const reason = error instanceof Error ? error.message : String(error);
        await window.showErrorMessage(`Could not read the count: ${reason}`);
      }
    },
    toggle: async () => {
      const action = toggleAction({
        focused: state.focused,
        visible: state.view?.visible ?? false,
      });
      // The view lives in the bottom panel, so hiding it closes the panel.
      // VS Code has no command to hide one view; if the user drags the view
      // elsewhere, this still closes the panel.
      await (action === "hide"
        ? commands.executeCommand("workbench.action.closePanel")
        : reveal());
    },
  };
};

export { type CounterView, createCounterView, VIEW_ID };
