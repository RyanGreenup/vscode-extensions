// The org-mode commands of markdown-org-mode.nvim, bound to one editor host.
// Each method is what one LSP command plus its Lua client did together.

import type { RegionKind } from "../core/org/markdown-region.js";
import type { CodeRunner } from "./org-code.js";
import type { Invocation, OrgHost } from "./org-host.js";
import type { CellMove } from "./org-table.js";

import { executeCode } from "../core/org/code-execution.js";
import { executeCodeBlock } from "./org-code.js";
import { dwimAtPoint } from "./org-dwim.js";
import {
  completeAllTodos,
  insertOutline,
  shiftOutline,
  toggleTodo,
} from "./org-outline.js";
import { editRegion } from "./org-region.js";
import { changeTable, createTable, stepCell } from "./org-table.js";
import {
  insertAdmonition,
  insertFootnote,
  insertLink,
  linkToReference,
} from "./org-write.js";

/** Options for createOrgMode. */
interface OrgModeOptions {
  host: OrgHost;
  /** Runs code blocks. Defaults to spawning the block's interpreter. */
  run?: CodeRunner | undefined;
}

/** Every org-mode command; each resolves true when the document changed. */
interface OrgMode {
  completeAllTodos: () => Promise<boolean>;
  createTable: (invocation?: Invocation) => Promise<boolean>;
  demote: (subtree: boolean) => Promise<boolean>;
  dwimAtPoint: () => Promise<boolean>;
  editRegion: (kind?: RegionKind | "auto") => Promise<boolean>;
  executeCodeBlock: () => Promise<boolean>;
  formatTable: () => Promise<boolean>;
  /** Format quietly, for leaving insert mode: silent off a table. */
  formatTableQuiet: () => Promise<boolean>;
  insertAdmonition: (invocation?: Invocation) => Promise<boolean>;
  insertChild: (invocation?: Invocation) => Promise<boolean>;
  insertFootnote: () => Promise<boolean>;
  insertLink: () => Promise<boolean>;
  insertSibling: (invocation?: Invocation) => Promise<boolean>;
  insertTableColumn: () => Promise<boolean>;
  insertTableRow: () => Promise<boolean>;
  linkToReference: () => Promise<boolean>;
  nextCell: () => Promise<CellMove>;
  previousCell: () => Promise<CellMove>;
  promote: (subtree: boolean) => Promise<boolean>;
  toggleTodo: () => Promise<boolean>;
}

/**
 * Create the org-mode commands for one editor.
 *
 * @param options - The editor host, and optionally the code runner.
 * @returns The commands.
 */
const createOrgMode = (options: Readonly<OrgModeOptions>): OrgMode => {
  const { host } = options;
  const run = options.run ?? executeCode;
  const auto = "auto" as const;

  return {
    completeAllTodos: () => completeAllTodos(host),
    createTable: (invocation = {}) => createTable(host, invocation),
    demote: (subtree) =>
      shiftOutline(host, { direction: "demote", kind: auto, subtree }),
    dwimAtPoint: () => dwimAtPoint(host, run),
    editRegion: (kind = auto) => editRegion(host, kind),
    executeCodeBlock: () => executeCodeBlock(host, run),
    formatTable: () => changeTable(host, "format"),
    formatTableQuiet: () => changeTable(host, "format", true),
    insertAdmonition: (invocation = {}) => insertAdmonition(host, invocation),
    insertChild: (invocation = {}) =>
      insertOutline(host, { kind: auto, relation: "child" }, invocation),
    insertFootnote: () => insertFootnote(host),
    insertLink: () => insertLink(host),
    insertSibling: (invocation = {}) =>
      insertOutline(host, { kind: auto, relation: "sibling" }, invocation),
    insertTableColumn: () => changeTable(host, "insertColumn"),
    insertTableRow: () => changeTable(host, "insertRow"),
    linkToReference: () => linkToReference(host),
    nextCell: () => stepCell(host, 1),
    previousCell: () => stepCell(host, -1),
    promote: (subtree) =>
      shiftOutline(host, { direction: "promote", kind: auto, subtree }),
    toggleTodo: () => toggleTodo(host),
  };
};

export { createOrgMode };
export type { OrgMode, OrgModeOptions };
