// An in-memory FileSystemPort for the file browser's unit tests. Entries are
// keyed by their id ("<root>:<a/b>"); a folder's children are the entries one
// name below it.

import type {
  FileEntry,
  FileStat,
  FileSystemPort,
} from "../../src/core/file-browser.js";
import type { FileLocation } from "../../src/core/file-ids.js";

import {
  formatId,
  isWithin,
  nameOf,
  parseId,
} from "../../src/core/file-ids.js";

/** The port, plus a view of what it holds. */
interface MemoryFiles extends FileSystemPort {
  /** Every id it holds, sorted. */
  readonly ids: () => string[];
}

/** How a test describes a starting tree: ids, folders ending in "/". */
type Tree = readonly string[];

const FILE_SIZE = 2048;

const isChild = (location: FileLocation, folder: FileLocation): boolean =>
  location.path.length === folder.path.length + 1 && isWithin(location, folder);

/**
 * Make an in-memory file system.
 *
 * @param roots - The workspace folder names.
 * @param tree - The ids to create; an id that ends in "/" is a folder.
 * @param texts - The text of some files, by id. Other files are empty.
 * @returns The port.
 */
const createMemoryFiles = (
  roots: readonly string[],
  tree: Tree,
  texts: Readonly<Record<string, string>> = {},
): MemoryFiles => {
  const entries = new Map<string, FileStat>();
  for (const [index, entry] of tree.entries()) {
    const folder = entry.endsWith("/");
    entries.set(folder ? entry.slice(0, -1) : entry, {
      kind: folder ? "folder" : "file",
      mtime: index,
      size: folder ? 0 : FILE_SIZE,
    });
  }

  const has = (location: FileLocation): boolean =>
    location.path.length === 0 || entries.has(formatId(location));

  const requireFree = (location: FileLocation): void => {
    if (has(location)) {
      throw new Error(`${nameOf(location) ?? ""} already exists`);
    }
  };

  const requireFound = (location: FileLocation): void => {
    if (!has(location)) {
      throw new Error(`${formatId(location)} not found`);
    }
  };

  // Every entry at or below a location, with the location it would have
  // under another one.
  const subtree = (
    from: FileLocation,
    to: FileLocation,
  ): [string, string, FileStat][] =>
    [...entries]
      .filter(([id]) => isWithin(parseId(id), from))
      .map(([id, stat]) => {
        const rest = parseId(id).path.slice(from.path.length);
        return [
          id,
          formatId({ path: [...to.path, ...rest], root: to.root }),
          stat,
        ];
      });

  const transfer = (
    from: FileLocation,
    to: FileLocation,
    keep: boolean,
  ): void => {
    requireFound(from);
    requireFree(to);
    for (const [id, target, stat] of subtree(from, to)) {
      if (!keep) {
        entries.delete(id);
      }
      entries.set(target, stat);
    }
  };

  return {
    copy: async (from, to) => {
      transfer(from, to, true);
      await Promise.resolve();
    },
    createFile: async (location) => {
      requireFree(location);
      const stat: FileStat = { kind: "file", mtime: entries.size, size: 0 };
      entries.set(formatId(location), stat);
      await Promise.resolve();
      return stat;
    },
    createFolder: async (location) => {
      requireFree(location);
      entries.set(formatId(location), { kind: "folder", mtime: 0, size: 0 });
      await Promise.resolve();
    },
    ids: () =>
      [...entries.keys()].toSorted((left, right) => left.localeCompare(right)),
    list: async (folder) => {
      await Promise.resolve();
      return [...entries]
        .filter(([id]) => isChild(parseId(id), folder))
        .map(([id, stat]): FileEntry => ({
          kind: stat.kind,
          mtime: stat.mtime,
          name: nameOf(parseId(id)) ?? "",
          size: stat.size,
        }));
    },
    read: async (file, limit) => {
      requireFound(file);
      await Promise.resolve();
      const id = formatId(file);
      return entries.get(id)?.kind === "folder"
        ? undefined
        : new TextEncoder().encode(texts[id] ?? "").subarray(0, limit);
    },
    remove: async (location) => {
      requireFound(location);
      for (const [id] of subtree(location, location)) {
        entries.delete(id);
      }
      await Promise.resolve();
    },
    rename: async (from, to) => {
      transfer(from, to, false);
      await Promise.resolve();
    },
    roots: () => roots,
    walk: async (folder, limit) => {
      await Promise.resolve();
      const files = [...entries]
        .filter(
          ([id, stat]) => stat.kind === "file" && isWithin(parseId(id), folder),
        )
        .map(([id]) => parseId(id).path.slice(folder.path.length).join("/"))
        .toSorted((left, right) => left.localeCompare(right));
      return { files: files.slice(0, limit), truncated: files.length > limit };
    },
  };
};

export { createMemoryFiles, type MemoryFiles, type Tree };
