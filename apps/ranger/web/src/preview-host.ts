import {
  createHostChannel,
  createTransportPair,
} from "@ryangreenup/webview-channel";

import type { HostChannel } from "./host";
import type { FileNode, FolderNode } from "./protocol";

import { createMemoryChannel } from "./host";
import { rangerProtocol } from "./protocol";

const components: FolderNode = {
  id: "components",
  kind: "folder",
  name: "components",
};

const sourceFiles = (paths: string[]): FileNode[] =>
  paths.map((path) => {
    const id = path.slice(2);
    return {
      id,
      kind: "note",
      name: id.slice(id.lastIndexOf("/") + 1),
      syntax: "tsx",
      updated: "",
    };
  });

const rootFiles = sourceFiles(Object.keys(import.meta.glob("./*.tsx")));
const componentFiles = sourceFiles(
  Object.keys(import.meta.glob("./components/*.tsx")),
);

const readOnly = (): never => {
  throw new Error("Open Ranger in VS Code to edit or open files.");
};

/**
 * Connect the standalone Vite page to a read-only view of Ranger's sources.
 *
 * @returns The preview page's end of the channel.
 */
const createPreviewChannel = (): HostChannel => {
  const [hostEnd, pageEnd] = createTransportPair();
  const host = createHostChannel(rangerProtocol);
  host.handle("getChildren", ({ parentId }) => {
    if (parentId === null) {
      return [components, ...rootFiles];
    }
    if (parentId === components.id) {
      return componentFiles;
    }
    throw new Error(`Unknown preview folder: ${parentId}`);
  });
  host.handle("getPathTo", ({ id }) =>
    id.startsWith(`${components.id}/`) ? [components] : [],
  );
  host.handle("listFiles", ({ folderId }) => {
    if (folderId !== null && folderId !== components.id) {
      throw new Error(`Unknown preview folder: ${folderId}`);
    }
    return {
      files: (folderId === null
        ? [...rootFiles, ...componentFiles]
        : componentFiles
      ).map(({ id, name }) => ({ id, path: folderId === null ? id : name })),
      truncated: false,
    };
  });
  for (const request of [
    "copy",
    "createFile",
    "createFolder",
    "move",
    "open",
    "remove",
    "rename",
  ] as const) {
    host.handle(request, readOnly);
  }
  host.attach(hostEnd);
  return createMemoryChannel(pageEnd);
};

export { createPreviewChannel };
