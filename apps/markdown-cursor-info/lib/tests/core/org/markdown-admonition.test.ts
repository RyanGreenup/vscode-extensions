import type { Blockquote } from "mdast";

import { describe, expect, it, vi } from "vitest";

import {
  isAdmonitionType,
  isCalloutBlockquote,
  markdownAdmonitionInsert,
  markdownAdmonitionInsertEdits,
} from "../../../src/core/org/markdown-admonition.js";
import { MDAST_FEATURES } from "../../../src/core/org/markdown-heading.js";
import { markdownToMdast } from "../../../src/core/org/parse.js";

vi.setConfig({ testTimeout: 5000 });

// Use the _unsafe API in tests
// https://github.com/supermacro/neverthrow/issues/211#issuecomment-1554742774

const doc = `# Title

Some prose.

- item one
  more of it
- item two

Tail.
`;

/** Whether `node` is an mdast node of some type, so it can be read as one. */
function isNode(
  node: unknown,
): node is { type?: string; children?: unknown[] } {
  return typeof node === "object" && node !== null;
}

/** Whether `node` is a blockquote. */
function isBlockquote(node: { type?: string }): node is Blockquote {
  return node.type === "blockquote";
}

/** The innermost blockquote of `md_text`, for the recognition cases below. */
function blockquote(md_text: string): Blockquote {
  const found: Blockquote[] = [];
  const walk = (node: unknown): void => {
    if (!isNode(node)) {
      return;
    }
    if (isBlockquote(node)) {
      found.push(node);
    }
    for (const child of node.children ?? []) {
      walk(child);
    }
  };
  walk(markdownToMdast(md_text, { features: MDAST_FEATURES }));

  const target = found.at(-1);
  if (target === undefined) {
    throw new Error(`no blockquote in ${JSON.stringify(md_text)}`);
  }
  return target;
}

describe("recognising a callout", () => {
  it("accepts the marker whatever its case, fold state or title", () => {
    expect(isCalloutBlockquote(blockquote("> [!NOTE]\n"))).toBe(true);
    expect(isCalloutBlockquote(blockquote("> [!warning]-\n"))).toBe(true);
    expect(isCalloutBlockquote(blockquote("  > [!TIP] With a title\n"))).toBe(
      true,
    );
  });

  it("sees through however the quote markers were written", () => {
    // The parser has already stripped them, so these are one case, not three.
    expect(isCalloutBlockquote(blockquote("> > [!IMPORTANT]\n"))).toBe(true);
    expect(isCalloutBlockquote(blockquote(">> [!IMPORTANT]\n"))).toBe(true);
    expect(isCalloutBlockquote(blockquote(">   > [!IMPORTANT]\n"))).toBe(true);
  });

  it("rejects a quotation and a marker that only looks like one", () => {
    expect(isCalloutBlockquote(blockquote("> just a quote\n"))).toBe(false);
    expect(isCalloutBlockquote(blockquote("> [!weird]stuff\n"))).toBe(false);
    // The marker has to open the quote, not appear somewhere in it.
    expect(isCalloutBlockquote(blockquote("> prose\n> [!NOTE]\n"))).toBe(false);
  });

  it("accepts any name a callout marker could hold", () => {
    expect(isAdmonitionType("WARNING")).toBe(true);
    // Obsidian's, and anything else a renderer has been taught.
    expect(isAdmonitionType("QUESTION")).toBe(true);
  });

  it("rejects a name that would not survive being written into the marker", () => {
    expect(isAdmonitionType("NOTE]\n> smuggled")).toBe(false);
    expect(isAdmonitionType("")).toBe(false);
    expect(isAdmonitionType(42)).toBe(false);
  });
});

