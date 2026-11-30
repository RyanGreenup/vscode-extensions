import type { TabToggle } from "@ryangreenup/maximized-tab-lib";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Services } from "../src/commands.js";

import manifest from "../package.json" with { type: "json" };
import { commandTable } from "../src/commands.js";

vi.setConfig({ testTimeout: 5000 });

const createServices = (): Services => ({
  tabToggle: {
    openTab: vi.fn<TabToggle["openTab"]>(),
    toggle: vi.fn<TabToggle["toggle"]>().mockResolvedValue("opened"),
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

  it("binds every keybinding to a command in the table", () => {
    const bound = manifest.contributes.keybindings.map(
      (entry) => entry.command,
    );

    expect(bound.every((id) => id in commandTable)).toBe(true);
  });

  it("toggles the maximized tab", async () => {
    const services = createServices();

    await commandTable["maximized-tab.toggle"](services)();

    expect(services.tabToggle.toggle).toHaveBeenCalledOnce();
  });
});
