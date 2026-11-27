// The counter page as a dialog: an editor tab that, while open, fills the
// editor area. Everything here talks to the VS Code API; the decisions live
// in src/core, the messaging in @ryangreenup/webview-channel and the layout
// animation in @ryangreenup/editor-layout.

import type { LayoutFocuser } from "@ryangreenup/editor-layout";
import type { HostChannel } from "@ryangreenup/webview-channel";
import type { TextEditor, Webview, WebviewPanel } from "vscode";

import {
  createHostChannel,
  webviewTransport,
} from "@ryangreenup/webview-channel";
import { counterProtocol } from "@ryangreenup/webview-example-web/protocol";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { commands, Uri, ViewColumn, window } from "vscode";

import { pageHtml } from "../core/html.js";
import { toggleAction } from "../core/toggle.js";

/** The panel's view type. A serializer restores it after a reload. */
const VIEW_TYPE = "webview-example.counter";

const NONCE_BYTES = 16;

/** The counter dialog, and the actions the commands run on it. */
interface CounterDialog {
  /** Put the layout back and stop talking to the page. */
  readonly dispose: () => void;
  /** Set the count back to zero, opening the dialog if there is no page. */
  readonly reset: () => Promise<void>;
  /** Take over a panel that VS Code restored after a window reload. */
  readonly restore: (panel: WebviewPanel) => void;
  /**
   * Ask the page for its count and show it in a notification.
   *
   * @returns The count, so `executeCommand` callers get it too.
   */
  readonly showCount: () => Promise<number | undefined>;
  /** Open the dialog, focus it, or dismiss it when it has focus. */
  readonly toggle: () => Promise<void>;
}

interface CounterDialogOptions {
  readonly extensionUri: Readonly<Uri>;
  /** Grows the dialog's editor group while it is open. */
  readonly focuser: LayoutFocuser;
}

/** One opening of the dialog, from open to dismiss. */
interface Session {
  readonly dismiss: () => void;
  /** Settles once the layout is back and focus has returned. */
  readonly done: Promise<void>;
}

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

// Give focus back to what had it before the dialog opened. The panel stays
// open as a background tab, so the page keeps running.
const returnFocus = async (previous: TextEditor | undefined): Promise<void> => {
  if (previous === undefined) {
    await commands.executeCommand(
      "workbench.action.openPreviousRecentlyUsedEditorInGroup",
    );
    return;
  }
  await window.showTextDocument(previous.document, {
    preserveFocus: false,
    selection: previous.selection,
    viewColumn: previous.viewColumn ?? ViewColumn.Active,
  });
};

// A new panel in the active group, with focus. retainContextWhenHidden keeps
// the page running while the panel is a background tab.
const newPanel = (assetRoot: Uri): WebviewPanel =>
  window.createWebviewPanel(
    VIEW_TYPE,
    "Counter",
    { preserveFocus: false, viewColumn: ViewColumn.Active },
    {
      enableScripts: true,
      localResourceRoots: [assetRoot],
      retainContextWhenHidden: true,
    },
  );

// Show a notification without waiting for the user to close it.
const notify = (show: () => PromiseLike<unknown>): void => {
  // oxlint-disable-next-line promise/prefer-await-to-then
  Promise.resolve(show()).catch(() => {
    // A notification that cannot be shown has nobody to tell.
  });
};

// The count, also shown to the user; undefined when the page cannot answer.
const reportCount = async (
  count: PromiseLike<number>,
): Promise<number | undefined> => {
  try {
    const value = await count;
    notify(() => window.showInformationMessage(`Count: ${String(value)}`));
    return value;
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : String(error);
    notify(() =>
      window.showErrorMessage(`Could not read the count: ${reason}`),
    );
    return undefined;
  }
};

interface SessionInput {
  readonly focuser: LayoutFocuser;
  readonly leafIndex: number;
  /** Called once the session is over, whether it ended well or not. */
  readonly onEnd: () => void;
  /** The editor to give focus back to. */
  readonly previous: TextEditor | undefined;
}

/**
 * Start one opening of the dialog: note the layout, grow the group, and wait
 * for dismiss() to put both layout and focus back.
 *
 * @param input - The focuser, the group to grow, and where focus goes after.
 * @returns The session, and a promise that settles once the group has grown.
 */
