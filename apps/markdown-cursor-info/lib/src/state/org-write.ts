// The commands that ask before writing: admonitions, footnotes and links.

import type { Position } from "../core/org/text-edit.js";
import type { Invocation, OrgHost, OrgSelection } from "./org-host.js";

import {
  isAdmonitionType,
  markdownAdmonitionInsertEdits,
} from "../core/org/markdown-admonition.js";
import { markdownFootnoteInsertEdits } from "../core/org/markdown-footnote.js";
import {
  markdownLinkAt,
  markdownLinkSetEdits,
  markdownLinkToReferenceEdits,
} from "../core/org/markdown-link.js";
import { applyAndPlace, markdownDocument, valueOrWarn } from "./org-context.js";

const BLANK = /^\s*$/u;

/**
 * The selection's real last character. A whole-line selection ends at the
 * start of the next line, which is not part of what was selected.
 *
 * @param text - The document.
 * @param selection - The selection.
 * @returns The end, pulled back onto the last selected line.
 */
const selectionEnd = (
  text: string,
  selection: Readonly<OrgSelection>,
): Position => {
  const { end, start } = selection;
  if (end.character > 0 || end.line <= start.line) {
    return end;
  }
  const line = end.line - 1;
  return { character: (text.split("\n")[line] ?? "").length, line };
};

/**
 * Pick a callout type and write it: around the selected lines, or empty at
 * the cursor with the cursor in its body ready to type.
 *
 * @param host - The editor.
 * @param invocation - How the key was pressed.
 * @returns Whether anything was written.
 */
const insertAdmonition = async (
  host: Readonly<OrgHost>,
  invocation: Readonly<Invocation>,
): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const type = await host.pick("Admonition", host.settings().admonitionTypes);
  if (type === undefined || !isAdmonitionType(type)) {
    return false;
  }
  const { selection } = document;
  const first = selection?.start.line ?? document.cursor.line;
  const last =
    selection === undefined
      ? undefined
      : selectionEnd(document.text, selection).line;
  const insertion = valueOrWarn(
    host,
    markdownAdmonitionInsertEdits({
      end_line: last === undefined ? undefined : last + 1,
      md_text: document.text,
      start_line: first + 1,
      type,
    }),
  );
  return (
    insertion !== undefined &&
    (await applyAndPlace(host, document.id, {
      ...insertion,
      startInsert: selection === undefined && invocation.modal === true,
    }))
  );
};

/**
 * Ask for a footnote's content and write both halves of it: the reference at
 * the cursor, the definition below the block. The cursor stays just past the
 * reference, mid-sentence.
 *
 * @param host - The editor.
 * @returns Whether anything was written.
 */
const insertFootnote = async (host: Readonly<OrgHost>): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const content = await host.ask("Footnote: ", "");
  if (content === undefined || BLANK.test(content)) {
    return false;
  }
  const insertion = valueOrWarn(
    host,
    markdownFootnoteInsertEdits({
      character: document.cursor.character,
      content,
      key_length: host.settings().footnoteKeyLength,
      md_text: document.text,
      start_line: document.cursor.line + 1,
    }),
  );
  return (
    insertion !== undefined &&
    (await applyAndPlace(host, document.id, {
      ...insertion,
      startInsert: false,
    }))
  );
};

/** The two prompts a link asks, opened with what is already there. */
const askLink = async (
  host: Readonly<OrgHost>,
  existing: Readonly<{ text: string; url: string }>,
): Promise<{ text: string; url: string } | undefined> => {
  const url = await host.ask("Link URL: ", existing.url);
  if (url === undefined || BLANK.test(url)) {
    return undefined;
  }
  const text = await host.ask("Link text: ", existing.text);
  return text === undefined ? undefined : { text, url };
};

/**
 * Org's C-c C-l: wrap the selection in a link, edit the link under the
 * cursor, or write a new one. A selection only asks for the URL.
 *
 * @param host - The editor.
 * @returns Whether anything was written.
 */
const insertLink = async (host: Readonly<OrgHost>): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const { cursor, selection, text } = document;
  const located = markdownLinkAt({
    character: cursor.character,
    md_text: text,
    start_line: cursor.line + 1,
  });
  const found =
    located.isOk() && located.value !== null ? located.value : undefined;
  const answer =
    selection === undefined
      ? await askLink(host, { text: found?.text ?? "", url: found?.url ?? "" })
      : await host
          .ask("Link URL: ", "")
          .then((url) =>
            url === undefined || BLANK.test(url)
              ? undefined
              : { text: "", url },
          );
  if (answer === undefined) {
    return false;
  }
  const start = selection?.start ?? cursor;
  const end =
    selection === undefined ? undefined : selectionEnd(text, selection);
  const insertion = valueOrWarn(
    host,
    markdownLinkSetEdits({
      character: start.character,
      end_character: end?.character,
      end_line: end === undefined ? undefined : end.line + 1,
      md_text: text,
      reference: host.settings().linkReference,
      start_line: start.line + 1,
      text: answer.text,
      url: answer.url,
    }),
  );
  return (
    insertion !== undefined &&
    (await applyAndPlace(host, document.id, {
      ...insertion,
      startInsert: false,
    }))
  );
};

/**
 * Turn the inline link under the cursor into a reference, its URL moved to a
 * definition below the block.
 *
 * @param host - The editor.
 * @returns Whether anything was written.
 */
const linkToReference = async (host: Readonly<OrgHost>): Promise<boolean> => {
  const document = markdownDocument(host);
  if (document === undefined) {
    return false;
  }
  const insertion = valueOrWarn(
    host,
    markdownLinkToReferenceEdits({
      character: document.cursor.character,
      md_text: document.text,
      start_line: document.cursor.line + 1,
    }),
  );
  return (
    insertion !== undefined &&
    (await applyAndPlace(host, document.id, {
      ...insertion,
      startInsert: false,
    }))
  );
};

export { insertAdmonition, insertFootnote, insertLink, linkToReference };
