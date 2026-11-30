// Reading and rewriting the body of a fenced code block.
//
// The end goal is org-babel-style behaviour: run a source block, write the
// result back. This is the primitive underneath that - given a line and some
// text, replace the body of the code block that owns the line.
//
// As in ./markdown-heading.ts there are two output modes. The `*Edits` variant
// returns the minimal LSP edits so untouched regions keep their exact bytes,
// and the whole-document variant is built by applying those same edits rather
// than by re-serializing the AST. Re-serializing would renormalize the entire
// file, and the serializer here only knows the gfm extension (see the comment
// at `markdownHeadingShift`), so a document using math or directives would
// throw. Applying edits has neither problem.

import type { Code } from "mdast";
import type { Result } from "neverthrow";

import { err, ok } from "neverthrow";
import { visit } from "unist-util-visit";

import type { WithPosition } from "./markdown-heading.js";
import type { TextEdit } from "./text-edit.js";

import { apply_text_edits, line_start } from "./markdown-edits.js";
import { hasPosition, MDAST_FEATURES } from "./markdown-heading.js";
import { markdownToMdast } from "./parse.js";

interface CodeBlockOptions {
  /** The markdown text to act on */
  md_text: string;
  /** Line to act on. 1-indexed, matching mdast positions - the first line is 1, not 0 */
  start_line: number;
  /**
   * When true, act on the nearest code block at or above `start_line`.
   * When false, `start_line` must fall within a code block.
   */
  look_up_for_block?: boolean;
}

interface SetCodeBlockOptions extends CodeBlockOptions {
  /**
   * The body to put inside the block, without fences and without the block's
   * own indentation. A single trailing newline is optional and ignored, so
   * "a\nb" and "a\nb\n" mean the same thing.
   */
  new_text: string;
}

/**
 * A located fenced code block.
 *
 * Every line number here is 0-indexed, the LSP convention, because everything
 * downstream of this type is an edit. mdast's 1-indexed lines stop at the
 * boundary of `describe_block`.
 */
interface CodeBlock {
  /** The info string's language, or undefined for a bare fence */
  lang: string | undefined;
  /** Whatever followed the language on the info string, or undefined */
  meta: string | undefined;
  /** The body, dedented by `indent`, with no fences */
  value: string;
  /** How far the block is indented, in characters. Non-zero inside a list item. */
  indent: number;
  fence_char: "`" | "~";
  fence_length: number;
  /** The opening fence */
  open_line: number;
  /** The closing fence, absent when the block runs to the end of the file unterminated */
  close_line: number | undefined;
  /** First body line, and one past the last. Equal when the body is empty. */
  body_start_line: number;
  body_end_line: number;
}

/** An opening fence, after any indentation. Also matches a closing one. */
const FENCE_PATTERN = /^[ \t]*(?<fence>`{3,}|~{3,})/u;

/** The last block that starts at or above `line`; Array.findLast is not in the TS lib here. */
function last_block_at_or_above(
  blocks: readonly WithPosition<Code>[],
  line: number,
): WithPosition<Code> | undefined {
  for (let index = blocks.length - 1; index >= 0; index -= 1) {
    const block = blocks[index];
    if (block !== undefined && block.position.start.line <= line) {
      return block;
    }
  }
  return undefined;
}

/**
 * Picks the code block a call should act on.
 *
 * `visit` is a pre-order walk and code blocks are block-level, so the nodes
 * come out sorted by line and need no explicit sort.
 */
function select_code_block({
  md_text,
  start_line,
  look_up_for_block = false,
}: CodeBlockOptions): Result<WithPosition<Code>, string> {
  if (start_line < 1) {
    return err(
      "Line number must be >= 1, note the first line is 1, not 0 as the AST uses a 1-index",
    );
  }

  const ast = markdownToMdast(md_text, { features: MDAST_FEATURES });
  if (ast.type !== "root") {
    return err(
      `Expected the parsed document to be a root node, got "${String(ast.type)}"`,
    );
  }

  const blocks: WithPosition<Code>[] = [];
  visit(ast, "code", (node) => {
    if (hasPosition(node)) {
      blocks.push(node);
    }
  });

  const target = look_up_for_block
    ? last_block_at_or_above(blocks, start_line)
    : blocks.find(
        (b) =>
          b.position.start.line <= start_line &&
          start_line <= b.position.end.line,
      );

  if (target === undefined) {
    return err(
      look_up_for_block
        ? `No code block found at or above line ${start_line}`
        : `Line ${start_line} is not in a code block`,
    );
  }

  return ok(target);
}

/**
 * Turns a positioned mdast node into the concrete line geometry an edit needs.
 *
 * The body extent is derived from `node.value`, not from `position.end`. An
 * unclosed fence at the end of a file reports an end line that shifts depending
 * on whether the file has a trailing newline, whereas the value is always
 * exactly the body. `position.end` is therefore only consulted for selection.
 */
function describe_block(
  node: WithPosition<Code>,
  lines: string[],
): Result<CodeBlock, string> {
  const open_line = node.position.start.line - 1;
  const indent = node.position.start.column - 1;

  const fence = FENCE_PATTERN.exec(lines[open_line] ?? "")?.groups?.["fence"];
  if (fence === undefined) {
    // An indented (four-space) code block has no fence to write between, and
    // its extent against the surrounding paragraphs is ambiguous. Refuse rather
    // than mangle it, the same way `markdownHeadingShiftEdits` refuses setext.
    return err(
      `Line ${node.position.start.line} is an indented code block; convert it to a fenced block (\`\`\`) first`,
    );
  }

  const fence_char = fence.startsWith("~") ? "~" : "`";
  const body_start_line = open_line + 1;
  const body_end_line =
    body_start_line + (node.value === "" ? 0 : node.value.split("\n").length);

  // A closing fence has to be at least as long as the opening one and carry
  // nothing but whitespace. Anything else means the block ran to end of file.
  const closer = lines[body_end_line];
  const close_pattern = new RegExp(
    `^[ \\t]*[${fence_char}]{${fence.length},}[ \\t]*\r?$`,
    "u",
  );
  const close_line =
    closer !== undefined && close_pattern.test(closer)
      ? body_end_line
      : undefined;

  return ok({
    lang: node.lang ?? undefined,
    meta: node.meta ?? undefined,
    value: node.value,
    indent,
    fence_char,
    fence_length: fence.length,
    open_line,
    close_line,
    body_start_line,
    body_end_line,
  });
}

