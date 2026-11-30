import type { JSX } from "@solidjs/web";

import { createEffect, createMemo, createSignal, Show } from "solid-js";

import type { VaultNote } from "../../../ranger-modal/src";
import type { HighlightedText } from "./highlight";

import { useRanger } from "../../../ranger-modal/src";
import { Skeleton } from "../../skeleton/src";
import { highlightText, looksBinary } from "./highlight";

const SKELETON_LINES = ["w-3/4", "w-1/2", "w-5/6", "w-2/3", "w-1/3"];

const NOTICE_CLASS = "text-xs text-muted-foreground";

/** Where the text of the selected note is on its way to the pane. */
type FileText =
  | { state: "loading" }
  | { state: "none" }
  | { state: "error" }
  | { state: "ready"; text: string };

interface FilePreviewProps {
  note: VaultNote;
}

const FileSkeleton = (): JSX.Element => (
  <div class="flex flex-col gap-1.5" data-part="preview-code-loading">
    {SKELETON_LINES.map((width) => (
      <Skeleton class={`h-3 ${width}`} />
    ))}
  </div>
);

const HighlightedCode = (props: { code: HighlightedText }): JSX.Element => (
  <figure class="flex flex-col gap-1.5" data-part="preview-code">
    <pre
      class="overflow-x-auto rounded-md border bg-background/60 p-3 font-mono text-xs/relaxed"
      data-language={props.code.language}
    >
      <code class="hljs" innerHTML={props.code.html} />
    </pre>
    <Show when={props.code.truncated}>
      <figcaption class={NOTICE_CLASS} data-part="preview-code-truncated">
        Showing the start of the file
      </figcaption>
    </Show>
  </figure>
);

/**
 * The text of a note, highlighted. It asks the data source for the text
 * each time the note changes, and draws nothing when the data source has
 * no `readFile` or the note has no text to show.
 */
const RangerFilePreview = (props: FilePreviewProps): JSX.Element => {
  const ranger = useRanger();
  const [file, setFile] = createSignal<FileText>({ state: "none" });
  createEffect(
    () => props.note.id,
    (id) => {
      const read = ranger.readFile;
      if (read === undefined) {
        setFile({ state: "none" });
        return undefined;
      }
      // A read that lands after the selection moved on is dropped.
      let current = true;
      setFile({ state: "loading" });
      read(id).then(
        (text) => {
          if (current) {
            setFile(
              text === undefined || looksBinary(text)
                ? { state: "none" }
                : { state: "ready", text },
            );
          }
        },
        () => {
          if (current) {
            setFile({ state: "error" });
          }
        },
      );
      return () => {
        current = false;
      };
    },
  );
  const code = createMemo((): HighlightedText | undefined => {
    const loaded = file();
    return loaded.state === "ready"
      ? highlightText(loaded.text, props.note.name, props.note.syntax)
      : undefined;
  });
  return (
    // The states exclude each other, so at most one of these shows.
    <>
      <Show when={file().state === "loading"}>
        <FileSkeleton />
      </Show>
      <Show when={file().state === "error"}>
        <p class={NOTICE_CLASS} data-part="preview-code-error">
          Could not read the file
        </p>
      </Show>
      <Show when={code()}>
        {(highlighted) => (
          <Show
            fallback={
              <p class={NOTICE_CLASS} data-part="preview-code-empty">
                Empty file
              </p>
            }
            when={highlighted().html !== ""}
          >
            <HighlightedCode code={highlighted()} />
          </Show>
        )}
      </Show>
    </>
  );
};

export { RangerFilePreview };
