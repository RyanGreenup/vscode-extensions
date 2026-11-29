import type { JSX } from "@solidjs/web";

import { RangerModal } from "@ryangreenup/component-ranger";
import { createSignal } from "solid-js";

import { fileSource, readFile } from "./file-source";

const ROOT = import.meta.env.RANGER_ROOT;
const ROOT_NAME = ROOT.split(/[/\\]/u).findLast(Boolean) ?? ROOT;

/** What the document pane shows. */
interface Shown {
  readonly title: string;
  readonly body: string;
}

const loadShown = async (id: string): Promise<Shown> => {
  try {
    const file = await readFile(id);
    if (file.binary) {
      return { body: "(binary file, not shown)", title: id };
    }
    const more = file.truncated ? "\n\n(cut at the preview limit)" : "";
    return { body: `${file.text}${more}`, title: id };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { body: `Could not read the file: ${message}`, title: id };
  }
};

export const App = (): JSX.Element => {
  const [open, setOpen] = createSignal(false);
  const [shown, setShown] = createSignal<Shown>({
    body: "Select Browse files and open a file to show it here.",
    title: "No file open",
  });

  const showFile = async (id: string): Promise<void> => {
    setShown(await loadShown(id));
  };

  return (
    <main class="playground">
      <header class="playground-header">
        <div>
          <p class="playground-label">SolidJS component playground</p>
          <h1>Ranger</h1>
          <p>
            Browse <code>{ROOT}</code> with the keyboard or mouse. Set{" "}
            <code>RANGER_ROOT</code> to browse another folder.
          </p>
        </div>
        <button
          class="playground-launch"
          type="button"
          onClick={() => {
            setOpen(true);
          }}
        >
          Browse files
        </button>
      </header>
      <section
        class="playground-document"
        aria-label="Open file"
        aria-live="polite"
      >
        <h2>{shown().title}</h2>
        <pre>{shown().body}</pre>
      </section>
      <RangerModal
        class="h-[min(38rem,85svh)]! sm:max-w-5xl!"
        dataSource={fileSource}
        onClose={() => {
          setOpen(false);
        }}
        onOpenNote={(note) => {
          setOpen(false);
          // oxlint-disable-next-line promise/prefer-await-to-then
          showFile(note.id).catch(() => {
            // loadShown turns a failed read into text, so nothing gets here.
          });
        }}
        open={open}
        title={ROOT_NAME}
      />
    </main>
  );
};
