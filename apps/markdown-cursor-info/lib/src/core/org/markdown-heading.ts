import type { Heading, Root } from "mdast";

import { directiveToMarkdown } from "mdast-util-directive";
import { frontmatterToMarkdown } from "mdast-util-frontmatter";
import { gfmToMarkdown } from "mdast-util-gfm";
import { mathToMarkdown } from "mdast-util-math";
import { toMarkdown } from "mdast-util-to-markdown";
import { err, ok, Result } from "neverthrow";
import { visit } from "unist-util-visit";

import type { Position } from "./parse.js";
import type { TextEdit } from "./text-edit.js";

import { markdownToMdast } from "./parse.js";

const MIN_HEADING_DEPTH = 1;
const MAX_HEADING_DEPTH = 6;

/**
 * How far to shift a heading's depth, in levels.
 *
 * Demoting makes a heading deeper (more `#`, a larger `depth`); promoting makes
 * it shallower. The names follow the org-mode sense, which is the opposite of
 * the arithmetic, hence the explicit mapping rather than a bare number.
 */
type ShiftDirection = "promote" | "demote";

// oxlint-disable-next-line no-magic-numbers -- the literal list of valid mdast heading depths
const HEADING_DEPTHS = [1, 2, 3, 4, 5, 6] as const;

const DEPTH_DELTA: Record<ShiftDirection, 1 | -1> = {
  demote: 1,
  promote: -1,
};

/** Parser features. Keep in sync with the serializer extensions in `demote_to_text`. */
const MDAST_FEATURES = {
  frontmatter: true,
  gfm: true,
  math: true,
  directive: true,
  headingAttributes: true,
  smartPunctuation: true,
  subscript: true,
  superscript: true,
  wikilinks: true,
} as const;

/** A node whose `position` is known to be present, so `.position` needs no guard */
type WithPosition<T extends { position?: Position | undefined }> = T & {
  position: NonNullable<T["position"]>;
};

/**
 * Narrows a node to one carrying position data.
 *
 * A plain `if (node.position)` check only narrows the property access, not the
 * node itself, so the node stays unassignable to `WithPosition<T>`. A type
 * predicate propagates the narrowing to the entire object.
 */
function hasPosition<T extends { position?: Position | undefined }>(
  node: T,
): node is WithPosition<T> {
  return node.position !== undefined;
}

interface ShiftOptions {
  /** The markdown text to act on */
  md_text: string;
  /** Line to act on. 1-indexed, matching mdast positions — the first line is 1, not 0 */
  start_line: number;
  /**
   * When true, act on the nearest heading at or above `start_line`.
   * When false, `start_line` must fall within a heading.
   */
  look_up_for_heading?: boolean;
  /** Also shift every heading nested beneath the target */
  include_subchildren?: boolean;
}

/** Index of the last heading starting at or above `line`, or -1 (no `findLastIndex` in the TS lib). */
function last_index_at_or_above(
  heads: readonly WithPosition<Heading>[],
  line: number,
): number {
  for (let index = heads.length - 1; index >= 0; index -= 1) {
    const head = heads[index];
    if (head !== undefined && head.position.start.line <= line) {
      return index;
    }
  }
  return -1;
}

/**
 * Resolves the run of headings a shift should apply to: the heading the cursor
 * resolves to, plus (optionally) everything nested beneath it.
 */
function select_section({
  md_text,
  start_line,
  look_up_for_heading = false,
  include_subchildren = false,
}: ShiftOptions): Result<
  { ast: Root; section: WithPosition<Heading>[] },
  string
> {
  if (start_line < 1) {
    return err(
      "Line number must be >= 1, note the first line is 1, not 0 as the AST uses a 1-index",
    );
  }

  const ast = markdownToMdast(md_text, { features: MDAST_FEATURES });

  /**
   * All headings with a position, in document order.
   * `visit` is a pre-order walk and headings are block-level, so this is
   * already sorted by line, no need to explicitly sort
   */
  const heads: WithPosition<Heading>[] = [];
  visit(ast, "heading", (node) => {
    if (hasPosition(node)) {
      heads.push(node);
    }
  });

  const target_index = look_up_for_heading
    ? last_index_at_or_above(heads, start_line)
    : heads.findIndex(
        (h) =>
          h.position.start.line <= start_line &&
          start_line <= h.position.end.line,
      );

  // `heads[-1]` is undefined, so this covers the not-found case too.
  const target = heads[target_index];
  if (target === undefined) {
    return err(
      look_up_for_heading
        ? `No heading found at or above line ${start_line}`
        : `Line ${start_line} is not on a heading`,
    );
  }

  /**
   * The subtree ends at the next heading of equal or shallower depth, or at the
   * end of the document if there isn't one.
   */
  let end_index = target_index + 1;
  if (include_subchildren) {
    const offset = heads
      .slice(end_index)
      .findIndex((h) => h.depth <= target.depth);
    end_index = offset === -1 ? heads.length : end_index + offset;
  }

  return ok({ ast, section: heads.slice(target_index, end_index) });
}

/**
 * Rejects a shift that would push any heading in the section past the 1..6 range
 * markdown allows.
 *
 * The whole section is checked up front so a shift is all-or-nothing: a partial
 * application would silently flatten the section's nesting.
 */
