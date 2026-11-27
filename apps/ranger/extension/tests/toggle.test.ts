import { describe, expect, it, vi } from "vitest";

import { toggleAction } from "../src/core/toggle.js";

vi.setConfig({ testTimeout: 5000 });

describe("toggleAction", () => {
  it("opens a closed dialog", () => {
    expect(toggleAction({ focused: false, open: false })).toBe("open");
  });

  it("focuses an open dialog that lost focus", () => {
    expect(toggleAction({ focused: false, open: true })).toBe("focus");
  });

  it("dismisses an open, focused dialog", () => {
    expect(toggleAction({ focused: true, open: true })).toBe("dismiss");
  });

  it("opens again when the panel is a background tab", () => {
    expect(toggleAction({ focused: true, open: false })).toBe("open");
  });
});
