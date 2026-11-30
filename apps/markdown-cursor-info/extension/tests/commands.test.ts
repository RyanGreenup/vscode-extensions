import type { CursorInspector } from "@ryangreenup/markdown-cursor-info-lib";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Services } from "../src/commands.js";

import manifest from "../package.json" with { type: "json" };
import { commandTable } from "../src/commands.js";

vi.setConfig({ testTimeout: 5000 });

const createServices = (): Services => ({
  inspector: {
    inspect: vi
      .fn<CursorInspector["inspect"]>()
      .mockReturnValue({ elements: [], message: "nothing" }),
  },
});

describe("commandTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists the same commands as contributes.commands in package.json", () => {
    const declared = manifest.contributes.commands.map(
      (entry) => entry.command,
    );

    expect(new Set(Object.keys(commandTable))).toStrictEqual(new Set(declared));
    expect(declared).toHaveLength(Object.keys(commandTable).length);
  });

  it("binds a key to every command, only in markdown editors", () => {
    const bound = manifest.contributes.keybindings.map(
      (entry) => entry.command,
    );

    expect(new Set(bound)).toStrictEqual(new Set(Object.keys(commandTable)));
    for (const binding of manifest.contributes.keybindings) {
      expect(binding.when).toContain("editorLangId == markdown");
    }
  });

  it("describes the element under the cursor", () => {
    const services = createServices();

    const result =
      commandTable["markdown-cursor-info.describeElement"](services)();

    expect(services.inspector.inspect).toHaveBeenCalledOnce();
    expect(result).toStrictEqual({ elements: [], message: "nothing" });
  });
});
