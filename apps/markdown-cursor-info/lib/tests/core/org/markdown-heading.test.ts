import { describe, expect, it, vi } from "vitest";

import {
  markdownHeadingDemote,
  markdownHeadingDemoteEdits,
  markdownHeadingPromote,
  markdownHeadingPromoteEdits,
} from "../../../src/core/org/markdown-heading.js";

vi.setConfig({ testTimeout: 5000 });

const start = `# 1.1

## 1.2 CURSOR

### 1.3

# 2.1

## 2.2a

## 2.2b

### 2.3
`;

const demoted = `# 1.1

### 1.2 CURSOR

#### 1.3

# 2.1

## 2.2a

## 2.2b

### 2.3
`;

const promoted = `# 1.1

# 1.2 CURSOR

## 1.3

# 2.1

## 2.2a

## 2.2b

### 2.3
`;

describe("demotes headings", () => {
  it("demotes nested children", () => {
    const result = markdownHeadingDemote({
      start_line: 3,
      md_text: start,
      include_subchildren: true,
      look_up_for_heading: false,
    });

    // Use _unsafe API in tests
    // https://github.com/supermacro/neverthrow/issues/211#issuecomment-1554742774
    expect(result._unsafeUnwrap()).toBe(demoted);
  });

  it("refuses to demote past level 6", () => {
    const result = markdownHeadingDemote({
      start_line: 1,
      md_text: "###### deep\n",
      look_up_for_heading: false,
    });

    expect(result._unsafeUnwrapErr()).toContain("already level 6");
  });
});

describe("promotes headings", () => {
  it("promotes nested children", () => {
    const result = markdownHeadingPromote({
      start_line: 3,
      md_text: start,
      include_subchildren: true,
      look_up_for_heading: false,
    });

    expect(result._unsafeUnwrap()).toBe(promoted);
  });

  it("leaves children alone when subchildren are excluded", () => {
    const result = markdownHeadingPromote({
      start_line: 3,
      md_text: start,
      include_subchildren: false,
      look_up_for_heading: false,
    });

    expect(result._unsafeUnwrap()).toContain("# 1.2 CURSOR\n\n### 1.3");
  });

  it("refuses to promote a level 1 heading", () => {
    const result = markdownHeadingPromote({
      start_line: 1,
      md_text: start,
      look_up_for_heading: false,
    });

    expect(result._unsafeUnwrapErr()).toContain("already level 1");
  });

  it("refuses the whole section when a member is at level 1", () => {
    // The section is checked as a whole, so nothing moves if any heading cannot.
    const result = markdownHeadingPromote({
      start_line: 1,
      md_text: start,
      include_subchildren: true,
      look_up_for_heading: false,
    });

    expect(result.isErr()).toBe(true);
  });
});

describe("edits", () => {
  it("inserts a marker character when demoting", () => {
    const result = markdownHeadingDemoteEdits({
      start_line: 3,
      md_text: start,
      look_up_for_heading: false,
    });

    expect(result._unsafeUnwrap()).toStrictEqual([
      {
        range: {
          start: { line: 2, character: 0 },
          end: { line: 2, character: 0 },
        },
        newText: "#",
      },
    ]);
  });

  it("deletes a marker character when promoting", () => {
    const result = markdownHeadingPromoteEdits({
      start_line: 3,
      md_text: start,
      look_up_for_heading: false,
    });

    expect(result._unsafeUnwrap()).toStrictEqual([
      {
        range: {
          start: { line: 2, character: 0 },
          end: { line: 2, character: 1 },
        },
        newText: "",
      },
    ]);
  });

  it("refuses setext headings", () => {
    const result = markdownHeadingPromoteEdits({
      start_line: 1,
      md_text: "Title\n=====\n",
      look_up_for_heading: false,
    });

    expect(result._unsafeUnwrapErr()).toContain("setext");
  });

  it("edits one heading only when subchildren are excluded", () => {
    const result = markdownHeadingDemoteEdits({
      start_line: 3,
      md_text: start,
      include_subchildren: false,
      look_up_for_heading: false,
    });

    expect(result._unsafeUnwrap()).toHaveLength(1);
  });

  it("edits the whole section when subchildren are included", () => {
    const result = markdownHeadingDemoteEdits({
      start_line: 3,
      md_text: start,
      include_subchildren: true,
      look_up_for_heading: false,
    });

    expect(result._unsafeUnwrap()).toHaveLength(2);
  });
});

describe("finding the heading a line belongs to", () => {
  it("walks up to the owning heading from its body text", () => {
    const result = markdownHeadingDemoteEdits({
      // Line 4 is the blank line under `## 1.2 CURSOR`, not a heading itself.
      start_line: 4,
      md_text: start,
      include_subchildren: false,
      look_up_for_heading: true,
    });

    expect(result._unsafeUnwrap()).toStrictEqual([
      {
        range: {
          start: { line: 2, character: 0 },
          end: { line: 2, character: 0 },
        },
        newText: "#",
      },
    ]);
  });

  it("refuses body text with no heading above it", () => {
    const result = markdownHeadingDemoteEdits({
      start_line: 1,
      md_text: "Just prose.\n\n# Title\n",
      look_up_for_heading: true,
    });

    expect(result._unsafeUnwrapErr()).toContain(
      "No heading found at or above line 1",
    );
  });
});
