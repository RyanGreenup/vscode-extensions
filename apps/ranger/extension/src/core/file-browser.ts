// The file operations behind the ranger page, one per request of its
// protocol. They work on ids and names; a FileSystemPort does the I/O, so
// the rules here (what may be renamed, where a copy may go, how a folder is
// listed) are tested without VS Code.
//
// With one workspace folder, the top of the browser is that folder. With
// several, the top lists the workspace folders themselves.

import type {
  BrowserNode,
  FileNode,
  FolderNode,
} from "@ryangreenup/ranger-web/protocol";

import type { FileLocation } from "./file-ids.js";

import {
  ancestorsOf,
  childOf,
  formatId,
  isWithin,
  nameOf,
  parseId,
} from "./file-ids.js";
import {
  checkName,
  copyName,
  formatSize,
  formatUpdated,
} from "./file-names.js";

/** What the port reports about one file or folder. */
interface FileStat {
  readonly kind: "file" | "folder";
  /** Modification time, in milliseconds since the epoch. */
  readonly mtime: number;
  /** Size in bytes; 0 for a folder. */
  readonly size: number;
}

/** One entry of a folder listing. */
interface FileEntry extends FileStat {
  readonly name: string;
}

/**
 * The file system, as the browser needs it. Each method rejects with an
 * error the user can read. Nothing here overwrites: a target that exists is
 * an error.
 */
interface FileSystemPort {
  /** The names of the workspace folders, in order. */
  readonly roots: () => readonly string[];
  readonly list: (folder: FileLocation) => Promise<readonly FileEntry[]>;
  readonly createFile: (location: FileLocation) => Promise<FileStat>;
  readonly createFolder: (location: FileLocation) => Promise<void>;
  readonly rename: (from: FileLocation, to: FileLocation) => Promise<void>;
  readonly copy: (from: FileLocation, to: FileLocation) => Promise<void>;
  /** Delete, to the trash where the file system has one. */
  readonly remove: (location: FileLocation) => Promise<void>;
  /**
   * Every file below a folder, as "/"-separated paths relative to it. Skips
   * the folders the user excluded. Stops after `limit` files.
   */
  readonly walk: (folder: FileLocation, limit: number) => Promise<WalkResult>;
  /**
   * The first `limit` bytes of a file, or undefined when the location is a
   * folder.
   */
  readonly read: (
    file: FileLocation,
    limit: number,
  ) => Promise<Uint8Array | undefined>;
}

/** The files a walk found. */
interface WalkResult {
  readonly files: readonly string[];
  /** True when the walk stopped at its limit. */
  readonly truncated: boolean;
}

/** Ids of the items to act on, and the folder to put them in. */
interface Transfer {
  readonly ids: readonly string[];
  readonly targetId: string | null;
}

/** A new item's folder and name. */
interface Creation {
  readonly name: string;
  readonly parentId: string | null;
}

/** The file operations of the browser, one per request of the protocol. */
interface FileBrowser {
  readonly copy: (transfer: Transfer) => Promise<void>;
  readonly createFile: (creation: Creation) => Promise<FileNode>;
  readonly createFolder: (creation: Creation) => Promise<FolderNode>;
  readonly getChildren: (folder: {
    readonly parentId: string | null;
  }) => Promise<BrowserNode[]>;
  readonly getPathTo: (node: { readonly id: string }) => BrowserNode[];
  readonly move: (transfer: Transfer) => Promise<void>;
  readonly remove: (items: {
    readonly ids: readonly string[];
  }) => Promise<void>;
  readonly rename: (item: {
    readonly id: string;
    readonly name: string;
  }) => Promise<void>;
}

const folderNode = (location: FileLocation, name: string): FolderNode => ({
  id: formatId(location),
  kind: "folder",
  name,
});

const fileNode = (location: FileLocation, stat: FileStat): FileNode => ({
  id: formatId(location),
  kind: "note",
  name: nameOf(location) ?? "",
  size: formatSize(stat.size),
  updated: formatUpdated(stat.mtime),
});

const entryNode = (folder: FileLocation, entry: FileEntry): BrowserNode => {
  const location = childOf(folder, entry.name);
  return entry.kind === "folder"
    ? folderNode(location, entry.name)
    : fileNode(location, entry);
};

// Refuse to act on a workspace folder itself.
const requireItem = (location: FileLocation, action: string): string => {
  const name = nameOf(location);
  if (name === undefined) {
    throw new Error(`Cannot ${action} a workspace folder`);
  }
  return name;
};

