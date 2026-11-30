// Org's C-c C-c: do whichever of three things the cursor is sitting on.

import type { CodeRunner } from "./org-code.js";
import type { OrgHost } from "./org-host.js";

import { isInTable } from "../core/org/markdown-table.js";
import { blockAt, runBlock } from "./org-code.js";
import { markdownDocument } from "./org-context.js";
import { toggleTodo } from "./org-outline.js";
import { changeTable } from "./org-table.js";

/**
 * Run the block, line up the table, or flip the task marker, most specific
 * first: a marker written inside a block or a cell is not a task. Silent on
 * none of the three, which is most of a document.
 *
 * @param host - The editor.
 * @param run - What runs the code.
 * @returns Whether the document changed.
 */
const dwimAtPoint = (
  host: Readonly<OrgHost>,
  run: CodeRunner,
): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return Promise.resolve(false);
  }
  const { line } = document.cursor;
  if (blockAt(document.text, line).isOk()) {
    return runBlock(host, run, document);
  }
  return isInTable(document.text, line + 1)
    ? changeTable(host, "format")
    : toggleTodo(host);
};

export { dwimAtPoint };
