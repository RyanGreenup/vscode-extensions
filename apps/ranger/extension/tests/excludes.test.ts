import { describe, expect, it, vi } from "vitest";

import { excludedNames } from "../src/core/excludes.js";

vi.setConfig({ testTimeout: 5000 });

describe("excludedNames", () => {
  it("always skips .git", () => {
    expect(excludedNames([])).toStrictEqual(new Set([".git"]));
  });

  it("takes the names that **/name globs exclude, from every setting", () => {
    const names = excludedNames([
      { "**/node_modules": true, "**/target": false },
      { "**/dist": true, "**/*.lock": true, "build/**": true, "**/a/b": true },
    ]);

    expect(names).toStrictEqual(new Set([".git", "node_modules", "dist"]));
  });
});
