import type { JSX } from "@solidjs/web";

import { For, Show, createMemo } from "solid-js";

import type {
  ColumnHandlers,
  RangerMode,
  VaultNode,
} from "../../../ranger-modal/src";
import type { RangerIcons } from "./ranger-icons";

import { useRanger } from "../../../ranger-modal/src";
import { Badge } from "../../badge/src";
import { ScrollArea } from "../../scroll-area/src";
import {
  RangerColumnEmpty,
  RangerColumnError,
  RangerColumnSkeleton,
} from "./ranger-column-states";
import { optionId, RangerRow } from "./ranger-row";
import { RangerConfirmDelete, RangerCreateRow } from "./ranger-row-states";

const SKELETON_ROW_COUNT = 8;

const BROWSE: RangerMode = { kind: "browse" };

interface RangerColumnProps {
  /** The depth of the column in the stack. */
  depth: number;
  icons: RangerIcons;
  label: string;
}

/** One column, read from the controller. Every member is a live getter. */
interface ColumnView {
  activeId: string | undefined;
  columnRole: "current" | "parent" | undefined;
  /** The key that creates a note, when the data source can create one. */
  createKey: string | undefined;
  error: string | undefined;
  handlers: ColumnHandlers;
  icons: RangerIcons;
  index: number;
  isCurrent: boolean;
  items: VaultNode[];
  label: string;
  loading: boolean;
  /** The edit mode. Only the active column edits, so the others browse. */
  mode: RangerMode;
  onRetry: () => void;
}

/** The node the create row makes, while one is being made here. */
const creatingIn = (
  mode: RangerMode,
): Extract<RangerMode, { kind: "create" }> | undefined =>
  mode.kind === "create" ? mode : undefined;

const RangerColumnHead = (
  props: Pick<ColumnView, "icons" | "items" | "label" | "loading">,
): JSX.Element => (
  <div
    class="flex h-8 shrink-0 items-center justify-between gap-2 border-b px-3 text-xs font-medium text-muted-foreground"
    data-part="column-head"
  >
    <span class="truncate">{props.label}</span>
    <Show
      fallback={
        <Badge data-part="column-count" size="sm" variant="secondary">
          {props.items.length}
        </Badge>
      }
      when={props.loading}
    >
      <span class="[&_svg]:size-3.5" data-part="column-loading">
        {props.icons.loading()}
      </span>
    </Show>
  </div>
);

const RangerColumnRows = (
  props: ColumnView & { listbox: boolean },
): JSX.Element => {
  const ranger = useRanger();
  return (
    // Keyed by id: a reload, or another tab, hands back new objects for the
    // same notes, and identity keys would rebuild every row
    <For each={props.items} keyed={(row) => row.id}>
      {(item) => (
        <Show
          fallback={
            <RangerRow
              icons={props.icons}
              isActive={() => item().id === props.activeId}
              isCurrent={props.isCurrent}
              // Each reads one key of the store: a change to another row
              // does not run it again
              isCut={() => item().id in ranger.state.cut}
              isMarked={() => ranger.state.marked[item().id] === true}
              isRenaming={() =>
                props.mode.kind === "rename" && props.mode.id === item().id
              }
              item={item()}
              listbox={props.listbox}
              onActivate={props.handlers.onActivate}
              onContextOpen={props.handlers.onContextOpen}
              onHover={props.handlers.onHover}
              onRename={props.handlers.onRename}
            />
          }
          when={
            props.mode.kind === "confirmDelete" && props.mode.id === item().id
          }
        >
          <RangerConfirmDelete
            icons={props.icons}
            name={item().name}
            onCancel={props.handlers.onCancelDelete}
            onConfirm={props.handlers.onConfirmDelete}
          />
        </Show>
      )}
    </For>
  );
};

