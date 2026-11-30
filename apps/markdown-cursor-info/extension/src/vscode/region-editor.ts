// The tab a region is edited in: the neovim plugin's popup, opened the way the
// maximized-tab extension opens its tab (a new editor group, maximized, that
// goes away with the tab and brings the old layout back).
//
// The tab's document lives on a file system of its own, so every save, `:w`
// in vscode-neovim included, arrives here as a write and goes back into the
// source document through the library. Nothing is written to disk.

import type { RegionRequest } from "@ryangreenup/markdown-cursor-info-lib";
import type {
  FileChangeEvent,
  FileStat,
  FileSystemProvider,
  Tab,
  Uri as UriType,
} from "vscode";

import {
  commands,
  Disposable,
  EventEmitter,
  FileChangeType,
  FileSystemError,
  FileType,
  Selection,
  TabInputText,
  Uri,
  ViewColumn,
  window,
  workspace,
} from "vscode";

/** The URI scheme of region tabs. */
const REGION_SCHEME = "markdown-org-region";

interface Session {
  content: Uint8Array;
  mtime: number;
  request: RegionRequest;
}

/** The region tabs, and the file system their documents live on. */
interface RegionEditor {
  /** Throw away the active region tab's changes and close it. */
  abort: () => Promise<void>;
  /** Unregister the file system. */
  dispose: () => void;
  /** Open a region in a new maximized tab. */
  open: (request: RegionRequest) => Promise<void>;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// VS Code's error factories, which set the code the workbench reacts to,
// under names that read as the functions they are.
const notFound = FileSystemError.FileNotFound.bind(FileSystemError);
const refused = FileSystemError.NoPermissions.bind(FileSystemError);
const unavailable = FileSystemError.Unavailable.bind(FileSystemError);

const tabFor = (uri: UriType): Tab | undefined =>
  window.tabGroups.all
    .flatMap((group) => group.tabs)
    .find(
      (tab) =>
        tab.input instanceof TabInputText &&
        tab.input.uri.toString() === uri.toString(),
    );

/** Back to the document the region came from, the cursor where it was. */
const returnToSource = async (request: RegionRequest): Promise<void> => {
  const source = workspace.textDocuments.find(
    (document) => document.uri.toString() === request.sourceId,
  );
  if (source === undefined) {
    return;
  }
  const { character, line } = request.cursor;
  const editor = await window.showTextDocument(source, { preview: false });
  editor.selection = new Selection(line, character, line, character);
};

/**
 * Close a region's tab, which takes its group and the maximized layout. The
 * session stays until VS Code closes the document: it still reads the file
 * back after a save.
 */
const closeRegion = async (
  sessions: Map<string, Session>,
  uri: UriType,
): Promise<void> => {
  const tab = tabFor(uri);
  const session = sessions.get(uri.path);
  if (tab !== undefined) {
    await window.tabGroups.close(tab);
  }
  if (session !== undefined) {
    await returnToSource(session.request);
  }
};

/** Save the tab's text into the source; the tab closes once that is done. */
const writeRegion = async (
  sessions: Map<string, Session>,
  uri: UriType,
  content: Uint8Array,
): Promise<void> => {
  const session = sessions.get(uri.path);
  if (session === undefined) {
    throw notFound(uri);
  }
  const saved = await session.request.save(decoder.decode(content));
  if (!saved) {
    throw unavailable(
      "The region could not be written back; the tab keeps your text",
    );
  }
  session.content = content;
  session.mtime = Date.now();
  // Closing from inside the write would wait on the save still in flight.
  setTimeout(() => {
    // oxlint-disable-next-line promise/prefer-await-to-then
    closeRegion(sessions, uri).catch(() => {
      // The tab was already closed by hand.
    });
  }, 0);
};

const createProvider = (
  sessions: Map<string, Session>,
  changes: EventEmitter<FileChangeEvent[]>,
): FileSystemProvider => {
  const sessionFor = (uri: UriType): Session => {
    const session = sessions.get(uri.path);
    if (session === undefined) {
      throw notFound(uri);
    }
    return session;
  };
  return {
    createDirectory: () => {
      throw refused("Region tabs hold one file each");
    },
    delete: () => {
      throw refused("Close the tab instead");
    },
    onDidChangeFile: changes.event,
    readDirectory: () => [],
    readFile: (uri) => sessionFor(uri).content,
    rename: () => {
      throw refused("A region tab cannot be renamed");
    },
    stat: (uri): FileStat => {
      const session = sessionFor(uri);
      return {
        ctime: session.mtime,
        mtime: session.mtime,
        size: session.content.byteLength,
        type: FileType.File,
      };
    },
    // Nothing changes these files but the editor itself.
    watch: () => Disposable.from(),
    writeFile: (uri, content) => writeRegion(sessions, uri, content),
  };
};

/** Open a region's tab in a new, maximized editor group. */
const openRegion = async (
  sessions: Map<string, Session>,
  changes: EventEmitter<FileChangeEvent[]>,
  request: RegionRequest,
): Promise<void> => {
  const uri = Uri.from({ path: request.path, scheme: REGION_SCHEME });
  const open = tabFor(uri);
  if (open !== undefined) {
    // A second press on the same region: start again from the document.
    await window.tabGroups.close(open);
  }
  sessions.set(uri.path, {
    content: encoder.encode(request.text),
    mtime: Date.now(),
    request,
  });
  // A document VS Code still caches from an earlier tab on the same region
  // would otherwise come back with its old text.
  changes.fire([{ type: FileChangeType.Changed, uri }]);
  // As in maximized-tab: a new group holds only this tab, so maximizing the
  // group shows the region alone, and closing the tab removes the group and
  // restores the layout.
  await commands.executeCommand("workbench.action.newGroupRight");
  const document = await workspace.openTextDocument(uri);
  await window.showTextDocument(document, {
    preview: false,
    viewColumn: ViewColumn.Active,
  });
  await commands.executeCommand("workbench.action.toggleMaximizeEditorGroup");
};

/** Discard the active region tab and go back to the source. */
const abortRegion = async (sessions: Map<string, Session>): Promise<void> => {
  const uri = window.activeTextEditor?.document.uri;
  if (uri?.scheme !== REGION_SCHEME) {
    return;
  }
  const session = sessions.get(uri.path);
  await commands.executeCommand("workbench.action.revertAndCloseActiveEditor");
  if (session !== undefined) {
    await returnToSource(session.request);
  }
};

/**
 * Create the region editor and register its file system.
 *
 * @returns The editor; dispose of it to unregister the file system.
 */
const createRegionEditor = (): RegionEditor => {
  const sessions = new Map<string, Session>();
  // VS Code's own emitter, which a file system provider must use.
  // oxlint-disable-next-line unicorn/prefer-event-target
  const changes = new EventEmitter<FileChangeEvent[]>();
  const registration = workspace.registerFileSystemProvider(
    REGION_SCHEME,
    createProvider(sessions, changes),
  );

  const closed = workspace.onDidCloseTextDocument((document) => {
    if (document.uri.scheme === REGION_SCHEME) {
      sessions.delete(document.uri.path);
    }
  });

  return {
    abort: () => abortRegion(sessions),
    dispose: () => {
      closed.dispose();
      registration.dispose();
      changes.dispose();
    },
    open: (request) => openRegion(sessions, changes, request),
  };
};

export { createRegionEditor, REGION_SCHEME };
export type { RegionEditor };
