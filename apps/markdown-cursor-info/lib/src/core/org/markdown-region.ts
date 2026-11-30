// Reading and rewriting an editable region of a document.
//
// A region is a run of whole lines the client may pull into a scratch buffer
// and push back: the body of a fenced block or a `$$` math block, the children
// of a list item, the contents of a section, or the body of an admonition. What
// differs between them is only which lines they are and what prefixes those
// lines carry, so that is all this module computes; the write path is one
// replacement over those lines in every case. The text is edited, never
// re-serialized - see the header of ./markdown-list.ts for why.

import type { Heading } from "mdast";
import type { Result } from "neverthrow";

import { err, ok } from "neverthrow";
import { visit } from "unist-util-visit";

import type { WithPosition } from "./markdown-heading.js";
import type { Extent, Region, RegionKind } from "./markdown-region-extents.js";
import type { TextEdit } from "./text-edit.js";

import {
  markdownCodeBlockGet,
  markdownCodeBlockSetEdits,
} from "./markdown-code-block.js";
import { apply_text_edits, line_range } from "./markdown-edits.js";
import { hasPosition, select_section } from "./markdown-heading.js";
import {
  admonition_extent,
  footnote_extent,
  list_extent,
  math_extent,
} from "./markdown-region-extents.js";

/** A line that would close a `$$` block, wherever it appears in a body. */
const MATH_FENCE_PATTERN = /^[ \t]*\$\$/mu;

interface RegionOptions {
  /** The markdown text to act on */
  md_text: string;
  /** Line to act on. 1-indexed, matching mdast positions - the first line is 1, not 0 */
  start_line: number;
  /** Which region to cut, or `"auto"` to let the cursor's surroundings decide */
  kind: RegionKind | "auto";
}

interface SetRegionOptions extends RegionOptions {
  /**
   * The text to put in the region, without its indentation.
   *
   * Lines, not a document: the exact inverse of `Region.value`, so a trailing
   * newline means a trailing blank line and round-tripping leaves the document
   * byte for byte as it was. `""` empties the region.
   */
  new_text: string;
}

/**
 * The body of the fenced block containing `start_line`.
 *
 * Exact containment, not the nearest block above: for `auto` a line below a
 * block is not in it, and for `code` the client asked whether it is.
 */
function code_extent(
  md_text: string,
  start_line: number,
): Result<Extent, string> {
  return markdownCodeBlockGet({
    md_text,
    start_line,
    look_up_for_block: false,
  }).map((block) => ({
    kind: "code" as const,
    start_line: block.body_start_line,
    end_line: block.body_end_line,
    indent: block.indent,
    quote: 0,
    lang: block.lang,
    anchor_line: block.open_line,
  }));
}

/**
 * The contents of the section owning `start_line`, up to the next heading of
 * equal or shallower depth. The heading line itself stays out: it is what the
 * region hangs off, and rewriting it would let the region unlevel its anchor.
 */
function heading_extent(
  md_text: string,
  start_line: number,
): Result<Extent, string> {
  const lines = md_text.split("\n");

  return select_section({
    md_text,
    start_line,
    look_up_for_heading: true,
    include_subchildren: true,
  }).andThen(({ ast, section }) => {
    const [target] = section;
    if (target === undefined) {
      return err(`No heading found at or above line ${start_line}`);
    }

    const heads: WithPosition<Heading>[] = [];
    visit(ast, "heading", (node) => {
      if (hasPosition(node)) {
        heads.push(node);
      }
    });

    // A setext heading spans two lines, hence the comparison against its end.
    const next = heads.find(
      (h) =>
        h.position.start.line > target.position.end.line &&
        h.depth <= target.depth,
    );

    const start_line_0 = target.position.end.line;
    const end_line =
      next === undefined ? lines.length : next.position.start.line - 1;

    return ok({
      kind: "heading" as const,
      start_line: start_line_0,
      end_line: Math.max(start_line_0, end_line),
      indent: 0,
      quote: 0,
      lang: undefined,
      anchor_line: target.position.start.line - 1,
    });
  });
}

/** The extent of a region of one given kind. */
type ExtentFinder = (
  md_text: string,
  start_line: number,
) => Result<Extent, string>;

const EXTENT_BY_KIND: Record<RegionKind, ExtentFinder> = {
  code: code_extent,
  list: list_extent,
  heading: heading_extent,
  admonition: admonition_extent,
  math: math_extent,
  footnote: footnote_extent,
};

/**
 * The narrowest of the extents that can nest inside one another: a list item,
 * an admonition and a footnote definition. The later start wins, or the earlier
 * end on a tie.
 */
function narrowest_extent(
  md_text: string,
  start_line: number,
): Extent | undefined {
  const extents = [
    list_extent(md_text, start_line),
    admonition_extent(md_text, start_line),
    footnote_extent(md_text, start_line),
  ].flatMap((result) => (result.isOk() ? [result.value] : []));

  let [best] = extents;
  for (const extent of extents) {
    if (
      best !== undefined &&
      (extent.start_line > best.start_line ||
        (extent.start_line === best.start_line &&
          extent.end_line < best.end_line))
    ) {
      best = extent;
    }
  }
  return best;
}

/** `auto`: the innermost region of any kind containing `start_line`. */
function auto_extent(
  md_text: string,
  start_line: number,
): Result<Extent, string> {
  return code_extent(md_text, start_line)
    .orElse(() => math_extent(md_text, start_line))
    .orElse(() => {
      const best = narrowest_extent(md_text, start_line);
      return best === undefined ? err("no nested region") : ok(best);
    })
    .orElse(() => heading_extent(md_text, start_line))
    .orElse(() =>
      err(
        `Line ${start_line} is not in a code block, a math block, a list item, an admonition, a footnote or a section`,
      ),
    );
}

