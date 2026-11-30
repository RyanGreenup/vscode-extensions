// The browser's FileSystemPort over workspace.fs, rooted at the workspace
// folders. A location is a folder index and the names below it.
//
// Listing is the hot path: the page lists a folder for every move onto one,
// to fill the preview. workspace.fs answers through the extension host's
// RPC, one call per entry, which costs tens of milliseconds per folder. On a
// local disk (the `file` scheme) the listing reads with node:fs instead,
// which takes well under a millisecond for a small folder. Changes always go
// through workspace.fs, so other extensions and the trash see them.

import type { Dirent, Stats } from "node:fs";
import type { Uri } from "vscode";

import { open, readdir, stat as statPath } from "node:fs/promises";
import { join } from "node:path";
import {
  FileSystemError,
  FileType,
  RelativePattern,
  Uri as UriClass,
  window,
  workspace,
} from "vscode";

import type {
  FileEntry,
  FileStat,
  FileSystemPort,
  WalkResult,
} from "../core/file-browser.js";
import type { FileLocation } from "../core/file-ids.js";

import { excludedNames } from "../core/excludes.js";
import { formatId, locationBelow, parseId } from "../core/file-ids.js";

const toStat = (stat: {
  readonly mtime: number;
  readonly size: number;
  readonly type: FileType;
}): FileStat =>
  // The type is a bit mask: a link to a folder is Directory | SymbolicLink.
  // oxlint-disable-next-line no-bitwise, sonarjs/bitwise-operators -- see above
  (stat.type & FileType.Directory) === 0
    ? { kind: "file", mtime: stat.mtime, size: stat.size }
    : { kind: "folder", mtime: stat.mtime, size: 0 };

/**
 * The URI of a location in the open workspace.
 *
 * @param location - The location.
 * @returns Its URI.
 * @throws {Error} When its workspace folder is no longer open.
 */
const locationUri = (location: FileLocation): Uri => {
  const folder = workspace.workspaceFolders?.[location.root];
  if (folder === undefined) {
    throw new Error("That workspace folder is no longer open");
  }
  return UriClass.joinPath(folder.uri, ...location.path);
};

const exists = async (uri: Uri): Promise<boolean> => {
  try {
    await workspace.fs.stat(uri);
    return true;
  } catch (error: unknown) {
    if (error instanceof FileSystemError && error.code === "FileNotFound") {
      return false;
    }
    throw error;
  }
};

const requireFree = async (uri: Uri): Promise<void> => {
  if (await exists(uri)) {
    throw new Error(`${uri.path.split("/").at(-1) ?? ""} already exists`);
  }
};

const tryStat = async (path: string): Promise<Stats | undefined> => {
  try {
    return await statPath(path);
  } catch {
    return undefined;
  }
};

// Stat one entry of a local listing; follows links, as workspace.fs does.
// A broken link is listed as an empty file.
const statLocal = async (
  folder: string,
  name: string,
  isFolder: boolean,
): Promise<FileEntry> => {
  const found = await tryStat(join(folder, name));
  if (found === undefined) {
    return { kind: isFolder ? "folder" : "file", mtime: 0, name, size: 0 };
  }
  return found.isDirectory()
    ? { kind: "folder", mtime: found.mtimeMs, name, size: 0 }
    : { kind: "file", mtime: found.mtimeMs, name, size: found.size };
};

// List a folder on the local disk.
const listLocal = async (folder: string): Promise<FileEntry[]> => {
  const entries = await readdir(folder, { withFileTypes: true });
  return Promise.all(
    entries.map((entry) => statLocal(folder, entry.name, entry.isDirectory())),
  );
};

// Stat one entry of a listing. A broken link cannot be stat'ed; it is listed
// as an empty file.
const statEntry = async (
  folder: Uri,
  name: string,
  type: FileType,
): Promise<FileEntry> => {
  try {
    return {
      name,
      ...toStat(await workspace.fs.stat(UriClass.joinPath(folder, name))),
    };
  } catch {
    return { name, ...toStat({ mtime: 0, size: 0, type }) };
  }
};

