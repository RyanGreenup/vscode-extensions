import { describe, expect, it, vi } from "vitest";

import { parseTableSize } from "../../src/core/table-size.js";
import { todoToggleEdit } from "../../src/core/todo.js";
import {
  looksLikeTableRow,
  regionPath,
  startInsertLua,
} from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

describe("parseTableSize", () => {
  it.each([
    { size: { columns: 3, rows: 2 }, text: "3x2" },
    { size: { columns: 4, rows: 1 }, text: " 4 X 1 " },
    { size: { columns: 2, rows: 5 }, text: "2 5" },
    { size: undefined, text: "big" },
    { size: undefined, text: "0x2" },
    { size: undefined, text: "3x2x1" },
  ])("reads $text", ({ size, text }) => {
    expect(parseTableSize(text)).toStrictEqual(size);
  });
});

describe("regionPath", () => {
  it("names a code block after its language", () => {
    expect(
      regionPath("/notes/README.md", {
        anchorLine: 41,
        kind: "code",
        lang: "Python",
      }),
    ).toBe("/notes/README.code-41.py");
  });

  it("keeps the source extension for prose, and an unknown tag as is", () => {
    expect(
      regionPath("/a/b.mdx", { anchorLine: 0, kind: "list", lang: undefined }),
    ).toBe("/a/b.list-0.mdx");
    expect(
      regionPath("notes", { anchorLine: 2, kind: "code", lang: "mermaid" }),
    ).toBe("/notes.code-2.mermaid");
  });
});

describe("startInsertLua", () => {
  it("appends at the end of a line", () => {
    expect(startInsertLua("- ", 4, 2)).toBe(
      "vim.api.nvim_win_set_cursor(0, { 5, 0 }); vim.cmd.startinsert({ bang = true })",
    );
  });

  it("counts the column in bytes inside a line", () => {
    expect(startInsertLua("é> x", 0, 3)).toBe(
      "vim.api.nvim_win_set_cursor(0, { 1, 4 }); vim.cmd.startinsert()",
    );
  });
});

describe("small helpers", () => {
  it("spots table rows, quoted and indented ones too", () => {
    expect(looksLikeTableRow("  > | a |")).toBe(true);
    expect(looksLikeTableRow("a | b")).toBe(false);
  });

  it("finds no marker past the end of the document", () => {
    expect(todoToggleEdit("TODO", 3)).toBeUndefined();
  });
});
