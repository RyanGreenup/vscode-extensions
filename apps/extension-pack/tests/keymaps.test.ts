import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

import type { Keymap } from "../src/core/keymaps.js";

import { prefixClashes } from "../src/core/keymaps.js";

vi.setConfig({ testTimeout: 5000 });

const initLua = await readFile(
  new URL("../nvim/init.lua", import.meta.url),
  "utf8",
);

// Matches `map("n", "<lhs>"` and `map({ "n", "x" }, "<lhs>"`.
const MAP_CALL = /^map\((?<modes>"[a-z]+"|\{[^}]*\}),\s*"(?<lhs>[^"]+)"/gmu;

const initKeymaps = (): readonly Keymap[] =>
  [...initLua.matchAll(MAP_CALL)].flatMap(({ groups }) => {
    const lhs = (groups?.["lhs"] ?? "").replaceAll("<leader>", " ");
    const modes = [
      ...(groups?.["modes"] ?? "").matchAll(/"(?<mode>[a-z]+)"/gu),
    ];
    return modes.map((match) => ({ lhs, mode: match.groups?.["mode"] ?? "" }));
  });

describe("prefixClashes", () => {
  it("reports a mapping that starts a longer one in the same mode", () => {
    const save = { lhs: " w", mode: "n" };
    const split = { lhs: " wv", mode: "n" };
    expect(prefixClashes([save, split])).toStrictEqual([
      { longer: split, shorter: save },
    ]);
  });

  it("ignores other modes and mappings that only share a start", () => {
    expect(
      prefixClashes([
        { lhs: " w", mode: "x" },
        { lhs: " wv", mode: "n" },
        { lhs: " ws", mode: "n" },
      ]),
    ).toStrictEqual([]);
  });
});

describe("nvim/init.lua", () => {
  it("finds the mappings", () => {
    expect(initKeymaps()).toContainEqual({ lhs: " qq", mode: "n" });
    expect(initKeymaps()).toContainEqual({ lhs: " rr", mode: "x" });
  });

  it("has no mapping that makes Neovim wait", () => {
    expect(prefixClashes(initKeymaps())).toStrictEqual([]);
  });
});
