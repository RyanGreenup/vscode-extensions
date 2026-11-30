// The small pieces every link rewrite is built from: positions, how a link is
// spelled out, and the edit that replaces a span with it.

import type { Insertion } from "./markdown-edits.js";
import type { LinkForm } from "./markdown-link-locate.js";
import type { Position as LspPosition, TextEdit } from "./text-edit.js";

import { insert_edit, is_blank } from "./markdown-edits.js";

/** A destination needing `<>` around it: markdown cannot hold these bare. */
const NEEDS_ANGLES = /[\s()]/u;

/** A link with every part of its spelling named. */
interface LinkParts {
  form: LinkForm;
  url: string;
  text: string;
  title?: string | undefined;
}

/** A span of the document to overwrite, and what to overwrite it with. */
interface Replacement {
  md_text: string;
  start: number;
  end: number;
  newText: string;
}

/** A definition line to insert, and how it sits among its neighbours. */
interface DefinitionInsert {
  lines: string[];
  /** The 0-indexed line it is inserted before */
  at: number;
  text: string;
  /** Straight under an earlier definition, so no blank line is wanted above */
  stacked: boolean;
}

/** The 0-indexed LSP position of `offset` in `text`. */
function position_at(text: string, offset: number): LspPosition {
  const before = text.slice(0, offset);
  const line = before.split("\n").length - 1;
  const start = before.lastIndexOf("\n") + 1;
  return { line, character: offset - start };
}

/**
 * Where the cursor sits after `text` has been written at `from`.
 *
 * Counted forward from the position rather than read back out of the document
 * at `from + text.length`: that offset indexes the document as it was, and what
 * the cursor wants is the document as it will be.
 */
function advance(from: LspPosition, text: string): LspPosition {
  const lines = text.split("\n");
  const last = lines.at(-1) ?? "";
  if (lines.length === 1) {
    return { line: from.line, character: from.character + last.length };
  }
  return { line: from.line + lines.length - 1, character: last.length };
}

/** A destination as it goes between the parentheses, with its optional title. */
function destination(url: string, title?: string): string {
  const target = NEEDS_ANGLES.test(url) ? `<${url}>` : url;
  return title === undefined ? target : `${target} "${title}"`;
}

/** A link spelled in `parts.form`, carrying its title where it has one. */
function render_parts(parts: LinkParts): string {
  const { form, url, text, title } = parts;
  if (form === "wiki") {
    return text === "" ? `[[${url}]]` : `[[${url}|${text}]]`;
  }
  if (form === "image") {
    return `![${text}](${destination(url, title)})`;
  }
  if (text === "") {
    return `<${url}>`;
  }
  return `[${text}](${destination(url, title)})`;
}

/**
 * A link written in `form`, or in the nearest form that can hold what it is
 * given.
 *
 * Text is what decides. A spelling with nowhere to put it - an autolink, a bare
 * url - becomes an inline link the moment there is some, and an inline link
 * whose text is taken away collapses to an autolink rather than being written
 * as `[](url)`, which renders as an empty click target. A wikilink is left in
 * its own namespace either way: `[[Target]]` gains a `|alias` rather than
 * turning into a url.
 */
// oxlint-disable-next-line max-params -- exported signature, called with a title by the tests
function render_link(
  form: LinkForm,
  url: string,
  text: string,
  title?: string,
): string {
  return render_parts({ form, url, text, title });
}

/** One edit replacing `start` to `end` with `newText`, and the cursor past it. */
function replacement(change: Replacement): Insertion {
  const { md_text, start, end, newText } = change;
  const from = position_at(md_text, start);
  const cursor = advance(from, newText);
  return {
    edits: [
      { range: { start: from, end: position_at(md_text, end) }, newText },
    ],
    line: cursor.line,
    character: cursor.character,
  };
}

/**
 * An edit inserting a definition line before line `at`, with a blank line on
 * either side where a neighbour would otherwise swallow it: a definition
 * pressed against a paragraph reads as part of it.
 */
function definition_edit(insert: DefinitionInsert): TextEdit {
  const { lines, at, text, stacked } = insert;
  const before = lines[at - 1];
  const after = lines[at];
  const blank_before = before !== undefined && !is_blank(before) && !stacked;
  const blank_after = after !== undefined && !is_blank(after);

  return insert_edit(lines, at, [
    ...(blank_before ? [""] : []),
    text,
    ...(blank_after ? [""] : []),
  ]).edit;
}

/**
 * An edit and the definition that goes with it, as one insertion.
 *
 * At the end of a file with no trailing newline the definition lands where
 * the edit ends, and two inserts at one position apply in whichever order the
 * client likes, so they are merged into one.
 */
function paired(
  edit: TextEdit,
  definition: TextEdit,
  cursor: LspPosition,
): Insertion {
  const { end } = edit.range;
  const { start } = definition.range;
  const collides = start.line === end.line && start.character === end.character;

  return {
    edits: collides
      ? [{ ...edit, newText: edit.newText + definition.newText }]
      : [edit, definition],
    line: cursor.line,
    character: cursor.character,
  };
}

export {
  advance,
  definition_edit,
  destination,
  paired,
  position_at,
  render_link,
  render_parts,
  replacement,
};
