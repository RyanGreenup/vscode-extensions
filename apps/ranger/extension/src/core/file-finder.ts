// The finder's side of the file browser: every file below a folder, so the
// page can match them as the user types. A FileSystemPort walks the tree.

import type { FoundFile } from "@ryangreenup/ranger-web/protocol";

import type { FileBrowser, FileSystemPort } from "./file-browser.js";
import type { FileLocation } from "./file-ids.js";

import { folderAt } from "./file-browser.js";
import { formatId } from "./file-ids.js";

/** How many files one search lists at most. */
const MAX_FILES = 50_000;

/** The files below a folder, and whether the list was cut short. */
interface FileList {
  readonly files: FoundFile[];
  readonly truncated: boolean;
}

/** The finder's request. */
interface FileFinder {
  readonly listFiles: (folder: {
    readonly folderId: string | null;
  }) => Promise<FileList>;
}

/** Every request of the page that touches files. */
type PageFiles = FileBrowser & FileFinder;

/** A folder to walk, and what to put before the paths found in it. */
interface Search {
  readonly folder: FileLocation;
  readonly prefix: string;
}

// The top of several workspace folders searches all of them, each path
// starting with its folder's name.
const searchesFor = (
  port: FileSystemPort,
  folderId: string | null,
): Search[] => {
  const roots = port.roots();
  if (folderId === null && roots.length > 1) {
    return roots.map((name, root) => ({
      folder: { path: [], root },
      prefix: `${name}/`,
    }));
  }
  return [{ folder: folderAt(port, folderId), prefix: "" }];
};

// Walk the folders one after another, sharing one limit.
const walkAll = async (
  port: FileSystemPort,
  searches: readonly Search[],
): Promise<FileList> => {
  const files: FoundFile[] = [];
  let truncated = false;
  for (const { folder, prefix } of searches) {
    const left = MAX_FILES - files.length;
    if (left <= 0) {
      truncated = true;
      break;
    }
    // One folder at a time, so the limit holds across them.
    // oxlint-disable-next-line no-await-in-loop
    const found = await port.walk(folder, left);
    truncated ||= found.truncated;
    for (const path of found.files) {
      files.push({
        id: formatId({
          path: [...folder.path, ...path.split("/")],
          root: folder.root,
        }),
        path: `${prefix}${path}`,
      });
    }
  }
  return { files, truncated };
};

/**
 * Make the finder's request.
 *
 * @param port - The file system.
 * @returns The request handler.
 */
const createFileFinder = (port: FileSystemPort): FileFinder => ({
  listFiles: ({ folderId }) => walkAll(port, searchesFor(port, folderId)),
});

export {
  createFileFinder,
  type FileFinder,
  type FileList,
  MAX_FILES,
  type PageFiles,
};
