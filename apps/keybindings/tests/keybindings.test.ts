import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

import type { Keybinding } from "../src/keybindings.js";

import { chords, unreachable } from "../src/keybindings.js";

vi.setConfig({ testTimeout: 5000 });

const manifest: unknown = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
);

const contributed = (): readonly Keybinding[] => {
  if (
    typeof manifest === "object" &&
    manifest !== null &&
    "contributes" in manifest &&
    typeof manifest.contributes === "object" &&
    manifest.contributes !== null &&
    "keybindings" in manifest.contributes &&
    Array.isArray(manifest.contributes.keybindings)
  ) {
    return manifest.contributes.keybindings as readonly Keybinding[];
  }
  throw new Error("package.json has no contributes.keybindings");
};

describe("chords", () => {
  it("splits a key on spaces", () => {
    expect(chords("ctrl+k ctrl+g ctrl+s")).toStrictEqual([
      "ctrl+k",
      "ctrl+g",
      "ctrl+s",
    ]);
    expect(chords("ctrl+p")).toStrictEqual(["ctrl+p"]);
  });
});

describe("unreachable", () => {
  const stage: Keybinding = { command: "git.stage", key: "ctrl+k ctrl+s" };
  const up: Keybinding = { command: "up", key: "ctrl+k", when: "editorFocus" };

  it("lets a later binding with a when clause win only where it applies", () => {
    expect(unreachable([stage, up])).toStrictEqual([]);
  });

  it("reports a binding hidden by a later one without a when clause", () => {
    const always: Keybinding = { command: "up", key: "ctrl+k" };
    expect(unreachable([stage, always])).toStrictEqual([[stage, always]]);
    expect(unreachable([always, stage])).toStrictEqual([[always, stage]]);
  });
});

describe("package.json keybindings", () => {
  it("are all reachable", () => {
    expect(unreachable(contributed())).toStrictEqual([]);
  });

  it("include three and four chord bindings", () => {
    const lengths = contributed().map(({ key }) => chords(key).length);
    expect(lengths).toContain(3);
    expect(lengths).toContain(4);
  });
});
