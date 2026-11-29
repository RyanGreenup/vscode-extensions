import { describe, expect, it, vi } from "vitest";

import { highlightsOf, prepareFiles, rankFiles } from "./rank";

vi.setConfig({ testTimeout: 5000 });

const PATHS = [
  "README.md",
  "apps/extension-pack/nvim/init.lua",
  "apps/extension-pack/src/core/keymaps.ts",
  "apps/extension-pack/tests/keymaps.test.ts",
  "apps/ranger/extension/src/vscode/ranger-dialog.ts",
  "apps/ranger/extension/src/vscode/workspace-files.ts",
  "apps/ranger/web/src/app.tsx",
  "apps/ranger/web/src/main.css",
  "apps/webview-example/extension/src/vscode/counter-dialog.ts",
  "package.json",
];

const candidates = prepareFiles(
  PATHS.map((path) => ({ id: `0:${path}`, path })),
);

const top = (query: string, count = 1): string[] =>
  rankFiles(query, candidates)
    .slice(0, count)
    .map((ranked) => ranked.candidate.file.path);

// The path with each highlighted character in brackets.
const marked = (query: string): string => {
  const [best] = rankFiles(query, candidates);
  if (best === undefined) {
    return "";
  }
  const hits = new Set(highlightsOf(query, best.candidate));
  // oxlint-disable-next-line typescript/no-misused-spread -- the test paths are ASCII
  return [...best.candidate.file.path]
    .map((char, index) => (hits.has(index) ? `[${char}]` : char))
    .join("");
};

describe("rankFiles", () => {
  it("lists every file in path order for a blank query", () => {
    expect(rankFiles("  ", candidates)).toHaveLength(PATHS.length);
    expect(top("", 2)).toStrictEqual([
      "apps/extension-pack/nvim/init.lua",
      "apps/extension-pack/src/core/keymaps.ts",
    ]);
  });

  it.each([
    ["initlua", "apps/extension-pack/nvim/init.lua"],
    ["wsfiles", "apps/ranger/extension/src/vscode/workspace-files.ts"],
    ["rdlg", "apps/ranger/extension/src/vscode/ranger-dialog.ts"],
    ["src/app", "apps/ranger/web/src/app.tsx"],
    ["pkgjson", "package.json"],
  ])("ranks %j first at %s", (query, expected) => {
    expect(top(query)).toStrictEqual([expected]);
  });

  it("prefers a match that starts words over one inside a word", () => {
    expect(top("dialog", 2)).toStrictEqual([
      "apps/ranger/extension/src/vscode/ranger-dialog.ts",
      "apps/webview-example/extension/src/vscode/counter-dialog.ts",
    ]);
  });

  it("needs every space-separated term, in any order", () => {
    // "test" is also a fuzzy subsequence of "ex[t][e]n[s]ion...[t]s".
    expect(top("test keymaps", 5)).toStrictEqual([
      "apps/extension-pack/tests/keymaps.test.ts",
      "apps/extension-pack/src/core/keymaps.ts",
    ]);
    expect(top("'test keymaps", 5)).toStrictEqual([
      "apps/extension-pack/tests/keymaps.test.ts",
    ]);
  });

  it("supports exact, prefix, suffix and negated terms", () => {
    expect(top("'dialog !counter", 5)).toStrictEqual([
      "apps/ranger/extension/src/vscode/ranger-dialog.ts",
    ]);
    expect(top("^apps/ranger .ts$", 5)).toStrictEqual([
      "apps/ranger/extension/src/vscode/ranger-dialog.ts",
      "apps/ranger/extension/src/vscode/workspace-files.ts",
    ]);
    expect(top("^README.md$", 5)).toStrictEqual(["README.md"]);
  });

  it("is case-sensitive only for a term with an upper-case letter", () => {
    expect(top("readme")).toStrictEqual(["README.md"]);
    expect(top("Readme", 5)).toStrictEqual([]);
  });

  it("finds nothing for a term that is not a subsequence", () => {
    expect(top("zzz", 5)).toStrictEqual([]);
  });
});

describe("highlightsOf", () => {
  it("marks the characters fzf would", () => {
    expect(marked("initlua")).toBe(
      "apps/extension-pack/nvim/[i][n][i][t].[l][u][a]",
    );
    expect(marked("src/app")).toBe("apps/ranger/web/[s][r][c][/][a][p][p].tsx");
  });

  it("marks every term, and nothing for a negated one", () => {
    expect(marked("'dialog !counter")).toBe(
      "apps/ranger/extension/src/vscode/ranger-[d][i][a][l][o][g].ts",
    );
  });
});
