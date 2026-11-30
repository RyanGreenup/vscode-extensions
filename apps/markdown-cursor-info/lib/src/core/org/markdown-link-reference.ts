// Links written as references: a `[text]` in the prose, its destination in a
// definition below the block it sits in.

import type { Definition } from "mdast";
import type { Result } from "neverthrow";

import { err, ok } from "neverthrow";
import { visit } from "unist-util-visit";

import type { Insertion } from "./markdown-edits.js";
import type { LocatedLink } from "./markdown-link-locate.js";
import type { TextEdit } from "./text-edit.js";

import { definition_line } from "./markdown-footnote.js";
import { hasPosition, MDAST_FEATURES } from "./markdown-heading.js";
import {
  advance,
  definition_edit,
  destination,
  paired,
  position_at,
} from "./markdown-link-write.js";
import { markdownToMdast } from "./parse.js";

/** The longest label CommonMark allows between the brackets. */
const MAX_LABEL_LENGTH = 999;

/** The first number a clashing label is suffixed with. */
const FIRST_SUFFIX = 2;

/** What a new reference link is built from. */
interface ReferenceInput {
  md_text: string;
  /** Offsets of the span the `[text]` replaces */
  from: number;
  to: number;
  url: string;
  text: string;
}

/** A label as CommonMark matches one: case-folded, with whitespace collapsed. */
function normalize_label(label: string): string {
  return label.trim().replaceAll(/\s+/gu, " ").toLowerCase();
}

/**
 * Whether `text` can be written as a reference label as it stands.
 *
 * Brackets would end or nest the label, and a line break would leave the
 * definition's label split over two lines. Both are legal with enough
 * escaping, but an inline link is the plainer answer for such text.
 */
function can_label(text: string): boolean {
  return (
    text.trim() !== "" &&
    !/[[\]\n]/u.test(text) &&
    text.length <= MAX_LABEL_LENGTH
  );
}

/**
 * A label for `url` shown as `text`, and whether its definition still has to
 * be written.
 *
 * The text itself where it is free, or already points at `url` - two links to
 * one place share a definition. A label taken by another url is suffixed
 * `-2`, `-3` and so on until it is free or matches.
 */
function choose_label(
  definitions: Map<string, string>,
  text: string,
  url: string,
): { label: string; exists: boolean } {
  for (let n = 1; ; n += 1) {
    const label = n === 1 ? text : `${text}-${String(n)}`;
    const taken = definitions.get(normalize_label(label));
    if (taken === undefined) {
      return { label, exists: false };
    }
    if (taken === url) {
      return { label, exists: true };
    }
  }
}

/** Every definition's url by normalized label. */
function label_urls(md_text: string): Map<string, string> {
  const ast = markdownToMdast(md_text, { features: MDAST_FEATURES });
  const urls = new Map<string, string>();
  visit(ast, "definition", (node) => {
    urls.set(normalize_label(node.label ?? node.identifier), node.url);
  });
  return urls;
}

/**
 * The reference as written in the prose.
 *
 * A shortcut `[text]` followed by `(`, `[` or `:` would be read as the start
 * of an inline link, a full reference or a definition, so it is collapsed
 * to `[text][]` there, which means the same thing and cannot be misread.
 */
