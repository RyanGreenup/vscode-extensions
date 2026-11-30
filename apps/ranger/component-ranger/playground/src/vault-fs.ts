"use server";

/*
 * Server functions that back the playground's ranger with the real file
 * system. Every export runs on the dev server; the client gets RPC stubs.
 *
 * Node ids are paths relative to the vault root, with `/` separators. The
 * root itself is `null`. The root is RANGER_ROOT when set, else the
 * directory the dev server was started from.
 */

import type { Dirent, Stats } from "node:fs";

import {
  mkdir,
  open,
  opendir,
  rename as fsRename,
  rm,
  stat,
  writeFile,
  readdir,
} from "node:fs/promises";
import path from "node:path";

import type {
  VaultFolder,
  VaultNode,
  VaultNote,
} from "../../vendor/rs/ranger-modal/src/types";

// oxlint-disable-next-line node/no-process-env -- dev-only playground setting
const ROOT = path.resolve(process.env["RANGER_ROOT"] ?? process.cwd());

const BYTES_PER_KB = 1024;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86_400;
const SECONDS_PER_MONTH = 2_592_000;
const SECONDS_PER_YEAR = 31_536_000;

/** The most bytes of a file the preview reads. */
const PREVIEW_BYTES = 65_536;

const SYNTAX_BY_EXTENSION: Record<string, string> = {
  ".md": "markdown",
  ".markdown": "markdown",
  ".org": "org",
  ".txt": "text",
  ".ts": "typescript",
  ".tsx": "typescript",
  ".js": "javascript",
  ".json": "json",
};

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/**
 * Formats a modification time as "3 days ago" and the like.
 * @param date The time to format.
 * @returns The relative time.
 */
function formatUpdated(date: Date): string {
  const seconds = Math.round((date.getTime() - Date.now()) / MS_PER_SECOND);
  const abs = Math.abs(seconds);
  if (abs < SECONDS_PER_MINUTE) {
    return relativeTime.format(seconds, "second");
  }
  if (abs < SECONDS_PER_HOUR) {
    return relativeTime.format(
      Math.round(seconds / SECONDS_PER_MINUTE),
      "minute",
    );
  }
  if (abs < SECONDS_PER_DAY) {
    return relativeTime.format(Math.round(seconds / SECONDS_PER_HOUR), "hour");
  }
  if (abs < SECONDS_PER_MONTH) {
    return relativeTime.format(Math.round(seconds / SECONDS_PER_DAY), "day");
  }
  if (abs < SECONDS_PER_YEAR) {
    return relativeTime.format(
      Math.round(seconds / SECONDS_PER_MONTH),
      "month",
    );
  }
  return relativeTime.format(Math.round(seconds / SECONDS_PER_YEAR), "year");
}

/**
 * Formats a byte count as "4.2 KB" and the like.
 * @param bytes The size in bytes.
 * @returns The human-readable size.
 */
function formatSize(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= BYTES_PER_KB && unit < units.length - 1) {
    value /= BYTES_PER_KB;
    unit += 1;
  }
  return unit === 0 ? `${value} B` : `${value.toFixed(1)} ${units[unit]}`;
}

/**
 * Turns a node id into an absolute path, refusing anything outside the root.
 * @param id The node id, or null for the root.
 * @returns The absolute path.
 */
function toAbsolute(id: string | null): string {
  const absolute = path.resolve(ROOT, id ?? "");
  if (absolute !== ROOT && !absolute.startsWith(ROOT + path.sep)) {
    throw new Error(`Path escapes the vault root: ${id}`);
  }
  return absolute;
}

/**
 * Turns an absolute path back into a node id.
 * @param absolute The absolute path.
 * @returns The id: the path relative to the root, with `/` separators.
 */
function toId(absolute: string): string {
  return path.relative(ROOT, absolute).split(path.sep).join("/");
}

/**
 * Checks that a new entry name is a single path segment.
 * @param name The name to check.
 * @returns The name.
 */
function checkName(name: string): string {
  const trimmed = name.trim();
  if (
    trimmed === "" ||
    trimmed === "." ||
    trimmed === ".." ||
    trimmed.includes("/") ||
    trimmed.includes(path.sep)
  ) {
    throw new Error(`Invalid name: ${name}`);
  }
  return trimmed;
}

/**
 * Fails when something already exists at a path, so renames never overwrite.
 * @param absolute The destination path.
 */
async function assertFree(absolute: string): Promise<void> {
  const taken = await stat(absolute)
    .then(() => true)
    .catch(() => false);
  if (taken) {
    throw new Error(`Already exists: ${toId(absolute)}`);
  }
}

/**
 * Tells whether a directory has at least one visible entry.
 * @param absolute The directory.
 * @returns True when it has a visible child.
 */
async function hasVisibleChildren(absolute: string): Promise<boolean> {
  try {
    const dir = await opendir(absolute);
    for await (const entry of dir) {
      if (!entry.name.startsWith(".")) {
        return true;
      }
    }
  } catch {
    // Unreadable directories show as empty.
  }
  return false;
}

/**
 * Builds the folder node for a directory.
 * @param absolute The absolute path.
 * @param stats Its stats.
 * @returns The folder.
 */
async function toFolder(absolute: string, stats: Stats): Promise<VaultFolder> {
  return {
    id: toId(absolute),
    kind: "folder",
    name: path.basename(absolute),
    updated: formatUpdated(stats.mtime),
    hasChildren: await hasVisibleChildren(absolute),
  };
}

/**
 * Builds the note node for a file.
 * @param absolute The absolute path.
 * @param stats Its stats.
 * @returns The note.
 */
