// The preview's side of the file browser: the start of a file's text, so the
// page can show it highlighted. A FileSystemPort reads the bytes.

import type { FileSystemPort } from "./file-browser.js";

import { parseId } from "./file-ids.js";

/** How many bytes of a file the preview reads at most. */
const MAX_PREVIEW_BYTES = 65_536;

/** The preview's request. */
interface FilePreview {
  readonly readFile: (file: { readonly id: string }) => Promise<string | null>;
}

// A NUL byte does not occur in text, so it marks a binary file.
const isBinary = (bytes: Uint8Array): boolean => bytes.includes(0);

// Non-fatal, so a multi-byte character cut at the limit decodes to U+FFFD
// instead of failing.
const decoder = new TextDecoder("utf-8");

/**
 * Make the preview's request.
 *
 * @param port - The file system.
 * @returns The request handler.
 */
const createFilePreview = (port: FileSystemPort): FilePreview => ({
  readFile: async ({ id }) => {
    const bytes = await port.read(parseId(id), MAX_PREVIEW_BYTES);
    if (bytes === undefined || isBinary(bytes)) {
      // oxlint-disable-next-line unicorn/no-null -- the page reads null as "nothing to show"
      return null;
    }
    return decoder.decode(bytes);
  },
});

export { createFilePreview, type FilePreview, MAX_PREVIEW_BYTES };