// The first bytes of a file on the local disk, without reading the rest.
const readLocal = async (
  path: string,
  limit: number,
): Promise<Uint8Array | undefined> => {
  const found = await statPath(path);
  if (found.isDirectory()) {
    return undefined;
  }
  const handle = await open(path, "r");
  try {
    const buffer = new Uint8Array(limit);
    const { bytesRead } = await handle.read(buffer, 0, limit, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
};

// The largest file readRemote reads whole to show its start.
const MAX_REMOTE_READ_BYTES = 4_194_304;

// The first bytes of a file of any file system. workspace.fs reads whole
// files only, so the file is read and then cut; a larger file than
// MAX_REMOTE_READ_BYTES is not read at all.
const readRemote = async (
  uri: Uri,
  limit: number,
): Promise<Uint8Array | undefined> => {
  const stat = toStat(await workspace.fs.stat(uri));
  if (stat.kind === "folder" || stat.size > MAX_REMOTE_READ_BYTES) {
    return undefined;
  }
  const bytes = await workspace.fs.readFile(uri);
  return bytes.subarray(0, limit);
};

// List a folder of any file system, through workspace.fs.
const listRemote = async (uri: Uri): Promise<FileEntry[]> => {
  const entries = await workspace.fs.readDirectory(uri);
  return Promise.all(entries.map(([name, type]) => statEntry(uri, name, type)));
};

const PERMANENT = "Delete Permanently";

/**
 * Ask whether to delete for good what the trash would not take. VS Code's
 * explorer asks the same, for example on a file system with no trash.
 *
 * @param name - The name of the item.
 * @returns True when the user chose to delete it permanently.
 */
const confirmPermanentDelete = async (name: string): Promise<boolean> => {
  const choice = await window.showWarningMessage(
    `Could not move ${name} to the trash. Delete it permanently?`,
    { detail: "This cannot be undone.", modal: true },
    PERMANENT,
  );
  return choice === PERMANENT;
};

// Delete to the trash; where that fails, delete for good if the user agrees.
const removeUri = async (uri: Uri): Promise<void> => {
  try {
    await workspace.fs.delete(uri, { recursive: true, useTrash: true });
    return;
  } catch (error: unknown) {
    const name = uri.path.split("/").at(-1) ?? "";
    if (!(await confirmPermanentDelete(name))) {
      throw error;
    }
  }
  await workspace.fs.delete(uri, { recursive: true, useTrash: false });
};

// The names the finder skips, from the user's exclude settings.
const skippedNames = (): Set<string> =>
  excludedNames(
    ["files.exclude", "search.exclude"].map(
      (section) =>
        workspace.getConfiguration().get<Record<string, unknown>>(section) ??
        {},
    ),
  );

const readEntries = async (folder: string): Promise<Dirent[]> => {
  try {
    return await readdir(folder, { withFileTypes: true });
  } catch {
    // A folder that cannot be read has nothing to find.
    return [];
  }
};

// Walk a local folder with node:fs. It reads each folder once and stats
// nothing, so a tree of tens of thousands of files takes a fraction of a
// second. Links are listed, not followed, so a link loop cannot trap it.
const walkLocal = async (root: string, limit: number): Promise<WalkResult> => {
  const skip = skippedNames();
  const files: string[] = [];
  const state = { truncated: false };
  const visit = async (folder: string, prefix: string): Promise<void> => {
    const listed = await readEntries(folder);
    const entries = listed.filter((entry) => !skip.has(entry.name));
    const folders: Dirent[] = [];
    for (const entry of entries) {
      if (entry.isDirectory()) {
        folders.push(entry);
      } else if (files.length < limit) {
        files.push(`${prefix}${entry.name}`);
      } else {
        state.truncated = true;
      }
    }
    await Promise.all(
      folders.map((entry) =>
        visit(join(folder, entry.name), `${prefix}${entry.name}/`),
      ),
    );
  };
  await visit(root, "");
  return { files, truncated: state.truncated };
};

// Walk any file system through VS Code's search, which applies
// files.exclude itself.
const walkRemote = async (root: Uri, limit: number): Promise<WalkResult> => {
  const found = await workspace.findFiles(
    new RelativePattern(root, "**/*"),
    undefined,
    limit + 1,
  );
  const base = root.path.endsWith("/") ? root.path : `${root.path}/`;
  const files = found.map((uri) => uri.path.slice(base.length)).slice(0, limit);
  return { files, truncated: found.length > limit };
};

/**
 * Make the file system port for the open workspace.
 *
 * @returns The port.
 */
const createWorkspaceFiles = (): FileSystemPort => ({
  copy: async (from, to) => {
    await workspace.fs.copy(locationUri(from), locationUri(to), {
      overwrite: false,
    });
  },
  createFile: async (location) => {
    const uri = locationUri(location);
    await requireFree(uri);
    await workspace.fs.writeFile(uri, new Uint8Array());
    return toStat(await workspace.fs.stat(uri));
  },
  createFolder: async (location) => {
    const uri = locationUri(location);
    await requireFree(uri);
    await workspace.fs.createDirectory(uri);
  },
  list: (folder) => {
    const uri = locationUri(folder);
    return uri.scheme === "file" ? listLocal(uri.fsPath) : listRemote(uri);
  },
  read: (file, limit) => {
    const uri = locationUri(file);
    return uri.scheme === "file"
      ? readLocal(uri.fsPath, limit)
      : readRemote(uri, limit);
  },
  remove: async (location) => {
    await removeUri(locationUri(location));
  },
  rename: async (from, to) => {
    await workspace.fs.rename(locationUri(from), locationUri(to), {
      overwrite: false,
    });
  },
  roots: () => (workspace.workspaceFolders ?? []).map((folder) => folder.name),
  walk: (folder, limit) => {
    const uri = locationUri(folder);
    return uri.scheme === "file"
      ? walkLocal(uri.fsPath, limit)
      : walkRemote(uri, limit);
  },
});

/**
 * The URI of the file or folder that a page id names.
 *
 * @param id - The id.
 * @returns Its URI.
 */
const idUri = (id: string): Uri => locationUri(parseId(id));

/**
 * The page id of a file or folder in the workspace.
 *
 * @param uri - Its URI.
 * @returns Its id, or undefined when it is not in a workspace folder.
 */
const uriId = (uri: Uri): string | undefined => {
  const folder = workspace.getWorkspaceFolder(uri);
  const location =
    folder === undefined
      ? undefined
      : locationBelow(folder.index, folder.uri.path, uri.path);
  return location === undefined ? undefined : formatId(location);
};

export { createWorkspaceFiles, idUri, locationUri, uriId };
