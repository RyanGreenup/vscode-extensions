// The ranger controller's data source, answered by the extension. Each call
// is one channel request; the extension does the file system work.

import type { RangerDataSource } from "@rs/ranger-modal";

import type { HostChannel } from "./host";

/**
 * Make a data source whose every call is a request to the extension.
 *
 * @param channel - The channel to the extension.
 * @returns The data source, with every mutation the browser supports.
 */
const createChannelDataSource = (channel: HostChannel): RangerDataSource => ({
  createFolder: (parentId, name) =>
    channel.request("createFolder", { name, parentId }),
  createNote: (parentId, name) =>
    channel.request("createFile", { name, parentId }),
  getChildren: (parentId) => channel.request("getChildren", { parentId }),
  getPathTo: (id) => channel.request("getPathTo", { id }),
  move: async (ids, targetId) => {
    await channel.request("move", { ids, targetId });
  },
  remove: async (ids) => {
    await channel.request("remove", { ids });
  },
  rename: async (id, name) => {
    await channel.request("rename", { id, name });
  },
});

export { createChannelDataSource };
