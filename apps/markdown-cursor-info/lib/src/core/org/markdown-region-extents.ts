// Where each kind of editable region lives in a document.
//
// Split from ./markdown-region.ts, which picks between these and does the
// reading and rewriting. Everything here answers one question: which lines does
// the region owning a given line cover, and what prefixes do they carry?

import type {
  Blockquote,
  FootnoteDefinition,
  Root,
  RootContentMap,
} from "mdast";
import type { Result } from "neverthrow";

import { err, ok } from "neverthrow";

import type { WithPosition } from "./markdown-heading.js";

import { isCalloutBlockquote } from "./markdown-admonition.js";
import { indent_of, is_blank } from "./markdown-edits.js";
import { hasPosition, MDAST_FEATURES } from "./markdown-heading.js";
import { marker_at, select_list_item } from "./markdown-list.js";
import { markdownToMdast } from "./parse.js";

type RegionKind =
  | "code"
  | "list"
  | "heading"
  | "admonition"
  | "math"
  | "footnote";

/**
 * A `$$ ... $$` block, taken off mdast's own content map.
 *
 * Named through the map rather than imported: the node comes from a parser
 * extension, so the interface lives in whichever package augments `mdast`, and
 * the obvious name for it collides with the global `Math` this module uses.
 */
type MathBlock = RootContentMap["math"];

/**
 * The indent a footnote body gets when the definition is empty and there is
 * nothing written to read one off. Four spaces, which every parser reads.
 * ./markdown-footnote.ts writes the same, for the same reason.
 */
const FOOTNOTE_BODY_INDENT = 4;

/** A located region. Line numbers are 0-indexed, as the LSP counts them. */
interface Region {
  kind: RegionKind;
  /** The text between `start_line` and `end_line`, dedented and unquoted */
  value: string;
  /** How far the region is indented, in characters. Re-applied on write. */
  indent: number;
  /** How many `>` markers prefix the lines after the indent; nonzero only for admonitions */
  quote: number;
  /**
   * The language the region is written in, for a client picking a filetype: a
   * fenced block's info string, `"latex"` for a math block, undefined otherwise.
   */
  lang: string | undefined;
  /** First line of the region, and one past the last. Equal when it is empty. */
  start_line: number;
  end_line: number;
  /**
   * The line identifying the region's owner, for a later write: the opening
   * fence, the item's bullet, or the heading. A client holds this across an
   * edit session, so it names the owner rather than the region itself, whose
   * extent the edit changes.
   */
  anchor_line: number;
}

/** The geometry of a region, before its text is cut out. */
type Extent = Omit<Region, "value">;

/** What an mdast node looks like to a walk that knows nothing about its type. */
interface Candidate {
  type?: string;
  children?: unknown[];
}

/** How deeply quoted a node is, and the column of the outermost `>`. */
interface Quoted {
  depth: number;
  column: number;
}

/** A node found by `collect_quoted`, with the quoting that applies to it. */
interface Found<Wanted> extends Quoted {
  node: Wanted;
}

/** Whether `value` is an object a walk can look inside. */
function isCandidate(value: unknown): value is Candidate {
  return typeof value === "object" && value !== null;
}

/** Whether `candidate` is a blockquote. */
function isBlockquote(candidate: Candidate): candidate is Blockquote {
  return candidate.type === "blockquote";
}

/** Whether `candidate` is a display math block. */
function isMathBlock(candidate: Candidate): candidate is MathBlock {
  return candidate.type === "math";
}

/** The error for a line number the 1-indexed AST cannot have. */
const LINE_BELOW_ONE =
  "Line number must be >= 1, note the first line is 1, not 0 as the AST uses a 1-index";

/**
 * The parsed document of `md_text`, after checking `start_line` is one the
 * 1-indexed AST can have.
 */
function parse_root(md_text: string, start_line: number): Result<Root, string> {
  if (start_line < 1) {
    return err(LINE_BELOW_ONE);
  }

  const ast = markdownToMdast(md_text, { features: MDAST_FEATURES });
  if (ast.type !== "root") {
    return err(
      `Expected the parsed document to be a root node, got "${String(ast.type)}"`,
    );
  }
  return ok(ast);
}

