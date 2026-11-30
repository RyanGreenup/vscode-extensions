import { describe, expect, it, vi } from "vitest";

import { apply_text_edits } from "../../../src/core/org/markdown-edits.js";
import {
  isInTable,
  markdownTableCreateEdits,
  markdownTableFormatEdits,
  markdownTableInsertColumnEdits,
  markdownTableInsertRowEdits,
} from "../../../src/core/org/markdown-table.js";

vi.setConfig({ testTimeout: 5000 });

const document = `# Tables

| name | qty | cost |
|---|---|---|
| apple | 1 | 2.00 |
| banana | 22 | 30.00 |

Prose after.
`;

/** The document with the table formatted, so a case reads as before and after. */
async function formatted(md_text: string, start_line: number): Promise<string> {
  const edits = await markdownTableFormatEdits({ md_text, start_line });
  return apply_text_edits(md_text, edits._unsafeUnwrap());
}

/** The document with a table created at `start_line`, so a case reads as before and after. */
async function created(
  md_text: string,
  start_line: number,
  size: { columns: number; rows: number },
): Promise<string> {
  const insertion = await markdownTableCreateEdits({
    md_text,
    start_line,
    ...size,
  });
  return apply_text_edits(md_text, insertion._unsafeUnwrap().edits);
}

describe("finding the table to format", () => {
  it("formats the table when the cursor is on its header", async () => {
    await expect(formatted(document, 3)).resolves.toContain(
      "| name   | qty | cost  |",
    );
  });

  it("formats the table when the cursor is on its delimiter row", async () => {
    await expect(formatted(document, 4)).resolves.toContain(
      "| name   | qty | cost  |",
    );
  });

  it("formats the table when the cursor is on its last row", async () => {
    await expect(formatted(document, 6)).resolves.toContain(
      "| name   | qty | cost  |",
    );
  });

  it("refuses when the cursor is on prose above the table", async () => {
    const result = await markdownTableFormatEdits({
      md_text: document,
      start_line: 1,
    });
    expect(result._unsafeUnwrapErr()).toBe("Line 1 is not in a table");
  });

  it("refuses when the cursor is on prose below the table", async () => {
    const result = await markdownTableFormatEdits({
      md_text: document,
      start_line: 8,
    });
    expect(result._unsafeUnwrapErr()).toBe("Line 8 is not in a table");
  });

  it("refuses a line number below one", async () => {
    const result = await markdownTableFormatEdits({
      md_text: document,
      start_line: 0,
    });
    expect(result._unsafeUnwrapErr()).toBe(
      "Line number must be >= 1, note the first line is 1, not 0 as the AST uses a 1-index",
    );
  });
});

describe("laying the table out", () => {
  it("pads every cell to the widest in its column", async () => {
    await expect(formatted(document, 3)).resolves.toBe(`# Tables

| name   | qty | cost  |
| ------ | --- | ----- |
| apple  | 1   | 2.00  |
| banana | 22  | 30.00 |

Prose after.
`);
  });

  it("leaves the prose around the table alone", async () => {
    const out = await formatted(document, 3);
    expect(out.startsWith("# Tables\n")).toBe(true);
    expect(out.endsWith("\nProse after.\n")).toBe(true);
  });

  it("widens a column narrower than three characters", async () => {
    await expect(formatted("| a | b |\n|-|-|\n| 1 | 2 |\n", 1)).resolves.toBe(
      "| a   | b   |\n| --- | --- |\n| 1   | 2   |\n",
    );
  });

  it("returns no edits for a table that is already formatted", async () => {
    const tidy = "| a   | b   |\n| --- | --- |\n| 1   | 2   |\n";
    const result = await markdownTableFormatEdits({
      md_text: tidy,
      start_line: 1,
    });
    expect(result._unsafeUnwrap()).toStrictEqual([]);
  });

  it("is idempotent", async () => {
    const once = await formatted(document, 3);
    await expect(formatted(once, 3)).resolves.toBe(once);
  });

  it("does not add a trailing newline to a table that ends the file", async () => {
    await expect(formatted("| a | b |\n|-|-|\n| 1 | 2 |", 1)).resolves.toBe(
      "| a   | b   |\n| --- | --- |\n| 1   | 2   |",
    );
  });
});

