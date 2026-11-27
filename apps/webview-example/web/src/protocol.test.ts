import { describe, expect, it, vi } from "vitest";

import { isFromWebview, isToWebview, toPageState } from "./protocol";

vi.setConfig({ testTimeout: 5000 });

describe("isToWebview", () => {
  it.each([
    [{ type: "reset" }, true],
    [{ type: "ready" }, false],
    ["reset", false],
  ])("accepts %j: %s", (message, expected) => {
    expect(isToWebview(message)).toBe(expected);
  });
});

describe("isFromWebview", () => {
  it.each([
    [{ type: "ready" }, true],
    [{ focused: true, type: "focus" }, true],
    [{ focused: "yes", type: "focus" }, false],
    [{ type: "reset" }, false],
    [undefined, false],
  ])("accepts %j: %s", (message, expected) => {
    expect(isFromWebview(message)).toBe(expected);
  });
});

describe("toPageState", () => {
  it.each([
    [undefined, 0],
    [{ count: 4 }, 4],
    [{ count: "4" }, 0],
  ])("reads %j as count %i", (saved, count) => {
    expect(toPageState(saved)).toStrictEqual({ count });
  });
});
