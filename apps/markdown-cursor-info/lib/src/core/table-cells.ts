// Stepping between the cells of a table, org's TAB and S-TAB. Ported from
// table-cells.lua. The parse says only whether the cursor is in a table and
// where it starts; the cells are read off the lines, because a table whose last
// row is entirely empty does not parse as one, and growing a table leaves
// exactly such a row behind.

import type { Table } from "mdast";

import { visit } from "unist-util-visit";

import type { Position } from "./org/text-edit.js";

import { markdownToMdast } from "./org/parse.js";

/** What a step does: move the cursor, add a row below `line`, or nothing. */
type CellStep =
  | { kind: "grow"; line: number }
  | { kind: "move"; position: Position }
  | { kind: "none" };

/** One cell: its 0-based line and the span between its pipes. */
interface Cell {
  from: number;
  line: number;
  to: number;
}

const ROW_PATTERN = /^[\s>]*\|/u;
const DELIMITER_BODY = /^[\s>]*(?<body>\|.*)$/u;
const DELIMITER_CHARS = /^[\s|:-]+$/u;
const NOT_BLANK = /\S/u;

const isDelimiter = (text: string): boolean => {
  const body = DELIMITER_BODY.exec(text)?.groups?.["body"];
  return body !== undefined && DELIMITER_CHARS.test(body) && body.includes("-");
};

/** Where the unescaped pipes of a row are. */
const pipesOf = (text: string): number[] => {
  const pipes: number[] = [];
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === "|") {
      pipes.push(index);
    }
    // A backslash escapes the character after it, a pipe included.
    index += char === "\\" ? 2 : 1;
  }
  return pipes;
};

/** The spans between the pipes of one row, plus a trailing unpiped cell. */
const cellSpans = (text: string): { from: number; to: number }[] => {
  const pipes = pipesOf(text);
  const spans = pipes
    .slice(1)
    .map((pipe, at) => ({ from: (pipes[at] ?? 0) + 1, to: pipe }));
  const last = pipes.at(-1);
  if (last !== undefined && NOT_BLANK.test(text.slice(last + 1))) {
    spans.push({ from: last + 1, to: text.length });
  }
  return spans;
};

/** The first and last 0-based line of the table holding `line`. */
const tableExtent = (
  markdown: string,
  lines: readonly string[],
  line: number,
): { first: number; last: number } | undefined => {
  const tables: { first: number; last: number }[] = [];
  visit(markdownToMdast(markdown), "table", (node: Readonly<Table>) => {
    const start = node.position?.start.line;
    const end = node.position?.end.line;
    if (start !== undefined && end !== undefined && start - 1 <= line) {
      tables.push({ first: start - 1, last: end - 1 });
    }
  });
  // Tables come in document order, so the last one starting at or above the
  // line is the nearest.
  const nearest = tables.at(-1);
  if (nearest === undefined) {
    return nearest;
  }
  let { last } = nearest;
  while (last + 1 < lines.length && ROW_PATTERN.test(lines[last + 1] ?? "")) {
    last += 1;
  }
  return line > last ? undefined : { first: nearest.first, last };
};

const cellsOf = (
  lines: readonly string[],
  first: number,
  last: number,
): Cell[] =>
  lines.slice(first, last + 1).flatMap((text, offset) =>
    isDelimiter(text)
      ? []
      : cellSpans(text).map((span) => ({
          from: span.from,
          line: first + offset,
          to: span.to,
        })),
  );

/** The last cell starting at or before the cursor, and whether it holds it. */
const locate = (
  cells: readonly Cell[],
  cursor: Readonly<Position>,
): { index: number; inside: boolean } => {
  let index = -1;
  let inside = false;
  for (const [at, cell] of cells.entries()) {
    if (
      cell.line < cursor.line ||
      (cell.line === cursor.line && cell.from <= cursor.character)
    ) {
      index = at;
      inside =
        cell.line > cursor.line ||
        (cell.line === cursor.line && cell.to >= cursor.character);
    }
  }
  return { index, inside };
};

/** Where the cursor lands in a cell: on its first word, or just inside it. */
const landing = (lines: readonly string[], cell: Readonly<Cell>): Position => {
  const text = (lines[cell.line] ?? "").slice(cell.from, cell.to);
  const blanks = text.length - text.trimStart().length;
  return blanks === text.length
    ? { character: Math.min(cell.from + 1, cell.to), line: cell.line }
    : { character: cell.from + blanks, line: cell.line };
};

/**
 * Where TAB (direction 1) or S-TAB (direction -1) goes from the cursor.
 *
 * @param markdown - The document.
 * @param cursor - The 0-based cursor.
 * @param direction - 1 for the next cell, -1 for the previous.
 * @returns The step; "none" off a table or backwards off its front.
 */
const tableCellStep = (
  markdown: string,
  cursor: Readonly<Position>,
  direction: -1 | 1,
): CellStep => {
  const lines = markdown.split("\n");
  if (!ROW_PATTERN.test(lines[cursor.line] ?? "")) {
    return { kind: "none" };
  }
  const extent = tableExtent(markdown, lines, cursor.line);
  if (extent === undefined) {
    return { kind: "none" };
  }
  const cells = cellsOf(lines, extent.first, extent.last);
  const { index, inside } = locate(cells, cursor);
  const wanted = direction > 0 || !inside ? index + direction : index - 1;
  const cell = cells[direction > 0 ? index + 1 : wanted];
  if (cell !== undefined && (direction > 0 || wanted >= 0)) {
    return { kind: "move", position: landing(lines, cell) };
  }
  return direction > 0 ? { kind: "grow", line: cursor.line } : { kind: "none" };
};

/**
 * Where the cursor goes in the first cell of a line, after a row was added.
 *
 * @param markdown - The document.
 * @param line - The 0-based line of the new row.
 * @returns The position, or undefined when the line has no cells.
 */
const firstCellOf = (markdown: string, line: number): Position | undefined => {
  const lines = markdown.split("\n");
  const [span] = cellSpans(lines[line] ?? "");
  return span === undefined ? undefined : landing(lines, { ...span, line });
};

/**
 * Whether a line looks like a table row, the cheap test that decides whether
 * the cell keys are live. The step itself still asks the parse.
 *
 * @param lineText - The text of one line.
 * @returns True for a line starting with a pipe, after indent and quotes.
 */
const looksLikeTableRow = (lineText: string): boolean =>
  ROW_PATTERN.test(lineText);

export { firstCellOf, looksLikeTableRow, tableCellStep };
export type { CellStep };