describe("alignment markers", () => {
  const aligned = "| a | b | c | d |\n|:--|--:|:-:|---|\n| 1 | 2 | 3 | 4 |\n";

  it("rebuilds the delimiter row to carry each column's marker", async () => {
    await expect(formatted(aligned, 1)).resolves.toContain(
      "| :-- | --: | :-: | --- |",
    );
  });

  it("pads a left aligned column on the right", async () => {
    await expect(formatted("| head |\n|:---|\n| x |\n", 1)).resolves.toContain(
      "| x    |",
    );
  });

  it("pads a right aligned column on the left", async () => {
    await expect(formatted("| head |\n|---:|\n| x |\n", 1)).resolves.toContain(
      "|    x |",
    );
  });

  it("splits the slack for a centred column, odd space on the right", async () => {
    await expect(formatted("| head |\n|:--:|\n| x |\n", 1)).resolves.toContain(
      "|  x   |",
    );
  });
});

describe("ragged rows", () => {
  it("leaves a row with fewer cells than the header short", async () => {
    await expect(formatted("| a | b | c |\n|-|-|-|\n| 1 |\n", 1)).resolves.toBe(
      "| a   | b   | c   |\n| --- | --- | --- |\n| 1   |\n",
    );
  });

  it("keeps the extra cells of a row longer than the header", async () => {
    await expect(
      formatted("| a | b |\n|-|-|\n| 1 | 2 | 3 |\n", 1),
    ).resolves.toBe("| a   | b   |\n| --- | --- |\n| 1   | 2   | 3   |\n");
  });

  it("keeps an empty cell empty", async () => {
    await expect(formatted("| a | b |\n|-|-|\n| 1 |  |\n", 1)).resolves.toBe(
      "| a   | b   |\n| --- | --- |\n| 1   |     |\n",
    );
  });
});

describe("keeping what the line already carries", () => {
  it("keeps the indentation of a table inside a list item", async () => {
    await expect(
      formatted("- item\n\n  | a | b |\n  |-|-|\n  | 1 | 2 |\n", 3),
    ).resolves.toBe(
      "- item\n\n  | a   | b   |\n  | --- | --- |\n  | 1   | 2   |\n",
    );
  });

  it("keeps the quote markers of a table inside an admonition", async () => {
    await expect(
      formatted("> [!NOTE]\n> | a | b |\n> |-|-|\n> | 1 | 2 |\n", 2),
    ).resolves.toBe(
      "> [!NOTE]\n> | a   | b   |\n> | --- | --- |\n> | 1   | 2   |\n",
    );
  });
});

// The reason the table is not re-serialized from the AST. Each of these comes
// back changed, or not at all, if the node is handed to mdast-util-to-markdown.
describe("cell text survives untouched", () => {
  it("keeps a wikilink", async () => {
    await expect(
      formatted("| a | b |\n|-|-|\n| [[Page]] | 2 |\n", 1),
    ).resolves.toContain("| [[Page]] | 2   |");
  });

  it("keeps inline math", async () => {
    await expect(
      formatted("| a | b |\n|-|-|\n| $x^2$ | 2 |\n", 1),
    ).resolves.toContain("| $x^2$ | 2   |");
  });

  it("keeps an underscore emphasis marker rather than normalising it", async () => {
    await expect(
      formatted("| a | b |\n|-|-|\n| _em_ | 2 |\n", 1),
    ).resolves.toContain("| _em_ | 2   |");
  });

  it("keeps ASCII quotes, dashes and ellipses out of smart punctuation's hands", async () => {
    await expect(
      formatted('| a | b |\n|-|-|\n| "q" -- e... | 2 |\n', 1),
    ).resolves.toContain('| "q" -- e... |');
  });

  it("keeps an escaped pipe inside a code span", async () => {
    await expect(
      formatted("| a | b |\n|-|-|\n| `x\\|y` | 2 |\n", 1),
    ).resolves.toContain("| `x\\|y` | 2   |");
  });

  it("keeps a superscript, which has no serializer at all", async () => {
    await expect(
      formatted("| a | b |\n|-|-|\n| x^2^ | 2 |\n", 1),
    ).resolves.toContain("| x^2^ | 2   |");
  });
});

