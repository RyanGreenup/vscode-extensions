import { describe, expect, it, vi } from "vitest";

import { describeElements, elementsAt, formatRange } from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

const DOCUMENT = [
  "# Title", //                 1
  "", //                        2
  "Intro with **bold** text.", // 3
  "", //                        4
  "## Install", //              5
  "", //                        6
  "- one", //                   7
  "- two", //                   8
  "  1. nested", //             9
  "", //                        10
  "```sh", //                   11
  "pnpm i", //                  12
  "```", //                     13
  "", //                        14
  "## Use", //                  15
  "", //                        16
  "- [x] done", //              17
  "- [ ] open", //              18
  "", //                        19
  "| a | b |", //               20
  "| - | - |", //               21
  "| 1 | 2 |", //               22
  "", //                        23
  "> quoted [link](https://example.com)", // 24
].join("\n");

const labelsAt = (line: number, column: number): string[] =>
  elementsAt(DOCUMENT, { column, line }).map((element) => element.label);

describe("elementsAt", () => {
  it("finds a heading inside its own section", () => {
    expect(elementsAt(DOCUMENT, { column: 3, line: 5 })).toStrictEqual([
      {
        label: 'Section (h1) "Title"',
        range: { end: { column: 37, line: 24 }, start: { column: 1, line: 1 } },
      },
      {
        label: 'Section (h2) "Install"',
        range: { end: { column: 4, line: 13 }, start: { column: 1, line: 5 } },
      },
      {
        label: 'Heading (h2) "Install"',
        range: { end: { column: 11, line: 5 }, start: { column: 1, line: 5 } },
      },
    ]);
  });

  it("descends through lists to the innermost item", () => {
    expect(labelsAt(9, 6)).toStrictEqual([
      'Section (h1) "Title"',
      'Section (h2) "Install"',
      "Bullet list",
      "List item",
      "Ordered list",
      "List item",
      "Paragraph",
    ]);
  });

  it("gives the range of a list", () => {
    const list = elementsAt(DOCUMENT, { column: 3, line: 7 }).at(2);

    expect(list?.range).toStrictEqual({
      end: { column: 12, line: 9 },
      start: { column: 1, line: 7 },
    });
  });

  it("names inline elements", () => {
    expect(labelsAt(3, 14).slice(-2)).toStrictEqual(["Paragraph", "Strong"]);
    expect(labelsAt(24, 12).slice(-3)).toStrictEqual([
      "Blockquote",
      "Paragraph",
      "Link (https://example.com)",
    ]);
  });

  it("names code blocks, task items and tables", () => {
    expect(labelsAt(12, 1).at(-1)).toBe("Code block (sh)");
    expect(labelsAt(17, 8).slice(-2)).toStrictEqual([
      "Task item (done)",
      "Paragraph",
    ]);
    expect(labelsAt(18, 8).at(-2)).toBe("Task item (open)");
    expect(labelsAt(22, 3).slice(-3)).toStrictEqual([
      "Table",
      "Table row",
      "Table cell",
    ]);
  });

  it("finds only the sections on a blank line", () => {
    expect(labelsAt(16, 1)).toStrictEqual([
      'Section (h1) "Title"',
      'Section (h2) "Use"',
    ]);
  });

  it("finds nothing outside every element", () => {
    expect(elementsAt("text\n\n\nmore", { column: 1, line: 2 })).toStrictEqual(
      [],
    );
  });

  it("shortens long heading titles", () => {
    const [heading] = elementsAt(`# ${"x".repeat(60)}`, {
      column: 1,
      line: 1,
    });

    expect(heading?.label).toBe(`Section (h1) "${"x".repeat(37)}..."`);
  });

  it("labels a code block without a language and other blocks", () => {
    expect(elementsAt("```\ncode\n```", { column: 1, line: 2 })[0]?.label).toBe(
      "Code block",
    );
    expect(elementsAt("---", { column: 1, line: 1 })[0]?.label).toBe(
      "Thematic break",
    );
    expect(elementsAt("![alt](a.png)", { column: 2, line: 1 })[1]?.label).toBe(
      "Image",
    );
  });
});

describe("formatRange", () => {
  it("writes positions like the status bar", () => {
    expect(
      formatRange({
        end: { column: 12, line: 5 },
        start: { column: 1, line: 3 },
      }),
    ).toBe("Ln 3, Col 1 to Ln 5, Col 12");
  });
});

describe("describeElements", () => {
  it("puts the innermost element first", () => {
    expect(
      describeElements(elementsAt(DOCUMENT, { column: 3, line: 8 }), {
        column: 3,
        line: 8,
      }),
    ).toBe(
      "Paragraph: Ln 8, Col 3 to Ln 8, Col 6; " +
        "in List item: Ln 8, Col 1 to Ln 9, Col 12; " +
        "in Bullet list: Ln 7, Col 1 to Ln 9, Col 12; " +
        'in Section (h2) "Install": Ln 5, Col 1 to Ln 13, Col 4; ' +
        'in Section (h1) "Title": Ln 1, Col 1 to Ln 24, Col 37',
    );
  });

  it("says when there is no element", () => {
    expect(describeElements([], { column: 4, line: 2 })).toBe(
      "No markdown element at Ln 2, Col 4.",
    );
  });
});
