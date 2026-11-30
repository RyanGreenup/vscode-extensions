// Connects the page's file requests to their handlers.

import type { rangerProtocol } from "@ryangreenup/ranger-web/protocol";
import type { HostChannel } from "@ryangreenup/webview-channel";

import type { FileBrowser } from "./file-browser.js";
import type { FileFinder } from "./file-finder.js";
import type { FilePreview } from "./file-preview.js";

/** Every request of the page that touches files. */
type PageFiles = FileBrowser & FileFinder & FilePreview;

/**
 * Answer every file request of the page with the given handlers.
 *
 * @param channel - The channel to the page.
 * @param files - The handlers.
 */
const handleFileRequests = (
  channel: HostChannel<typeof rangerProtocol>,
  files: PageFiles,
): void => {
  channel.handle("copy", files.copy);
  channel.handle("createFile", files.createFile);
  channel.handle("createFolder", files.createFolder);
  channel.handle("getChildren", files.getChildren);
  channel.handle("getPathTo", files.getPathTo);
  channel.handle("listFiles", files.listFiles);
  channel.handle("move", files.move);
  channel.handle("readFile", files.readFile);
  channel.handle("remove", files.remove);
  channel.handle("rename", files.rename);
};

export { handleFileRequests, type PageFiles };
