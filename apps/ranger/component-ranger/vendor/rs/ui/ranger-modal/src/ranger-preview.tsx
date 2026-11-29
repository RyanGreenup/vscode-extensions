import type { JSX } from "@solidjs/web";

import { For, Show } from "solid-js";

import type { VaultNode, VaultNote } from "../../../ranger-modal/src";
import type { RangerIcons } from "./ranger-icons";

import { isFolder } from "../../../ranger-modal/src";
import { Badge } from "../../badge/src";
import { Item, ItemContent, ItemMedia, ItemTitle } from "../../item/src";
import { ScrollArea } from "../../scroll-area/src";
import { RangerColumnSkeleton } from "./ranger-column-states";
import { RangerNotePreview } from "./ranger-note-preview";
import { RangerRowMeta, RangerRowName, ROW_CLASS } from "./ranger-row";

const FOLDER_PREVIEW_LIMIT = 40;
const PREVIEW_SKELETON_COUNT = 5;

const EMPTY_CLASS = "p-4 text-center text-sm text-muted-foreground";

interface RangerPreviewPaneProps {
  children: JSX.Element;
  /** What the head shows on its end side: a count or the syntax of a note. */
  detail: string | undefined;
  heading: string;
  loading: boolean;
  /** Receives the element that scrolls, for the keys that scroll the pane. */
  scrollRef: (element: HTMLElement) => void;
}

/** The frame of every preview: a head and a body that scrolls. */
const RangerPreviewPane = (props: RangerPreviewPaneProps): JSX.Element => (
  <section
    aria-label="Preview"
    class="flex min-h-0 min-w-0 flex-col bg-muted/30"
    data-loading={props.loading ? "" : undefined}
    data-part="preview"
  >
    <div
      class="flex h-8 shrink-0 items-center justify-between gap-2 border-b px-3 text-xs font-medium text-muted-foreground"
      data-part="column-head"
    >
      <span class="truncate">{props.heading}</span>
      <Show when={props.detail}>
        {(detail) => (
          <Badge data-part="column-count" size="sm" variant="secondary">
            {detail()}
          </Badge>
        )}
      </Show>
    </div>
    <ScrollArea class="h-auto flex-1" viewportRef={props.scrollRef}>
      {props.children}
    </ScrollArea>
  </section>
);

interface FolderPreviewProps {
  icons: RangerIcons;
  /** The nodes of the folder, or nothing while they are still loading. */
  items: VaultNode[] | undefined;
}

const FolderPreviewRows = (props: FolderPreviewProps): JSX.Element => (
  <div class="flex flex-col gap-px p-1" data-part="list">
    <Show
      fallback={<RangerColumnSkeleton rows={PREVIEW_SKELETON_COUNT} />}
      when={props.items}
    >
      {(items) => (
        <>
          <Show when={items().length === 0}>
            <p class={EMPTY_CLASS} data-part="preview-empty">
              Empty folder
            </p>
          </Show>
          <For each={items().slice(0, FOLDER_PREVIEW_LIMIT)}>
            {(item) => (
              <Item
                class={ROW_CLASS}
                data-kind={item.kind}
                data-part="item"
                size="xs"
              >
                <ItemMedia class="text-muted-foreground" variant="icon">
                  <Show fallback={props.icons.note()} when={isFolder(item)}>
                    {props.icons.folder()}
                  </Show>
                </ItemMedia>
                <ItemContent class="min-w-0">
                  <ItemTitle class="w-full font-normal" data-part="row-name">
                    <RangerRowName item={item} />
                  </ItemTitle>
                </ItemContent>
                <RangerRowMeta
                  icons={props.icons}
                  isCurrent={false}
                  item={item}
                />
              </Item>
            )}
          </For>
        </>
      )}
    </Show>
  </div>
);

interface RangerPreviewProps extends FolderPreviewProps {
  node: VaultNode | undefined;
  scrollRef: (element: HTMLElement) => void;
}

const noteOf = (node: VaultNode): VaultNote | undefined =>
  isFolder(node) ? undefined : node;

const headingOf = (node: VaultNode | undefined): string =>
  node !== undefined && isFolder(node) ? node.name : "Preview";

const detailOf = (
  node: VaultNode | undefined,
  items: VaultNode[] | undefined,
): string | undefined => {
  if (node === undefined) {
    return undefined;
  }
  return isFolder(node) ? items?.length.toString() : node.syntax;
};

/** The built-in preview pane: the nodes of a folder, or the facts of a note. */
const RangerPreview = (props: RangerPreviewProps): JSX.Element => (
  <RangerPreviewPane
    detail={detailOf(props.node, props.items)}
    heading={headingOf(props.node)}
    loading={
      props.node !== undefined &&
      isFolder(props.node) &&
      props.items === undefined
    }
    scrollRef={props.scrollRef}
  >
    <Show
      fallback={
        <p class={EMPTY_CLASS} data-part="preview-empty">
          Nothing is selected
        </p>
      }
      when={props.node}
    >
      {(node) => (
        <Show
          fallback={
            <FolderPreviewRows icons={props.icons} items={props.items} />
          }
          when={noteOf(node())}
        >
          {(note) => <RangerNotePreview icons={props.icons} note={note()} />}
        </Show>
      )}
    </Show>
  </RangerPreviewPane>
);

export { RangerPreview, RangerPreviewPane };
