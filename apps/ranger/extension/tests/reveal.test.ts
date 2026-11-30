import { describe, expect, it, vi } from "vitest";

import { locationBelow } from "../src/core/file-ids.js";
import {
  fileToReveal,
  REVEAL_CURRENT_FILE_EACH_TIME,
} from "../src/core/reveal.js";

vi.setConfig({ testTimeout: 5000 });

describe("fileToReveal", () => {
  it.each([
    [true, true, "0:a.md"],
    [true, false, "0:a.md"],
    [false, true, "0:a.md"],
    [false, false, undefined],
  ])(
    "first open %s, each time %s: selects %s",
    (firstOpen, eachTime, expected) => {
      expect(
        fileToReveal({ currentFileId: "0:a.md", eachTime, firstOpen }),
      ).toBe(expected);
    },
  );

  it("selects nothing when there is no current file", () => {
    expect(
      fileToReveal({
        currentFileId: undefined,
        eachTime: true,
        firstOpen: true,
      }),
    ).toBeUndefined();
  });

  it("selects the current file each time by default", () => {
    expect(REVEAL_CURRENT_FILE_EACH_TIME).toBe(true);
  });
});

describe("locationBelow", () => {
  it.each([
    ["/ws", "/ws/src/a.ts", { path: ["src", "a.ts"], root: 1 }],
    ["/ws/", "/ws/a.ts", { path: ["a.ts"], root: 1 }],
    ["/ws", "/ws", { path: [], root: 1 }],
  ])("places %s + %s", (folder, path, expected) => {
    expect(locationBelow(1, folder, path)).toStrictEqual(expected);
  });

  it.each([
    ["/ws", "/other/a.ts"],
    ["/ws", "/wsx/a.ts"],
  ])("leaves %s + %s outside", (folder, path) => {
    expect(locationBelow(0, folder, path)).toBeUndefined();
  });
});
