import { describe, expect, it, vi } from "vitest";

import { segmentsOf } from "./finder-row";

vi.setConfig({ testTimeout: 5000 });

describe("segmentsOf", () => {
  it("splits a path part into matched and unmatched runs", () => {
    expect(segmentsOf("app.tsx", 4, new Set([4, 5, 6, 8]))).toStrictEqual([
      { hit: true, text: "app" },
      { hit: false, text: "." },
      { hit: true, text: "t" },
      { hit: false, text: "sx" },
    ]);
  });

  it("gives one unmatched run when nothing matched", () => {
    expect(segmentsOf("src/", 0, new Set())).toStrictEqual([
      { hit: false, text: "src/" },
    ]);
  });
});
