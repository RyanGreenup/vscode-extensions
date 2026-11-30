// Linking a source block to the block holding what it printed.
//
// The convention is org-babel's, spelled the way a fence can spell it: the
// source carries `id=<name>` and its result carries `output-of=<name>`.
//
//     ```python id=greet
//     print("Hello, world!")
//     ```
//
//     ```text output-of=greet
//     Hello, world!
//     ```
//
// An id rather than adjacency, so a re-run finds the same block to overwrite
// even after the author has moved it, written prose between the two, or added
// a second block underneath. A source block without an id gets one written into
// its info string on first run, because a link needs two ends.
//
// Everything here is pure. ./code-execution.ts produces the `ExecutionResult`
// and ./markdown-org-mode-lsp.ts sends the edits; this file only decides what
// the document should say.

import type { Code } from "mdast";
import type { Result } from "neverthrow";

import { err, ok } from "neverthrow";
import { visit } from "unist-util-visit";

import type { ExecutionResult } from "./code-execution.js";
import type { CodeBlock } from "./markdown-code-block.js";
import type { WithPosition } from "./markdown-heading.js";
import type { TextEdit } from "./text-edit.js";

import {
  format_info_string,
  meta_string,
  parse_meta,
} from "./markdown-code-block-meta.js";
import {
  markdownCodeBlockGet,
  markdownCodeBlockSetEdits,
} from "./markdown-code-block.js";
import { hasPosition, MDAST_FEATURES } from "./markdown-heading.js";
import { markdownToMdast } from "./parse.js";

/** The info-string key naming a source block */
const ID_KEY = "id";
/** The info-string key on a result, naming the source block it belongs to */
const OUTPUT_OF_KEY = "output-of";

/**
 * One fenced block to write back.
 *
 * `attrs` are info-string entries beyond `output-of=<id>`, and they are part of
 * the block's identity: `output_edits` matches an existing block by the id
 * *and* these, which is what lets one run own more than one output block
 * without them overwriting each other.
 */
interface OutputBlockSpec {
  lang: string;
  attrs: Record<string, string>;
  text: string;
}

/**
 * Turns a finished run into the blocks that should appear under the source.
 *
 * Returning a list rather than a string is the whole extension point. Wanting
 * stdout and stderr in two separate blocks, or a third block for timing, is a
 * new entry in `OUTPUT_FORMATTERS` and nothing else: `output_edits` already
 * creates, finds and replaces one block per spec.
 */
type OutputFormatter = (result: ExecutionResult) => OutputBlockSpec[];

/** Whether the run is one whose stderr the reader needs to see. */
function failed(result: ExecutionResult): boolean {
  return result.timed_out || result.exit_code !== 0;
}

/** A one-line account of how the process ended, for the failure cases. */
function status_line(result: ExecutionResult): string {
  if (result.timed_out) {
    return "[timed out]";
  }
  if (result.exit_code === null) {
    return "[killed]";
  }
  return `[exit ${String(result.exit_code)}]`;
}

/** One trailing newline is how a stream ends, not part of what it said. */
function trim_trailing_newline(text: string): string {
  return text.endsWith("\n") ? text.slice(0, -1) : text;
}

/** The non-empty pieces, in order, one blank line apart. */
function join_sections(sections: string[]): string {
  return sections
    .map((section) => trim_trailing_newline(section))
    .filter((section) => section.trim() !== "")
    .join("\n");
}

const text_block = (
  text: string,
  attrs: Record<string, string> = {},
): OutputBlockSpec => ({
  lang: "text",
  attrs,
  text: trim_trailing_newline(text),
});

/**
 * The ways a result can be written back, by name.
 *
 * `stdout` is the default and the one that matches what people expect from a
 * notebook: the block holds what the program printed, and nothing else, until
 * something goes wrong - at which point hiding the traceback would be the
 * unhelpful choice, so it takes the block over.
 */
const stdout_formatter: OutputFormatter = (result) =>
  failed(result)
    ? [
        text_block(
          join_sections([status_line(result), result.stderr, result.stdout]),
        ),
      ]
    : [text_block(result.stdout)];