describe("inserting an admonition at the cursor", () => {
  it("writes an empty callout above the line the cursor is on", () => {
    const out = markdownAdmonitionInsert({
      md_text: doc,
      start_line: 3,
      type: "NOTE",
    })._unsafeUnwrap();

    // Spelled out rather than written as a template literal, because the body
    // line ends in a space: the cursor lands on it, and `>hello` is not what
    // the next keystroke should produce.
    expect(out).toBe(
      "# Title\n\n> [!NOTE]\n> \n\nSome prose.\n\n- item one\n  more of it\n- item two\n\nTail.\n",
    );
  });

  it("puts the cursor after the marker on the body line", () => {
    const insertion = markdownAdmonitionInsertEdits({
      md_text: doc,
      start_line: 3,
      type: "TIP",
    })._unsafeUnwrap();

    expect(insertion).toMatchObject({ line: 3, character: 2 });
  });

  it("adds no separator where the document already has blank lines", () => {
    const out = markdownAdmonitionInsert({
      md_text: "Prose.\n\n\nMore.\n",
      start_line: 3,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toBe("Prose.\n\n> [!NOTE]\n> \n\nMore.\n");
  });

  it("separates the callout from the paragraph above it", () => {
    const out = markdownAdmonitionInsert({
      md_text: "Prose.\nMore.\n",
      start_line: 2,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toBe("Prose.\n\n> [!NOTE]\n> \n\nMore.\n");
  });

  it("starts a callout on its own line at the end of a file with no newline", () => {
    const insertion = markdownAdmonitionInsertEdits({
      md_text: "Prose.",
      start_line: 2,
      type: "NOTE",
    })._unsafeUnwrap();
    const out = markdownAdmonitionInsert({
      md_text: "Prose.",
      start_line: 2,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toBe("Prose.\n\n> [!NOTE]\n> ");
    expect(insertion.line).toBe(3);
  });

  it("refuses a line below the first", () => {
    const result = markdownAdmonitionInsertEdits({
      md_text: doc,
      start_line: 0,
      type: "NOTE",
    });
    expect(result._unsafeUnwrapErr()).toMatch(/must be >= 1/u);
  });
});

describe("inserting an admonition into a list item", () => {
  it("writes it as a child, at the item's content column", () => {
    const out = markdownAdmonitionInsert({
      md_text: doc,
      start_line: 5,
      type: "WARNING",
    })._unsafeUnwrap();

    expect(out).toContain(
      "- item one\n  more of it\n  > [!WARNING]\n  > \n- item two",
    );
  });

  it("adds no blank line, which would make the list loose", () => {
    const out = markdownAdmonitionInsert({
      md_text: doc,
      start_line: 5,
      type: "WARNING",
    })._unsafeUnwrap();

    expect(out).not.toContain("\n\n  > [!WARNING]");
    expect(out).not.toContain("  > \n\n- item two");
  });

  it("takes the innermost item's column when they nest", () => {
    const out = markdownAdmonitionInsert({
      md_text: "- outer\n  - inner\n- next\n",
      start_line: 2,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toBe("- outer\n  - inner\n    > [!NOTE]\n    > \n- next\n");
  });

  it("measures a task item's column from its marker, not its checkbox", () => {
    const out = markdownAdmonitionInsert({
      md_text: "- [ ] a task\n",
      start_line: 1,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toBe("- [ ] a task\n  > [!NOTE]\n  > \n");
  });
});

describe("wrapping a selection in an admonition", () => {
  it("quotes every selected line under a marker", () => {
    const out = markdownAdmonitionInsert({
      md_text: doc,
      start_line: 3,
      end_line: 3,
      type: "IMPORTANT",
    })._unsafeUnwrap();

    expect(out).toContain("\n> [!IMPORTANT]\n> Some prose.\n");
  });

  it("quotes a blank line rather than letting the quote end there", () => {
    const out = markdownAdmonitionInsert({
      md_text: "one\n\ntwo\n",
      start_line: 1,
      end_line: 3,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toBe("> [!NOTE]\n> one\n>\n> two\n");
  });

  it("keeps the selection's relative indentation", () => {
    const out = markdownAdmonitionInsert({
      md_text: "  outer\n    inner\n",
      start_line: 1,
      end_line: 2,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toBe("  > [!NOTE]\n  > outer\n  >   inner\n");
  });

  it("leaves a hard line break alone", () => {
    const out = markdownAdmonitionInsert({
      md_text: "one  \ntwo\n",
      start_line: 1,
      end_line: 2,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toBe("> [!NOTE]\n> one  \n> two\n");
  });

  it("wraps a selection ending at a file with no trailing newline", () => {
    const out = markdownAdmonitionInsert({
      md_text: "one\ntwo",
      start_line: 1,
      end_line: 2,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toBe("> [!NOTE]\n> one\n> two");
  });

  it("wraps rather than nesting when the cursor is in a list item", () => {
    const out = markdownAdmonitionInsert({
      md_text: doc,
      start_line: 5,
      end_line: 6,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(out).toContain(
      "> [!NOTE]\n> - item one\n>   more of it\n- item two",
    );
  });

  it("puts the cursor on the first wrapped line", () => {
    const insertion = markdownAdmonitionInsertEdits({
      md_text: doc,
      start_line: 3,
      end_line: 3,
      type: "NOTE",
    })._unsafeUnwrap();

    expect(insertion).toMatchObject({
      line: 3,
      character: "> Some prose.".length,
    });
  });
});