/**
 * Every node `pick` accepts, outermost first, so the last is the innermost.
 *
 * Hand-rolled rather than `unist-util-visit` because the ancestors are the
 * point: the nesting depth is how many `>` markers prefix the lines however
 * they were written, and the indent is the outermost blockquote's column.
 * `pick` is told the quoting around a node and the quoting inside it, which
 * differ only for a blockquote.
 */
function collect_quoted<Wanted>(
  ast: Root,
  pick: (
    candidate: Candidate,
    around: Quoted,
    inside: Quoted,
  ) => Found<Wanted> | undefined,
): Found<Wanted>[] {
  const found: Found<Wanted>[] = [];
  const walk = (current: unknown, around: Quoted): void => {
    if (!isCandidate(current)) {
      return;
    }

    let inside = around;
    if (isBlockquote(current)) {
      if (!hasPosition(current)) {
        return;
      }
      inside = {
        depth: around.depth + 1,
        column:
          around.depth === 0 ? current.position.start.column : around.column,
      };
    }

    const hit = pick(current, around, inside);
    if (hit !== undefined) {
      found.push(hit);
    }
    for (const child of current.children ?? []) {
      walk(child, inside);
    }
  };
  walk(ast, { depth: 0, column: 1 });
  return found;
}

/** Whether `line` (1-indexed) falls within a node's own lines. */
function contains_line(
  node: { position: { start: { line: number }; end: { line: number } } },
  line: number,
): boolean {
  return node.position.start.line <= line && line <= node.position.end.line;
}

/**
 * The children of the list item owning `start_line`: everything below the
 * item's own first block, which is the paragraph carrying the bullet's text.
 * An item with nothing under it yields an empty region just past its last line,
 * so writing to it inserts children rather than failing.
 */
function list_extent(
  md_text: string,
  start_line: number,
): Result<Extent, string> {
  const lines = md_text.split("\n");

  return select_list_item(md_text, start_line).andThen(({ item }) => {
    const marker = marker_at(lines, item);
    if (marker === undefined) {
      return err(`No list marker found on line ${item.position.start.line}`);
    }

    // `-` on a line of its own owns children and no text, so a first child that
    // is already a list is not the item's own content.
    const [first_child] = item.children;
    const own =
      first_child !== undefined &&
      first_child.type !== "list" &&
      hasPosition(first_child)
        ? first_child
        : undefined;

    // A 1-indexed inclusive end line is the 0-indexed line after it, so both of
    // these convert and shift in one step.
    const first =
      own === undefined ? item.position.start.line : own.position.end.line;

    return ok({
      kind: "list" as const,
      start_line: first,
      end_line: Math.max(first, item.position.end.line),
      indent: item.position.start.column - 1 + marker.width,
      quote: 0,
      lang: undefined,
      anchor_line: item.position.start.line - 1,
    });
  });
}

/**
 * The body of the admonition owning `start_line`: the quoted lines below the
 * callout marker, to the end of the blockquote.
 *
 * No parser reports the `[!NOTE]` marker as a node, so all of the geometry
 * comes off the blockquote itself. The marker line stays out for the same
 * reason a heading line does, and it is one line by definition, which is why
 * the body starts at the blockquote's own start line rather than at its first
 * child.
 */
function admonition_extent(
  md_text: string,
  start_line: number,
): Result<Extent, string> {
  const root = parse_root(md_text, start_line);
  if (root.isErr()) {
    return err(root.error);
  }

  const found = collect_quoted<WithPosition<Blockquote>>(
    root.value,
    (candidate, _around, inside) =>
      isBlockquote(candidate) &&
      hasPosition(candidate) &&
      contains_line(candidate, start_line) &&
      isCalloutBlockquote(candidate)
        ? { node: candidate, ...inside }
        : undefined,
  );

  const target = found.at(-1);
  if (target === undefined) {
    return err(`Line ${start_line} is not in an admonition`);
  }

  const start_line_0 = target.node.position.start.line;

  return ok({
    kind: "admonition" as const,
    start_line: start_line_0,
    end_line: Math.max(start_line_0, target.node.position.end.line),
    indent: target.column - 1,
    quote: target.depth,
    lang: undefined,
    anchor_line: target.node.position.start.line - 1,
  });
}

