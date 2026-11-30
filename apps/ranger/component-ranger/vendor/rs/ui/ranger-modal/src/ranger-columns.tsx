import type { JSX } from "@solidjs/web";

import { dynamic } from "@solidjs/web";
import { For, Show, createEffect, createMemo, onCleanup } from "solid-js";

import { useRanger } from "../../../ranger-modal/src";
import { ScrollArea } from "../../scroll-area/src";
import { RangerColumn } from "./ranger-column";
import { RangerPreview } from "./ranger-preview";
import { useRangerView } from "./ranger-view";
import { createTrackLayout, PREVIEW_WIDTH_RATIO } from "./track-layout";

const NO_SELECTION_KEY = "__ranger_no_selection__";

/** The preview pane: the one the consumer draws, or the built-in one. */
const PreviewSlot = (): JSX.Element => {
  const ranger = useRanger();
  const view = useRangerView();
  const setScrollTarget = (element: HTMLElement): void => {
    ranger.elements.preview = element;
  };
  return (
    <Show
      fallback={
        <RangerPreview
          items={ranger.previewFolderItems()}
          node={ranger.selectedNode()}
          scrollRef={setScrollTarget}
        />
      }
      when={view.preview}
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
const RangerColumns = (): JSX.Element => {
  const ranger = useRanger();
  const view = useRangerView();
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
    depth === 0 ? view.title : (ranger.path().at(depth - 1)?.name ?? "");
  const previewKey = createMemo(
    (): string => ranger.selectedNode()?.id ?? NO_SELECTION_KEY,
  );
  const PreviewTransition = dynamic(() => view.previewTransition);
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
        {(depth) => <RangerColumn depth={depth} label={labelAt(depth)} />}
      </For>
      <Show when={layout.showPreview()}>
        <Show fallback={<PreviewSlot />} when={view.previewTransition}>
          <PreviewTransition>
            <Show keyed when={previewKey()}>
              {(_key) => <PreviewSlot />}
            </Show>
          </PreviewTransition>
        </Show>
      </Show>
    </div>
  );
};

export { RangerColumns };
