// The messages between the extension and the file browser page. Both sides
// import this one object: the page directly, the extension through the
// package's "./protocol" export. @ryangreenup/webview-channel types every
// send and request from it, and validates what arrives with these schemas.
//
// The page asks, the extension answers: every file operation is a host
// request, answered with workspace.fs. An id is a workspace folder index and
// a path relative to it, "<index>:<a/b/c>"; the extension owns that format.
// A null folder id is the top of the browser.
//
// zod/mini keeps the page bundle small; any Standard Schema library works.

import { defineProtocol } from "@ryangreenup/webview-channel";
import { z } from "zod/mini";

/** A file. The fields match the component package's VaultNote. */
const fileNode = z.object({
  id: z.string(),
  kind: z.literal("note"),
  name: z.string(),
  size: z.optional(z.string()),
  syntax: z.optional(z.string()),
  updated: z.string(),
});

/** A folder. The fields match the component package's VaultFolder. */
const folderNode = z.object({
  id: z.string(),
  kind: z.literal("folder"),
  name: z.string(),
});

const node = z.discriminatedUnion("kind", [fileNode, folderNode]);
const nodes = z.array(node);
const folderId = z.nullable(z.string());
const ids = z.array(z.string());

/** Shows the browser again; revealId names the file to select. */
const refreshEvent = z.object({ revealId: z.optional(z.string()) });

/** A file found below a folder, for the finder. */
const foundFile = z.object({
  id: z.string(),
  // The path below the folder that was searched, "/"-separated.
  path: z.string(),
});

const rangerProtocol = defineProtocol({
  // What the extension receives from the page.
  host: {
    events: {
      // The user closed the browser (Escape, the close button).
      close: z.undefined(),
    },
    requests: {
      copy: {
        params: z.object({ ids, targetId: folderId }),
        result: z.void(),
      },
      createFile: {
        params: z.object({ name: z.string(), parentId: folderId }),
        result: fileNode,
      },
      createFolder: {
        params: z.object({ name: z.string(), parentId: folderId }),
        result: folderNode,
      },
      getChildren: {
        params: z.object({ parentId: folderId }),
        result: nodes,
      },
      // Every file below a folder, for the finder. Large trees are cut short,
      // and folders that files.exclude or search.exclude hide are skipped.
      listFiles: {
        params: z.object({ folderId }),
        result: z.object({
          files: z.array(foundFile),
          truncated: z.boolean(),
        }),
      },
      // The ancestors of a node, top first, without the node itself.
      getPathTo: { params: z.object({ id: z.string() }), result: nodes },
      move: {
        params: z.object({ ids, targetId: folderId }),
        result: z.void(),
      },
      // Open a file in an editor. The extension dismisses the browser.
      open: { params: z.object({ id: z.string() }), result: z.void() },
      // The start of a file's text, for the preview pane. Null when the
      // file has no text to show: binary, or not a file.
      readFile: {
        params: z.object({ id: z.string() }),
        result: z.nullable(z.string()),
      },
      remove: { params: z.object({ ids }), result: z.void() },
      rename: {
        params: z.object({ id: z.string(), name: z.string() }),
        result: z.void(),
      },
    },
  },
  // What the page receives from the extension.
  webview: {
    events: {
      // The browser was opened again: reload the folders it shows, then
      // select the file revealId names, if any.
      refresh: refreshEvent,
      // A new browser: select this file once the page has loaded.
      reveal: z.object({ id: z.string() }),
    },
    requests: {},
  },
});

/** A node as it crosses the channel. */
type FileNode = z.infer<typeof fileNode>;
/** A folder as it crosses the channel. */
type FolderNode = z.infer<typeof folderNode>;
/** A file or a folder as it crosses the channel. */
type BrowserNode = z.infer<typeof node>;
/** A file the finder can match. */
type FoundFile = z.infer<typeof foundFile>;

export {
  type BrowserNode,
  type FileNode,
  type FolderNode,
  type FoundFile,
  rangerProtocol,
};
