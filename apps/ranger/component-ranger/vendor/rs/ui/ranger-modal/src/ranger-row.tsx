import type { JSX } from "@solidjs/web";
import type { Accessor } from "solid-js";

import { Show, createEffect, onCleanup } from "solid-js";

import type { VaultNode } from "../../../ranger-modal/src";

import { isFolder } from "../../../ranger-modal/src";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemMedia,
  ItemTitle,
} from "../../item/src";
import { useRangerIcons } from "./ranger-icons";
import { RangerNameInput } from "./ranger-name-input";

/**
 * Whether a note row shows its size and the time it was last updated.
 *
 * This is disabled as it pushes the title out of view.
 */
const SHOW_NOTE_META = false;

/** A row takes the selection only after the pointer rests on it this long. */
const HOVER_INTENT_MS = 30;

const ROW_CLASS: string = [
  "cursor-default flex-nowrap gap-2 rounded-md px-2 py-1",
  "data-current:bg-muted",
  "in-data-active:data-current:bg-accent in-data-active:data-current:text-accent-foreground",
  "data-cut:opacity-50",
].join(" ");

/**
 * The DOM id of a row, which the list of the active column names in
 * `aria-activedescendant`.
 * @param nodeId The id of the node the row shows.
 * @returns The id of the row element.
 */
const optionId = (nodeId: string): string => `rs-ranger-opt-${nodeId}`;

interface RangerRowNameProps {
  item: VaultNode;
}

/** The name of a node, with the dot of its tag when it has one. */
const RangerRowName = (props: RangerRowNameProps): JSX.Element => {
  const tag = (): string | undefined =>
    isFolder(props.item) || props.item.tag === "neutral"
      ? undefined
      : props.item.tag;
  return (
    <>
      <Show when={tag()}>
        {(name) => (
          <span
            aria-hidden="true"
            class="size-1.5 shrink-0 rounded-full bg-primary"
            data-part="tag-dot"
            data-tag={name()}
          />
        )}
      </Show>
      <span class="truncate">{props.item.name}</span>
    </>
  );
};

interface RangerRowMetaProps {
  /** The current column also shows when a note was last updated. */
  isCurrent: boolean;
  item: VaultNode;
}

/** The trailing cell: a chevron for a folder, the size of a note. */
const RangerRowMeta = (props: RangerRowMetaProps): JSX.Element => {
  const icons = useRangerIcons();
  return (
    <ItemActions
      class="shrink-0 text-xs text-muted-foreground tabular-nums"
      data-part="row-meta"
    >
      <Show
        fallback={
          <span class="opacity-60" data-part="chevron">
            {icons.chevron()}
          </span>
        }
        when={isFolder(props.item) ? undefined : props.item}
      >
        {(note) => (
          <Show when={SHOW_NOTE_META}>
            <span>{note().size}</span>
            <Show when={props.isCurrent}>
              <span class="min-w-16 text-end">{note().updated}</span>
            </Show>
          </Show>
        )}
      </Show>
    </ItemActions>
  );
};

interface RangerRowProps {
  isActive: Accessor<boolean>;
  isCurrent: boolean;
  isCut: Accessor<boolean>;
  isMarked: Accessor<boolean>;
  isRenaming: Accessor<boolean>;
  item: VaultNode;
  /** A row is an option only while its column is a listbox. */
  listbox: boolean;
  onActivate: (id: string) => void;
  onContextOpen: (id: string) => void;
  onHover: (id: string) => void;
  onRename: (id: string, name: string) => void;
}

type RangerRowLeadProps = Pick<RangerRowProps, "isCut" | "isMarked" | "item">;