/**
 * The body of the display math block owning `start_line`: the lines between the
 * `$$` fences.
 *
 * Walked by hand rather than with `unist-util-visit` for the reason
 * `admonition_extent` is: a `math` node inside a blockquote reports a column
 * past the `> ` markers, and the region's prefix is a count of markers rather
 * than a column, which only the ancestors can say.
 *
 * The extent comes off `node.value`, not `position.end`, for the reason
 * `describe_block` in ./markdown-code-block.ts gives: an unclosed `$$` at the
 * end of a file reports an end line that moves with the trailing newline,
 * whereas the value is always exactly the body. Only `inlineMath` is left out,
 * `$x$` being part of a line rather than a run of them.
 */
function math_extent(
  md_text: string,
  start_line: number,
): Result<Extent, string> {
  const root = parse_root(md_text, start_line);
  if (root.isErr()) {
    return err(root.error);
  }

  const found = collect_quoted<WithPosition<MathBlock>>(
    root.value,
    (candidate, around) =>
      isMathBlock(candidate) &&
      hasPosition(candidate) &&
      contains_line(candidate, start_line)
        ? {
            node: candidate,
            depth: around.depth,
            column:
              around.depth === 0
                ? candidate.position.start.column
                : around.column,
          }
        : undefined,
  );

  const target = found.at(-1);
  if (target === undefined) {
    return err(`Line ${start_line} is not in a math block`);
  }

  const open_line = target.node.position.start.line - 1;
  const start_line_0 = open_line + 1;
  const { value } = target.node;

  return ok({
    kind: "math" as const,
    start_line: start_line_0,
    end_line: start_line_0 + (value === "" ? 0 : value.split("\n").length),
    indent: target.column - 1,
    quote: target.depth,
    lang: "latex",
    anchor_line: open_line,
  });
}

/**
 * The body of the footnote definition owning `start_line`: the indented lines
 * below its `[^key]:` label.
 *
 * The label line stays out for the same reason a heading line does - it is what
 * the region hangs off, and rewriting it would let the region rename its own
 * anchor, orphaning every reference to it. That is also why this module is
 * happy to edit a definition at all: ./markdown-footnote.ts writes the label on
 * a line of its own, so the body is a run of whole lines at one indent, which
 * is the only shape `strip_prefix` can undo. A definition written the compact
 * way - `[^key]: content` - yields an empty region just past its label, and
 * writing to it moves the content down onto its own lines, which is the same
 * document said the way this server says it.
 *
 * Only definitions at the top level: one nested in a blockquote would need the
 * `>` counting `admonition_extent` does by hand, for a document nobody writes.
 */
function footnote_extent(
  md_text: string,
  start_line: number,
): Result<Extent, string> {
  const lines = md_text.split("\n");
  const root = parse_root(md_text, start_line);
  if (root.isErr()) {
    return err(root.error);
  }

  const target = root.value.children.find(
    (child): child is WithPosition<FootnoteDefinition> =>
      child.type === "footnoteDefinition" &&
      hasPosition(child) &&
      child.position.start.line <= start_line &&
      start_line <= child.position.end.line,
  );
  if (target === undefined) {
    return err(`Line ${start_line} is not in a footnote definition`);
  }

  const label_line = target.position.start.line - 1;
  const start_line_0 = label_line + 1;
  const end_line = Math.max(start_line_0, target.position.end.line);

  // Read off the document rather than assumed: a definition already in the file
  // may be indented two spaces or with a tab, and a write that re-indented it to
  // four would be an edit the author did not ask for. Only the default, for a
  // body that has no lines to read it from, is this module's own choice.
  const body = lines
    .slice(start_line_0, end_line)
    .find((line) => !is_blank(line));
  const indent = body === undefined ? FOOTNOTE_BODY_INDENT : indent_of(body);

  return ok({
    kind: "footnote" as const,
    start_line: start_line_0,
    end_line,
    indent,
    quote: 0,
    lang: undefined,
    anchor_line: label_line,
  });
}

export { admonition_extent, footnote_extent, list_extent, math_extent };
export type { Extent, Region, RegionKind };
