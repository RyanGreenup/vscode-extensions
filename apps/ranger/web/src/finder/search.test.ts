import { describe, expect, it, vi } from "vitest";

import { prepareFiles } from "./rank";
import { searchFiles } from "./search";

vi.setConfig({ testTimeout: 5000 });

const candidates = prepareFiles(
  ["src/app.tsx", "src/apply.ts", "tests/app.test.ts"].map((path) => ({
    id: path,
    path,
  })),
);

const paths = (search: ReturnType<typeof searchFiles>): string[] =>
  search.results.map((ranked) => ranked.candidate.file.path);

describe("searchFiles", () => {
  it("narrows the last results when the query grows", () => {
    const first = searchFiles(undefined, "app", candidates);
    const onlyApp = first.results.filter(
      (ranked) => ranked.candidate.file.path === "src/app.tsx",
    );
    // tests/app.test.ts matches "app.test", but it was not in the last
    // results, so a narrowed search cannot bring it back.
    const narrowed = searchFiles(
      { ...first, results: onlyApp },
      "app.test",
      candidates,
    );

    expect(paths(narrowed)).toStrictEqual([]);
    // "app.t" is also a subsequence of "apply.ts", ranked last.
    expect(paths(searchFiles(first, "app.t", candidates))).toStrictEqual([
      "src/app.tsx",
      "tests/app.test.ts",
      "src/apply.ts",
    ]);
  });

  it("starts over when the query is not an extension of the last", () => {
    const first = searchFiles(undefined, "test", candidates);

    expect(paths(searchFiles(first, "apply", candidates))).toStrictEqual([
      "src/apply.ts",
    ]);
  });

  it("starts over for a negated term, which can widen", () => {
    const first = searchFiles(undefined, "app !t", candidates);
    const longer = searchFiles(first, "app !te", candidates);

    expect(paths(first)).toStrictEqual([]);
    expect(paths(longer)).toStrictEqual(["src/app.tsx", "src/apply.ts"]);
  });
});
