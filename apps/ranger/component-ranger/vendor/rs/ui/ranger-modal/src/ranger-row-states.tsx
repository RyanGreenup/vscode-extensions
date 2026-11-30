import type { JSX } from "@solidjs/web";
import type { Accessor } from "solid-js";

import { Show } from "solid-js";

import type { CreatingState } from "../../../ranger-modal/src";

import { Button } from "../../button/src";
import { ItemContent, ItemMedia, ItemTitle, Item } from "../../item/src";
import { useRangerIcons } from "./ranger-icons";
import { RangerNameInput } from "./ranger-name-input";
import { ROW_CLASS } from "./ranger-row";

interface RangerCreateRowProps {
  creating: CreatingState;
  /** Set after an attempt to create a node with no name. */
  invalid: Accessor<boolean>;
  onCancel: () => void;
  onCommit: (name: string) => void;
}

/** The row that names a new note or folder. */
const RangerCreateRow = (props: RangerCreateRowProps): JSX.Element => {
  const icons = useRangerIcons();
  const isFolder = (): boolean => props.creating.kind === "folder";
  return (
    <Item
      aria-invalid={props.invalid() ? "true" : undefined}
      class={`${ROW_CLASS} bg-muted aria-invalid:bg-destructive/10`}
      data-invalid={props.invalid() ? "" : undefined}
      data-part="create-row"
      size="xs"
    >
      <span class="w-3.5 shrink-0" data-part="row-mark" />
      <ItemMedia data-part="row-icon" variant="icon">
        <Show fallback={icons.note()} when={isFolder()}>
          {icons.folder()}
        </Show>
      </ItemMedia>
      <ItemContent class="min-w-0">
        <ItemTitle class="w-full font-normal" data-part="row-name">
          <RangerNameInput
            label={
              isFolder() ? "Name of the new folder" : "Name of the new note"
            }
            onCancel={props.onCancel}
            onCommit={props.onCommit}
            placeholder={isFolder() ? "New folder name..." : "Untitled note..."}
            value=""
          />
        </ItemTitle>
      </ItemContent>
    </Item>
  );
};

interface RangerConfirmDeleteProps {
  name: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Takes the place of a row while its delete waits for a confirmation.
 *
 * It stays in the list, and is not a dialog, because the controller owns
 * Enter and Escape here: Enter confirms and Escape cancels, wherever focus is.
 */
const RangerConfirmDelete = (props: RangerConfirmDeleteProps): JSX.Element => {
  const icons = useRangerIcons();
  return (
    <div
      aria-label={`Confirm delete ${props.name}`}
      class="flex items-center gap-1 rounded-md bg-destructive/10 py-0.5 ps-2 pe-1 text-sm"
      data-part="confirm"
      // A fieldset cannot be a flex row in every browser
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
    >
      <span
        class="flex min-w-0 flex-1 items-center gap-2 text-destructive"
        data-part="confirm-text"
      >
        {icons.warning()}
        <span class="truncate">
          Delete <strong class="font-medium">{props.name}</strong>?
        </span>
      </span>
      <Button
        data-part="confirm-cancel"
        onClick={(event) => {
          event.stopPropagation();
          props.onCancel();
        }}
        size="xs"
        variant="ghost"
      >
        Cancel
      </Button>
      <Button
        data-part="confirm-delete"
        onClick={(event) => {
          event.stopPropagation();
          props.onConfirm();
        }}
        size="xs"
        variant="destructive"
      >
        Delete
      </Button>
    </div>
  );
};

export { RangerConfirmDelete, RangerCreateRow };
