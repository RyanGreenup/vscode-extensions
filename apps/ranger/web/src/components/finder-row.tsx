import type { JSX } from "@solidjs/web";

import { For, Show } from "solid-js";

/** A run of characters that are all matched, or all not. */
interface Segment {
  readonly hit: boolean;
  readonly text: string;
}

/**
 * Split part of a path into matched and unmatched runs.
 *
 * @param text - The part of the path.
 * @param offset - Where the part starts in the path.
 * @param hits - The matched positions in the whole path.
 * @returns The runs, in order.
 */
const segmentsOf = (
  text: string,
  offset: number,
  hits: ReadonlySet<number>,
): Segment[] => {
  const segments: { hit: boolean; text: string }[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const hit = hits.has(offset + index);
    const last = segments.at(-1);
    if (last?.hit === hit) {
      last.text += text.charAt(index);
    } else {
      segments.push({ hit, text: text.charAt(index) });
    }
  }
  return segments;
};

const Highlighted = (props: {
  readonly segments: readonly Segment[];
}): JSX.Element => (
  <For each={props.segments}>
    {(segment) => (
      <Show fallback={segment.text} when={segment.hit}>
        <mark class="bg-transparent font-semibold text-primary">
          {segment.text}
        </mark>
      </Show>
    )}
  </For>
);

interface FinderRowProps {
  /** The id that the input's aria-activedescendant names. */
  readonly id: string;
  readonly index: number;
  readonly onPick: () => void;
  readonly path: string;
  /** The matched positions, to highlight. */
  readonly positions: readonly number[];
  readonly selected: boolean;
}

/**
 * One result of the finder: the file name, then the folder it is in, dimmed,
 * with the matched characters marked in both.
 *
 * @param props - The path, its matches, and whether it is selected.
 * @returns The row.
 */
const FinderRow = (props: FinderRowProps): JSX.Element => {
  const base = (): number => props.path.lastIndexOf("/") + 1;
  const hits = (): Set<number> => new Set(props.positions);
  return (
    // The input keeps focus and owns the keys (the combobox pattern), so a
    // row takes a click but neither focus nor keys of its own.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
    <div
      aria-selected={props.selected ? "true" : "false"}
      class="flex h-6 cursor-default items-center gap-3 rounded-md px-2 font-mono text-[13px] whitespace-nowrap data-selected:bg-accent data-selected:text-accent-foreground"
      data-index={props.index}
      data-part="finder-result"
      // The design system's data-selected variant matches "true" only.
      data-selected={props.selected ? "true" : undefined}
      id={props.id}
      onClick={() => {
        props.onPick();
      }}
      // A plain row in a listbox, as the browser's own rows are.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="option"
    >
      <span class="shrink-0">
        <Highlighted
          segments={segmentsOf(props.path.slice(base()), base(), hits())}
        />
      </span>
      <span class="min-w-0 truncate text-muted-foreground">
        <Highlighted
          segments={segmentsOf(props.path.slice(0, base()), 0, hits())}
        />
      </span>
    </div>
  );
};

export { FinderRow, segmentsOf };
