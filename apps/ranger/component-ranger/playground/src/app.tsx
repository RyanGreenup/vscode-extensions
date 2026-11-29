import type { Component } from "solid-js";

import { createSignal, For, Show } from "solid-js";

import type { VaultNote } from "../../src";

import { RangerModal } from "../../src";
import { createMockDataSource } from "../../vendor/rs/ranger-modal/src/testing";
import { Button } from "../../vendor/rs/ui/button/src";
import { createFixture } from "./fixture";
// oxlint-disable-next-line import/no-unassigned-import
import "./style.css";

/** Random latency so the loading states are visible. */
const LATENCY_MIN_MS = 80;
const LATENCY_SPREAD_MS = 320;
const MAX_LOG_LINES = 8;

const sampleLatency = (): number =>
  LATENCY_MIN_MS + Math.round(Math.random() * LATENCY_SPREAD_MS);

/**
 * The playground: a button that opens the ranger modal over a mock vault,
 * and a log of the notes opened from it.
 *
 * @returns The page.
 */
const App: Component = () => {
  const dataSource = createMockDataSource(createFixture(), {
    latency: sampleLatency,
  });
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
          A mock vault with random latency. Move with h/j/k/l, filter with f,
          press Enter on a note to open it and Escape to close.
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
