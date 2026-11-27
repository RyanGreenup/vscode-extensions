import { describe, expect, it, vi } from "vitest";

import { clamp, easeInOutCubic, lerp, nextPreset } from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

describe("easeInOutCubic", () => {
  it.each([
    [0, 0],
    [0.25, 0.0625],
    [0.5, 0.5],
    [0.75, 0.9375],
    [1, 1],
  ])("maps %d to %d", (progress, eased) => {
    expect(easeInOutCubic(progress)).toBe(eased);
  });
});

describe("lerp", () => {
  it("interpolates between two numbers", () => {
    expect(lerp({ from: 10, progress: 0.25, to: 20 })).toBe(12.5);
  });
});

describe("clamp", () => {
  it.each([
    [-1, 0],
    [0.5, 0.5],
    [2, 1],
  ])("limits %d to %d", (value, clamped) => {
    expect(clamp({ max: 1, min: 0, value })).toBe(clamped);
  });
});

describe("nextPreset", () => {
  const presets = [0.5, 0.7, 0.3];

  it("moves on from the preset nearest to the current value", () => {
    expect(nextPreset(0.52, presets)).toBeCloseTo(0.7);
  });

  it("wraps around at the end of the list", () => {
    expect(nextPreset(0.3, presets)).toBe(0.5);
  });

  it("returns the current value when there are no presets", () => {
    expect(nextPreset(0.4, [])).toBeCloseTo(0.4);
  });
});
