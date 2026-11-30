import { describe, expect, it, vi } from "vitest";

import type { ExecutionResult } from "../../../src/core/org/code-execution.js";

import {
  meta_string,
  parse_meta,
} from "../../../src/core/org/markdown-code-block-meta.js";
import {
  collect_ids,
  ensure_block_id,
  find_output_block,
  formatter_for,
  output_edits,
  OUTPUT_FORMATTERS,
} from "../../../src/core/org/markdown-code-block-output.js";
import { markdownCodeBlockGet } from "../../../src/core/org/markdown-code-block.js";
import { apply_text_edits } from "../../../src/core/org/markdown-edits.js";

vi.setConfig({ testTimeout: 5000 });

// Use the _unsafe API in tests
// https://github.com/supermacro/neverthrow/issues/211#issuecomment-1554742774

const ran = (over: Partial<ExecutionResult> = {}): ExecutionResult => ({
  stdout: "",
  stderr: "",
  exit_code: 0,
  timed_out: false,
  ...over,
});

/**
 * The whole operation, as the server performs it: id first, then the outputs
 * computed against the document the id edit produces, then both applied as one
 * batch. Asserting on the result of this is asserting on what the buffer ends
 * up saying, which is the only thing the user sees.
 */
function execute_block(
  md_text: string,
  cursor_line: number,
  run: { result: ExecutionResult; mode: string },
): { id: string; error: string | undefined; text: string } {
  const { result, mode } = run;
  const lines = md_text.split("\n");
  const block = markdownCodeBlockGet({
    md_text,
    start_line: cursor_line,
  })._unsafeUnwrap();

  const { id, edits: id_edits } = ensure_block_id(
    lines,
    block,
    collect_ids(md_text),
  );
  const with_id = apply_text_edits(md_text, id_edits);
  const relocated = markdownCodeBlockGet({
    md_text: with_id,
    start_line: cursor_line,
  })._unsafeUnwrap();

  const specs = formatter_for(mode)(result);
  const out = output_edits({ md_text: with_id, source: relocated, id, specs });
  if (out.isErr()) {
    return { id, error: out.error, text: md_text };
  }

  return {
    id,
    error: undefined,
    text: apply_text_edits(md_text, [...id_edits, ...out.value]),
  };
}

const run_block = (
  md_text: string,
  cursor_line: number,
  result: ExecutionResult,
): { id: string; error: string | undefined; text: string } =>
  execute_block(md_text, cursor_line, { result, mode: "stdout" });

const plain = `# Title

\`\`\`python
print("hi")
\`\`\`

Some prose.
`;

describe("giving a block an id", () => {
  it("writes one onto a fence that has none", () => {
    const lines = plain.split("\n");
    const block = markdownCodeBlockGet({
      md_text: plain,
      start_line: 4,
    })._unsafeUnwrap();
    const { id, edits } = ensure_block_id(lines, block, collect_ids(plain));

    expect(id).toBe("python-1");
    expect(apply_text_edits(plain, edits)).toBe(`# Title

\`\`\`python id=python-1
print("hi")
\`\`\`

Some prose.
`);
  });

  it("reuses the id the author already wrote, changing nothing", () => {
    const doc = "```js id=greet\nconsole.log(1);\n```\n";
    const block = markdownCodeBlockGet({
      md_text: doc,
      start_line: 2,
    })._unsafeUnwrap();
    const { id, edits } = ensure_block_id(
      doc.split("\n"),
      block,
      collect_ids(doc),
    );

    expect(id).toBe("greet");
    expect(edits).toStrictEqual([]);
  });

  it("counts past an id already used elsewhere in the document", () => {
    const doc = "```python id=python-1\nx = 1\n```\n\n```python\ny = 2\n```\n";
    const block = markdownCodeBlockGet({
      md_text: doc,
      start_line: 6,
    })._unsafeUnwrap();
    const { id } = ensure_block_id(doc.split("\n"), block, collect_ids(doc));

    expect(id).toBe("python-2");
  });

  it("falls back to `code` for a fence with no language", () => {
    const doc = "```\nsomething\n```\n";
    const block = markdownCodeBlockGet({
      md_text: doc,
      start_line: 2,
    })._unsafeUnwrap();
    const { id } = ensure_block_id(doc.split("\n"), block, collect_ids(doc));

    expect(id).toBe("code-1");
  });

  it("keeps the metadata already on the fence", () => {
    const doc = "```python title=demo\nx = 1\n```\n";
    const block = markdownCodeBlockGet({
      md_text: doc,
      start_line: 2,
    })._unsafeUnwrap();
    const { edits } = ensure_block_id(doc.split("\n"), block, collect_ids(doc));

    expect(apply_text_edits(doc, edits)).toBe(
      "```python title=demo id=python-1\nx = 1\n```\n",
    );
  });

  it("puts the id before the carriage return in a CRLF document", () => {
    const doc = "```python\r\nx = 1\r\n```\r\n";
    const block = markdownCodeBlockGet({
      md_text: doc,
      start_line: 2,
    })._unsafeUnwrap();
    const { edits } = ensure_block_id(doc.split("\n"), block, collect_ids(doc));

    expect(apply_text_edits(doc, edits)).toBe(
      "```python id=python-1\r\nx = 1\r\n```\r\n",
    );
  });
});

