import type { JSX } from "@solidjs/web";
import type { Accessor } from "solid-js";

import { dynamic } from "@solidjs/web";
import { For, Show, createEffect, createMemo, onCleanup } from "solid-js";

import type { RangerController, VaultNode } from "../../../ranger-modal/src";
import type { RangerIcons } from "./ranger-icons";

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
  ctrl: RangerController;
  icons: RangerIcons;
  preview: ((node: VaultNode | undefined) => JSX.Element) | undefined;
  previewTransition: RangerPreviewTransition | undefined;
  title: string;
}

const NO_SELECTION_KEY = "__ranger_no_selection__";

const noId = (): string | undefined => undefined;
const notCreating = (): undefined => undefined;

/** The key of a bound action, or nothing when the action is switched off. */
const boundKey = (key: string | null | undefined): string | undefined =>
  key ?? undefined;

interface StackColumnProps extends Pick<RangerColumnsProps, "ctrl" | "icons"> {
  depth: number;
  label: string;
}

/** The column at one depth of the stack, read from the controller. */
const StackColumn = (props: StackColumnProps): JSX.Element => {
  const isCurrent = (): boolean => props.depth === props.ctrl.activeDepth();
  const column = createMemo(() => props.ctrl.columns.at(props.depth));
  const columnRole = (): "current" | "parent" | undefined => {
    if (isCurrent()) {
      return "current";
    }
    return props.depth === props.ctrl.activeDepth() - 1 ? "parent" : undefined;
  };
  // Only the active column edits, so the others never see the edit state
  const whenCurrent = <Value,>(
    state: Accessor<Value>,
    idle: Accessor<Value>,
  ): Accessor<Value> => (isCurrent() ? state : idle);
  return (
    <RangerColumn
      activeId={props.ctrl.activeIdAt(props.depth)}
      columnRole={columnRole()}
      confirmDeleteId={whenCurrent(props.ctrl.confirmDeleteId, noId)}
      createInvalid={props.ctrl.createInvalid}
      createKey={
        props.ctrl.can.createNote
          ? boundKey(props.ctrl.keymap.createNote)
          : undefined
      }
      creating={whenCurrent(props.ctrl.creating, notCreating)}
      cutIds={props.ctrl.cutIds}
      error={column()?.error ?? undefined}
      handlers={props.ctrl.columnHandlers(props.depth)}
      icons={props.icons}
      index={props.depth}
      isCurrent={isCurrent()}
      items={props.ctrl.itemsAt(props.depth)}
      label={props.label}
      loading={column()?.loading ?? false}
      marked={props.ctrl.marked}
      onRetry={() => {
        const parentId = column()?.parentId;
        if (parentId !== undefined) {
          // The column shows a read that fails again, so a rejection here
          // is a fault. An event handler cannot await.
          // oxlint-disable-next-line promise/prefer-await-to-then
          props.ctrl.invalidate(parentId).catch(reportError);
        }
      }}
      renameId={whenCurrent(props.ctrl.renameId, noId)}
    />
  );
};

/** The preview pane: the one the consumer draws, or the built-in one. */
const PreviewSlot = (props: RangerColumnsProps): JSX.Element => {
  const setScrollTarget = (element: HTMLElement): void => {
    props.ctrl.previewRef.current = element;
  };
  return (
    <Show
      fallback={
        <RangerPreview
          icons={props.icons}
          items={props.ctrl.previewFolderItems()}
          node={props.ctrl.selectedNode()}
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
              {slot()(props.ctrl.selectedNode())}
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
  const layout = createTrackLayout(() => props.ctrl.maxVisibleColumns());
  onCleanup(() => {
    props.ctrl.previewRef.current = undefined;
  });
  createEffect(
    () => ({ ctrl: props.ctrl, shown: layout.showPreview() }),
    (preview) => {
      if (!preview.shown) {
        preview.ctrl.previewRef.current = undefined;
      }
    },
  );
  const depths = createMemo((): number[] => {
    const active = props.ctrl.activeDepth();
    const start = Math.max(0, active + 1 - layout.visibleColumnCount());
    return Array.from({ length: active - start + 1 }, (_, i) => start + i);
  });
  const labelAt = (depth: number): string =>
    depth === 0 ? props.title : (props.ctrl.path().at(depth - 1)?.name ?? "");
  const previewKey = createMemo(
    (): string => props.ctrl.selectedNode()?.id ?? NO_SELECTION_KEY,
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
          <StackColumn
            ctrl={props.ctrl}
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
