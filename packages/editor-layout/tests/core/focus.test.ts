import { describe, expect, it, vi } from "vitest";

import type { EditorLayout } from "../../src/index.js";

import {
  focusLeaf,
  leafRatio,
  lerpLayout,
  sameLayoutShape,
} from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

const nested: EditorLayout = {
  groups: [
    { size: 600 },
    { groups: [{ size: 100 }, { size: 300 }], size: 400 },
  ],
  orientation: 0,
};

describe("focusLeaf", () => {
  it("grows a nested group at every level of the tree", () => {
    const focused = focusLeaf({ layout: nested, leafIndex: 1, ratio: 0.9 });

    expect(leafRatio({ layout: focused, leafIndex: 1 })).toBeCloseTo(0.9);
    expect(focused.groups[1]?.size).toBeCloseTo(900);
  });

  it("keeps the total size, and every other group above 0", () => {
    const focused = focusLeaf({ layout: nested, leafIndex: 0, ratio: 1 });
    const sizes = focused.groups.map((node) => node.size);

    expect(sizes[0]).toBeCloseTo(990);
    expect(sizes[1]).toBeCloseTo(10);
  });

  it("leaves the layout alone for a group that does not exist", () => {
    expect(focusLeaf({ layout: nested, leafIndex: 9, ratio: 1 })).toBe(nested);
  });
});

describe("lerpLayout", () => {
  const to = focusLeaf({ layout: nested, leafIndex: 0, ratio: 1 });

  it("blends every size, nested ones included", () => {
    const half = lerpLayout({ from: nested, progress: 0.5, to });

    expect(half.groups[0]?.size).toBeCloseTo(795);
    expect(half.groups[1]?.size).toBeCloseTo(205);
    // Nested sizes are weights within their parent, so they stay put.
    expect(half.groups[1]?.groups?.[1]?.size).toBeCloseTo(300);
  });

  it("jumps to the target when the shapes differ", () => {
    const flat: EditorLayout = { groups: [{ size: 1 }], orientation: 0 };

    expect(sameLayoutShape(nested, flat)).toBe(false);
    expect(lerpLayout({ from: flat, progress: 0.5, to })).toBe(to);
  });
});
