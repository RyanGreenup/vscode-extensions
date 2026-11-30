// Reads the answer to org's "Table size Columns x Rows: " prompt.

/** A table size: columns wide, with this many body rows. */
interface TableSize {
  columns: number;
  rows: number;
}

/** The answer the prompt starts with, org's own default. */
const DEFAULT_TABLE_SIZE = "3x2";

const DIGITS = /^\d+$/u;

/**
 * Read a table size written as `3x2`, `3 X 2` or `3 2`.
 *
 * @param text - What was typed.
 * @returns The size, or undefined when the text is not one.
 */
const parseTableSize = (text: string): TableSize | undefined => {
  const parts = text
    .replaceAll("x", " ")
    .replaceAll("X", " ")
    .split(" ")
    .filter((part) => part !== "");
  const [columns, rows] = parts;
  if (
    parts.length !== 2 ||
    columns === undefined ||
    rows === undefined ||
    !DIGITS.test(columns) ||
    !DIGITS.test(rows) ||
    Number(columns) === 0
  ) {
    return undefined;
  }
  return { columns: Number(columns), rows: Number(rows) };
};

export { DEFAULT_TABLE_SIZE, parseTableSize };
export type { TableSize };
