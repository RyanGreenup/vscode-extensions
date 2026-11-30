// Reading and writing a markdown link, in every spelling markdown has for one.
//
// Org's `C-c C-l` is one key for three jobs: on a link it edits it, on a region
// it wraps it, and on neither it writes a new one. The same key here, and the
// same three jobs, with the document deciding which.
//
// Five spellings arrive as three node types, which is the whole difficulty:
//
//     [text](url)          link           inline
//     ![alt](url)          image          image
//     <url>                link           autolink
//     https://example      link           bare
//     [[target|text]]      link           wiki
//     [text][id]           linkReference  reference
//
// satteri normalises the middle three into ordinary `link` nodes - a wikilink
// arrives with `url` set to its target and no trace of the brackets it was
// written with - so the node alone cannot say what was typed. The source text
// at the node's own offsets can, and that is what `form_of` reads. Getting this
// right is what stops an edit from quietly rewriting `<https://x>` as
// `[https://x](https://x)`.
//
// Editing is deliberately allowed to change the spelling, in the one direction
// that adds information: give an autolink display text and it becomes an inline
// link; take an inline link's text away and it collapses back to an autolink. A
// wikilink stays a wikilink, being a different namespace rather than a
// different spelling.
//
// A new link is written as a reference by default, its destination moved to a
// definition below the block it sits in, so the prose reads as prose:
//
//     some text regarding [some link]
//
//     [some link]: http://localhost:38080/
//
// `reference: false` writes `[some link](http://localhost:38080/)` instead.
// Only new links are affected: an existing link keeps the spelling it has.
//
// As everywhere else here the text is edited, never re-serialized - see the
// header of ./markdown-list.ts for why.

import type { Result } from "neverthrow";

import { err, ok } from "neverthrow";

import type { Insertion } from "./markdown-edits.js";
import type { FoundLink, LocatedLink } from "./markdown-link-locate.js";

import { apply_text_edits, offset_at } from "./markdown-edits.js";
import { locate_link } from "./markdown-link-locate.js";
import {
  link_to_reference,
  reference_insertion,
} from "./markdown-link-reference.js";
import {
  advance,
  destination,
  position_at,
  render_link,
  render_parts,
  replacement,
} from "./markdown-link-write.js";

const LINE_ERROR =
  "Line number must be >= 1, note the first line is 1, not 0 as the AST uses a 1-index";

interface LinkAtOptions {
  /** The markdown text to act on */
  md_text: string;
  /** Line to act on. 1-indexed, matching mdast positions - the first line is 1, not 0 */
  start_line: number;
  /** Column to act on, 0-indexed as the LSP counts it */
  character: number;
}

interface SetLinkOptions extends LinkAtOptions {
  /**
   * Last line of a selection, 1-indexed, and the column just past its end.
   *
   * Their absence is the difference between editing and wrapping, so a
   * selection inside one line still has to set them.
   */
  end_line?: number | undefined;
  end_character?: number | undefined;
  /** Where the link should point. Empty is refused: a link needs a destination. */
  url: string;
  /** What it should show. Empty writes whichever spelling needs no text. */
  text: string;
  /**
   * Write a new link as `[text]` with a `[text]: url` definition below its
   * block, rather than as `[text](url)`. Defaults to true.
   *
   * Only a new link or a wrapped selection is affected; a link already there
   * keeps its spelling. Text that cannot be a label (brackets, a line break)
   * falls back to an inline link.
   */
  reference?: boolean | undefined;
}

/** Where in the document an action is aimed. */
interface Cursor {
  lines: string[];
  offset: number;
}

/** What a set needs once its cursor and destination are settled. */
interface SetContext {
  options: SetLinkOptions;
  /** The trimmed destination */
  target: string;
  cursor: Cursor;
}

/** A link to write over `from` to `to`, as a reference if it can be. */
interface NewLink {
  md_text: string;
  from: number;
  to: number;
  url: string;
  text: string;
  as_reference: boolean;
}

/** A link already in the document, and what to rewrite it to. */
interface Rewrite {
  md_text: string;
  found: LocatedLink;
  target: string;
  text: string;
}

