import { describe, expect, it, vi } from "vitest";

import { neovideArgs } from "../src/core/neovide.js";

vi.setConfig({ testTimeout: 5000 });

describe("neovideArgs", () => {
  it("passes the cursor to neovim after --", () => {
    expect(neovideArgs("/home/me/a.ts", { column: 3, line: 10 })).toStrictEqual(
      ["/home/me/a.ts", "--", "+call cursor(10, 3)"],
    );
  });
});