/**
 * The region of `kind` owning `start_line`.
 *
 * `"auto"` tries the kinds innermost first: a block inside a list item inside a
 * section is all three at once, and the smallest is the one the cursor is most
 * specifically in. A fence and a math block win outright and a section loses
 * outright, but a list item, an admonition and a footnote definition each nest
 * inside the others, so all three are resolved and the narrowest - the later
 * start, or the earlier end on a tie - wins. Nothing can be both a fence and a
 * math block, so the order of those two against each other says nothing.
 */
function select_extent(options: RegionOptions): Result<Extent, string> {
  const { md_text, start_line, kind } = options;
  return kind === "auto"
    ? auto_extent(md_text, start_line)
    : EXTENT_BY_KIND[kind](md_text, start_line);
}

/**
 * Removes a region's line prefix: up to `indent` columns of leading whitespace,
 * then `quote` blockquote markers. Each marker may take a space after it and
 * may be preceded by whitespace, so `> > x`, `>> x` and `>   > x` all strip to
 * `x` at a quote depth of two. The inverse of `pad_lines`.
 */
function strip_prefix(line: string, indent: number, quote: number): string {
  let taken = 0;
  while (taken < indent && (line[taken] === " " || line[taken] === "\t")) {
    taken += 1;
  }

  for (let level = 0; level < quote; level += 1) {
    while (line[taken] === " " || line[taken] === "\t") {
      taken += 1;
    }
    if (line[taken] !== ">") {
      break;
    }
    taken += 1;
    if (line[taken] === " ") {
      taken += 1;
    }
  }

  return line.slice(taken);
}

/**
 * `body` as whole lines carrying a region's prefix, each with its newline.
 *
 * A blank line drops the prefix's trailing space, which would be invisible and
 * something most linters strip anyway. It keeps the `>` markers though: a bare
 * blank line inside a blockquote ends it, and the rest of the body would fall
 * out of the admonition.
 */
function pad_lines(body: string, indent: number, quote: number): string {
  if (body === "") {
    return "";
  }
  const pad = `${" ".repeat(indent)}${"> ".repeat(quote)}`;
  const blank = pad.trimEnd();
  return body
    .split("\n")
    .map((line) => (line === "" ? `${blank}\n` : `${pad}${line}\n`))
    .join("");
}

/**
 * The region owning `start_line`, for callers that only want to read it.
 *
 * Errors with a message naming the line when no region of the asked-for kind
 * contains it.
 */
function markdownRegionGet(options: RegionOptions): Result<Region, string> {
  const lines = options.md_text.split("\n");

  return select_extent(options).map((extent) =>
    Object.assign(extent, {
      value: lines
        .slice(extent.start_line, extent.end_line)
        .map((line) => strip_prefix(line, extent.indent, extent.quote))
        .join("\n"),
    }),
  );
}

/**
 * Replaces the contents of the region owning `start_line` with
 * `new_text`, returning the minimal set of LSP edits.
 *
 * Nothing outside the region is touched: the fences, the `$$` delimiters and
 * any `$$tag` on them, the bullet and its text, the heading line and the
 * callout marker all survive a write. The code kind goes through
 * `markdownCodeBlockSetEdits` because a body containing a run of backticks
 * needs the fence to grow first. Errors as `markdownRegionGet` does, and for
 * the math kind on a body that would break out of its delimiters.
 */
function markdownRegionSetEdits(
  options: SetRegionOptions,
): Result<TextEdit[], string> {
  const lines = options.md_text.split("\n");

  return select_extent(options).andThen((extent) => {
    if (extent.kind === "code") {
      return markdownCodeBlockSetEdits({
        md_text: options.md_text,
        start_line: options.start_line,
        look_up_for_block: false,
        new_text: options.new_text,
      });
    }

    // A fence can be grown until the body no longer closes it, and the code
    // path does exactly that, but `$$` has no length a client would recognise
    // beyond two: a wider one parses here and renders nowhere. Refuse instead,
    // which costs nothing, since a line of `$$` is not something LaTeX has any
    // use for inside display math.
    if (extent.kind === "math" && MATH_FENCE_PATTERN.test(options.new_text)) {
      return err(
        'A math block cannot hold a line starting with "$$": it would close the block',
      );
    }

    const new_body = pad_lines(options.new_text, extent.indent, extent.quote);
    // The region starts past the end of the file when its owner is the last
    // line and that line has no newline after it, so one has to be added before
    // the contents can start on their own line.
    const at_eof = extent.start_line > lines.length - 1;

    return ok([
      {
        range: line_range(lines, extent.start_line, extent.end_line),
        newText: at_eof && new_body !== "" ? `\n${new_body}` : new_body,
      },
    ]);
  });
}

/**
 * `markdownRegionSetEdits` applied, returning the whole rewritten document.
 * Prefer the edits where you can: they say what changed.
 */
function markdownRegionSet(options: SetRegionOptions): Result<string, string> {
  return markdownRegionSetEdits(options).map((edits) =>
    apply_text_edits(options.md_text, edits),
  );
}

export { markdownRegionGet, markdownRegionSet, markdownRegionSetEdits };
export type { RegionOptions, SetRegionOptions };
export type { Region, RegionKind } from "./markdown-region-extents.js";