function reference_body(text: string, label: string, next: string): string {
  if (label !== text) {
    return `[${text}][${label}]`;
  }
  return /[([:]/u.test(next) ? `[${text}][]` : `[${text}]`;
}

/**
 * A new link written as a reference: `[text]` over `from` to `to`, and its
 * definition below the block it sits in. Undefined where the text cannot be a
 * label, for the caller to fall back to an inline link.
 */
function reference_insertion(input: ReferenceInput): Insertion | undefined {
  const { md_text, from, to, url, text } = input;
  if (!can_label(text)) {
    return undefined;
  }

  const { label, exists } = choose_label(label_urls(md_text), text, url);
  const body = reference_body(text, label, md_text.charAt(to));

  const start = position_at(md_text, from);
  const end = position_at(md_text, to);
  const reference_edit: TextEdit = { range: { start, end }, newText: body };
  const cursor = advance(start, body);

  if (exists) {
    return {
      edits: [reference_edit],
      line: cursor.line,
      character: cursor.character,
    };
  }

  // Below the block the link ends in, and never above the link itself: between
  // blocks `definition_line` answers the cursor's own line, and a definition
  // written there would push the link down under it.
  const at = Math.max(definition_line(md_text, end.line + 1), end.line + 1);
  const definition = definition_edit({
    lines: md_text.split("\n"),
    at,
    text: `[${label}]: ${destination(url)}`,
    stacked: false,
  });
  return paired(reference_edit, definition, cursor);
}

/**
 * The 0-indexed line a new definition goes before, and whether it follows a
 * definition there: past the top-level block
 * holding `line`, and past any definitions already stacked under it, so a
 * paragraph's references collect in one run below it rather than each new one
 * pushing in ahead of the last.
 *
 * Top-level for the reason ./markdown-footnote.ts gives: a definition indented
 * under a list item belongs to the item, so one taken from a list clears it.
 */
function stacked_definition_line(
  ast: ReturnType<typeof markdownToMdast>,
  line: number,
): { at: number; stacked: boolean } {
  if (ast.type !== "root") {
    return { at: line, stacked: false };
  }

  const blocks = ast.children.filter(hasPosition);
  let index = blocks.findIndex(
    (child) =>
      child.position.start.line <= line && line <= child.position.end.line,
  );
  if (index === -1) {
    return { at: line, stacked: false };
  }

  let stacked = false;
  while (blocks[index + 1]?.type === "definition") {
    index += 1;
    stacked = true;
  }
  const block = blocks[index];
  return { at: block?.position.end.line ?? line, stacked };
}

/** Why `text` cannot be a label, or undefined when it can. */
function label_problem(text: string): string | undefined {
  if (text.trim() === "") {
    return "A link with no text has no label to reference it by";
  }
  // An unescaped bracket would end the label early, and the reference would
  // stop parsing as one.
  if (/(?<!\\)[[\]]/u.test(text)) {
    return "Link text with brackets cannot be a label";
  }
  return undefined;
}

/**
 * The label for a link's text: the text itself, a definition already holding
 * it being reused when it points at the same place; when it points somewhere
 * else the label is numbered rather than the link being quietly sent to the
 * other destination.
 */
function numbered_label(
  definitions: Map<string, Definition>,
  found: LocatedLink,
): { label: string; reuse: boolean } {
  const { text } = found;
  let label = text;
  for (let n = FIRST_SUFFIX; ; n += 1) {
    const existing = definitions.get(normalize_label(label));
    if (existing === undefined) {
      return { label, reuse: false };
    }
    if (
      existing.url === found.url &&
      (existing.title ?? undefined) === found.title
    ) {
      return { label, reuse: true };
    }
    label = `${text} ${String(n)}`;
  }
}

/** Every definition in the tree by normalized identifier. */
function definitions_of(
  ast: ReturnType<typeof markdownToMdast>,
): Map<string, Definition> {
  const definitions = new Map<string, Definition>();
  visit(ast, "definition", (node) => {
    definitions.set(normalize_label(node.identifier), node);
  });
  return definitions;
}

/** Turns the inline link `found`, which starts on `start_line`, into a reference. */
function link_to_reference(
  md_text: string,
  found: LocatedLink,
  start_line: number,
): Result<Insertion, string> {
  const { text } = found;
  const problem = label_problem(text);
  if (problem !== undefined) {
    return err(problem);
  }

  const ast = markdownToMdast(md_text, { features: MDAST_FEATURES });
  const { label, reuse } = numbered_label(definitions_of(ast), found);

  const body = label === text ? `[${text}]` : `[${text}][${label}]`;
  const link_start = position_at(md_text, found.start);
  const link_edit: TextEdit = {
    range: { start: link_start, end: position_at(md_text, found.end) },
    newText: body,
  };
  const cursor = { line: link_start.line, character: link_start.character + 1 };

  if (reuse) {
    return ok({ edits: [link_edit], ...cursor });
  }

  const { at, stacked } = stacked_definition_line(ast, start_line);
  const definition = definition_edit({
    lines: md_text.split("\n"),
    at,
    text: `[${label}]: ${destination(found.url, found.title)}`,
    stacked,
  });
  return ok(paired(link_edit, definition, cursor));
}

export { link_to_reference, reference_insertion };