describe("writing the output back", () => {
  it("adds an id and an output block on the first run", () => {
    const { text } = run_block(plain, 4, ran({ stdout: "hi\n" }));

    expect(text).toBe(`# Title

\`\`\`python id=python-1
print("hi")
\`\`\`

\`\`\`text output-of=python-1
hi
\`\`\`

Some prose.
`);
  });

  it("replaces the same block on a second run rather than adding another", () => {
    const once = run_block(plain, 4, ran({ stdout: "hi\n" })).text;
    const twice = run_block(once, 4, ran({ stdout: "bye\n" })).text;

    expect(twice).toBe(once.replace("\nhi\n", "\nbye\n"));
    // The structural claim the text above only implies.
    const outputs = twice.split("output-of=python-1").length - 1;
    expect(outputs).toBe(1);
  });

  it("finds its block again after the author has moved it", () => {
    const doc = `\`\`\`text output-of=greet
stale
\`\`\`

prose in between

\`\`\`python id=greet
print("fresh")
\`\`\`
`;
    const { text } = run_block(doc, 8, ran({ stdout: "fresh\n" }));

    expect(text.startsWith("```text output-of=greet\nfresh\n```")).toBe(true);
    expect(text).not.toContain("stale");
  });

  it("keeps the indent of a block nested in a list item", () => {
    const doc = `- a step

  \`\`\`python
  print("hi")
  \`\`\`
`;
    const { text } = run_block(doc, 4, ran({ stdout: "hi\n" }));

    expect(text).toBe(`- a step

  \`\`\`python id=python-1
  print("hi")
  \`\`\`

  \`\`\`text output-of=python-1
  hi
  \`\`\`
`);
    // Still one list item, with the output block inside it rather than after.
    const block = markdownCodeBlockGet({
      md_text: text,
      start_line: 7,
    })._unsafeUnwrap();
    expect(block.indent).toBe(2);
  });

  it("appends when the source block ends a file with no trailing newline", () => {
    const doc = '```python\nprint("hi")\n```';
    const { text } = run_block(doc, 2, ran({ stdout: "hi\n" }));

    expect(text).toBe(
      '```python id=python-1\nprint("hi")\n```\n\n```text output-of=python-1\nhi\n```',
    );
  });

  it("grows the fence when the output would otherwise close it", () => {
    const { text } = run_block(plain, 4, ran({ stdout: "```\nnested\n```\n" }));
    const block = markdownCodeBlockGet({
      md_text: text,
      start_line: 7,
    })._unsafeUnwrap();

    expect(block.fence_length).toBe(4);
    expect(block.value).toBe("```\nnested\n```");
  });

  it("writes an empty block when the program printed nothing", () => {
    const { text } = run_block(plain, 4, ran());
    const block = markdownCodeBlockGet({
      md_text: text,
      start_line: 7,
    })._unsafeUnwrap();

    expect(block.value).toBe("");
    expect(meta_string(parse_meta(block.meta), "output-of")).toBe("python-1");
  });

  it("refuses a source block that is never closed", () => {
    const { error } = run_block(
      '```python\nprint("hi")\n',
      2,
      ran({ stdout: "hi\n" }),
    );
    expect(error).toContain("never closed");
  });
});

