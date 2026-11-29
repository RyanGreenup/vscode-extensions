// Read-only access to one folder on disk, for the playground's dev server.
// Ids are "/"-separated paths relative to that folder; the folder itself is
// the empty id. Every id is checked to stay inside the folder, also after
// symbolic links are followed.

import type { VaultNode } from "@ryangreenup/component-ranger";
import type { Stats } from "node:fs";

import { open, readdir, realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve } from "node:path";

const KIB = 1024;

/** The largest file the playground shows, in bytes. */
const MAX_PREVIEW_BYTES = 262_144;

/** How many leading bytes are checked for a NUL to detect binary files. */
const BINARY_PROBE_BYTES = 8192;

/** A file's text, as the playground shows it. */
interface FileText {
  readonly text: string;
  /** True when the file was longer than the preview limit. */
  readonly truncated: boolean;
  /** True when the file looks binary; `text` is then empty. */
  readonly binary: boolean;
}

/** Read-only access to the files below one folder. */
interface PlaygroundFileSystem {
  /** The absolute path of the folder. */
  readonly root: string;
  /** The children of a folder, newest first; "" is the root. */
  readonly list: (id: string) => Promise<VaultNode[]>;
  /** The text of a file. */
  readonly read: (id: string) => Promise<FileText>;
}

const SYNTAX_BY_EXTENSION: Readonly<Record<string, string>> = {
  ".css": "css",
  ".html": "html",
  ".js": "javascript",
  ".json": "json",
  ".jsx": "javascript",
  ".md": "markdown",
  ".mjs": "javascript",
  ".py": "python",
  ".rs": "rust",
  ".sh": "shell",
  ".toml": "toml",
  ".ts": "typescript",
  ".tsx": "typescript",
  ".yaml": "yaml",
  ".yml": "yaml",
};

const formatSize = (bytes: number): string =>
  bytes < KIB ? `${String(bytes)} B` : `${(bytes / KIB).toFixed(1)} KB`;

const isInside = (root: string, target: string): boolean => {
  const path = relative(root, target);
  return path === "" || (!path.startsWith("..") && !isAbsolute(path));
};

// The absolute path of an id, refusing any that leave the root.
const locate = async (root: string, id: string): Promise<string> => {
  if (id.includes("\0") || id.split("/").includes("..")) {
    throw new Error(`Not a file id: ${id}`);
  }
  const target = resolve(root, ...id.split("/").filter(Boolean));
  if (!isInside(root, target) || !isInside(root, await realpath(target))) {
    throw new Error(`Outside the playground root: ${id}`);
  }
  return target;
};

const childId = (parentId: string, name: string): string =>
  parentId === "" ? name : `${parentId}/${name}`;

// The stat of a path as a list of zero or one: a broken link or a file
// removed meanwhile gives none.
const statIfPresent = async (path: string): Promise<Stats[]> => {
  try {
    return [await stat(path)];
  } catch {
    return [];
  }
};

const looksBinary = (bytes: Uint8Array): boolean =>
  bytes.subarray(0, BINARY_PROBE_BYTES).includes(0);

const readHead = async (path: string, length: number): Promise<Buffer> => {
  const handle = await open(path, "r");
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buffer, 0, length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
};

/**
 * Make read-only access to the files below a folder.
 *
 * @param rootPath - The folder. Relative paths resolve from the working
 *   directory.
 * @returns The file system.
 */
const createPlaygroundFileSystem = (rootPath: string): PlaygroundFileSystem => {
  const root = resolve(rootPath);

  const list = async (id: string): Promise<VaultNode[]> => {
    const folder = await locate(root, id);
    const entries = await readdir(folder, { withFileTypes: true });
    const nodes = await Promise.all(
      entries.map(async (entry) => {
        const path = resolve(folder, entry.name);
        const [info] = await statIfPresent(path);
        if (!info) {
          return [];
        }
        const node: VaultNode = info.isDirectory()
          ? { id: childId(id, entry.name), kind: "folder", name: entry.name }
          : {
              id: childId(id, entry.name),
              kind: "note",
              name: entry.name,
              size: formatSize(info.size),
              syntax: SYNTAX_BY_EXTENSION[extname(entry.name).toLowerCase()],
              updated: info.mtime.toLocaleString(),
            };
        return [{ mtime: info.mtimeMs, node }];
      }),
    );
    // Newest first, so the browser's "updated" sort, which keeps the input
    // order, works.
    return nodes
      .flat()
      .toSorted((left, right) => right.mtime - left.mtime)
      .map(({ node }) => node);
  };

  const read = async (id: string): Promise<FileText> => {
    const path = await locate(root, id);
    const info = await stat(path);
    if (!info.isFile()) {
      throw new Error(`Not a file: ${id}`);
    }
    const bytes = await readHead(path, Math.min(info.size, MAX_PREVIEW_BYTES));
    if (looksBinary(bytes)) {
      return { binary: true, text: "", truncated: false };
    }
    return {
      binary: false,
      text: bytes.toString("utf8"),
      truncated: info.size > MAX_PREVIEW_BYTES,
    };
  };

  return { list, read, root };
};

export {
  createPlaygroundFileSystem,
  MAX_PREVIEW_BYTES,
  type FileText,
  type PlaygroundFileSystem,
};