const OUTPUT_FORMATTERS: Record<string, OutputFormatter> = {
  stdout: stdout_formatter,

  combined: (result) => [
    text_block(
      join_sections([
        result.stdout,
        result.stderr,
        failed(result) ? status_line(result) : "",
      ]),
    ),
  ],

  // Both blocks are always emitted, empty ones included. A run that used to
  // print to stderr and no longer does must leave an empty stderr block behind
  // rather than a stale one.
  separate: (result) => [
    text_block(result.stdout, { stream: "stdout" }),
    text_block(
      join_sections([result.stderr, failed(result) ? status_line(result) : ""]),
      { stream: "stderr" },
    ),
  ],
};

const DEFAULT_OUTPUT_MODE = "stdout";

/** The formatter called `name`, or the default when the name is unknown. */
function formatter_for(name: string | undefined): OutputFormatter {
  return OUTPUT_FORMATTERS[name ?? ""] ?? stdout_formatter;
}

/** Every code block in the document that carries a position. */
function code_blocks(md_text: string): WithPosition<Code>[] {
  const ast = markdownToMdast(md_text, { features: MDAST_FEATURES });
  const blocks: WithPosition<Code>[] = [];
  if (ast.type !== "root") {
    return blocks;
  }
  visit(ast, "code", (node) => {
    if (hasPosition(node)) {
      blocks.push(node);
    }
  });
  return blocks;
}

/** Every `id=` in the document, so a generated one cannot collide with an existing block. */
function collect_ids(md_text: string): Set<string> {
  const taken = new Set<string>();
  for (const node of code_blocks(md_text)) {
    const id = meta_string(parse_meta(node.meta), ID_KEY);
    if (id !== undefined) {
      taken.add(id);
    }
  }
  return taken;
}

/** A language tag reduced to something that reads well in an info string. */
function id_stem(lang: string | undefined): string {
  const stem = (lang ?? "code")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replaceAll(/^-|-$/gu, "");
  return stem === "" ? "code" : stem;
}

/**
 * The id of `block`, writing one into its info string when it has none.
 *
 * Ids count up from the language tag rather than being random, so the same
 * document always produces the same names and a test can assert on them.
 */
function ensure_block_id(
  lines: string[],
  block: CodeBlock,
  taken: Set<string>,
): { id: string; edits: TextEdit[] } {
  const existing = meta_string(parse_meta(block.meta), ID_KEY);
  if (existing !== undefined) {
    return { id: existing, edits: [] };
  }

  const stem = id_stem(block.lang);
  let counter = 1;
  while (taken.has(`${stem}-${String(counter)}`)) {
    counter += 1;
  }
  const id = `${stem}-${String(counter)}`;

  // Appended to the end of the opening fence, keeping whatever the author
  // already wrote there. A CRLF document keeps its carriage return, so the
  // insertion goes before it rather than after.
  const text = lines[block.open_line] ?? "";
  const character = text.endsWith("\r") ? text.length - 1 : text.length;

  return {
    id,
    edits: [
      {
        range: {
          start: { line: block.open_line, character },
          end: { line: block.open_line, character },
        },
        newText: ` ${ID_KEY}=${id}`,
      },
    ],
  };
}

/** Whether `node` is the result block for `id` carrying exactly `attrs`. */
function matches_output(
  node: Code,
  id: string,
  attrs: Record<string, string>,
): boolean {
  const meta = parse_meta(node.meta);
  if (meta_string(meta, OUTPUT_OF_KEY) !== id) {
    return false;
  }
  return Object.entries(attrs).every(
    ([key, value]) => meta_string(meta, key) === value,
  );
}

/** The existing result block for `id` and `attrs`, if the document already has one. */
function find_output_block(
  md_text: string,
  id: string,
  attrs: Record<string, string> = {},
): CodeBlock | undefined {
  for (const node of code_blocks(md_text)) {
    if (matches_output(node, id, attrs)) {
      // Re-located through the public reader so the returned geometry is the same
      // one every other caller here works with, rather than a second derivation.
      const found = markdownCodeBlockGet({
        md_text,
        start_line: node.position.start.line,
        look_up_for_block: false,
      });
      if (found.isOk()) {
        return found.value;
      }
    }
  }
  return undefined;
}

const MIN_FENCE_LENGTH = 3;

