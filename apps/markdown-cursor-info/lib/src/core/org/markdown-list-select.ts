// Locating the list item a shift acts on, and measuring its marker.

import type { List, ListItem, Nodes } from "mdast";
import type { Result } from "neverthrow";

import { err, ok } from "neverthrow";

import type { WithPosition } from "./markdown-heading.js";

import { hasPosition, MDAST_FEATURES } from "./markdown-heading.js";
import { markdownToMdast } from "./parse.js";

/**
 * A located item plus the two ancestors a shift needs: `parent_list` holds the
 * previous sibling a demote nests under, `grandparent_item` is the item a
 * promote lands beside, and its absence means "already outermost".
 */
interface ItemContext {
  item: WithPosition<ListItem>;
  parent_list: WithPosition<List>;
  grandparent_item: WithPosition<ListItem> | undefined;
}

/** A bullet or ordered marker, plus the gap after it - both decide the content column. */
const MARKER_PATTERN = /^(?<marker>[-*+]|\d{1,9}[.)])(?<gap>[ \t]*)/u;

/** A gap this wide or wider starts indented code rather than widening the marker. */
const MAX_MARKER_GAP = 4;

/** Leading digits of an ordered marker. */
const MARKER_DIGITS_PATTERN = /^\d+/u;

/** Whether the 1-indexed `line` falls within the item. */
function item_spans_line(item: WithPosition<ListItem>, line: number): boolean {
  return item.position.start.line <= line && line <= item.position.end.line;
}

/** What `collect_items` is looking for, and where it records matches. */
interface CollectState {
  start_line: number;
  found: ItemContext[];
}

/** Records the items of one positioned list that span the line, recursing into each. */
function collect_from_list(
  list: WithPosition<List>,
  owner: WithPosition<ListItem> | undefined,
  state: CollectState,
): void {
  for (const item of list.children.filter(hasPosition)) {
    if (item_spans_line(item, state.start_line)) {
      state.found.push({ item, parent_list: list, grandparent_item: owner });
    }
    for (const child of item.children) {
      collect_items(child, item, state);
    }
  }
}

/**
 * Walks the tree, recording every list item spanning the line together with
 * its parent list and the item owning that list. Outermost items are pushed
 * first, so the last one recorded is the innermost.
 */
function collect_items(
  current: Nodes,
  owner: WithPosition<ListItem> | undefined,
  state: CollectState,
): void {
  if (current.type === "list") {
    if (hasPosition(current)) {
      collect_from_list(current, owner, state);
    }
    return;
  }

  if ("children" in current) {
    for (const child of current.children) {
      collect_items(child, owner, state);
    }
  }
}

/**
 * The innermost list item spanning `start_line`, with its ancestors.
 *
 * Hand-rolled rather than `unist-util-visit` because the ancestors are the
 * point: `visit` reports only the immediate parent, and a promote needs the
 * grandparent. Items are collected outermost-first, so the last is innermost.
 *
 * @returns The item and its ancestors, or why none was selected: line below 1,
 * an unparseable document, or no list item on that line.
 */
function select_list_item(
  md_text: string,
  start_line: number,
): Result<ItemContext, string> {
  if (start_line < 1) {
    return err(
      "Line number must be >= 1, note the first line is 1, not 0 as the AST uses a 1-index",
    );
  }

  const ast = markdownToMdast(md_text, { features: MDAST_FEATURES });
  const state: CollectState = { start_line, found: [] };
  collect_items(ast, undefined, state);
  const { found } = state;

  const context = found.at(-1);
  if (context === undefined) {
    return err(`Line ${start_line} is not in a list item`);
  }
  return ok(context);
}

/** The measured parts of a list marker. See `marker_at`. */
interface ListMarker {
  width: number;
  style: string;
  digits: string;
}

/**
 * An item's marker, measured and identified from the source line.
 *
 * `width` counts the marker and its gap, so it is the column an item nested
 * under this one must start at. `style` decides list membership: CommonMark
 * starts a new list when the bullet or the ordered delimiter changes, so `-`
 * and `*` differ, as do `1.` and `1)`, while `2.` and `10.` do not. Read from
 * the text rather than `children[0].position`, because a GFM task item parses
 * its checkbox as content and would report column 7.
 */
function marker_at(
  lines: string[],
  item: WithPosition<ListItem>,
): ListMarker | undefined {
  const text = lines[item.position.start.line - 1] ?? "";
  const groups = MARKER_PATTERN.exec(
    text.slice(item.position.start.column - 1),
  )?.groups;
  const marker = groups?.["marker"];
  const spacing = groups?.["gap"];
  if (marker === undefined || spacing === undefined) {
    return undefined;
  }

  // An empty item has no gap to measure, and a gap of five or more starts
  // indented code rather than widening the marker. Both put content one past.
  const gap =
    spacing.length === 0 || spacing.length > MAX_MARKER_GAP
      ? 1
      : spacing.length;
  // The digits of an ordered marker vary from item to item; the delimiter after
  // them does not, and it is always exactly one character.
  const style = marker.replace(MARKER_DIGITS_PATTERN, "");
  return {
    width: marker.length + gap,
    style,
    digits: marker.slice(0, -style.length),
  };
}

/** The last list among an item's children (no `findLast` in the TS lib). */
function last_nested_list(item: ListItem): List | undefined {
  for (let index = item.children.length - 1; index >= 0; index -= 1) {
    const child = item.children[index];
    if (child?.type === "list") {
      return child;
    }
  }
  return undefined;
}

export type { ItemContext, ListMarker };
export { last_nested_list, marker_at, select_list_item };
