import type { JSX } from "@solidjs/web";
import type { Accessor } from "solid-js";

import { Show } from "solid-js";

import type { SortKey } from "../../../ranger-modal/src";

import { getItemPluralSuffix } from "../../../ranger-modal/src";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "../../input-group/src";
import { Kbd } from "../../kbd/src";
import { useRangerIcons } from "./ranger-icons";

interface RangerFilterBarProps {
  cycleSortKey: () => void;
  filter: Accessor<string>;
  /** The key that moves focus to the field, when one is bound. */
  filterKey: string | undefined;
  filterRef: (element: HTMLInputElement) => void;
  markedCount: Accessor<number>;
  setFilter: (value: string) => void;
  setFilterFocused: (focused: boolean) => void;
  sortKey: Accessor<SortKey>;
  visibleCount: Accessor<number>;
}

/** The field that narrows the active column, with the count and the sort. */
const RangerFilterBar = (props: RangerFilterBarProps): JSX.Element => {
  const icons = useRangerIcons();
  return (
    <div class="shrink-0 border-b p-2" data-part="filter">
      <InputGroup size="sm">
        <Show when={props.filterKey}>
          {(key) => (
            <InputGroupAddon>
              <Kbd data-part="filter-prompt">{key()}</Kbd>
            </InputGroupAddon>
          )}
        </Show>
        <InputGroupInput
          aria-label="Filter this folder"
          data-part="filter-input"
          onBlur={() => {
            props.setFilterFocused(false);
          }}
          onFocus={() => {
            props.setFilterFocused(true);
          }}
          onInput={(event) => {
            props.setFilter(event.currentTarget.value);
          }}
          // Enter gives the keys back to the list and keeps the filter. It
          // stops here, or the controller would also open the selection.
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.isComposing) {
              event.preventDefault();
              event.stopPropagation();
              event.currentTarget.blur();
            }
          }}
          placeholder="Type to narrow this folder..."
          ref={props.filterRef}
          spellcheck={false}
          value={props.filter()}
        />
        <InputGroupAddon align="inline-end" data-part="filter-stats">
          <InputGroupText class="text-xs tabular-nums">
            {props.visibleCount()} item
            {getItemPluralSuffix(props.visibleCount())}
          </InputGroupText>
          <Show when={props.markedCount() > 0}>
            <InputGroupText
              class="text-xs text-primary tabular-nums"
              data-part="filter-marked"
            >
              {props.markedCount()} marked
            </InputGroupText>
          </Show>
          <InputGroupButton
            aria-label={`Sort: ${props.sortKey()}`}
            data-part="filter-sort"
            onClick={() => {
              props.cycleSortKey();
            }}
            title="Change the sort order"
          >
            {/* The icon slot is named sort. It is not Array#sort. */}
            {/* oxlint-disable-next-line unicorn/no-array-sort */}
            {icons.sort()}
            <span data-part="filter-sort-value">{props.sortKey()}</span>
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
};

export { RangerFilterBar };
