// Running the fenced block under the cursor, org-babel style: the output goes
// into a block that names its source with `output-of=`.

import type { Result } from "neverthrow";

import type {
  ExecutionResult,
  Interpreter,
} from "../core/org/code-execution.js";
import type { CodeBlock } from "../core/org/markdown-code-block.js";
import type { TextEdit } from "../core/org/text-edit.js";
import type { OrgDocument, OrgHost, OrgSettings } from "./org-host.js";

import { interpreterFor } from "../core/org/code-execution.js";
import {
  meta_string,
  parse_meta,
} from "../core/org/markdown-code-block-meta.js";
import {
  collect_ids,
  ensure_block_id,
  formatter_for,
  output_edits,
} from "../core/org/markdown-code-block-output.js";
import { markdownCodeBlockGet } from "../core/org/markdown-code-block.js";
import { apply_text_edits } from "../core/org/markdown-edits.js";
import { applyEdits, markdownDocument, valueOrWarn } from "./org-context.js";

/** Runs source code; executeCode in production, a fake in tests. */
type CodeRunner = (request: {
  code: string;
  interpreters: Record<string, Interpreter>;
  lang: string;
  timeout_ms: number;
}) => Promise<Result<ExecutionResult, string>>;

/**
 * The fenced block on a line, without looking up to the block above.
 *
 * @param text - The document.
 * @param line - The 0-based line.
 * @returns The block, or why there is none.
 */
const blockAt = (text: string, line: number): Result<CodeBlock, string> =>
  markdownCodeBlockGet({
    look_up_for_block: false,
    md_text: text,
    start_line: line + 1,
  });

/** Why a block cannot be run, or undefined when it can. */
const unrunnable = (
  lang: string,
  interpreters: Readonly<Record<string, Interpreter>>,
): string | undefined => {
  if (interpreterFor(lang, { ...interpreters }) !== undefined) {
    return undefined;
  }
  return lang === ""
    ? "This code block has no language on its fence, so there is nothing to run it with"
    : `No interpreter for "${lang}"`;
};

/**
 * The edits that write a run's output: the source block's id if it had none,
 * then the output block, found against the text as it reads with the id in.
 */
const outputEditsFor = (
  document: Readonly<OrgDocument>,
  block: Readonly<CodeBlock>,
  run: Readonly<{ result: ExecutionResult; settings: OrgSettings }>,
): Result<TextEdit[], string> => {
  const { text } = document;
  const { edits: idEdits, id } = ensure_block_id(
    text.split("\n"),
    { ...block },
    collect_ids(text),
  );
  const mode =
    meta_string(parse_meta(block.meta), "results") ?? run.settings.outputMode;
  const withId = apply_text_edits(text, idEdits);
  return blockAt(withId, document.cursor.line)
    .andThen((source) =>
      output_edits({
        id,
        md_text: withId,
        source,
        specs: formatter_for(mode)(run.result),
      }),
    )
    .map((edits) => {
      // The id goes in first; it only lengthens the fence line, so the output
      // edits are in the same coordinates.
      edits.unshift(...idEdits);
      return edits;
    });
};

/**
 * Run the block on the cursor's line and write back what it printed. Nothing
 * happens off a block: running the block above because the cursor drifted
 * past it is not worth doing.
 *
 * @param host - The editor.
 * @param run - What runs the code.
 * @param document - The document, already known to be markdown.
 * @returns Whether the document changed.
 */
const runBlock = async (
  host: Readonly<OrgHost>,
  run: CodeRunner,
  document: Readonly<OrgDocument>,
): Promise<boolean> => {
  const found = blockAt(document.text, document.cursor.line);
  if (found.isErr()) {
    return false;
  }
  const block = found.value;
  const lang = block.lang ?? "";
  const settings = host.settings();
  const refusal = unrunnable(lang, settings.interpreters);
  if (refusal !== undefined) {
    host.warn(refusal);
    return false;
  }
  const result = valueOrWarn(
    host,
    await run({
      code: block.value,
      interpreters: { ...settings.interpreters },
      lang,
      timeout_ms: settings.executeTimeoutMs,
    }),
  );
  const edits =
    result === undefined
      ? undefined
      : valueOrWarn(
          host,
          outputEditsFor(document, block, { result, settings }),
        );
  return edits !== undefined && (await applyEdits(host, document.id, edits));
};

/**
 * Run the code block under the cursor.
 *
 * @param host - The editor.
 * @param run - What runs the code.
 * @returns Whether the document changed.
 */
const executeCodeBlock = async (
  host: Readonly<OrgHost>,
  run: CodeRunner,
): Promise<boolean> => {
  const document = markdownDocument(host);
  return document !== undefined && (await runBlock(host, run, document));
};

export { blockAt, executeCodeBlock, runBlock };
export type { CodeRunner };