/**
 * How long the fence has to be for `new_text` to survive inside it.
 *
 * A line of the body that begins a run of the fence character at least as long
 * as the fence would close the block early, so the fence grows to one character
 * past the longest such run. `orgmark.nvim`'s `codeblocks.lua` does the same on
 * the Lua side.
 */
function required_fence_length(
  new_text: string,
  fence_char: "`" | "~",
  current: number,
): number {
  const run = new RegExp(`^[ \\t]*(?<run>[${fence_char}]+)`, "u");
  let longest = 0;
  for (const line of new_text.split("\n")) {
    const found = run.exec(line)?.groups?.["run"];
    if (found !== undefined) {
      longest = Math.max(longest, found.length);
    }
  }
  return Math.max(current, longest + 1);
}

/** The edit that lengthens the fence on `line` by `extra` characters. */
function grow_fence_edit({
  lines,
  line,
  fence_char,
  extra,
}: {
  lines: string[];
  line: number;
  fence_char: "`" | "~";
  extra: number;
}): TextEdit {
  const text = lines[line] ?? "";
  const run = FENCE_PATTERN.exec(text)?.groups?.["fence"] ?? "";
  const character = text.indexOf(run) + run.length;
  return {
    range: { start: { line, character }, end: { line, character } },
    newText: fence_char.repeat(extra),
  };
}

/** The located code block owning `start_line`, for callers that only want to read it. */
function markdownCodeBlockGet(
  options: CodeBlockOptions,
): Result<CodeBlock, string> {
  return select_code_block(options).andThen((node) =>
    describe_block(node, options.md_text.split("\n")),
  );
}

/**
 * Replaces the body of the code block owning `start_line`, returning the
 * minimal set of LSP edits.
 *
 * The fences themselves are only touched when the new body would otherwise
 * break out of them; the info string is never touched, so the language and any
 * metadata survive.
 */
function markdownCodeBlockSetEdits(
  options: SetCodeBlockOptions,
): Result<TextEdit[], string> {
  const lines = options.md_text.split("\n");

  return markdownCodeBlockGet(options).map((block) => {
    // One trailing newline is the natural way to write "these lines", and its
    // absence is the natural way to write "this text". Treat them alike.
    const body = options.new_text.endsWith("\n")
      ? options.new_text.slice(0, -1)
      : options.new_text;

    const edits: TextEdit[] = [];

    const needed = required_fence_length(
      body,
      block.fence_char,
      block.fence_length,
    );
    const extra = needed - block.fence_length;
    if (extra > 0) {
      edits.push(
        grow_fence_edit({
          lines,
          line: block.open_line,
          fence_char: block.fence_char,
          extra,
        }),
      );
    }

    // The body region includes the newline ending each of its lines, so the
    // replacement supplies its own. An empty region gives a zero-width range
    // just before the closing fence, which inserts; an empty body gives an
    // empty replacement, which deletes.
    const pad = " ".repeat(block.indent);
    const at_eof = block.body_start_line > lines.length - 1;
    const new_body =
      body === ""
        ? ""
        : body
            .split("\n")
            .map((line) => (line === "" ? "\n" : `${pad}${line}\n`))
            .join("");

    edits.push({
      range: {
        start: line_start(lines, block.body_start_line),
        end: line_start(lines, block.body_end_line),
      },
      // The block ends the file with no newline after its fence, so one has to
      // be added before the body can start on its own line.
      newText: at_eof && new_body !== "" ? `\n${new_body}` : new_body,
    });

    if (extra > 0 && block.close_line !== undefined) {
      edits.push(
        grow_fence_edit({
          lines,
          line: block.close_line,
          fence_char: block.fence_char,
          extra,
        }),
      );
    }

    return edits;
  });
}

/**
 * Replaces the body of the code block owning `start_line`, returning the whole
 * rewritten document.
 *
 * Equivalent to applying `markdownCodeBlockSetEdits`, which is exactly how it
 * is implemented. Prefer the edits where you can: they say what changed.
 */
function markdownCodeBlockSet(
  options: SetCodeBlockOptions,
): Result<string, string> {
  return markdownCodeBlockSetEdits(options).map((edits) =>
    apply_text_edits(options.md_text, edits),
  );
}

export {
  markdownCodeBlockGet,
  markdownCodeBlockSet,
  markdownCodeBlockSetEdits,
};
export type { CodeBlock, CodeBlockOptions, SetCodeBlockOptions };