const grid = `| name | qty |
| ---- | --- |
| a    | 1   |
| b    | 2   |
`;

/** The document with a column inserted after the cursor's, as before and after. */
async function inserted_column(
  md_text: string,
  start_line: number,
  character: number,
): Promise<string> {
  const edits = await markdownTableInsertColumnEdits({
    md_text,
    start_line,
    character,
  });
  return apply_text_edits(md_text, edits._unsafeUnwrap());
}

/** The document with a row inserted below the cursor's, as before and after. */
async function inserted_row(
  md_text: string,
  start_line: number,
): Promise<string> {
  const edits = await markdownTableInsertRowEdits({ md_text, start_line });
  return apply_text_edits(md_text, edits._unsafeUnwrap());
}

describe("inserting a column", () => {
  it("puts it after the column the cursor is in", async () => {
    await expect(inserted_column(grid, 1, 3)).resolves
      .toBe(`| name |     | qty |
| ---- | --- | --- |
| a    |     | 1   |
| b    |     | 2   |
`);
  });

  it("appends when the cursor is in the last column", async () => {
    await expect(inserted_column(grid, 3, 9)).resolves
      .toBe(`| name | qty |     |
| ---- | --- | --- |
| a    | 1   |     |
| b    | 2   |     |
`);
  });

  it("treats a cursor left of the first pipe as the first column", async () => {
    await expect(inserted_column(grid, 1, 0)).resolves.toBe(
      await inserted_column(grid, 1, 3),
    );
  });

  it("treats a cursor past the last pipe as the last column", async () => {
    await expect(inserted_column(grid, 1, 99)).resolves.toBe(
      await inserted_column(grid, 3, 9),
    );
  });

  it("reads the columns off the header when the cursor is on the delimiter row", async () => {
    await expect(inserted_column(grid, 2, 3)).resolves.toBe(
      await inserted_column(grid, 1, 3),
    );
  });

  it("keeps the alignment of the columns either side, leaving the new one unaligned", async () => {
    const aligned = "| a | b | c |\n| :-- | --: | :-: |\n| 1 | 2 | 3 |\n";
    await expect(inserted_column(aligned, 1, 2)).resolves.toBe(
      "| a   |     |   b |  c  |\n| :-- | --- | --: | :-: |\n| 1   |     |   2 |  3  |\n",
    );
  });

  it("fills out a row that stopped short of the cursor's column", async () => {
    await expect(
      inserted_column("| a | b | c |\n| - | - | - |\n| 1 |\n", 1, 6),
    ).resolves.toBe(
      "| a   | b   |     | c   |\n| --- | --- | --- | --- |\n| 1   |     |     |\n",
    );
  });

  it("moves cell text sideways without rewriting it", async () => {
    const verbatim =
      "| a | b |\n| - | - |\n| [[Page]] | $x^2$ |\n| _em_ | `x\\|y` |\n";
    await expect(inserted_column(verbatim, 3, 3)).resolves.toBe(
      "| a        |     | b      |\n" +
        "| -------- | --- | ------ |\n" +
        "| [[Page]] |     | $x^2$  |\n" +
        "| _em_     |     | `x\\|y` |\n",
    );
  });

  it("keeps the indentation of a table inside a list item", async () => {
    await expect(
      inserted_column(
        "- item\n\n  | a | b |\n  | - | - |\n  | 1 | 2 |\n",
        3,
        4,
      ),
    ).resolves.toBe(
      "- item\n\n  | a   |     | b   |\n  | --- | --- | --- |\n  | 1   |     | 2   |\n",
    );
  });

  it("refuses off a table", async () => {
    const refused = await markdownTableInsertColumnEdits({
      md_text: "just prose\n",
      start_line: 1,
      character: 0,
    });
    expect(refused._unsafeUnwrapErr()).toBe("Line 1 is not in a table");
  });
});

