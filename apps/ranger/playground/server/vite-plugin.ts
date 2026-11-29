// Serves the playground's file system API from the Vite dev server. The API
// is read-only and answers only on the dev server, which listens on
// localhost unless `--host` is given.
//
//   GET /__ranger/children?id=<folder id>  -> VaultNode[]
//   GET /__ranger/file?id=<file id>        -> FileText

import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

import type { PlaygroundFileSystem } from "./file-system";

import { createPlaygroundFileSystem } from "./file-system";

const API_PREFIX = "/__ranger";

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;

const sendJson = (
  response: ServerResponse,
  status: number,
  body: unknown,
): void => {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(body));
};

const answer = async (
  files: PlaygroundFileSystem,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const id = url.searchParams.get("id") ?? "";
  try {
    if (url.pathname === "/children") {
      sendJson(response, HTTP_OK, await files.list(id));
    } else if (url.pathname === "/file") {
      sendJson(response, HTTP_OK, await files.read(id));
    } else {
      sendJson(response, HTTP_NOT_FOUND, { error: "Unknown request" });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    sendJson(response, HTTP_BAD_REQUEST, { error: message });
  }
};

/**
 * Serve a folder on disk to the playground page.
 *
 * @param rootPath - The folder the page may browse.
 * @returns The Vite plugin.
 */
const rangerFileSystem = (rootPath: string): Plugin => {
  const files = createPlaygroundFileSystem(rootPath);
  return {
    config: () => ({
      define: { "import.meta.env.RANGER_ROOT": JSON.stringify(files.root) },
    }),
    configureServer: (server) => {
      server.middlewares.use(API_PREFIX, (request, response) => {
        // answer() reports its own errors; only a failed write gets here.
        // oxlint-disable-next-line promise/prefer-await-to-then
        answer(files, request, response).catch(() => {
          response.end();
        });
      });
    },
    name: "ranger-file-system",
  };
};

export { API_PREFIX, rangerFileSystem };