/** A fence long enough that nothing in `body` can close it early. */
function fence_for(body: string): string {
  let longest = 0;
  for (const line of body.split("\n")) {
    const run = /^[ \t]*(?<run>`+)/u.exec(line)?.groups?.["run"];
    if (run !== undefined) {
      longest = Math.max(longest, run.length);
    }
  }
  return "`".repeat(Math.max(MIN_FENCE_LENGTH, longest + 1));
}

/** A whole fenced block, indented to sit where the source block sits. */
function render_block(
  spec: OutputBlockSpec,
  id: string,
  indent: number,
): string {
  const info = format_info_string(spec.lang, [
    [OUTPUT_OF_KEY, id],
    ...Object.entries(spec.attrs),
  ]);
  const body = trim_trailing_newline(spec.text);
  const fence = fence_for(body);
  const pad = " ".repeat(indent);

  const rendered = [`${pad}${fence}${info}`];
  if (body !== "") {
    // A blank line inside the body stays truly blank rather than becoming the
    // indent's worth of trailing spaces.
    for (const line of body.split("\n")) {
      rendered.push(line === "" ? "" : `${pad}${line}`);
    }
  }
  rendered.push(`${pad}${fence}`);
  return rendered.join("\n");
}

interface OutputEditsOptions {
  md_text: string;
  /** The block that was run. Its `close_line` is where new results are inserted after. */
  source: CodeBlock;
  /** The source block's id, already present in `md_text` */
  id: string;
  specs: OutputBlockSpec[];
}

/** The edit that inserts `body` as new blocks starting on `line`. */
function insertion_edit(lines: string[], line: number, body: string): TextEdit {
  if (line <= lines.length - 1) {
    // A blank line before, and one newline after, so the line that used to be
    // here starts on its own line again.
    return {
      range: { start: { line, character: 0 }, end: { line, character: 0 } },
      newText: `\n${body}\n`,
    };
  }
  // The closing fence is the last line and the file does not end in a
  // newline, so the insertion has to supply the break itself.
  const last = lines.length - 1;
  const character = (lines[last] ?? "").length;
  return {
    range: {
      start: { line: last, character },
      end: { line: last, character },
    },
    newText: `\n\n${body}`,
  };
}

/** Splits `specs` into body replacements for existing blocks and rendered new blocks. */
function plan_specs(
  options: OutputEditsOptions,
): Result<{ edits: TextEdit[]; to_insert: string[] }, string> {
  const { md_text, source, id, specs } = options;
  const edits: TextEdit[] = [];
  const to_insert: string[] = [];

  for (const spec of specs) {
    const existing = find_output_block(md_text, id, spec.attrs);
    if (existing === undefined) {
      to_insert.push(render_block(spec, id, source.indent));
    } else {
      const replaced = markdownCodeBlockSetEdits({
        md_text,
        start_line: existing.open_line + 1,
        look_up_for_block: false,
        new_text: spec.text,
      });
      if (replaced.isErr()) {
        return err(replaced.error);
      }
      edits.push(...replaced.value);
    }
  }
  return ok({ edits, to_insert });
}

/**
 * The edits that make the document say `specs`.
 *
 * A result block that already exists has its body replaced through
 * `markdownCodeBlockSetEdits`, so its fences and info string survive untouched.
 * Ones that do not exist are rendered whole and inserted together, in a single
 * edit, immediately after the source block - two insertions at one position
 * would otherwise depend on the order the client happened to apply them in.
 */
function output_edits(options: OutputEditsOptions): Result<TextEdit[], string> {
  const { md_text, source, specs } = options;
  if (specs.length === 0) {
    return ok([]);
  }

  if (source.close_line === undefined) {
    // Anything written after an unterminated fence lands inside it, and the new
    // block's own fence would be read as the missing closer. Refuse rather than
    // produce a document that means something else.
    return err(
      `The code block starting on line ${String(source.open_line + 1)} is never closed; add a closing fence first`,
    );
  }

  const planned = plan_specs(options);
  if (planned.isErr()) {
    return err(planned.error);
  }
  const { edits, to_insert } = planned.value;

  if (to_insert.length > 0) {
    edits.push(
      insertion_edit(
        md_text.split("\n"),
        source.close_line + 1,
        to_insert.join("\n\n"),
      ),
    );
  }

  return ok(edits);
}

export {
  collect_ids,
  DEFAULT_OUTPUT_MODE,
  ensure_block_id,
  find_output_block,
  formatter_for,
  ID_KEY,
  OUTPUT_FORMATTERS,
  OUTPUT_OF_KEY,
  output_edits,
};
export type { OutputBlockSpec, OutputEditsOptions, OutputFormatter };
