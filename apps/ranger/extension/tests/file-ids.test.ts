import { describe, expect, it, vi } from "vitest";

import {
  ancestorsOf,
  childOf,
  formatId,
  isWithin,
  nameOf,
  parseId,
} from "../src/core/file-ids.js";

vi.setConfig({ testTimeout: 5000 });

describe("formatId and parseId", () => {
  it.each([
    [{ path: [], root: 0 }, "0:"],
    [{ path: ["src"], root: 1 }, "1:src"],
    [{ path: ["a: b", "c.ts"], root: 2 }, "2:a: b/c.ts"],
  ])("writes %j as %s and reads it back", (location, id) => {
    expect(formatId(location)).toBe(id);
    expect(parseId(id)).toStrictEqual(location);
  });

  it.each(["", "src", ":src", "x:src", "-1:src", "1.5:src"])(
    "rejects %j",
    (id) => {
      expect(() => parseId(id)).toThrow("Not a file id");
    },
  );
});

describe("childOf and nameOf", () => {
  it("names a child by its last path name", () => {
    const child = childOf({ path: ["a"], root: 0 }, "b.md");

    expect(child).toStrictEqual({ path: ["a", "b.md"], root: 0 });
    expect(nameOf(child)).toBe("b.md");
  });

  it("has no name for a workspace folder", () => {
    expect(nameOf({ path: [], root: 0 })).toBeUndefined();
  });
});

describe("ancestorsOf", () => {
  it("lists the folders that hold a location, top first", () => {
    expect(ancestorsOf({ path: ["a", "b", "c.md"], root: 1 })).toStrictEqual([
      { path: [], root: 1 },
      { path: ["a"], root: 1 },
      { path: ["a", "b"], root: 1 },
    ]);
  });
});

describe("isWithin", () => {
  const folder = { path: ["a"], root: 0 };

  it.each([
    [{ path: ["a"], root: 0 }, true],
    [{ path: ["a", "b"], root: 0 }, true],
    [{ path: ["ab"], root: 0 }, false],
    [{ path: [], root: 0 }, false],
    [{ path: ["a", "b"], root: 1 }, false],
  ])("finds %j inside a/: %s", (location, inside) => {
    expect(isWithin(location, folder)).toBe(inside);
  });
});