describe("inserting a row", () => {
  it("puts it below the row the cursor is on", async () => {
    await expect(inserted_row(grid, 3)).resolves.toBe(`| name | qty |
| ---- | --- |
| a    | 1   |
|      |     |
| b    | 2   |
`);
  });

  it("appends when the cursor is on the last row", async () => {
    await expect(inserted_row(grid, 4)).resolves.toBe(`| name | qty |
| ---- | --- |
| a    | 1   |
| b    | 2   |
|      |     |
`);
  });

  it("puts it first in the body when the cursor is on the header", async () => {
    await expect(inserted_row(grid, 1)).resolves.toBe(`| name | qty |
| ---- | --- |
|      |     |
| a    | 1   |
| b    | 2   |
`);
  });

  it("puts it first in the body when the cursor is on the delimiter row", async () => {
    await expect(inserted_row(grid, 2)).resolves.toBe(
      await inserted_row(grid, 1),
    );
  });

  it("gives a table with no body one", async () => {
    await expect(inserted_row("| a | b |\n| - | - |\n", 1)).resolves.toBe(
      "| a   | b   |\n| --- | --- |\n|     |     |\n",
    );
  });

  it("keeps the alignment markers", async () => {
    const aligned = "| a | b | c |\n| :-- | --: | :-: |\n| 1 | 2 | 3 |\n";
    await expect(inserted_row(aligned, 3)).resolves.toBe(
      "| a   |   b |  c  |\n| :-- | --: | :-: |\n| 1   |   2 |  3  |\n|     |     |     |\n",
    );
  });

  it("keeps the indentation of a table inside a list item", async () => {
    await expect(
      inserted_row("- item\n\n  | a | b |\n  | - | - |\n  | 1 | 2 |\n", 5),
    ).resolves.toBe(
      "- item\n\n  | a   | b   |\n  | --- | --- |\n  | 1   | 2   |\n  |     |     |\n",
    );
  });

  it("keeps the quote markers of a table inside an admonition", async () => {
    await expect(
      inserted_row("> [!NOTE]\n> | a | b |\n> | - | - |\n> | 1 | 2 |\n", 4),
    ).resolves.toBe(
      "> [!NOTE]\n> | a   | b   |\n> | --- | --- |\n> | 1   | 2   |\n> |     |     |\n",
    );
  });

  it("refuses off a table", async () => {
    const refused = await markdownTableInsertRowEdits({
      md_text: "just prose\n",
      start_line: 1,
    });
    expect(refused._unsafeUnwrapErr()).toBe("Line 1 is not in a table");
  });
});

describe("knowing whether there is a table at all", () => {
  it("says yes on the header, the delimiter row and a body row", () => {
    expect(isInTable(document, 3)).toBe(true);
    expect(isInTable(document, 4)).toBe(true);
    expect(isInTable(document, 6)).toBe(true);
  });

  it("says no on the prose above and below", () => {
    expect(isInTable(document, 1)).toBe(false);
    expect(isInTable(document, 8)).toBe(false);
  });

  it("says no for a line number below one rather than throwing", () => {
    expect(isInTable(document, 0)).toBe(false);
  });

  it("says yes for a table indented inside a list item", () => {
    expect(
      isInTable("- item\n\n  | a | b |\n  | - | - |\n  | 1 | 2 |\n", 4),
    ).toBe(true);
  });

  it("says yes for a table quoted inside an admonition", () => {
    expect(
      isInTable("> [!NOTE]\n> | a | b |\n> | - | - |\n> | 1 | 2 |\n", 2),
    ).toBe(true);
  });

  it("agrees with what the operations do, which is the point of it", async () => {
    // Same answer, one parse instead of a prettier run. A disagreement here
    // would mean a menu entry that refuses when chosen, or one never offered.
    const lines = [1, 3, 4, 6, 8];
    const results = await Promise.all(
      lines.map((line) =>
        markdownTableInsertRowEdits({ md_text: document, start_line: line }),
      ),
    );
    for (const [index, line] of lines.entries()) {
      expect(results[index]?.isOk()).toBe(isInTable(document, line));
    }
  });
});

