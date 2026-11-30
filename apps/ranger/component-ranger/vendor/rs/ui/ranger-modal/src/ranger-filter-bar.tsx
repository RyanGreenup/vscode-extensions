import type { JSX } from "@solidjs/web";

import { Show } from "solid-js";

import { getItemPluralSuffix, useRanger } from "../../../ranger-modal/src";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "../../input-group/src";
import { Kbd } from "../../kbd/src";
import { useRangerIcons } from "./ranger-view";

/** The field that narrows the active column, with the count and the sort. */
const RangerFilterBar = (): JSX.Element => {
  const ranger = useRanger();
  const icons = useRangerIcons();
  const visibleCount = (): number => ranger.visibleCurrent().length;
  const markedCount = (): number => ranger.markedIds().length;
  return (
    <div class="shrink-0 border-b p-2" data-part="filter">
      <InputGroup size="sm">
        {/* The key that moves focus to the field, when one is bound */}
        <Show when={ranger.keymap.filter}>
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
            ranger.setFilterFocused(false);
          }}
          onFocus={() => {
            ranger.setFilterFocused(true);
          }}
          onInput={(event) => {
            ranger.setFilter(event.currentTarget.value);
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
          ref={(element) => {
            ranger.elements.filter = element;
          }}
          spellcheck={false}
          value={ranger.tab().filter}
        />
        <InputGroupAddon align="inline-end" data-part="filter-stats">
          <InputGroupText class="text-xs tabular-nums">
            {visibleCount()} item
            {getItemPluralSuffix(visibleCount())}
          </InputGroupText>
          <Show when={markedCount() > 0}>
            <InputGroupText
              class="text-xs text-primary tabular-nums"
              data-part="filter-marked"
            >
              {markedCount()} marked
            </InputGroupText>
          </Show>
          <InputGroupButton
            aria-label={`Sort: ${ranger.state.sortKey}`}
            data-part="filter-sort"
            onClick={() => {
              ranger.cycleSortKey();
            }}
            title="Change the sort order"
          >
            {/* The icon slot is named sort. It is not Array#sort. */}
            {/* oxlint-disable-next-line unicorn/no-array-sort */}
            {icons.sort()}
            <span data-part="filter-sort-value">{ranger.state.sortKey}</span>
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
};

export { RangerFilterBar };
