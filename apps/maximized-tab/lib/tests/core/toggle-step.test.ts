import { describe, expect, it, vi } from "vitest";

import { nextToggleStep } from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

describe("nextToggleStep", () => {
  it("opens a tab when none is open", () => {
    expect(nextToggleStep({ tabIsOpen: false })).toBe("open");
  });

  it("closes the tab when it is open", () => {
    expect(nextToggleStep({ tabIsOpen: true })).toBe("close");
  });
});
