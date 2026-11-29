// The file browser as a dialog: an editor tab that, while open, fills the
// editor area. Everything here talks to the VS Code API; the file rules live
// in src/core, the messaging in @ryangreenup/webview-channel and the layout
// animation in @ryangreenup/editor-layout.

import type { LayoutFocuser } from "@ryangreenup/editor-layout";
import type { HostChannel } from "@ryangreenup/webview-channel";
import type { TextEditor, Webview, WebviewPanel } from "vscode";

import { rangerProtocol } from "@ryangreenup/ranger-web/protocol";
import {
  createHostChannel,
  webviewTransport,
} from "@ryangreenup/webview-channel";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { commands, Uri, ViewColumn, window, workspace } from "vscode";

import type { PageFiles } from "../core/file-finder.js";

import { pageHtml } from "../core/html.js";
import { toggleAction } from "../core/toggle.js";
import { idUri } from "./workspace-files.js";

/** The panel's view type. */
const VIEW_TYPE = "ranger.browser";

const NONCE_BYTES = 16;

/** The file browser dialog, and the actions the commands run on it. */
interface RangerDialog {
  /** Put the layout back and stop talking to the page. */
  readonly dispose: () => void;
  /** Open the dialog, focus it, or dismiss it when it has focus. */
  readonly toggle: () => Promise<void>;
}

interface RangerDialogOptions {
  readonly extensionUri: Readonly<Uri>;
  /** Answers the page's file requests. */
  readonly files: PageFiles;
  /** Grows the dialog's editor group while it is open. */
  readonly focuser: LayoutFocuser;
}

/** One opening of the dialog, from open to dismiss. */
interface Session {
  /**
   * End the session. The first call wins; later ones only wait.
   *
   * @param returnFocus - Give focus back to the editor that had it before.
   * False when something else (a file being opened) takes focus next.
   */
  readonly dismiss: (returnFocus?: boolean) => void;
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
    title: workspace.name ?? "Files",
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
// the page, and the folders it has loaded, while the panel is a background
// tab.
const newPanel = (assetRoot: Uri): WebviewPanel =>
  window.createWebviewPanel(
    VIEW_TYPE,
    "Files",
    { preserveFocus: false, viewColumn: ViewColumn.Active },
    {
      enableScripts: true,
      localResourceRoots: [assetRoot],
      retainContextWhenHidden: true,
    },
  );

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
  const ending = { returnFocus: true, started: false };
  const done = (async (): Promise<void> => {
    try {
      // The layout is noted, grown, and restored once dismissed settles.
      await input.focuser.whileFocused(input.leafIndex, async () => {
        emit("opened");
        await dismissed;
      });
      if (ending.returnFocus) {
        await returnFocus(input.previous);
      }
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : String(error);
      await window.showErrorMessage(`The file browser failed: ${reason}`);
    } finally {
      input.onEnd();
      // Do not leave the opener waiting if growing the group failed.
      emit("opened");
    }
  })();
  return {
    opened,
    session: {
      dismiss: (returnFocusTo = true) => {
        if (!ending.started) {
          ending.started = true;
          ending.returnFocus = returnFocusTo;
          emit("dismissed");
        }
      },
      done,
    },
  };
};

/** What the dialog holds between commands. */
interface DialogState {
  /** Settles once the last dismissed session has put layout and focus back. */
  ending: Promise<void>;
  panel: WebviewPanel | undefined;
  session: Session | undefined;
}

/** What a panel is wired to when the dialog takes it over. */
interface Wiring {
  readonly assetRoot: Uri;
  readonly channel: HostChannel<typeof rangerProtocol>;
  readonly extensionUri: Readonly<Uri>;
  readonly state: DialogState;
}

// Take over a panel: write the page, connect the channel, and end the
// dialog when the tab is closed.
const adoptPanel = (wiring: Wiring, panel: WebviewPanel): WebviewPanel => {
  const { assetRoot, channel, extensionUri, state } = wiring;
  state.panel = panel;
  panel.iconPath = Uri.joinPath(extensionUri, "media", "files.svg");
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

// End the session, if any, and settle once the last session has finished
// ending. The page sends "open" and then "close" for one Enter, so the file
// must open only after focus has gone back, whichever arrives first.
const endSession = async (
  state: DialogState,
  returnFocusTo = true,
): Promise<void> => {
  const { session } = state;
  if (session !== undefined) {
    session.dismiss(returnFocusTo);
    state.ending = session.done;
  }
  await state.ending;
};

// Answer every request of the page, and end the dialog when it closes.
const handlePage = (
  channel: HostChannel<typeof rangerProtocol>,
  files: PageFiles,
  state: DialogState,
): void => {
  channel.handle("copy", files.copy);
  channel.handle("createFile", files.createFile);
  channel.handle("createFolder", files.createFolder);
  channel.handle("getChildren", files.getChildren);
  channel.handle("getPathTo", files.getPathTo);
  channel.handle("listFiles", files.listFiles);
  channel.handle("move", files.move);
  channel.handle("remove", files.remove);
  channel.handle("rename", files.rename);
  channel.handle("open", async ({ id }) => {
    const uri = idUri(id);
    // The file takes focus, so focus does not go back to the old editor
    // first; that would switch editors twice.
    await endSession(state, false);
    // vscode.open picks the right editor: text, image, notebook, and so on.
    await commands.executeCommand("vscode.open", uri);
  });
  channel.on("close", () => {
    // Nothing waits on a close; endSession reports its own failures.
    // oxlint-disable-next-line promise/prefer-await-to-then
    endSession(state).catch(() => {
      // startSession shows the error.
    });
  });
};

/**
 * Build the file browser dialog.
 *
 * The panel is created with retainContextWhenHidden, so when the dialog is
 * dismissed the page keeps running in a background tab, and opening it again
 * is instant. It reloads its folders each time it is opened again.
 *
 * @param options - Where the extension is installed, the file operations,
 * and the layout focuser.
 * @returns The dialog.
 */
const createRangerDialog = (options: RangerDialogOptions): RangerDialog => {
  const { extensionUri, files, focuser } = options;
  const assetRoot = Uri.joinPath(extensionUri, "dist", "webview");
  const channel = createHostChannel(rangerProtocol);
  const state: DialogState = {
    ending: Promise.resolve(),
    panel: undefined,
    session: undefined,
  };

  const wiring: Wiring = { assetRoot, channel, extensionUri, state };

  // Bring the panel to the front of its group with focus, making it first.
  const showPanel = (): WebviewPanel => {
    if (state.panel !== undefined) {
      state.panel.reveal(state.panel.viewColumn, false);
      channel.send("refresh");
      return state.panel;
    }
    return adoptPanel(wiring, newPanel(assetRoot));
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

  handlePage(channel, files, state);

  return {
    dispose: () => {
      state.session?.dismiss();
      channel.dispose();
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
        await endSession(state);
      }
    },
  };
};

export {
  createRangerDialog,
  type RangerDialog,
  type RangerDialogOptions,
  VIEW_TYPE,
};