const startSession = (
  input: SessionInput,
): { readonly opened: Promise<unknown>; readonly session: Session } => {
  const signals = new EventTarget();
  const emit = (name: string): void => {
    signals.dispatchEvent(new Event(name));
  };
  // Listen before anything can emit, so no signal is missed.
  const opened = once(signals, "opened");
  const dismissed = once(signals, "dismissed");
  const done = (async (): Promise<void> => {
    try {
      // The layout is noted, grown, and restored once dismissed settles.
      await input.focuser.whileFocused(input.leafIndex, async () => {
        emit("opened");
        await dismissed;
      });
      await returnFocus(input.previous);
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : String(error);
      await window.showErrorMessage(`The counter dialog failed: ${reason}`);
    } finally {
      input.onEnd();
      // Do not leave the opener waiting if growing the group failed.
      emit("opened");
    }
  })();
  return {
    opened,
    session: {
      dismiss: () => {
        emit("dismissed");
      },
      done,
    },
  };
};

/** What the dialog holds between commands. */
interface DialogState {
  panel: WebviewPanel | undefined;
  session: Session | undefined;
}

/** What a panel is wired to when the dialog takes it over. */
interface Wiring {
  readonly assetRoot: Uri;
  readonly channel: HostChannel<typeof counterProtocol>;
  readonly extensionUri: Readonly<Uri>;
  readonly state: DialogState;
}

// Take over a panel: write the page, connect the channel, and end the
// dialog when the tab is closed.
const adoptPanel = (wiring: Wiring, panel: WebviewPanel): WebviewPanel => {
  const { assetRoot, channel, extensionUri, state } = wiring;
  state.panel = panel;
  panel.iconPath = Uri.joinPath(extensionUri, "media", "counter.svg");
  channel.attach(webviewTransport(panel.webview));
  writePage(panel.webview, assetRoot);
  panel.onDidDispose(() => {
    channel.detach();
    state.panel = undefined;
    // Closing the tab ends the dialog too, so the layout goes back.
    state.session?.dismiss();
  });
  return panel;
};

/**
 * Build the counter dialog.
 *
 * The panel is created with retainContextWhenHidden, so when the dialog is
 * dismissed the page keeps running in a background tab, and opening it again
 * is instant. The channel outlives the panel: what it sends before the page is
 * ready waits for it.
 *
 * @param options - Where the extension is installed, and the layout focuser.
 * @returns The dialog.
 */
const createCounterDialog = (options: CounterDialogOptions): CounterDialog => {
  const { extensionUri, focuser } = options;
  const assetRoot = Uri.joinPath(extensionUri, "dist", "webview");
  const channel = createHostChannel(counterProtocol);
  const state: DialogState = { panel: undefined, session: undefined };

  const wiring: Wiring = { assetRoot, channel, extensionUri, state };
  const adopt = (panel: WebviewPanel): WebviewPanel =>
    adoptPanel(wiring, panel);

  // Bring the panel to the front of its group with focus, making it first.
  const showPanel = (): WebviewPanel => {
    if (state.panel !== undefined) {
      state.panel.reveal(state.panel.viewColumn, false);
      return state.panel;
    }
    return adopt(newPanel(assetRoot));
  };

  const open = async (): Promise<void> => {
    // Note what had focus before the panel takes it.
    const previous = window.activeTextEditor;
    // A new panel opens in the active group. Read the column now: a new
    // panel's viewColumn is only filled in once VS Code reports back.
    const column =
      state.panel?.viewColumn ?? window.tabGroups.activeTabGroup.viewColumn;
    showPanel();
    const { opened, session } = startSession({
      focuser,
      leafIndex: window.tabGroups.all.findIndex(
        (group) => group.viewColumn === column,
      ),
      onEnd: () => {
        state.session = undefined;
      },
      previous,
    });
    state.session = session;
    await opened;
  };

  // Requests need a page to answer them.
  const ensurePage = async (): Promise<void> => {
    await (state.panel === undefined ? open() : Promise.resolve());
  };

  return {
    dispose: () => {
      state.session?.dismiss();
      channel.dispose();
    },
    reset: async () => {
      channel.send("reset");
      await ensurePage();
    },
    restore: (panel) => {
      adopt(panel);
    },
    showCount: async () => {
      const count = channel.request("getCount");
      await ensurePage();
      return reportCount(count);
    },
    toggle: async () => {
      const { panel, session } = state;
      const action = toggleAction({
        focused: panel?.active ?? false,
        open: session !== undefined,
      });
      if (action === "open" || session === undefined) {
        await open();
      } else if (action === "focus") {
        showPanel();
      } else {
        session.dismiss();
        await session.done;
      }
    },
  };
};

export {
  type CounterDialog,
  type CounterDialogOptions,
  createCounterDialog,
  VIEW_TYPE,
};