describe("choosing what to write", () => {
  const failure = ran({
    stdout: "partial\n",
    stderr: "Traceback: boom\n",
    exit_code: 1,
  });

  it("writes stdout alone when the run succeeded", () => {
    expect(formatter_for("stdout")(ran({ stdout: "hi\n" }))).toStrictEqual([
      { lang: "text", attrs: {}, text: "hi" },
    ]);
  });

  it("writes the traceback and exit code when it failed", () => {
    const { text } = run_block(plain, 4, failure);

    expect(text).toContain(
      "```text output-of=python-1\n[exit 1]\nTraceback: boom\npartial\n```",
    );
  });

  it("says so when the run timed out", () => {
    // oxlint-disable-next-line unicorn/no-null -- ExecutionResult.exit_code is number | null
    const killed = ran({ timed_out: true, exit_code: null });
    const specs = formatter_for("stdout")(killed);
    expect(specs[0]?.text).toContain("[timed out]");
  });

  it("writes both streams under `combined`, even on success", () => {
    const specs = formatter_for("combined")(
      ran({ stdout: "out\n", stderr: "warn\n" }),
    );
    expect(specs).toStrictEqual([
      { lang: "text", attrs: {}, text: "out\nwarn" },
    ]);
  });

  // The reason `OutputFormatter` returns a list: a mode wanting two blocks is a
  // table entry, and the edit machinery needs no changes to serve it.
  it("writes two linked blocks under `separate`", () => {
    const { text } = execute_block(plain, 4, {
      result: failure,
      mode: "separate",
    });

    expect(text).toBe(`# Title

\`\`\`python id=python-1
print("hi")
\`\`\`

\`\`\`text output-of=python-1 stream=stdout
partial
\`\`\`

\`\`\`text output-of=python-1 stream=stderr
Traceback: boom
[exit 1]
\`\`\`

Some prose.
`);
  });

  it("updates each stream's own block on a re-run", () => {
    const once = execute_block(plain, 4, {
      result: failure,
      mode: "separate",
    }).text;
    const twice = execute_block(once, 4, {
      result: ran({ stdout: "fixed\n" }),
      mode: "separate",
    }).text;

    expect(twice).toContain("output-of=python-1 stream=stdout\nfixed\n");
    // The stderr block is emptied rather than left saying something stale.
    expect(twice).toContain("output-of=python-1 stream=stderr\n```");
    expect(twice).not.toContain("Traceback");
  });

  it("falls back to the default for a mode that does not exist", () => {
    expect(formatter_for("nonsense")).toBe(OUTPUT_FORMATTERS["stdout"]);
    // oxlint-disable-next-line unicorn/no-useless-undefined -- the parameter is required, undefined is the case under test
    expect(formatter_for(undefined)).toBe(OUTPUT_FORMATTERS["stdout"]);
  });
});

describe("finding a result block", () => {
  const doc = `\`\`\`python id=a
x
\`\`\`

\`\`\`text output-of=a stream=stdout
one
\`\`\`

\`\`\`text output-of=a stream=stderr
two
\`\`\`
`;

  it("distinguishes two blocks that differ only by an attribute", () => {
    expect(find_output_block(doc, "a", { stream: "stdout" })?.value).toBe(
      "one",
    );
    expect(find_output_block(doc, "a", { stream: "stderr" })?.value).toBe(
      "two",
    );
  });

  it("has nothing for an id no block claims", () => {
    expect(find_output_block(doc, "b")).toBeUndefined();
  });

  it("collects every id in the document", () => {
    expect(collect_ids(doc)).toStrictEqual(new Set(["a"]));
  });
});
