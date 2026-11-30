// The file browser as a dialog: an editor tab in a group of its own that,
// while open, is maximized to fill the editor area. Everything here talks to
// the VS Code API; the file rules live in src/core and the messaging in
// @ryangreenup/webview-channel.

import type { HostChannel } from "@ryangreenup/webview-channel";
import type { TextEditor, Webview, WebviewPanel } from "vscode";

import { rangerProtocol } from "@ryangreenup/ranger-web/protocol";
import {
  createHostChannel,
  webviewTransport,
} from "@ryangreenup/webview-channel";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import {
  commands,
  TabInputCustom,
  TabInputNotebook,
  TabInputText,
  TabInputWebview,
  Uri,
  ViewColumn,
  window,
  workspace,
} from "vscode";

import type { PageFiles } from "../core/file-finder.js";

import { pageHtml } from "../core/html.js";
import { fileToReveal, REVEAL_CURRENT_FILE_EACH_TIME } from "../core/reveal.js";
import { toggleAction } from "../core/toggle.js";
import { idUri, uriId } from "./workspace-files.js";

/** The panel's view type. */
const VIEW_TYPE = "ranger.browser";

const NONCE_BYTES = 16;

// Every numbered editor column, left to right.
const COLUMNS: readonly ViewColumn[] = [
  ViewColumn.One,
  ViewColumn.Two,
  ViewColumn.Three,
  ViewColumn.Four,
  ViewColumn.Five,
  ViewColumn.Six,
  ViewColumn.Seven,
  ViewColumn.Eight,
  ViewColumn.Nine,
];

// How long to wait for VS Code to close the dialog's emptied group.
const GROUP_CLOSE_TIMEOUT_MS = 1000;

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
}

/** One opening of the dialog, from open to dismiss. */
interface Session {
  /** How many editor groups there were before the dialog added its own. */
  readonly groupCount: number;
  /** The group the dialog was opened from. The panel goes back there. */
  readonly home: ViewColumn;
  /** The editor layout before the dialog opened, as vscode.getEditorLayout gave it. */
  readonly layout: unknown;
  /** The editor that had focus before, to give it back to. */
  readonly previous: TextEditor | undefined;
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

// The page id of the file in the active tab: a text file, a notebook, or a
// file in a custom editor such as an image preview.
const activeFileId = (): string | undefined => {
  const input = window.tabGroups.activeTabGroup.activeTab?.input;
  return input instanceof TabInputText ||
    input instanceof TabInputNotebook ||
    input instanceof TabInputCustom
    ? uriId(input.uri)
    : undefined;
};

// A group of the browser's own, so maximizing it shows the browser alone.
// The new group is empty and not maximized, so the toggle maximizes it.
// newGroupRight puts it straight after the given, active group. Name that
// column: ViewColumn.Active can still mean the old group here.
const newGroupAfter = async (home: ViewColumn): Promise<ViewColumn> => {
  await commands.executeCommand("workbench.action.newGroupRight");
  return COLUMNS[COLUMNS.indexOf(home) + 1] ?? ViewColumn.Beside;
};

// Whether no file is open: the editor area is one group that is empty, or
// holds only the browser from an earlier opening. That group already fills
// the editor area, so the browser opens there; a new group would only leave
// an empty one beside it.
const browserHasEditorArea = (): boolean =>
  window.tabGroups.all.length === 1 &&
  window.tabGroups.activeTabGroup.tabs.every(
    (tab) =>
      tab.input instanceof TabInputWebview &&
      tab.input.viewType.endsWith(VIEW_TYPE),
  );

// A new panel in the given group, with focus. retainContextWhenHidden keeps
// the page, and the folders it has loaded, while the panel is a background
// tab.
const newPanel = (assetRoot: Uri, column: ViewColumn): WebviewPanel =>
  window.createWebviewPanel(
    VIEW_TYPE,
    "Files",
    { preserveFocus: false, viewColumn: column },
    {
      enableScripts: true,
      localResourceRoots: [assetRoot],
      retainContextWhenHidden: true,
    },
  );

/** What the dialog holds between commands. */
interface DialogState {
  /** Settles once the last dismissed session has put the panel and focus back. */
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

const showError = async (error: unknown): Promise<void> => {
  const reason = error instanceof Error ? error.message : String(error);
  await window.showErrorMessage(`The file browser failed: ${reason}`);
};

// Settle once there are `count` editor groups, or after the timeout.
const groupCountReaches = async (count: number): Promise<void> => {
  if (window.tabGroups.all.length === count) {
    return;
  }
  const signals = new EventTarget();
  const listener = window.tabGroups.onDidChangeTabGroups(() => {
    if (window.tabGroups.all.length === count) {
      signals.dispatchEvent(new Event("reached"));
    }
  });
  try {
    await once(signals, "reached", {
      signal: AbortSignal.timeout(GROUP_CLOSE_TIMEOUT_MS),
    });
  } catch {
    // Timed out. The caller checks the count again before it relies on it.
  } finally {
    listener.dispose();
  }
};

// Put the panel back in its home group as a background tab, so the page
// keeps running. That empties the dialog's own group, which VS Code closes
// (workbench.editor.closeEmptyGroups); closing the maximized group ends the
// maximized state. The group took its width from its neighbours, so the old
// sizes are put back once it is gone.
const leaveSession = async (
  panel: WebviewPanel | undefined,
  session: Session,
  returnFocusTo: boolean,
): Promise<void> => {
  try {
    panel?.reveal(session.home, true);
    await groupCountReaches(session.groupCount);
    // Only when the groups are the same ones, or setEditorLayout would add
    // or remove groups.
    if (window.tabGroups.all.length === session.groupCount) {
      await commands.executeCommand("vscode.setEditorLayout", session.layout);
    }
    if (returnFocusTo) {
      await returnFocus(session.previous);
    }
  } catch (error: unknown) {
    await showError(error);
  }
};

// End the session, if any, and settle once the last session has finished
// ending. The page sends "open" and then "close" for one Enter, so the file
// must open only after the panel has gone back, whichever arrives first.
const endSession = async (
  state: DialogState,
  returnFocusTo = true,
): Promise<void> => {
  const { panel, session } = state;
  if (session !== undefined) {
    state.session = undefined;
    state.ending = leaveSession(panel, session, returnFocusTo);
  }
  await state.ending;
};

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
    // Closing the tab empties the dialog's group, so VS Code closes it and
    // the layout goes back; only focus is left to return.
    // oxlint-disable-next-line promise/prefer-await-to-then
    endSession(state).catch(() => {
      // leaveSession shows the error.
    });
  });
  return panel;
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
    const home = state.session?.home ?? ViewColumn.Active;
    // The file takes focus, so focus does not go back to the old editor
    // first; that would switch editors twice.
    await endSession(state, false);
    // vscode.open picks the right editor: text, image, notebook, and so on.
    // It opens in the group the dialog came from.
    await commands.executeCommand("vscode.open", uri, home);
  });
  channel.on("close", () => {
    // Nothing waits on a close; endSession reports its own failures.
    // oxlint-disable-next-line promise/prefer-await-to-then
    endSession(state).catch(() => {
      // leaveSession shows the error.
    });
  });
};

