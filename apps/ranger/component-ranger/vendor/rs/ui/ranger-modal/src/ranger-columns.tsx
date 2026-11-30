import type { JSX } from "@solidjs/web";

import { dynamic } from "@solidjs/web";
import { For, Show, createEffect, createMemo, onCleanup } from "solid-js";

import type { VaultNode } from "../../../ranger-modal/src";
import type { RangerIcons } from "./ranger-icons";

import { useRanger } from "../../../ranger-modal/src";
import { ScrollArea } from "../../scroll-area/src";
import { RangerColumn } from "./ranger-column";
import { RangerPreview } from "./ranger-preview";
import { createTrackLayout, PREVIEW_WIDTH_RATIO } from "./track-layout";

/**
 * Wraps the preview pane so a selection change can be animated. With a
 * wrapper, the pane is made again for each selection, which gives the
 * wrapper something that enters and leaves.
 */
type RangerPreviewTransition = (props: {
  children: JSX.Element;
}) => JSX.Element;

interface RangerColumnsProps {
  icons: RangerIcons;
  preview: ((node: VaultNode | undefined) => JSX.Element) | undefined;
  previewTransition: RangerPreviewTransition | undefined;
  title: string;
}

const NO_SELECTION_KEY = "__ranger_no_selection__";

/** The preview pane: the one the consumer draws, or the built-in one. */
const PreviewSlot = (props: RangerColumnsProps): JSX.Element => {
  const ranger = useRanger();
  const setScrollTarget = (element: HTMLElement): void => {
    ranger.elements.preview = element;
  };
  return (
    <Show
      fallback={
        <RangerPreview
          icons={props.icons}
          items={ranger.previewFolderItems()}
          node={ranger.selectedNode()}
          scrollRef={setScrollTarget}
        />
      }
      when={props.preview}
    >
      {(slot) => (
        <section
          aria-label="Preview"
          class="flex min-h-0 min-w-0 flex-col bg-muted/30"
          data-part="preview"
        >
          <ScrollArea viewportRef={setScrollTarget}>
            <div class="p-4" data-part="preview-slot">
              {slot()(ranger.selectedNode())}
            </div>
          </ScrollArea>
        </section>
      )}
    </Show>
  );
};

/**
 * The body of the modal: a window over the stack of columns that ends at the
 * active one, and the preview pane while there is room for it.
 */
const RangerColumns = (props: RangerColumnsProps): JSX.Element => {
  const ranger = useRanger();
  const layout = createTrackLayout(() => ranger.maxVisibleColumns());
  onCleanup(() => {
    ranger.elements.preview = undefined;
  });
  createEffect(
    () => layout.showPreview(),
    (shown) => {
      if (!shown) {
        ranger.elements.preview = undefined;
      }
    },
  );
  const depths = createMemo((): number[] => {
    const active = ranger.tab().activeDepth;
    const start = Math.max(0, active + 1 - layout.visibleColumnCount());
    return Array.from({ length: active - start + 1 }, (_, i) => start + i);
  });
  const labelAt = (depth: number): string =>
    depth === 0 ? props.title : (ranger.path().at(depth - 1)?.name ?? "");
  const previewKey = createMemo(
    (): string => ranger.selectedNode()?.id ?? NO_SELECTION_KEY,
  );
  const PreviewTransition = dynamic(() => props.previewTransition);
  const gridColumns = (): string => {
    const stack = `repeat(${depths().length}, minmax(0, 1fr))`;
    return layout.showPreview() ? `${stack} ${PREVIEW_WIDTH_RATIO}fr` : stack;
  };
  return (
    <div
      class="grid min-h-0 min-w-0 flex-1 overflow-hidden"
      data-part="columns"
      ref={layout.setTrack}
      style={{ "grid-template-columns": gridColumns() }}
    >
      <For each={depths()}>
        {(depth) => (
          <RangerColumn
            depth={depth}
            icons={props.icons}
            label={labelAt(depth)}
          />
        )}
      </For>
      <Show when={layout.showPreview()}>
        <Show
          fallback={<PreviewSlot {...props} />}
          when={props.previewTransition}
        >
          <PreviewTransition>
            <Show keyed when={previewKey()}>
              {(_key) => <PreviewSlot {...props} />}
            </Show>
          </PreviewTransition>
        </Show>
      </Show>
    </div>
  );
};

export { RangerColumns };
export type { RangerPreviewTransition };