/** The leading cells: the mark or cut badge, then the icon of the node. */
const RangerRowLead = (props: RangerRowLeadProps): JSX.Element => {
  const icons = useRangerIcons();
  return (
    <>
      <span
        class="flex w-3.5 shrink-0 justify-center text-primary [&_svg]:size-3.5"
        data-part="row-mark"
      >
        <Show
          fallback={<Show when={props.isCut()}>{icons.cut()}</Show>}
          when={props.isMarked()}
        >
          {icons.mark()}
        </Show>
      </span>
      <ItemMedia
        class="text-muted-foreground data-[kind=folder]:text-foreground"
        data-kind={props.item.kind}
        data-part="row-icon"
        variant="icon"
      >
        <Show fallback={icons.note()} when={isFolder(props.item)}>
          {icons.folder()}
        </Show>
      </ItemMedia>
    </>
  );
};

interface RangerRowTitleProps extends Pick<
  RangerRowProps,
  "item" | "onRename"
> {
  renaming: boolean;
}

/** The name of the node, or the field that renames it. */
const RangerRowTitle = (props: RangerRowTitleProps): JSX.Element => (
  <ItemTitle class="w-full font-normal" data-part="row-name">
    <Show fallback={<RangerRowName item={props.item} />} when={props.renaming}>
      <RangerNameInput
        label={`Rename ${props.item.name}`}
        // Leaving the field gives the node the name it has, which
        // closes the field without a call to the data source
        onCancel={() => {
          props.onRename(props.item.id, props.item.name);
        }}
        onCommit={(name) => {
          props.onRename(props.item.id, name);
        }}
        placeholder={undefined}
        value={props.item.name}
      />
    </Show>
  </ItemTitle>
);

/** An ARIA state of a row, which only an option of a listbox has. */
const optionState = (
  listbox: boolean,
  on: boolean,
): "false" | "true" | undefined => {
  if (!listbox) {
    return undefined;
  }
  return on ? "true" : "false";
};

/** One node of a column. */
const RangerRow = (props: RangerRowProps): JSX.Element => {
  // The timer keeps rows that scroll past the pointer from taking the
  // selection
  const row: {
    element?: HTMLElement;
    hoverTimer?: ReturnType<typeof setTimeout>;
  } = {};
  onCleanup(() => {
    clearTimeout(row.hoverTimer);
  });
  createEffect(
    () => props.isActive(),
    (active) => {
      if (active) {
        row.element?.scrollIntoView({ block: "nearest" });
      }
    },
  );
  const renaming = (): boolean => props.isRenaming() && props.isCurrent;
  return (
    <Item
      aria-checked={optionState(props.listbox, props.isMarked())}
      aria-description={props.isCut() ? "cut, pending move" : undefined}
      aria-selected={optionState(props.listbox, props.isActive())}
      class={ROW_CLASS}
      data-current={props.isActive() ? "" : undefined}
      data-cut={props.isCut() ? "" : undefined}
      data-kind={props.item.kind}
      data-marked={props.isMarked() ? "" : undefined}
      data-part="item"
      data-renaming={renaming() ? "" : undefined}
      id={optionId(props.item.id)}
      onClick={() => {
        props.onActivate(props.item.id);
      }}
      onDblClick={() => {
        props.onContextOpen(props.item.id);
      }}
      onMouseEnter={() => {
        row.hoverTimer = setTimeout(() => {
          props.onHover(props.item.id);
        }, HOVER_INTENT_MS);
      }}
      onMouseLeave={() => {
        clearTimeout(row.hoverTimer);
      }}
      ref={(element: HTMLElement) => {
        row.element = element;
      }}
      role={props.listbox ? "option" : undefined}
      size="xs"
    >
      <RangerRowLead
        isCut={props.isCut}
        isMarked={props.isMarked}
        item={props.item}
      />
      <ItemContent class="min-w-0">
        <RangerRowTitle
          item={props.item}
          onRename={props.onRename}
          renaming={renaming()}
        />
      </ItemContent>
      <RangerRowMeta isCurrent={props.isCurrent} item={props.item} />
    </Item>
  );
};

export { optionId, RangerRow, RangerRowMeta, RangerRowName, ROW_CLASS };