/** Checks the line is in the document and finds the cursor's offset in it. */
function cursor_in(
  md_text: string,
  start_line: number,
  character: number,
): Result<Cursor, string> {
  if (start_line < 1) {
    return err(LINE_ERROR);
  }

  const lines = md_text.split("\n");
  if (lines[start_line - 1] === undefined) {
    return err(`Line ${start_line} is not in the document`);
  }

  return ok({
    lines,
    offset: offset_at(lines, { line: start_line - 1, character }),
  });
}

/**
 * The link under the cursor, for a client about to prompt for its replacement.
 *
 * `null` rather than an error where there is none: most of a document is not a
 * link, and "write a new one here" is the ordinary answer, not a failure.
 */
function markdownLinkAt(
  options: LinkAtOptions,
): Result<FoundLink | null, string> {
  const { md_text, start_line, character } = options;

  return cursor_in(md_text, start_line, character).map(({ offset }) => {
    const found = locate_link(md_text, offset);
    if (found === undefined) {
      // oxlint-disable-next-line unicorn/no-null -- the public contract reports "no link" as null
      return null;
    }
    return { form: found.form, url: found.url, text: found.text };
  });
}

/** A link inserted over `from` to `to`, as a reference unless that is refused. */
function new_link(link: NewLink): Insertion {
  const { md_text, from, to, url, text, as_reference } = link;
  const reference = as_reference ? reference_insertion(link) : undefined;
  return (
    reference ??
    replacement({
      md_text,
      start: from,
      end: to,
      newText: render_link("inline", url, text),
    })
  );
}

/** Wraps a selection: its own source is the display text. */
function wrap_selection(
  context: SetContext,
  end: { line: number; character: number },
): Result<Insertion, string> {
  const { options, target, cursor } = context;
  const { lines, offset: from } = cursor;
  const { md_text } = options;

  if (lines[end.line - 1] === undefined) {
    return err(`Line ${end.line} is not in the document`);
  }

  const to = offset_at(lines, {
    line: end.line - 1,
    character: end.character,
  });
  if (to <= from) {
    return err("The selection is empty");
  }

  return ok(
    new_link({
      md_text,
      from,
      to,
      url: target,
      text: md_text.slice(from, to),
      as_reference: options.reference ?? true,
    }),
  );
}

/**
 * Rewrites a reference link: it keeps its label and sends the destination to
 * the definition, which is the whole point of the spelling: the url lives in
 * one place.
 */
function rewrite_reference(
  rewrite: Rewrite,
  label: string,
): Result<Insertion, string> {
  const { md_text, found, target, text } = rewrite;

  // A reference always has one. `[text][id]` with no `[id]:` under it is not
  // a reference at all - CommonMark leaves it as the literal characters, and
  // so does the tree - which is why this is a refusal rather than a branch
  // that writes the missing definition.
  const { definition } = found;
  if (definition === undefined) {
    return err(`No definition for the reference [${label}]`);
  }

  // Empty text is not an empty link target here: a reference with nothing
  // between its brackets shows nothing at all, so it falls back to the label,
  // which is what a collapsed reference already displays.
  const shown = text === "" ? label : text;
  // A collapsed `[id][]` or a shortcut `[id]` shows its own label. While the
  // text still is the label, the source already says exactly that and is left
  // alone; once it is not, the reference has to be written out in full for
  // the text to have anywhere to live.
  const body =
    found.reference_type !== "full" && shown === label
      ? md_text.slice(found.start, found.end)
      : `[${shown}][${label}]`;

  const start = position_at(md_text, found.start);
  const cursor = advance(start, body);
  return ok({
    edits: [
      {
        range: { start, end: position_at(md_text, found.end) },
        newText: body,
      },
      {
        range: {
          start: position_at(md_text, definition.start),
          end: position_at(md_text, definition.end),
        },
        newText: `[${label}]: ${destination(target, definition.title)}`,
      },
    ],
    line: cursor.line,
    character: cursor.character,
  });
}

