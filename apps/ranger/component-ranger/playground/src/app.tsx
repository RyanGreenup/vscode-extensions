import type { Component } from "solid-js";

import { createSignal, For, Show } from "solid-js";

import type { RangerDataSource, VaultNote } from "../../src";

import { RangerModal } from "../../src";
import { Button } from "../../vendor/rs/ui/button/src";
// oxlint-disable-next-line import/no-unassigned-import
import "./style.css";
import {
  createFolder,
  createNote,
  getChildren,
  getPathTo,
  move,
  readFile,
  remove,
  rename,
} from "./vault-fs";

const MAX_LOG_LINES = 8;

/**
 * A data source over the real file system. Each method is a server
 * function from `vault-fs.ts`, so the client calls it over RPC and the dev
 * server touches the disk.
 *
 * @returns The data source.
 */
const createRangerDataSource = (): RangerDataSource => ({
  getChildren,
  getPathTo,
  createNote,
  createFolder,
  rename,
  remove,
  move,
  readFile,
});

/**
 * The playground: a button that opens the ranger modal over the file system,
 * and a log of the notes opened from it.
 *
 * @returns The page.
 */
const App: Component = () => {
  const dataSource = createRangerDataSource();
  const [open, setOpen] = createSignal(true);
  const [opened, setOpened] = createSignal<string[]>([]);

  const handleOpenNote = (note: VaultNote): void => {
    setOpened((lines) => [note.name, ...lines].slice(0, MAX_LOG_LINES));
    setOpen(false);
  };

  return (
    <main class="bg-background text-foreground flex min-h-svh flex-col items-center justify-center gap-6 p-8">
      <header class="flex flex-col items-center gap-2 text-center">
        <h1 class="text-2xl font-semibold">Ranger modal playground</h1>
        <p class="text-muted-foreground max-w-prose text-sm">
          The real file system, rooted at RANGER_ROOT or the directory the dev
          server started in. Move with h/j/k/l, filter with f, press Enter on a
          note to open it and Escape to close.
        </p>
      </header>

      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Open ranger
      </Button>

      <Show when={opened().length > 0}>
        <section class="text-sm">
          <h2 class="text-muted-foreground mb-1 font-medium">Opened notes</h2>
          <ul class="list-inside list-disc">
            <For each={opened()}>{(name) => <li>{name}</li>}</For>
          </ul>
        </section>
      </Show>

      <RangerModal
        dataSource={dataSource}
        onClose={() => {
          setOpen(false);
        }}
        onOpenNote={handleOpenNote}
        open={open}
        title="Vault"
      />
    </main>
  );
};

// Start mode imports the root component by its default export.
// oxlint-disable-next-line import/no-default-export
export default App;
