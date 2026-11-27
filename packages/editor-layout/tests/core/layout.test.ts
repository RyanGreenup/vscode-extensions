import { describe, expect, it, vi } from "vitest";

import type { EditorLayout } from "../../src/index.js";

import { leafRatio, withLeafRatio } from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

const layout: EditorLayout = {
  groups: [
    { size: 600 },
    { groups: [{ size: 100 }, { size: 300 }], size: 400 },
  ],
  orientation: 0,
};

describe("leafRatio", () => {
  it("reads the share of a top-level group", () => {
    expect(leafRatio({ layout, leafIndex: 0 })).toBeCloseTo(0.6);
  });

  it("reads the share of a nested group within its own parent", () => {
    expect(leafRatio({ layout, leafIndex: 2 })).toBe(0.75);
  });

  it("returns undefined when the group has no sibling", () => {
    const single: EditorLayout = { groups: [{ size: 1 }], orientation: 0 };

    expect(leafRatio({ layout: single, leafIndex: 0 })).toBeUndefined();
  });

  it("returns undefined when the group does not exist", () => {
    expect(leafRatio({ layout, leafIndex: 9 })).toBeUndefined();
  });
});

describe("withLeafRatio", () => {
  it("resizes a nested group and keeps its parent's size", () => {
    const resized = withLeafRatio({ layout, leafIndex: 1, ratio: 0.5 });

    expect(resized.groups).toStrictEqual([
      { size: 600 },
      { groups: [{ size: 200 }, { size: 200 }], size: 400 },
    ]);
  });

  it("keeps the proportions of the other siblings", () => {
    const three: EditorLayout = {
      groups: [{ size: 200 }, { size: 600 }, { size: 200 }],
      orientation: 0,
    };

    expect(
      withLeafRatio({ layout: three, leafIndex: 0, ratio: 0.6 }).groups,
    ).toStrictEqual([{ size: 600 }, { size: 300 }, { size: 100 }]);
  });

  it("shares the remainder evenly when the siblings have no size", () => {
    const unsized: EditorLayout = {
      groups: [{ size: 100 }, {}, {}],
      orientation: 0,
    };

    expect(
      withLeafRatio({ layout: unsized, leafIndex: 0, ratio: 0.5 }).groups,
    ).toStrictEqual([{ size: 50 }, { size: 25 }, { size: 25 }]);
  });

  it("leaves the input layout untouched", () => {
    withLeafRatio({ layout, leafIndex: 0, ratio: 0.1 });

    expect(layout.groups[0]).toStrictEqual({ size: 600 });
  });

  it("returns the layout unchanged when there is nothing to resize", () => {
    const single: EditorLayout = { groups: [{ size: 1 }], orientation: 0 };

    expect(
      withLeafRatio({ layout: single, leafIndex: 0, ratio: 0.5 }),
    ).toStrictEqual(single);
    expect(withLeafRatio({ layout, leafIndex: 9, ratio: 0.5 })).toBe(layout);
  });
});
