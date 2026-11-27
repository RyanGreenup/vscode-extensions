import { describe, expect, it, vi } from "vitest";
import { z } from "zod/mini";

import { check, eventEnvelope, toEnvelope } from "../src/core/envelope.js";

vi.setConfig({ testTimeout: 5000 });

describe("toEnvelope", () => {
  it("accepts envelopes from this package", () => {
    const envelope = eventEnvelope("reset", { count: 1 });

    expect(toEnvelope(envelope)).toBe(envelope);
  });

  it.each([
    undefined,
    "reset",
    { type: "reset" },
    { kind: "x", tag: "webview-channel" },
  ])("ignores other traffic: %j", (value) => {
    expect(toEnvelope(value)).toBeUndefined();
  });
});

describe("check", () => {
  it("returns the parsed value", async () => {
    await expect(check(z.number(), 3)).resolves.toStrictEqual({
      ok: true,
      value: 3,
    });
  });

  it("returns the issues as one message", async () => {
    const checked = await check(z.number(), "3");

    expect(checked.ok).toBe(false);
  });
});
