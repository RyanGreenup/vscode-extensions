// Promote, demote and insert for headings and list items, and the task-marker toggle.
// The server picks which outline from the document; nothing here looks.

import type { InsertRelation } from "../core/org/markdown-insert.js";
import type { NodeKind } from "../core/org/markdown-shift.js";
import type { Invocation, OrgHost } from "./org-host.js";

import { markdownInsertEditsFor } from "../core/org/markdown-insert.js";
import { markdownShiftEditsFor } from "../core/org/markdown-shift.js";
import { todoCompleteAllEdits, todoToggleEdit } from "../core/todo.js";
import {
  applyAndPlace,
  applyEdits,
  markdownDocument,
  valueOrWarn,
} from "./org-context.js";

/** Which way a shift goes: promote is shallower, demote deeper. */
type Direction = "demote" | "promote";

/** What one shift command moves. */
interface ShiftRequest {
  direction: Direction;
  /** Which outline: "auto" lets the document decide, list winning. */
  kind: NodeKind | "auto";
  /** Carry everything nested under the target along. */
  subtree: boolean;
}

/** What one insert command writes. */
interface InsertRequest {
  kind: NodeKind | "auto";
  relation: InsertRelation;
}

/**
 * Shift the heading or list item under the cursor one level. A refusal (an
 * H1 promoted, say) is said out loud, as the plugin did.
 *
 * @param host - The editor.
 * @param request - What to shift and which way.
 * @returns Whether anything changed.
 */
const shiftOutline = async (
  host: Readonly<OrgHost>,
  request: Readonly<ShiftRequest>,
): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const edits = valueOrWarn(
    host,
    markdownShiftEditsFor(
      request.kind,
      {
        include_subchildren: request.subtree,
        keep_within_list: host.settings().keepWithinList,
        md_text: document.text,
        start_line: document.cursor.line + 1,
      },
      request.direction,
    ),
  );
  return edits !== undefined && (await applyEdits(host, document.id, edits));
};

/**
 * Write a new heading or list item beside or under the one at the cursor,
 * and put the cursor at the end of it ready to type.
 *
 * @param host - The editor.
 * @param request - Sibling or child, and of which outline.
 * @param invocation - How the key was pressed.
 * @returns Whether anything was written.
 */
const insertOutline = async (
  host: Readonly<OrgHost>,
  request: Readonly<InsertRequest>,
  invocation: Readonly<Invocation>,
): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const insertion = valueOrWarn(
    host,
    markdownInsertEditsFor(
      request.kind,
      { md_text: document.text, start_line: document.cursor.line + 1 },
      request.relation,
    ),
  );
  return (
    insertion !== undefined &&
    (await applyAndPlace(host, document.id, {
      ...insertion,
      startInsert: invocation.modal === true,
    }))
  );
};

/**
 * Flip the task marker on the cursor's line. Silent where there is none.
 *
 * @param host - The editor.
 * @returns Whether a marker flipped.
 */
const toggleTodo = async (host: Readonly<OrgHost>): Promise<boolean> => {
  const document = markdownDocument(host);
  const edit =
    document === undefined
      ? undefined
      : todoToggleEdit(document.text, document.cursor.line);
  return (
    document !== undefined &&
    edit !== undefined &&
    (await applyEdits(host, document.id, [edit]))
  );
};

/**
 * Mark every open task in the active document done.
 *
 * @param host - The editor.
 * @returns Whether anything changed.
 */
const completeAllTodos = async (host: Readonly<OrgHost>): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const edits = todoCompleteAllEdits(document.text);
  return edits.length > 0 && (await applyEdits(host, document.id, edits));
};

export { completeAllTodos, insertOutline, shiftOutline, toggleTodo };
export type { Direction, InsertRequest, ShiftRequest };
