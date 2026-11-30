import type { JSX } from "@solidjs/web";

import { For, Show } from "solid-js";

import type { VaultNote } from "../../../ranger-modal/src";

import { Badge } from "../../badge/src";
import {
  DataList,
  DataListItem,
  DataListItemLabel,
  DataListItemValue,
} from "../../data-list/src";
import { RangerFilePreview } from "./ranger-file-preview";
import { useRangerIcons } from "./ranger-view";

const RELATED_LIMIT = 4;

const LABEL_CLASS = "mb-1.5 text-xs font-medium text-muted-foreground";

interface NotePreviewProps {
  note: VaultNote;
}

const sizeAndWords = (note: VaultNote): string =>
  [
    note.size,
    note.words === undefined
      ? undefined
      : `${note.words.toLocaleString()} words`,
  ]
    .filter((part) => part !== undefined)
    .join(", ");

const NoteFacts = (props: Pick<NotePreviewProps, "note">): JSX.Element => {
  const facts = (): { label: string; value: string }[] =>
    [
      { label: "Updated", value: props.note.updated },
      { label: "Size", value: sizeAndWords(props.note) },
      { label: "Syntax", value: props.note.syntax ?? "" },
      { label: "Backlinks", value: props.note.backlinks?.toString() ?? "" },
    ].filter((fact) => fact.value !== "");
  return (
    <DataList class="gap-0" data-part="preview-grid">
      <For each={facts()}>
        {(fact) => (
          <DataListItem class="py-1">
            <DataListItemLabel>{fact.label}</DataListItemLabel>
            <DataListItemValue>{fact.value}</DataListItemValue>
          </DataListItem>
        )}
      </For>
    </DataList>
  );
};

const NoteTags = (props: Pick<NotePreviewProps, "note">): JSX.Element => (
  <Show when={(props.note.tags ?? []).length > 0}>
    <section>
      <h4 class={LABEL_CLASS}>Tags</h4>
      <div class="flex flex-wrap gap-1" data-part="preview-tags">
        <For each={props.note.tags}>
          {(tag) => (
            <Badge
              data-part="tag-chip"
              data-tag={props.note.tag ?? "neutral"}
              variant="secondary"
            >
              #{tag}
            </Badge>
          )}
        </For>
      </div>
    </section>
  </Show>
);

const NoteRelated = (props: NotePreviewProps): JSX.Element => {
  const icons = useRangerIcons();
  return (
    <Show when={(props.note.related ?? []).length > 0}>
      <section>
        <h4 class={`${LABEL_CLASS} flex items-center gap-1.5`}>
          Related
          <Badge size="sm" variant="secondary">
            {props.note.related?.length}
          </Badge>
        </h4>
        <ul class="flex flex-col gap-1">
          <For each={props.note.related?.slice(0, RELATED_LIMIT)}>
            {(related) => (
              <li
                class="flex items-center gap-2 text-muted-foreground [&_svg]:size-3.5"
                data-part="preview-backlink"
              >
                {icons.link()}
                <span class="truncate">{related}</span>
              </li>
            )}
          </For>
        </ul>
      </section>
    </Show>
  );
};

/**
 * The built-in preview of a note: its abstract, its text (when the data
 * source can read it), facts, tags and links.
 */
const RangerNotePreview = (props: NotePreviewProps): JSX.Element => (
  <article class="flex flex-col gap-4 p-4" data-part="preview-card">
    <header class="flex flex-col gap-1.5">
      <h3
        class="font-heading text-base leading-snug font-semibold"
        data-part="preview-title"
      >
        {props.note.name}
      </h3>
      <Show when={props.note.abstract}>
        {(abstract) => (
          <p
            class="text-sm/relaxed text-muted-foreground"
            data-part="preview-abstract"
          >
            {abstract()}
          </p>
        )}
      </Show>
    </header>
    <RangerFilePreview note={props.note} />
    <NoteFacts note={props.note} />
    <NoteTags note={props.note} />
    <NoteRelated note={props.note} />
  </article>
);

export { RangerNotePreview };
