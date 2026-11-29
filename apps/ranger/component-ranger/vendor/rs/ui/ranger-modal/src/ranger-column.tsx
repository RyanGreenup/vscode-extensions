import type { JSX } from "@solidjs/web";
import type { Accessor } from "solid-js";

import { For, Show } from "solid-js";

import type {
  ColumnHandlers,
  CreatingState,
  VaultNode,
} from "../../../ranger-modal/src";
import type { RangerIcons } from "./ranger-icons";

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

interface RangerColumnProps {
  activeId: string | undefined;
  columnRole: "current" | "parent" | undefined;
  confirmDeleteId: Accessor<string | undefined>;
  /** The key that creates a note, when the data source can create one. */
  createKey: string | undefined;
  /** Set after an attempt to create a node with no name. */
  createInvalid: Accessor<boolean>;
  creating: Accessor<CreatingState | undefined>;
  /** The ids that wait for a paste. Their rows are dimmed. */
  cutIds: Accessor<Set<string>>;
  error: string | undefined;
  handlers: ColumnHandlers;
  icons: RangerIcons;
  index: number;
  isCurrent: boolean;
  items: VaultNode[];
  label: string;
  loading: boolean;
  marked: Accessor<Set<string>>;
  onRetry: () => void;
  renameId: Accessor<string | undefined>;
}

const RangerColumnHead = (
  props: Pick<RangerColumnProps, "icons" | "items" | "label" | "loading">,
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
  props: RangerColumnProps & { listbox: boolean },
): JSX.Element => (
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
            isCut={() => props.cutIds().has(item().id)}
            isMarked={() => props.marked().has(item().id)}
            isRenaming={() => props.renameId() === item().id}
            item={item()}
            listbox={props.listbox}
            onActivate={props.handlers.onActivate}
            onContextOpen={props.handlers.onContextOpen}
            onHover={props.handlers.onHover}
            onRename={props.handlers.onRename}
          />
        }
        when={props.isCurrent && props.confirmDeleteId() === item().id}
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

const RangerColumnList = (props: RangerColumnProps): JSX.Element => {
  const idle = (): boolean => !props.loading && props.error === undefined;
  // A column is a listbox only while it is browsed. A create row, a rename
  // field or a delete confirmation is interactive, and a listbox must not
  // hold an interactive element.
  const browsing = (): boolean =>
    props.creating() === undefined &&
    props.renameId() === undefined &&
    props.confirmDeleteId() === undefined;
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
      <Show when={idle() && props.isCurrent ? props.creating() : undefined}>
        {(creating) => (
          <RangerCreateRow
            creating={creating()}
            icons={props.icons}
            invalid={props.createInvalid}
            onCancel={props.handlers.onCreateCancel}
            onCommit={props.handlers.onCreateCommit}
          />
        )}
      </Show>
      <Show
        when={
          idle() && props.items.length === 0 && props.creating() === undefined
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

/** One folder of the stack: a head with its name and the list of its nodes. */
const RangerColumn = (props: RangerColumnProps): JSX.Element => (
  <div
    class="group/column flex min-h-0 min-w-0 flex-col border-e"
    data-active={props.isCurrent ? "" : undefined}
    data-column={props.columnRole}
    data-error={props.error === undefined ? undefined : ""}
    data-index={props.index}
    data-loading={props.loading ? "" : undefined}
    data-part="column"
  >
    <RangerColumnHead
      icons={props.icons}
      items={props.items}
      label={props.label}
      loading={props.loading}
    />
    <ScrollArea class="h-auto flex-1">
      <RangerColumnList {...props} />
    </ScrollArea>
  </div>
);

export { RangerColumn };
export type { RangerColumnProps };