const parseItems = (
  ids: readonly string[],
  action: string,
): { location: FileLocation; name: string }[] =>
  ids.map((id) => {
    const location = parseId(id);
    return { location, name: requireItem(location, action) };
  });

// Refuse to put a folder inside itself.
const requireOutside = (
  items: readonly { readonly location: FileLocation }[],
  target: FileLocation,
  action: string,
): void => {
  if (items.some(({ location }) => isWithin(target, location))) {
    throw new Error(`Cannot ${action} a folder into itself`);
  }
};

// The folder that a null id names: the one workspace folder, if there is
// only one. Several folders have no folder above them.
const folderAt = (port: FileSystemPort, id: string | null): FileLocation => {
  if (id !== null) {
    return parseId(id);
  }
  const count = port.roots().length;
  if (count === 1) {
    return { path: [], root: 0 };
  }
  throw new Error(
    count === 0 ? "Open a folder first" : "Choose a workspace folder first",
  );
};

const rootNodes = (port: FileSystemPort): BrowserNode[] =>
  port.roots().map((name, root) => folderNode({ path: [], root }, name));

const listNodes = async (
  port: FileSystemPort,
  folder: FileLocation,
): Promise<BrowserNode[]> => {
  const entries = [...(await port.list(folder))];
  // Newest first, so the "updated" sort, which keeps this order, works.
  entries.sort((left, right) => right.mtime - left.mtime);
  return entries.map((entry) => entryNode(folder, entry));
};

// The reads: a folder's children and a node's ancestors.
const createReaders = (
  port: FileSystemPort,
): Pick<FileBrowser, "getChildren" | "getPathTo"> => ({
  getChildren: ({ parentId }) =>
    parentId === null && port.roots().length !== 1
      ? Promise.resolve(rootNodes(port))
      : listNodes(port, folderAt(port, parentId)),

  getPathTo: ({ id }) => {
    const roots = port.roots();
    // With one workspace folder, that folder is the top and not a step.
    const steps = ancestorsOf(parseId(id)).filter(
      (step) => roots.length !== 1 || step.path.length > 0,
    );
    return steps.map((step) =>
      folderNode(step, nameOf(step) ?? roots[step.root] ?? ""),
    );
  },
});

// The changes that make or rename one item.
const createEditors = (
  port: FileSystemPort,
): Pick<FileBrowser, "createFile" | "createFolder" | "rename"> => ({
  createFile: async ({ name, parentId }) => {
    const location = childOf(folderAt(port, parentId), checkName(name));
    return fileNode(location, await port.createFile(location));
  },

  createFolder: async ({ name, parentId }) => {
    const checked = checkName(name);
    const location = childOf(folderAt(port, parentId), checked);
    await port.createFolder(location);
    return folderNode(location, checked);
  },

  rename: async ({ id, name }) => {
    const location = parseId(id);
    requireItem(location, "rename");
    const parent = { path: location.path.slice(0, -1), root: location.root };
    await port.rename(location, childOf(parent, checkName(name)));
  },
});

// The changes that act on a set of items.
const createTransfers = (
  port: FileSystemPort,
): Pick<FileBrowser, "copy" | "move" | "remove"> => ({
  copy: async ({ ids, targetId }) => {
    const target = folderAt(port, targetId);
    const items = parseItems(ids, "copy");
    requireOutside(items, target, "copy");
    const listed = await port.list(target);
    const taken = new Set(listed.map(({ name }) => name));
    for (const { location, name } of items) {
      const free = copyName(name, taken);
      taken.add(free);
      // One at a time, so the names picked above stay free.
      // oxlint-disable-next-line no-await-in-loop
      await port.copy(location, childOf(target, free));
    }
  },

  move: async ({ ids, targetId }) => {
    const target = folderAt(port, targetId);
    const items = parseItems(ids, "move");
    requireOutside(items, target, "move");
    await Promise.all(
      items.map(({ location, name }) =>
        port.rename(location, childOf(target, name)),
      ),
    );
  },

  remove: async ({ ids }) => {
    const items = parseItems(ids, "delete");
    await Promise.all(items.map(({ location }) => port.remove(location)));
  },
});

/**
 * Make the file operations of the browser.
 *
 * @param port - The file system.
 * @returns One function per request of the ranger protocol.
 */
const createFileBrowser = (port: FileSystemPort): FileBrowser => ({
  ...createReaders(port),
  ...createEditors(port),
  ...createTransfers(port),
});

export {
  createFileBrowser,
  folderAt,
  type FileBrowser,
  type FileEntry,
  type FileStat,
  type FileSystemPort,
  type WalkResult,
};
