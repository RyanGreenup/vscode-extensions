// The table commands: line up, grow, create, and step between cells.

import type { Result } from "neverthrow";

import type { TextEdit } from "../core/org/text-edit.js";
import type { Invocation, OrgDocument, OrgHost } from "./org-host.js";

import {
  markdownTableCreateEdits,
  markdownTableFormatEdits,
  markdownTableInsertColumnEdits,
  markdownTableInsertRowEdits,
} from "../core/org/markdown-table.js";
import { firstCellOf, tableCellStep } from "../core/table-cells.js";
import { DEFAULT_TABLE_SIZE, parseTableSize } from "../core/table-size.js";
import {
  applyAndPlace,
  applyEdits,
  markdownDocument,
  valueOrWarn,
} from "./org-context.js";

/** Which change to make to the table under the cursor. */
type TableChange = "format" | "insertColumn" | "insertRow";

const tableEdits = (
  change: TableChange,
  document: Readonly<OrgDocument>,
): Promise<Result<TextEdit[], string>> => {
  const options = {
    md_text: document.text,
    start_line: document.cursor.line + 1,
  };
  if (change === "insertColumn") {
    return markdownTableInsertColumnEdits({
      ...options,
      character: document.cursor.character,
    });
  }
  return change === "insertRow"
    ? markdownTableInsertRowEdits(options)
    : markdownTableFormatEdits(options);
};

/**
 * Change the table under the cursor. A table already laid out produces no
 * edit, so no undo step.
 *
 * @param host - The editor.
 * @param change - What to do to it.
 * @param quiet - Say nothing off a table, for a caller that did not ask by
 * name (leaving insert mode).
 * @returns Whether the document changed.
 */
const changeTable = async (
  host: Readonly<OrgHost>,
  change: TableChange,
  quiet = false,
): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const result = await tableEdits(change, document);
  const edits = quiet ? result.unwrapOr([]) : valueOrWarn(host, result);
  return (
    edits !== undefined &&
    edits.length > 0 &&
    (await applyEdits(host, document.id, edits))
  );
};

/**
 * Write an empty table at the cursor, asking for its size as org's C-c | does.
 *
 * @param host - The editor.
 * @param invocation - How the key was pressed.
 * @returns Whether a table was written.
 */
const createTable = async (
  host: Readonly<OrgHost>,
  invocation: Readonly<Invocation>,
): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const answer = await host.ask(
    "Table size Columns x Rows: ",
    DEFAULT_TABLE_SIZE,
  );
  if (answer === undefined) {
    return false;
  }
  const size = parseTableSize(answer);
  if (size === undefined) {
    host.warn(`Cannot read "${answer}" as a table size, try 3x2`);
    return false;
  }
  const insertion = valueOrWarn(
    host,
    await markdownTableCreateEdits({
      columns: size.columns,
      md_text: document.text,
      rows: size.rows,
      start_line: document.cursor.line + 1,
    }),
  );
  return (
    insertion !== undefined &&
    (await applyAndPlace(host, document.id, {
      ...insertion,
      startInsert: invocation.modal === true,
    }))
  );
};

/** What a cell step did; "none" means the key should do what it usually does. */
type CellMove = "grew" | "moved" | "none";

/**
 * Move to the next or previous cell. Off the last cell it adds a row and
 * lands in it, the way org grows a table as it is filled in.
 *
 * @param host - The editor.
 * @param direction - 1 for the next cell, -1 for the previous.
 * @returns "none" off a table or backwards off its front.
 */
const stepCell = async (
  host: Readonly<OrgHost>,
  direction: -1 | 1,
): Promise<CellMove> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return "none";
  }
  const step = tableCellStep(document.text, document.cursor, direction);
  if (step.kind === "move") {
    host.placeCursor(document.id, {
      position: step.position,
      startInsert: false,
    });
    return "moved";
  }
  if (step.kind === "none") {
    return "none";
  }
  const grown = await changeTable(host, "insertRow");
  const text = host.documentText(document.id);
  const position =
    text === undefined ? undefined : firstCellOf(text, step.line + 1);
  if (grown && position !== undefined) {
    host.placeCursor(document.id, { position, startInsert: false });
  }
  return "grew";
};

export { changeTable, createTable, stepCell };
export type { CellMove, TableChange };
