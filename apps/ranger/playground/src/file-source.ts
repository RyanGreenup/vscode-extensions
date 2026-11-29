// The ranger data source for the playground: each call is a request to the
// dev server, which reads the real folder (see server/vite-plugin.ts).

import type {
  RangerDataSource,
  VaultFolder,
  VaultNode,
} from "@ryangreenup/component-ranger";

import type { FileText } from "../server/file-system";

const API_PREFIX = "/__ranger";

const request = async <T>(path: string, id: string): Promise<T> => {
  const response = await fetch(
    `${API_PREFIX}${path}?${new URLSearchParams({ id }).toString()}`,
  );
  // The dev server answers JSON it built itself, in the shape named by T.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
  const body = (await response.json()) as T | { error: string };
  if (!response.ok) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- error bodies always carry `error`
    throw new Error((body as { error: string }).error);
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
  return body as T;
};

/**
 * The folders that hold a node, from the top down, without the node.
 *
 * @param id - The node's id, a "/"-separated path.
 * @returns The folders that hold it.
 */
const ancestorsOf = (id: string): VaultFolder[] => {
  const names = id.split("/").slice(0, -1);
  return names.map((name, depth) => ({
    id: names.slice(0, depth + 1).join("/"),
    kind: "folder",
    name,
  }));
};

/** The read-only data source over the dev server's file system API. */
const fileSource: RangerDataSource = {
  getChildren: (parentId) => request<VaultNode[]>("/children", parentId ?? ""),
  getPathTo: (id) => Promise.resolve(ancestorsOf(id)),
};

/**
 * Read a file's text from the dev server.
 *
 * @param id - The file's id.
 * @returns Its text, cut at the preview limit.
 */
const readFile = (id: string): Promise<FileText> =>
  request<FileText>("/file", id);

export { ancestorsOf, fileSource, readFile };
