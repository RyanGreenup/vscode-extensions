import type { RangerController } from "@rs/ranger-modal";
import type { Component } from "solid-js";

import { RangerModal } from "@rs/ui-ranger-modal";
import { onSettled } from "solid-js";

import type { HostChannel } from "./host";

import { createClipboard } from "./clipboard";
import { KeyHints } from "./components/key-hints";
import { createChannelDataSource } from "./data-source";
import { runTask } from "./run-task";

/** How the page starts. */
interface AppOptions {
  /** The name of the top folder, and of the dialog. */
  readonly title: string;
}

/**
 * Make the page: the ranger browser, always open. The extension shows and
 * hides the panel it lives in, so closing the browser only asks the
 * extension to dismiss the dialog. The channel is fixed for the life of the
 * page, so it is bound here rather than passed as a (reactive) prop.
 *
 * @param channel - The channel to the extension.
 * @param options - The title of the browser.
 * @returns The root component.
 */
const createApp = (channel: HostChannel, options: AppOptions): Component => {
  const dataSource = createChannelDataSource(channel);
  const clipboard = createClipboard(async (ids, targetId) => {
    await channel.request("copy", { ids: [...ids], targetId });
  });

  return () => {
    // Set once the modal has made its controller.
    const held: { controller?: RangerController } = {};

    const openFile = (id: string): void => {
      runTask(
        () => channel.request("open", { id }),
        (message) => {
          held.controller?.announce(
            `Could not open the file: ${message}`,
            "assertive",
          );
        },
      );
    };

    onSettled(() => {
      // The browser was shown again: files may have changed meanwhile.
      const stop = channel.on("refresh", () => {
        runTask(
          async () => {
            await held.controller?.invalidateAll();
          },
          () => {
            // A folder that fails to load shows its own error.
          },
        );
      });
      // Handlers are in place: let the extension's queued messages through.
      channel.ready();
      return stop;
    });

    return (
      <RangerModal
        // The extension shows the panel; a fade on top only adds delay.
        animate={false}
        dataSource={dataSource}
        extraBindings={clipboard.bindings}
        footerHints={() => <KeyHints hints={clipboard.hints} />}
        keymap={clipboard.keymap}
        onClose={() => {
          channel.send("close");
        }}
        onController={(next) => {
          held.controller = next;
        }}
        onOpenNote={(note) => {
          openFile(note.id);
        }}
        open={() => true}
        title={options.title}
      />
    );
  };
};

export { createApp };
