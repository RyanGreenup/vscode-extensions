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
  <div
    class="flex flex-col gap-2 rounded-lg border bg-card p-3"
    data-part="preview-code-loading"
  >
    {SKELETON_LINES.map((width) => (
      <Skeleton class={`h-3 ${width}`} />
    ))}
  </div>
);

// "1\n2\n3": one number per line, drawn in a column as tall as the code.
const lineNumbers = (count: number): string =>
  Array.from({ length: count }, (_, index) => index + 1).join("\n");

const lineSummary = (code: HighlightedText): string => {
  const lines = `${code.lines.toLocaleString()} ${code.lines === 1 ? "line" : "lines"}`;
  return code.truncated ? `First ${lines}` : lines;
};

/*
 * The figure is `w-0 min-w-full`: it takes the width of the pane without
 * adding the width of its longest line to it, so a long line scrolls inside
 * the code body instead of widening the whole pane.
 */
const HighlightedCode = (props: { code: HighlightedText }): JSX.Element => (
  <figure
    class="flex w-0 min-w-full flex-col overflow-hidden rounded-lg border bg-card shadow-xs"
    data-language={props.code.language}
    data-part="preview-code"
  >
    <figcaption
      class="flex h-7 shrink-0 items-center justify-between gap-2 border-b bg-muted/50 px-3 text-[11px] text-muted-foreground"
      data-part="preview-code-head"
    >
      <span class="truncate font-medium">{props.code.label}</span>
      <span
        class="shrink-0 tabular-nums"
        data-part="preview-code-lines"
        data-truncated={props.code.truncated ? "" : undefined}
      >
        {lineSummary(props.code)}
      </span>
    </figcaption>
    <div class="flex overflow-x-auto" data-part="preview-code-body">
      <div
        aria-hidden="true"
        class="sticky left-0 shrink-0 border-r bg-card py-2.5 pr-2.5 pl-3 text-right text-muted-foreground/50 tabular-nums select-none"
        data-part="preview-code-gutter"
      >
        {lineNumbers(props.code.lines)}
      </div>
      <pre class="m-0 flex-1 py-2.5 pr-4 pl-3">
        <code class="hljs" innerHTML={props.code.html} />
      </pre>
    </div>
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
