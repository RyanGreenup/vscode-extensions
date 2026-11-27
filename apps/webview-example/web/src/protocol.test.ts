import { describe, expect, it, vi } from "vitest";

import { toPageState } from "./protocol";

vi.setConfig({ testTimeout: 5000 });

describe("toPageState", () => {
  it.each([
    [undefined, 0],
    [{ count: 4 }, 4],
    [{ count: "4" }, 0],
  ])("reads %j as count %i", (saved, count) => {
    expect(toPageState(saved)).toStrictEqual({ count });
  });
});
