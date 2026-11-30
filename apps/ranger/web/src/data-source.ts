// The ranger controller's data source, answered by the extension. Each call
// is one channel request; the extension does the file system work.

import type {
  RangerController,
  RangerDataSource,
} from "@ryangreenup/component-ranger";

import type { HostChannel } from "./host";

import { runTask } from "./run-task";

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
  readFile: async (id) =>
    (await channel.request("readFile", { id })) ?? undefined,
  remove: async (ids) => {
    await channel.request("remove", { ids });
  },
  rename: async (id, name) => {
    await channel.request("rename", { id, name });
  },
});

// A file the browser cannot show (deleted, or hidden by files.exclude) leaves
// the selection where it was, and a folder that fails to load shows its own
// error, so these failures are not announced.
const ignore = (): void => {
  // See above.
};

/**
 * Reload the open folders whenever the extension shows the browser again
 * (files may have changed meanwhile), and select the file the extension
 * names: the one in the editor the browser was opened from.
 *
 * @param channel - The channel to the extension.
 * @param controller - The browser's controller, once it is made.
 * @returns The function that stops listening.
 */
const listenForRefresh = (
  channel: HostChannel,
  controller: () => RangerController | undefined,
): (() => void) => {
  const stopRefresh = channel.on("refresh", ({ revealId }) => {
    runTask(async () => {
      await controller()?.invalidateAll();
      if (revealId !== undefined) {
        await controller()?.reveal(revealId);
      }
    }, ignore);
  });
  const stopReveal = channel.on("reveal", ({ id }) => {
    runTask(async () => {
      await controller()?.reveal(id);
    }, ignore);
  });
  return () => {
    stopRefresh();
    stopReveal();
  };
};

/**
 * Make the function that opens a file in an editor, and reports a failure
 * in the browser.
 *
 * @param channel - The channel to the extension.
 * @param controller - The browser's controller, once it is made.
 * @returns The opener.
 */
const createFileOpener =
  (
    channel: HostChannel,
    controller: () => RangerController | undefined,
  ): ((id: string) => void) =>
  (id) => {
    runTask(
      () => channel.request("open", { id }),
      (message) => {
        controller()?.announce(
          `Could not open the file: ${message}`,
          "assertive",
        );
      },
    );
  };

export { createChannelDataSource, createFileOpener, listenForRefresh };
