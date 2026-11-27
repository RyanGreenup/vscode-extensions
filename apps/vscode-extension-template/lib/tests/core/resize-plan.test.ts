import { describe, expect, it, vi } from "vitest";

import { parseResizePlanOutcome } from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

const layout = { groups: [{ size: 1 }, { size: 1 }], orientation: 0 };

describe("parseResizePlanOutcome", () => {
  it("accepts a plan", () => {
    const plan = { frames: [layout], from: 0.5, status: "planned", to: 0.7 };

    expect(parseResizePlanOutcome(plan)).toStrictEqual(plan);
  });

  it("accepts the news that there is no split", () => {
    expect(parseResizePlanOutcome({ status: "no-split" })).toStrictEqual({
      status: "no-split",
    });
  });

  it.each([
    ["a non-object", "planned"],
    ["an unknown status", { status: "other" }],
    ["a plan without numbers", { frames: [layout], status: "planned" }],
    [
      "a plan whose frames are not layouts",
      { frames: [{ orientation: 2 }], from: 0, status: "planned", to: 1 },
    ],
    ["a plan without frames", { from: 0, status: "planned", to: 1 }],
  ])("rejects %s", (_name, value) => {
    expect(() => parseResizePlanOutcome(value)).toThrow(TypeError);
  });
});
