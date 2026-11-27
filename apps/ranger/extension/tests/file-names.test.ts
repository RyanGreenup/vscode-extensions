import { describe, expect, it, vi } from "vitest";

import {
  checkName,
  copyName,
  formatSize,
  formatUpdated,
} from "../src/core/file-names.js";

vi.setConfig({ testTimeout: 5000 });

describe("checkName", () => {
  it("trims the name", () => {
    expect(checkName("  notes.md ")).toBe("notes.md");
  });

  it.each(["", "   ", ".", ".."])("rejects %j", (name) => {
    expect(() => checkName(name)).toThrow("is not a valid name");
  });

  it.each(["a/b", String.raw`a\b`])("rejects a slash in %j", (name) => {
    expect(() => checkName(name)).toThrow("cannot hold a slash");
  });
});

describe("copyName", () => {
  it("keeps a free name", () => {
    expect(copyName("a.md", new Set(["b.md"]))).toBe("a.md");
  });

  it.each([
    [["a.md"], "a copy.md"],
    [["a.md", "a copy.md"], "a copy 2.md"],
    [["a.md", "a copy.md", "a copy 2.md"], "a copy 3.md"],
  ])("picks a free name next to %j", (taken, expected) => {
    expect(copyName("a.md", new Set(taken))).toBe(expected);
  });

  it.each([
    [".env", ".env copy"],
    ["src", "src copy"],
    ["archive.tar.gz", "archive.tar copy.gz"],
  ])("keeps the extension of %s", (name, expected) => {
    expect(copyName(name, new Set([name]))).toBe(expected);
  });
});

describe("formatSize", () => {
  it.each([
    [0, "0 B"],
    [512, "512 B"],
    [1536, "1.5 KB"],
    [20 * 1024, "20 KB"],
    [3 * 1024 * 1024, "3.0 MB"],
    [5 * 1024 ** 5, "5120 TB"],
  ])("writes %i bytes as %s", (bytes, label) => {
    expect(formatSize(bytes)).toBe(label);
  });
});

describe("formatUpdated", () => {
  it("writes local date and time to the minute", () => {
    const time = new Date(2026, 10, 7, 9, 5, 30).getTime();

    expect(formatUpdated(time)).toBe("2026-11-07 09:05");
  });
});