function toNote(absolute: string, stats: Stats): VaultNote {
  const name = path.basename(absolute);
  return {
    id: toId(absolute),
    kind: "note",
    name,
    updated: formatUpdated(stats.mtime),
    size: formatSize(stats.size),
    syntax: SYNTAX_BY_EXTENSION[path.extname(name).toLowerCase()],
  };
}

/**
 * Builds the vault node for a path.
 * @param absolute The absolute path.
 * @param stats Its stats.
 * @returns The folder or note.
 */
async function toNode(absolute: string, stats: Stats): Promise<VaultNode> {
  if (!stats.isDirectory()) {
    return toNote(absolute, stats);
  }
  const folder = await toFolder(absolute, stats);
  return folder;
}

/**
 * Builds the node for a directory entry, skipping hidden and special files.
 * @param parent The absolute path of the containing directory.
 * @param entry The entry.
 * @returns The node, or undefined when the entry is skipped.
 */
async function entryToNode(
  parent: string,
  entry: Dirent,
): Promise<VaultNode | undefined> {
  if (entry.name.startsWith(".")) {
    return undefined;
  }
  const absolute = path.join(parent, entry.name);
  try {
    // stat follows symlinks, so linked folders browse like real ones.
    const stats = await stat(absolute);
    if (!stats.isDirectory() && !stats.isFile()) {
      return undefined;
    }
    return await toNode(absolute, stats);
  } catch {
    // Broken symlinks and unreadable entries are left out.
    return undefined;
  }
}

/**
 * Lists the visible children of a folder.
 * @param parentId The folder id, or null for the root.
 * @returns Its children.
 */
export async function getChildren(
  parentId: string | null,
): Promise<VaultNode[]> {
  const parent = toAbsolute(parentId);
  const entries = await readdir(parent, { withFileTypes: true });
  const nodes = await Promise.all(
    entries.map((entry) => entryToNode(parent, entry)),
  );
  return nodes.filter((node): node is VaultNode => node !== undefined);
}

/**
 * Lists the ancestors of a node, root-first, without the node itself.
 * @param id The node id.
 * @returns The ancestor folders.
 */
export async function getPathTo(id: string): Promise<VaultNode[]> {
  const segments = toId(toAbsolute(id)).split("/");
  const ancestorPaths = segments
    .slice(0, -1)
    .map((_, index) => toAbsolute(segments.slice(0, index + 1).join("/")));
  const ancestors = await Promise.all(
    ancestorPaths.map(async (absolute) =>
      toFolder(absolute, await stat(absolute)),
    ),
  );
  return ancestors;
}

/**
 * Creates an empty file. Fails when the name is taken.
 * @param parentId The folder id, or null for the root.
 * @param name The file name.
 * @returns The new note.
 */
export async function createNote(
  parentId: string | null,
  name: string,
): Promise<VaultNote> {
  const absolute = path.join(toAbsolute(parentId), checkName(name));
  await writeFile(absolute, "", { flag: "wx" });
  return toNote(absolute, await stat(absolute));
}

/**
 * Creates a folder. Fails when the name is taken.
 * @param parentId The folder id, or null for the root.
 * @param name The folder name.
 * @returns The new folder.
 */
export async function createFolder(
  parentId: string | null,
  name: string,
): Promise<VaultFolder> {
  const absolute = path.join(toAbsolute(parentId), checkName(name));
  await mkdir(absolute);
  return toFolder(absolute, await stat(absolute));
}

/**
 * Renames a file or folder in place.
 * @param id The node id.
 * @param name The new name.
 */
export async function rename(id: string, name: string): Promise<void> {
  const from = toAbsolute(id);
  if (from === ROOT) {
    throw new Error("Cannot rename the vault root");
  }
  const to = path.join(path.dirname(from), checkName(name));
  await assertFree(to);
  await fsRename(from, to);
}

/**
 * Deletes files and folders permanently (no trash).
 * @param ids The node ids.
 */
export async function remove(ids: string[]): Promise<void> {
  const targets = ids.map((id) => toAbsolute(id));
  if (targets.includes(ROOT)) {
    throw new Error("Cannot delete the vault root");
  }
  await Promise.all(
    targets.map((absolute) => rm(absolute, { recursive: true })),
  );
}

/**
 * Moves files and folders into a folder.
 * @param ids The node ids.
 * @param targetFolderId The destination folder id, or null for the root.
 */
export async function move(
  ids: string[],
  targetFolderId: string | null,
): Promise<void> {
  const target = toAbsolute(targetFolderId);
  const moves = ids
    .map((id) => toAbsolute(id))
    .map((from) => {
      if (target === from || target.startsWith(from + path.sep)) {
        throw new Error(`Cannot move a folder into itself: ${toId(from)}`);
      }
      return { from, to: path.join(target, path.basename(from)) };
    })
    .filter(({ from, to }) => from !== to);
  // Check every destination before moving anything, so a clash moves nothing.
  await Promise.all(moves.map(({ to }) => assertFree(to)));
  await Promise.all(moves.map(({ from, to }) => fsRename(from, to)));
}

/**
 * Reads the start of a file for the preview pane.
 * @param id The node id of the file.
 * @returns Its text, or undefined when it looks binary.
 */
export async function readFile(id: string): Promise<string | undefined> {
  const handle = await open(toAbsolute(id), "r");
  try {
    const buffer = Buffer.alloc(PREVIEW_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, PREVIEW_BYTES, 0);
    const bytes = buffer.subarray(0, bytesRead);
    return bytes.includes(0) ? undefined : bytes.toString("utf8");
  } finally {
    await handle.close();
  }
}
