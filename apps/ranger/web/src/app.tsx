import type { RangerController } from "@ryangreenup/component-ranger";
import type { Component } from "solid-js";

import { RangerModal } from "@ryangreenup/component-ranger";
import { onSettled } from "solid-js";

import type { HostChannel } from "./host";

import { createClipboard } from "./clipboard";
import { createColumns } from "./columns";
import { Finder } from "./components/finder";
import { KeyHints } from "./components/key-hints";
import {
  createChannelDataSource,
  createFileOpener,
  listenForRefresh,
} from "./data-source";
import { createFinderControls } from "./finder-controls";

/** How the page starts. */
interface AppOptions {
  /** The name of the top folder, and of the dialog. */
  readonly title: string;
}

/**
 * Make the page: the ranger browser, always open, and the finder above it.
 * The extension shows and hides the panel they live in, so closing the
 * browser only asks the extension to dismiss the dialog. The channel is
 * fixed for the life of the page, so it is bound here rather than passed as
 * a (reactive) prop.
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
  const hints = [
    ...clipboard.hints,
    { keys: ["z"], label: "find" },
    { keys: ["+", "-"], label: "columns" },
  ];

  return () => {
    // Set once the modal has made its controller.
    const held: { controller?: RangerController } = {};
    const controller = (): RangerController | undefined => held.controller;
    const columns = createColumns();
    const openFile = createFileOpener(channel, controller);
    const finder = createFinderControls({
      channel,
      controller,
      openFile,
      title: options.title,
    });

    onSettled(() => {
      const stop = listenForRefresh(channel, controller);
      // Handlers are in place: let the extension's queued messages through.
      channel.ready();
      return stop;
    });

    return (
      <>
        <RangerModal
          // The extension shows the panel; a fade on top only adds delay.
          animate={false}
          // The panel is the dialog: fill it, so the columns get the width.
          class="h-[calc(100svh-2rem)]! sm:max-w-none!"
          dataSource={dataSource}
          extraBindings={[
            ...clipboard.bindings,
            finder.binding,
            ...columns.bindings,
          ]}
          footerHints={() => <KeyHints hints={hints} />}
          keymap={clipboard.keymap}
          maxVisibleColumns={columns.count}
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
          // The finder has the keyboard while it is open.
          suppressKeys={() => finder.target() !== undefined}
          title={options.title}
        />
        <Finder
          folderName={finder.target()?.name ?? ""}
          load={finder.load}
          onClose={finder.close}
          onPick={finder.pick}
          open={finder.target() !== undefined}
        />
      </>
    );
  };
};

export { createApp };
