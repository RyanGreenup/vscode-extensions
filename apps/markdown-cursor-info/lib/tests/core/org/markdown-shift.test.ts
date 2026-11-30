import { describe, expect, it, vi } from "vitest";

import type { TextEdit } from "../../../src/core/org/text-edit.js";

import { apply_text_edits } from "../../../src/core/org/markdown-edits.js";
import {
  markdownDemoteEdits,
  markdownPromoteEdits,
  markdownShiftEditsFor,
  resolveNodeKind,
} from "../../../src/core/org/markdown-shift.js";

vi.setConfig({ testTimeout: 5000 });

const document = `# Title

Some prose under the title.

- alpha
- beta

## Section

More prose.
`;

/** The document with a shift applied, so a case reads as before and after. */
function shifted(md_text: string, edits: TextEdit[]): string {
  return apply_text_edits(md_text, edits);
}

describe("choosing what a shift acts on", () => {
  it("picks the list item when the cursor is in a list", () => {
    expect(resolveNodeKind(document, 6)).toBe("list");
  });

  it("picks the heading when the cursor is on prose below one", () => {
    expect(resolveNodeKind(document, 3)).toBe("heading");
  });

  it("picks the heading when the cursor is on the heading itself", () => {
    expect(resolveNodeKind(document, 8)).toBe("heading");
  });

  it("picks nothing when there is no heading above and no list around", () => {
    expect(resolveNodeKind("Just prose.\n", 1)).toBeUndefined();
  });

  it("picks the list even when the list sits under a heading", () => {
    // Both readings are available on line 6. The innermost wins, because that
    // is what the cursor is actually pointing at.
    expect(resolveNodeKind(document, 5)).toBe("list");
  });
});

describe("shifting whatever is under the cursor", () => {
  it("demotes a list item from inside the list", () => {
    const result = markdownDemoteEdits({ md_text: document, start_line: 6 });

    // Use _unsafe API in tests
    // https://github.com/supermacro/neverthrow/issues/211#issuecomment-1554742774
    expect(shifted(document, result._unsafeUnwrap())).toBe(`# Title

Some prose under the title.

- alpha
  - beta

## Section

More prose.
`);
  });

  it("demotes the enclosing heading from prose", () => {
    const result = markdownDemoteEdits({ md_text: document, start_line: 3 });

    expect(shifted(document, result._unsafeUnwrap())).toBe(`## Title

Some prose under the title.

- alpha
- beta

## Section

More prose.
`);
  });

  it("carries the subtree when asked, from prose", () => {
    const result = markdownDemoteEdits({
      md_text: document,
      start_line: 3,
      include_subchildren: true,
    });

    expect(shifted(document, result._unsafeUnwrap())).toBe(`## Title

Some prose under the title.

- alpha
- beta

### Section

More prose.
`);
  });

  it("refuses when there is nothing above or around the cursor", () => {
    const result = markdownDemoteEdits({
      md_text: "Just prose.\n",
      start_line: 1,
    });

    expect(result.isErr()).toBe(true);
  });

  it("passes a heading refusal through unchanged", () => {
    const result = markdownPromoteEdits({ md_text: document, start_line: 3 });

    expect(result._unsafeUnwrapErr()).toContain("already level 1");
  });

  it("passes a list refusal through unchanged", () => {
    const result = markdownPromoteEdits({ md_text: document, start_line: 5 });

    expect(result._unsafeUnwrapErr()).toContain(
      "already at the outermost level",
    );
  });
});

describe("shifting one node kind explicitly", () => {
  it("demotes the heading above a list when the list is not asked for", () => {
    const result = markdownShiftEditsFor(
      "heading",
      { md_text: document, start_line: 6 },
      "demote",
    );

    expect(shifted(document, result._unsafeUnwrap())).toBe(`## Title

Some prose under the title.

- alpha
- beta

## Section

More prose.
`);
  });

  it("refuses a list command on a line with no list", () => {
    const result = markdownShiftEditsFor(
      "list",
      { md_text: document, start_line: 3 },
      "demote",
    );

    expect(result._unsafeUnwrapErr()).toContain("is not in a list item");
  });

  it("refuses a heading command with no heading above", () => {
    const result = markdownShiftEditsFor(
      "heading",
      { md_text: "- alpha\n- beta\n", start_line: 2 },
      "demote",
    );

    expect(result._unsafeUnwrapErr()).toContain("No heading found");
  });

  it("routes auto to the same place the bare helpers do", () => {
    const auto = markdownShiftEditsFor(
      "auto",
      { md_text: document, start_line: 6 },
      "demote",
    );
    const bare = markdownDemoteEdits({ md_text: document, start_line: 6 });

    expect(auto._unsafeUnwrap()).toStrictEqual(bare._unsafeUnwrap());
  });
});