/** Rewrites the link under the cursor in the spelling it was written in. */
function rewrite_link(rewrite: Rewrite): Result<Insertion, string> {
  const { md_text, found, target, text } = rewrite;

  if (found.form === "reference" && found.identifier !== undefined) {
    return rewrite_reference(rewrite, found.identifier);
  }

  return ok(
    replacement({
      md_text,
      start: found.start,
      end: found.end,
      newText: render_parts({
        form: found.form,
        url: target,
        text,
        title: found.title,
      }),
    }),
  );
}

/** Writes at the cursor: over a link if one is there, else a new link. */
function set_at_cursor(context: SetContext): Result<Insertion, string> {
  const { options, target, cursor } = context;
  const { md_text, text } = options;
  const found = locate_link(md_text, cursor.offset);

  if (found === undefined) {
    return ok(
      new_link({
        md_text,
        from: cursor.offset,
        to: cursor.offset,
        url: target,
        text,
        as_reference: options.reference ?? true,
      }),
    );
  }

  return rewrite_link({ md_text, found, target, text });
}

/**
 * Writes a link, returning the minimal set of LSP edits and where the cursor
 * should end up.
 *
 * Three jobs behind one entry point, chosen the way the key that calls it is
 * chosen: a selection is wrapped, a link under the cursor is rewritten in the
 * spelling it was written in, and anything else has a new link inserted at the
 * cursor. New and wrapped links are references unless `reference` is false.
 *
 * @returns The insertion, or why none was made: a line below 1, a line past the
 * end of the document, or no destination.
 */
function markdownLinkSetEdits(
  options: SetLinkOptions,
): Result<Insertion, string> {
  const { md_text, start_line, character, end_line, end_character } = options;

  if (start_line < 1) {
    return err(LINE_ERROR);
  }

  const target = options.url.trim();
  if (target === "") {
    return err("A link needs somewhere to point");
  }

  return cursor_in(md_text, start_line, character).andThen((cursor) => {
    const context: SetContext = { options, target, cursor };
    // A selection wraps, whatever it is sitting on. Its own source is the
    // display text, so nothing was prompted for but the destination.
    if (end_line !== undefined && end_character !== undefined) {
      return wrap_selection(context, {
        line: end_line,
        character: end_character,
      });
    }
    return set_at_cursor(context);
  });
}

/**
 * Writes a link, returning the whole rewritten document.
 *
 * Equivalent to applying `markdownLinkSetEdits`, which is how it is
 * implemented. Prefer the edits where you can: they say what changed.
 */
function markdownLinkSet(options: SetLinkOptions): Result<string, string> {
  return markdownLinkSetEdits(options).map((insertion) =>
    apply_text_edits(options.md_text, insertion.edits),
  );
}

/**
 * Turns the inline link under the cursor into a reference, returning the
 * minimal set of LSP edits and where the cursor should end up.
 *
 *     [text](url)    becomes    [text]
 *
 *                               [text]: url
 *
 * The text is the label, written as a shortcut reference. A definition already
 * holding that label is reused when it points at the same place; when it points
 * somewhere else the label is numbered - `[text][text 2]` - rather than the
 * link being quietly sent to the other destination.
 *
 * @returns The insertion, or why none was made: no link under the cursor, a
 * link that is not inline, or text that cannot be a label.
 */
function markdownLinkToReferenceEdits(
  options: LinkAtOptions,
): Result<Insertion, string> {
  const { md_text, start_line, character } = options;

  return cursor_in(md_text, start_line, character).andThen(({ offset }) => {
    const found = locate_link(md_text, offset);
    if (found === undefined) {
      return err("No link under the cursor");
    }
    if (found.form === "reference") {
      return err("This link is already a reference");
    }
    if (found.form !== "inline") {
      return err("Only an inline link can become a reference");
    }
    return link_to_reference(md_text, found, start_line);
  });
}

export {
  markdownLinkAt,
  markdownLinkSet,
  markdownLinkSetEdits,
  markdownLinkToReferenceEdits,
};
export type { LinkAtOptions, SetLinkOptions };
export type { FoundLink, LinkForm } from "./markdown-link-locate.js";
export { render_link } from "./markdown-link-write.js";
