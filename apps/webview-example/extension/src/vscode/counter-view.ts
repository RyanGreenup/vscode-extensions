// The webview view that shows the counter page, and the actions the commands
// run on it. Everything here talks to the VS Code API; the decisions live in
// src/core.

import type { ToWebview } from "@ryangreenup/webview-example-web/protocol";
import type { Disposable, Webview, WebviewView } from "vscode";

import { isFromWebview } from "@ryangreenup/webview-example-web/protocol";
import { randomBytes } from "node:crypto";
import { commands, Uri } from "vscode";

import { pageHtml } from "../core/html.js";
import { toggleAction } from "../core/toggle.js";

/** The view id, as declared under contributes.views in package.json. */
const VIEW_ID = "webview-example.counter";

const NONCE_BYTES = 16;

/** The counter view: a provider for VS Code, and the actions on it. */
interface CounterView {
  /** Forget the current view. VS Code disposes the view itself. */
  readonly dispose: () => void;
  /** Set the count back to zero, showing the view if it is closed. */
  readonly reset: () => Promise<void>;
  /** Called by VS Code the first time the view is shown. */
  readonly resolveWebviewView: (view: WebviewView) => void;
  /** Focus the view, or hide it when it already has focus. */
  readonly toggle: () => Promise<void>;
}

/** What the extension knows about the page in the current view. */
interface Session {
  view: WebviewView | undefined;
  /** The page has loaded and listens for messages. */
  ready: boolean;
  /** The page has keyboard focus. */
  focused: boolean;
  /** Messages that wait for the page to be ready. */
  pending: ToWebview[];
  listeners: Disposable[];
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

// Send what is pending, once there is a page to read it.
const flush = (session: Session): void => {
  const { view } = session;
  if (view === undefined || !session.ready) {
    return;
  }
  for (const message of session.pending) {
    // A webview's postMessage has no target origin, unlike window.postMessage.
    // It only fails once the view is gone, and then the message has no reader.
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    Promise.resolve(view.webview.postMessage(message)).catch(() => {
      // Nothing to deliver to.
    });
  }
  session.pending = [];
};

const forget = (session: Session): void => {
  for (const listener of session.listeners) {
    listener.dispose();
  }
  Object.assign(session, {
    focused: false,
    listeners: [],
    ready: false,
    view: undefined,
  });
};

const listen = (session: Session, view: WebviewView): Disposable[] => [
  view.webview.onDidReceiveMessage((message: unknown) => {
    if (!isFromWebview(message)) {
      return;
    }
    if (message.type === "ready") {
      session.ready = true;
      flush(session);
    } else {
      session.focused = message.focused;
    }
  }),
  view.onDidChangeVisibility(() => {
    if (!view.visible) {
      session.focused = false;
    }
  }),
  view.onDidDispose(() => {
    forget(session);
  }),
];

/**
 * Build the counter view.
 *
 * Register it with retainContextWhenHidden, so hiding the view keeps the page
 * running and showing it again is instant.
 *
 * @param extensionUri - Where the extension is installed.
 * @returns The view.
 */
const createCounterView = (extensionUri: Readonly<Uri>): CounterView => {
  const assetRoot = Uri.joinPath(extensionUri, "dist", "webview");
  const session: Session = {
    focused: false,
    listeners: [],
    pending: [],
    ready: false,
    view: undefined,
  };

  return {
    dispose: () => {
      forget(session);
    },
    reset: async () => {
      if (!session.pending.some(({ type }) => type === "reset")) {
        session.pending.push({ type: "reset" });
      }
      flush(session);
      if (session.view === undefined) {
        await reveal();
      }
    },
    resolveWebviewView: (view) => {
      forget(session);
      session.view = view;
      writePage(view.webview, assetRoot);
      session.listeners = listen(session, view);
    },
    toggle: async () => {
      const action = toggleAction({
        focused: session.focused,
        visible: session.view?.visible ?? false,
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
