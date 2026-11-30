// Reading a table's cells out of the source and writing them back as a table
// for prettier to align. Split from ./markdown-table.ts, which finds the table
// and applies the result.

import type { Table, TableCell } from "mdast";

import type { WithPosition } from "./markdown-heading.js";

import { offset_at } from "./markdown-edits.js";
import { hasPosition } from "./markdown-heading.js";

/** The narrowest delimiter cell carrying an alignment. Prettier widens it to the column. */
const DELIMITERS: Record<string, string> = {
  left: ":--",
  right: "--:",
  center: ":-:",
};

/**
 * The source text of `cell`, unpadded: spanned from its first child to its last
 * rather than from the cell's own position, which covers the `|` and the spaces
 * either side and whose stripping would eat a trailing escaped `\|`.
 */
function cell_text(md_text: string, lines: string[], cell: TableCell): string {
  const first = cell.children.at(0);
  const last = cell.children.at(-1);
  if (first === undefined || last === undefined) {
    return "";
  }
  if (!hasPosition(first) || !hasPosition(last)) {
    return "";
  }

  // Via line and column rather than `offset`, which unist marks optional.
  const start = offset_at(lines, {
    line: first.position.start.line - 1,
    character: first.position.start.column - 1,
  });
  const end = offset_at(lines, {
    line: last.position.end.line - 1,
    character: last.position.end.column - 1,
  });
  return md_text.slice(start, end);
}

/** One row of a table written one space either side of each cell. */
function table_row(cells: string[]): string {
  return `| ${cells.join(" | ")} |`;
}

/**
 * A table written one space either side of each cell, for prettier to align.
 *
 * The delimiter row is not a node - a three-line table parses to two rows - so
 * it is rebuilt from `align`, as wide as the header, the row GFM measures by.
 */
function render(rows: string[][], aligns: string[]): string {
  const header = rows[0] ?? [];
  const rule = Array.from(
    { length: header.length },
    (_, column) => DELIMITERS[aligns[column] ?? ""] ?? "---",
  );

  return `${[table_row(header), table_row(rule), ...rows.slice(1).map((cells) => table_row(cells))].join("\n")}\n`;
}

/**
 * Which column `character` falls in on `line`: the last cell starting at or
 * before it, so a cursor either side of the pipes clamps to the end column. The
 * delimiter row has no node and falls through to the header above it.
 */
function column_at(
  table: WithPosition<Table>,
  line: number,
  character: number,
): number {
  const row =
    table.children.find(
      (candidate) =>
        hasPosition(candidate) &&
        candidate.position.start.line <= line &&
        line <= candidate.position.end.line,
    ) ?? table.children[0];
  if (row === undefined) {
    return 0;
  }

  let index = 0;
  for (const [column, cell] of row.children.entries()) {
    if (hasPosition(cell) && character >= cell.position.start.column - 1) {
      index = column;
    }
  }
  return index;
}

export { cell_text, column_at, render };