const RangerColumnList = (props: ColumnView): JSX.Element => {
  const idle = (): boolean => !props.loading && props.error === undefined;
  // A column is a listbox only while it is browsed. A create row, a rename
  // field or a delete confirmation is interactive, and a listbox must not
  // hold an interactive element.
  const browsing = (): boolean =>
    props.mode.kind !== "create" &&
    props.mode.kind !== "rename" &&
    props.mode.kind !== "confirmDelete";
  const activeDescendant = (): string | undefined =>
    browsing() && props.isCurrent && props.activeId !== undefined
      ? optionId(props.activeId)
      : undefined;
  return (
    // Focus stays on the dialog, which the controller drives from the window,
    // so the list names its active option without taking a tab stop
    // oxlint-disable-next-line jsx-a11y/aria-activedescendant-has-tabindex
    <div
      aria-activedescendant={activeDescendant()}
      aria-busy={props.loading ? "true" : undefined}
      aria-label={browsing() ? `${props.label} items` : undefined}
      aria-multiselectable={browsing() ? "true" : undefined}
      class="flex flex-col gap-px p-1"
      data-part="list"
      role={browsing() ? "listbox" : undefined}
    >
      <Show when={props.loading}>
        <RangerColumnSkeleton rows={SKELETON_ROW_COUNT} />
      </Show>
      <Show when={props.loading ? undefined : props.error}>
        {(message) => (
          <RangerColumnError
            icons={props.icons}
            message={message()}
            onRetry={props.onRetry}
          />
        )}
      </Show>
      <Show when={idle() ? creatingIn(props.mode) : undefined}>
        {(creating) => (
          <RangerCreateRow
            creating={{ kind: creating().node }}
            icons={props.icons}
            invalid={() => creating().invalid}
            onCancel={props.handlers.onCreateCancel}
            onCommit={props.handlers.onCreateCommit}
          />
        )}
      </Show>
      <Show
        when={
          idle() &&
          props.items.length === 0 &&
          creatingIn(props.mode) === undefined
        }
      >
        <RangerColumnEmpty createKey={props.createKey} icons={props.icons} />
      </Show>
      <Show when={idle()}>
        <RangerColumnRows {...props} listbox={browsing()} />
      </Show>
    </div>
  );
};

/**
 * One folder of the stack: a head with its name and the list of its nodes.
 * It reads its column from the controller of the nearest `RangerProvider`.
 */
const RangerColumn = (props: RangerColumnProps): JSX.Element => {
  const ranger = useRanger();
  const column = createMemo(() => ranger.tab().columns.at(props.depth));
  const isCurrent = (): boolean => props.depth === ranger.tab().activeDepth;
  const view: ColumnView = {
    get activeId() {
      return ranger.activeIdAt(props.depth);
    },
    get columnRole() {
      if (isCurrent()) {
        return "current";
      }
      return props.depth === ranger.tab().activeDepth - 1
        ? "parent"
        : undefined;
    },
    get createKey() {
      return ranger.can.createNote
        ? (ranger.keymap.createNote ?? undefined)
        : undefined;
    },
    get error() {
      return column()?.error ?? undefined;
    },
    get handlers() {
      return ranger.columnHandlers(props.depth);
    },
    get icons() {
      return props.icons;
    },
    get index() {
      return props.depth;
    },
    get isCurrent() {
      return isCurrent();
    },
    get items() {
      return ranger.itemsAt(props.depth);
    },
    get label() {
      return props.label;
    },
    get loading() {
      return column()?.loading ?? false;
    },
    get mode() {
      return isCurrent() ? ranger.state.mode : BROWSE;
    },
    onRetry: () => {
      const parentId = column()?.parentId;
      if (parentId !== undefined) {
        // The column shows a read that fails again, so a rejection here
        // is a fault. An event handler cannot await.
        // oxlint-disable-next-line promise/prefer-await-to-then
        ranger.invalidate(parentId).catch(reportError);
      }
    },
  };
  return (
    <div
      class="group/column flex min-h-0 min-w-0 flex-col border-e"
      data-active={view.isCurrent ? "" : undefined}
      data-column={view.columnRole}
      data-error={view.error === undefined ? undefined : ""}
      data-index={view.index}
      data-loading={view.loading ? "" : undefined}
      data-part="column"
    >
      <RangerColumnHead
        icons={view.icons}
        items={view.items}
        label={view.label}
        loading={view.loading}
      />
      <ScrollArea class="h-auto flex-1">
        <RangerColumnList {...view} />
      </ScrollArea>
    </div>
  );
};

export { RangerColumn };
export type { RangerColumnProps };