function check_depth_bounds(
  section: WithPosition<Heading>[],
  direction: ShiftDirection,
): Result<true, string> {
  const limit = direction === "demote" ? MAX_HEADING_DEPTH : MIN_HEADING_DEPTH;
  const blocked = section.find((h) =>
    direction === "demote" ? h.depth >= limit : h.depth <= limit,
  );

  if (blocked !== undefined) {
    return err(
      `Cannot ${direction}: heading on line ${blocked.position.start.line} is already level ${limit}`,
    );
  }

  return ok(true);
}

/**
 * Every enabled parser feature that emits its own node type needs a matching
 * extension here, or to-markdown throws "Cannot handle unknown node".
 *
 * There is no extension for the remaining features - wikilinks, heading
 * attributes, sub/superscript - because satteri lowers them to ordinary mdast
 * nodes at parse time. They round-trip as whatever they were lowered to, which
 * is why `markdownHeadingShiftEdits` and not this is the path the language
 * server uses.
 */
const TO_MARKDOWN_EXTENSIONS = [
  gfmToMarkdown(),
  frontmatterToMarkdown(["yaml", "toml"]),
  mathToMarkdown(),
  directiveToMarkdown(),
];

/** `toMarkdown`, with the throw for an unserializable node turned into an error. */
const serialize = Result.fromThrowable(
  (ast: Root) => toMarkdown(ast, { extensions: TO_MARKDOWN_EXTENSIONS }),
  (thrown) => `Cannot serialize the document: ${String(thrown)}`,
);

/**
 * Shifts a heading (and optionally its subtree) by one level in `direction`,
 * returning the full rewritten document.
 *
 * Note this round-trips the entire file through the serializer, so unrelated
 * formatting gets normalized: `+` bullets become `-`, `_em_` becomes `*em*`,
 * and `[[Wikilink]]` comes back escaped. Prefer `markdownHeadingShiftEdits`,
 * which is what the language server uses; this exists for the CLI demo below.
 */
function markdownHeadingShift(
  options: ShiftOptions,
  direction: ShiftDirection,
): Result<string, string> {
  return select_section(options)
    .andThen(({ ast, section }) =>
      check_depth_bounds(section, direction).map(() => {
        const delta = DEPTH_DELTA[direction];
        for (const h of section) {
          // `depth` is typed `1 | 2 | 3 | 4 | 5 | 6`, which `+` would widen to `number`.
          // The bounds check above proves the result is still in range.
          h.depth = HEADING_DEPTHS[h.depth - 1 + delta] ?? h.depth;
        }

        return ast;
      }),
    )
    .andThen(serialize);
}

/** Shifts a heading one level deeper. See `markdownHeadingShift`. */
function markdownHeadingDemote(options: ShiftOptions): Result<string, string> {
  return markdownHeadingShift(options, "demote");
}

/** Shifts a heading one level shallower. See `markdownHeadingShift`. */
function markdownHeadingPromote(options: ShiftOptions): Result<string, string> {
  return markdownHeadingShift(options, "promote");
}

/**
 * Shifts a heading (and optionally its subtree) by one level, returning the
 * minimal set of LSP edits rather than a rewritten document.
 *
 * Each edit touches only the `#` marker, so untouched regions keep their exact
 * formatting and the diff stays small.
 *
 * Setext headings (underlined with `===` / `---`) have no marker to add to or
 * take from, so they are rejected rather than silently mangled: editing the
 * first line there would leave the underline behind as a thematic break.
 */
function markdownHeadingShiftEdits(
  options: ShiftOptions,
  direction: ShiftDirection,
): Result<TextEdit[], string> {
  return select_section(options).andThen(({ section }) => {
    const setext = section.find(
      (h) => h.position.start.line !== h.position.end.line,
    );
    if (setext !== undefined) {
      return err(
        `Cannot ${direction} the setext heading on line ${setext.position.start.line}; convert it to ATX (\`#\`) first`,
      );
    }

    return check_depth_bounds(section, direction).map(() =>
      // mdast positions are 1-indexed; LSP positions are 0-indexed.
      section.map((h) => {
        const line = h.position.start.line - 1;
        const character = h.position.start.column - 1;

        // Demote inserts a `#` at the marker's start; promote deletes the one
        // already there, which is the same range widened by a single character.
        const end_character =
          direction === "demote" ? character : character + 1;

        return {
          range: {
            start: { line, character },
            end: { line, character: end_character },
          },
          newText: direction === "demote" ? "#" : "",
        };
      }),
    );
  });
}

/** Produces the edits to shift a heading one level deeper. See `markdownHeadingShiftEdits`. */
function markdownHeadingDemoteEdits(
  options: ShiftOptions,
): Result<TextEdit[], string> {
  return markdownHeadingShiftEdits(options, "demote");
}

/** Produces the edits to shift a heading one level shallower. See `markdownHeadingShiftEdits`. */
function markdownHeadingPromoteEdits(
  options: ShiftOptions,
): Result<TextEdit[], string> {
  return markdownHeadingShiftEdits(options, "promote");
}

export type { ShiftDirection, ShiftOptions, WithPosition };
export {
  hasPosition,
  markdownHeadingDemote,
  markdownHeadingDemoteEdits,
  markdownHeadingPromote,
  markdownHeadingPromoteEdits,
  markdownHeadingShift,
  markdownHeadingShiftEdits,
  MDAST_FEATURES,
  select_section,
};