/**
 * Tell the page that the browser is shown, and which file to select: the
 * current file for a new page, and for a running one when
 * REVEAL_CURRENT_FILE_EACH_TIME is set. A running page reloads its folders
 * first; a new page loads them anyway, and the channel holds the message
 * until it is ready.
 *
 * @param channel - The channel to the page.
 * @param currentFileId - The page id of the file in the active editor.
 * @param firstOpen - Whether the page was just made.
 */
const selectFile = (
  channel: HostChannel<typeof rangerProtocol>,
  currentFileId: string | undefined,
  firstOpen: boolean,
): void => {
  const revealId = fileToReveal({
    currentFileId,
    eachTime: REVEAL_CURRENT_FILE_EACH_TIME,
    firstOpen,
  });
  if (!firstOpen) {
    channel.send("refresh", { revealId });
  } else if (revealId !== undefined) {
    channel.send("reveal", { id: revealId });
  }
};

/**
 * Build the file browser dialog.
 *
 * The panel is created with retainContextWhenHidden, so when the dialog is
 * dismissed the page keeps running in a background tab, and opening it again
 * is instant. It reloads its folders each time it is opened again.
 *
 * Opening it puts the panel in a new editor group of its own and maximizes
 * that group. Dismissing it moves the panel back to the group it came from,
 * which empties the new group so VS Code closes it.
 *
 * @param options - Where the extension is installed, and the file operations.
 * @returns The dialog.
 */
const createRangerDialog = (options: RangerDialogOptions): RangerDialog => {
  const { extensionUri, files } = options;
  const assetRoot = Uri.joinPath(extensionUri, "dist", "webview");
  const channel = createHostChannel(rangerProtocol);
  const state: DialogState = {
    ending: Promise.resolve(),
    panel: undefined,
    session: undefined,
  };

  const wiring: Wiring = { assetRoot, channel, extensionUri, state };

  // Bring the panel to the front of a group with focus, moving it there
  // when it is in another group, and tell the page which file to select.
  const showPanel = (column: ViewColumn, currentFileId?: string): void => {
    const firstOpen = state.panel === undefined;
    if (state.panel === undefined) {
      adoptPanel(wiring, newPanel(assetRoot, column));
    } else {
      state.panel.reveal(column, false);
    }
    selectFile(channel, currentFileId, firstOpen);
  };

  const open = async (): Promise<void> => {
    // Note what had focus, and where, before the panel takes it.
    const previous = window.activeTextEditor;
    const currentFileId = activeFileId();
    const home = window.tabGroups.activeTabGroup.viewColumn;
    const groupCount = window.tabGroups.all.length;
    try {
      const layout: unknown = await commands.executeCommand(
        "vscode.getEditorLayout",
      );
      state.session = { groupCount, home, layout, previous };
      if (browserHasEditorArea()) {
        showPanel(home, currentFileId);
        return;
      }
      showPanel(await newGroupAfter(home), currentFileId);
      await commands.executeCommand(
        "workbench.action.toggleMaximizeEditorGroup",
      );
    } catch (error: unknown) {
      await showError(error);
      await endSession(state);
    }
  };

  handlePage(channel, files, state);

  return {
    dispose: () => {
      const { panel, session } = state;
      if (session !== undefined) {
        state.session = undefined;
        panel?.reveal(session.home, true);
      }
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
        showPanel(state.panel?.viewColumn ?? ViewColumn.Active);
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
