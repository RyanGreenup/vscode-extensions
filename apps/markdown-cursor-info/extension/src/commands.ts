// The one place that lists every command the extension exposes.
// To add a command: add its id to CommandId, add an entry to commandTable,
// and declare the same id under contributes.commands in package.json. A unit
// test fails when the table and the manifest differ.

import type {
  CursorInspector,
  Invocation,
  OrgMode,
  RegionKind,
} from "@ryangreenup/markdown-cursor-info-lib";

import type { RegionEditor } from "./vscode/region-editor.js";

import { fallThroughTab } from "./vscode/table-context.js";

/** The stateful objects that command handlers may use. Built in activate(). */
interface Services {
  inspector: CursorInspector;
  org: OrgMode;
  regions: Pick<RegionEditor, "abort">;
}

type CommandId =
  | "markdown-cursor-info.abortRegion"
  | "markdown-cursor-info.completeAllTodos"
  | "markdown-cursor-info.createTable"
  | "markdown-cursor-info.demote"
  | "markdown-cursor-info.demoteSubtree"
  | "markdown-cursor-info.describeElement"
  | "markdown-cursor-info.dwimAtPoint"
  | "markdown-cursor-info.editAdmonition"
  | "markdown-cursor-info.editCodeBlock"
  | "markdown-cursor-info.editFootnote"
  | "markdown-cursor-info.editHeading"
  | "markdown-cursor-info.editListItem"
  | "markdown-cursor-info.editMath"
  | "markdown-cursor-info.editRegion"
  | "markdown-cursor-info.executeCodeBlock"
  | "markdown-cursor-info.formatTable"
  | "markdown-cursor-info.formatTableQuiet"
  | "markdown-cursor-info.insertAdmonition"
  | "markdown-cursor-info.insertChild"
  | "markdown-cursor-info.insertFootnote"
  | "markdown-cursor-info.insertLink"
  | "markdown-cursor-info.insertSibling"
  | "markdown-cursor-info.insertTableColumn"
  | "markdown-cursor-info.insertTableRow"
  | "markdown-cursor-info.linkToReference"
  | "markdown-cursor-info.nextCell"
  | "markdown-cursor-info.previousCell"
  | "markdown-cursor-info.promote"
  | "markdown-cursor-info.promoteSubtree"
  | "markdown-cursor-info.toggleTodo";

/** The function VS Code calls when a command runs. */
type CommandHandler = (...args: readonly unknown[]) => unknown;

/** Receives the services and returns the handler for one command. */
type CommandFactory = (services: Services) => CommandHandler;

/**
 * Read a keybinding's `args`. A key pressed in vscode-neovim's normal mode
 * passes `{ "modal": true }`, so an insert can leave normal mode for insert.
 *
 * @param args - What VS Code passed the command.
 * @returns How the command was invoked.
 */
const invocationOf = (args: readonly unknown[]): Invocation => {
  const [first] = args;
  return {
    modal:
      typeof first === "object" &&
      first !== null &&
      "modal" in first &&
      first.modal === true,
  };
};

const editRegion =
  (kind: RegionKind): CommandFactory =>
  ({ org }) =>
  () =>
    org.editRegion(kind);

const stepCell =
  (direction: -1 | 1): CommandFactory =>
  ({ org }) =>
  async () => {
    const moved =
      direction > 0 ? await org.nextCell() : await org.previousCell();
    if (moved === "none") {
      await fallThroughTab(direction);
    }
    return moved;
  };

/**
 * Every command of the extension, keyed by the id that VS Code knows it by.
 * The org-mode handlers return whether the document changed, so callers of
 * `executeCommand` (and the end-to-end tests) can tell.
 */
const commandTable: Readonly<Record<CommandId, CommandFactory>> = {
  "markdown-cursor-info.abortRegion":
    ({ regions }) =>
    () =>
      regions.abort(),
  "markdown-cursor-info.completeAllTodos":
    ({ org }) =>
    () =>
      org.completeAllTodos(),
  "markdown-cursor-info.createTable":
    ({ org }) =>
    (...args) =>
      org.createTable(invocationOf(args)),
  "markdown-cursor-info.demote":
    ({ org }) =>
    () =>
      org.demote(false),
  "markdown-cursor-info.demoteSubtree":
    ({ org }) =>
    () =>
      org.demote(true),
  // Returns the inspection, so `executeCommand` callers can read what the
  // notification said.
  "markdown-cursor-info.describeElement":
    ({ inspector }) =>
    () =>
      inspector.inspect(),
  "markdown-cursor-info.dwimAtPoint":
    ({ org }) =>
    () =>
      org.dwimAtPoint(),
  "markdown-cursor-info.editAdmonition": editRegion("admonition"),
  "markdown-cursor-info.editCodeBlock": editRegion("code"),
  "markdown-cursor-info.editFootnote": editRegion("footnote"),
  "markdown-cursor-info.editHeading": editRegion("heading"),
  "markdown-cursor-info.editListItem": editRegion("list"),
  "markdown-cursor-info.editMath": editRegion("math"),
  "markdown-cursor-info.editRegion":
    ({ org }) =>
    () =>
      org.editRegion(),
  "markdown-cursor-info.executeCodeBlock":
    ({ org }) =>
    () =>
      org.executeCodeBlock(),
  "markdown-cursor-info.formatTable":
    ({ org }) =>
    () =>
      org.formatTable(),
  "markdown-cursor-info.formatTableQuiet":
    ({ org }) =>
    () =>
      org.formatTableQuiet(),
  "markdown-cursor-info.insertAdmonition":
    ({ org }) =>
    (...args) =>
      org.insertAdmonition(invocationOf(args)),
  "markdown-cursor-info.insertChild":
    ({ org }) =>
    (...args) =>
      org.insertChild(invocationOf(args)),
  "markdown-cursor-info.insertFootnote":
    ({ org }) =>
    () =>
      org.insertFootnote(),
  "markdown-cursor-info.insertLink":
    ({ org }) =>
    () =>
      org.insertLink(),
  "markdown-cursor-info.insertSibling":
    ({ org }) =>
    (...args) =>
      org.insertSibling(invocationOf(args)),
  "markdown-cursor-info.insertTableColumn":
    ({ org }) =>
    () =>
      org.insertTableColumn(),
  "markdown-cursor-info.insertTableRow":
    ({ org }) =>
    () =>
      org.insertTableRow(),
  "markdown-cursor-info.linkToReference":
    ({ org }) =>
    () =>
      org.linkToReference(),
  "markdown-cursor-info.nextCell": stepCell(1),
  "markdown-cursor-info.previousCell": stepCell(-1),
  "markdown-cursor-info.promote":
    ({ org }) =>
    () =>
      org.promote(false),
  "markdown-cursor-info.promoteSubtree":
    ({ org }) =>
    () =>
      org.promote(true),
  "markdown-cursor-info.toggleTodo":
    ({ org }) =>
    () =>
      org.toggleTodo(),
};

export { commandTable, invocationOf };
export type { CommandFactory, CommandHandler, CommandId, Services };
