import { describe, expect, it, vi } from "vitest";

import { toggleAction } from "../src/core/toggle.js";

vi.setConfig({ testTimeout: 5000 });

describe("toggleAction", () => {
  it("hides the view only when it is visible and focused", () => {
    expect(toggleAction({ focused: true, visible: true })).toBe("hide");
  });

  it("reveals a hidden view", () => {
    expect(toggleAction({ focused: false, visible: false })).toBe("reveal");
  });

  it("focuses a view that is visible but not focused", () => {
    expect(toggleAction({ focused: false, visible: true })).toBe("reveal");
  });
});
