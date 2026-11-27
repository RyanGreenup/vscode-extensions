import { describe, expect, it, vi } from "vitest";

import type { SettingState } from "../src/core/settings.js";

import { covers, settingsToSeed } from "../src/core/settings.js";

vi.setConfig({ testTimeout: 5000 });

describe("covers", () => {
  it("matches equal primitives and arrays", () => {
    expect(covers("off", "off")).toBe(true);
    expect(covers([80, 120], [80, 120])).toBe(true);
    expect(covers([80], [80, 120])).toBe(false);
  });

  it("treats objects as matching when every wanted key matches", () => {
    expect(
      covers({ a: true, b: { c: 1 }, x: 2 }, { a: true, b: { c: 1 } }),
    ).toBe(true);
    expect(covers({ a: true }, { a: false })).toBe(false);
    expect(covers(undefined, { a: true })).toBe(false);
  });
});

describe("settingsToSeed", () => {
  const states: Readonly<Record<string, SettingState>> = {
    applied: { defaultValue: 14, globalValue: undefined },
    ignored: { defaultValue: "default", globalValue: undefined },
    userSet: { defaultValue: "default", globalValue: "mine" },
    unregistered: { defaultValue: undefined, globalValue: undefined },
  };
  const inspect = (key: string): SettingState | undefined => states[key];

  it("seeds only defaults that did not apply and that the user did not set", () => {
    expect(
      settingsToSeed(
        {
          "[python]": { "editor.tabSize": 4 },
          applied: 14,
          ignored: "none",
          missing: 1,
          unregistered: true,
          userSet: "none",
        },
        inspect,
      ),
    ).toStrictEqual([["ignored", "none"]]);
  });
});
