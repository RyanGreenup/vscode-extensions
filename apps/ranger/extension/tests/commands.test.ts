import { describe, expect, it, vi } from "vitest";

import type { RangerDialog } from "../src/vscode/ranger-dialog.js";

import manifest from "../package.json" with { type: "json" };
import { commandTable } from "../src/commands.js";

vi.setConfig({ testTimeout: 5000 });

const createRangerDialog = (): RangerDialog => ({
  dispose: vi.fn<() => void>(),
  toggle: vi.fn<() => Promise<void>>(async () => {
    // Nothing to toggle in a test.
  }),
});

describe("commandTable", () => {
  it("lists the same commands as contributes.commands in package.json", () => {
    const declared = manifest.contributes.commands.map(
      (entry) => entry.command,
    );

    expect(new Set(Object.keys(commandTable))).toStrictEqual(new Set(declared));
    expect(declared).toHaveLength(Object.keys(commandTable).length);
  });

  it("toggles the file browser", async () => {
    const rangerDialog = createRangerDialog();

    await commandTable["ranger.toggle"]({ rangerDialog })();

    expect(rangerDialog.toggle).toHaveBeenCalledOnce();
  });
});
