// Helpers every org-mode action shares: finding the markdown document, and
// applying an edit then putting the cursor where the edit says. The LSP server
// did the first with its document map and the second with workspace/applyEdit
// followed by a reply the Lua client moved the cursor from.

import type { Result } from "neverthrow";

import type { Position, TextEdit } from "../core/org/text-edit.js";
import type { OrgDocument, OrgHost } from "./org-host.js";

/** Edits plus where the cursor wants to be once they are applied. */
interface Placed {
  character: number;
  edits: TextEdit[];
  line: number;
}

const REFUSED = "The editor refused the edit";

/**
 * The active document, when it is markdown.
 *
 * @param host - The editor.
 * @returns The document, or undefined for no editor or another language.
 */
const markdownDocument = (host: Readonly<OrgHost>): OrgDocument | undefined => {
  const document = host.activeDocument();
  return document?.isMarkdown === true ? document : undefined;
};

/**
 * Apply edits, saying so when the editor refuses them.
 *
 * @param host - The editor.
 * @param id - The document.
 * @param edits - The edits; none at all is a success that writes nothing.
 * @returns Whether the edits are in the document.
 */
const applyEdits = async (
  host: Readonly<OrgHost>,
  id: string,
  edits: readonly TextEdit[],
): Promise<boolean> => {
  if (edits.length === 0) {
    return true;
  }
  const applied = await host.applyEdits(id, edits);
  if (!applied) {
    host.warn(REFUSED);
  }
  return applied;
};

/**
 * Apply edits that come with a cursor, then move the cursor. The cursor only
 * moves once the edit is in, as the plugin waited for the client's reply: a
 * cursor sent for a line that was never written lands somewhere else.
 *
 * @param host - The editor.
 * @param id - The document.
 * @param placed - The edits, the cursor, and whether typing starts there.
 * @returns Whether the edits are in the document.
 */
const applyAndPlace = async (
  host: Readonly<OrgHost>,
  id: string,
  placed: Readonly<Placed & { startInsert: boolean }>,
): Promise<boolean> => {
  const applied = await applyEdits(host, id, placed.edits);
  if (applied) {
    const position: Position = {
      character: placed.character,
      line: placed.line,
    };
    host.placeCursor(id, { position, startInsert: placed.startInsert });
  }
  return applied;
};

/**
 * Warn with the error of a failed result.
 *
 * @param host - The editor.
 * @param result - The result.
 * @returns The value, or undefined after warning.
 */
const valueOrWarn = <T>(
  host: Readonly<OrgHost>,
  result: Result<T, string>,
): T | undefined => {
  if (result.isErr()) {
    host.warn(result.error);
  }
  return result.isOk() ? result.value : undefined;
};

export { applyAndPlace, applyEdits, markdownDocument, valueOrWarn };
export type { Placed };