describe("creating a table", () => {
  it("writes a header, a delimiter row and the body rows asked for", async () => {
    await expect(created("Prose.\n", 1, { columns: 3, rows: 2 })).resolves
      .toBe(`|     |     |     |
| --- | --- | --- |
|     |     |     |
|     |     |     |

Prose.
`);
  });

  it("writes a table with no body rows when asked for none", async () => {
    await expect(created("", 1, { columns: 2, rows: 0 })).resolves
      .toBe(`|     |     |
| --- | --- |
`);
  });

  it("puts the cursor in the first header cell", async () => {
    const insertion = await markdownTableCreateEdits({
      md_text: "Prose.\n",
      start_line: 1,
      columns: 3,
      rows: 2,
    });

    expect(insertion._unsafeUnwrap()).toMatchObject({ line: 0, character: 2 });
  });

  it("leaves nothing for the formatter to do", async () => {
    // The editor reformats the table under the cursor when insert mode is left,
    // and a created table is the one case where that happens before anything has
    // been typed. An edit here would be an undo entry nobody asked for.
    const md_text = await created("Prose.\n", 1, { columns: 3, rows: 2 });

    const result = await markdownTableFormatEdits({ md_text, start_line: 1 });
    expect(result._unsafeUnwrap()).toStrictEqual([]);
  });

  it("separates the table from the prose either side of it", async () => {
    await expect(created("Above.\nBelow.\n", 2, { columns: 1, rows: 1 }))
      .resolves.toBe(`Above.

|     |
| --- |
|     |

Below.
`);
  });

  it("adds no blank line where the cursor is already on one", async () => {
    await expect(created("Above.\n\nBelow.\n", 2, { columns: 1, rows: 0 }))
      .resolves.toBe(`Above.

|     |
| --- |

Below.
`);
  });

  it("nests the table in the list item the cursor is in", async () => {
    // Below the item and indented to its content column, which needs no blank
    // lines: the dedent after the table is what ends it.
    await expect(created("- one\n- two\n", 1, { columns: 2, rows: 1 })).resolves
      .toBe(`- one
  |     |     |
  | --- | --- |
  |     |     |
- two
`);
  });

  it("puts the cursor in the first cell of a nested table", async () => {
    const insertion = await markdownTableCreateEdits({
      md_text: "- one\n",
      start_line: 1,
      columns: 2,
      rows: 1,
    });

    expect(insertion._unsafeUnwrap()).toMatchObject({ line: 1, character: 4 });
  });

  it("writes the table above the line the cursor is on", async () => {
    await expect(created("Prose.", 1, { columns: 1, rows: 1 })).resolves
      .toBe(`|     |
| --- |
|     |

Prose.`);
  });

  it("writes a table past the end of a file with no trailing newline", async () => {
    // `insert_edit` has to write the missing newline in front of the table there,
    // which moves the header one line further down than it was asked for.
    const insertion = await markdownTableCreateEdits({
      md_text: "Prose.",
      start_line: 2,
      columns: 1,
      rows: 1,
    });

    expect(apply_text_edits("Prose.", insertion._unsafeUnwrap().edits))
      .toBe(`Prose.

|     |
| --- |
|     |`);
    expect(insertion._unsafeUnwrap()).toMatchObject({ line: 2, character: 2 });
  });

  it("refuses when the cursor is already in a table", async () => {
    const result = await markdownTableCreateEdits({
      md_text: document,
      start_line: 4,
      columns: 2,
      rows: 1,
    });
    expect(result._unsafeUnwrapErr()).toBe("Line 4 is already in a table");
  });

  it("refuses a table with no columns", async () => {
    const result = await markdownTableCreateEdits({
      md_text: "Prose.\n",
      start_line: 1,
      columns: 0,
      rows: 1,
    });
    expect(result._unsafeUnwrapErr()).toBe(
      "Table columns must be a whole number between 1 and 64",
    );
  });

  it("refuses a fractional row count", async () => {
    const result = await markdownTableCreateEdits({
      md_text: "Prose.\n",
      start_line: 1,
      columns: 2,
      rows: 1.5,
    });
    expect(result._unsafeUnwrapErr()).toBe(
      "Table rows must be a whole number between 0 and 1000",
    );
  });

  it("refuses a line number below one", async () => {
    const result = await markdownTableCreateEdits({
      md_text: "Prose.\n",
      start_line: 0,
      columns: 2,
      rows: 1,
    });
    expect(result._unsafeUnwrapErr()).toBe(
      "Line number must be >= 1, note the first line is 1, not 0 as the AST uses a 1-index",
    );
  });
});
