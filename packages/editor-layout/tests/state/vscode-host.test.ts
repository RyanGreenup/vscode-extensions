import { describe, expect, it, vi } from "vitest";

import type { VsCodeLayoutApi } from "../../src/index.js";

import { vsCodeLayoutHost } from "../../src/index.js";

vi.setConfig({ testTimeout: 5000 });

describe("vsCodeLayoutHost", () => {
  it("reads and writes the layout through the editor layout commands", async () => {
    const layout = { groups: [{ size: 1 }], orientation: 0 };
    const executeCommand = vi
      .fn<(command: string, ...rest: unknown[]) => Promise<unknown>>()
      .mockResolvedValue(layout);
    const api: VsCodeLayoutApi = {
      // The real executeCommand is generic in its result.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      commands: {
        executeCommand,
      } as unknown as VsCodeLayoutApi["commands"],
      window: { tabGroups: { all: ["a", "b"] } },
    };
    const host = vsCodeLayoutHost(api, () => 150);

    await expect(host.getLayout()).resolves.toBe(layout);
    await host.setLayout({ groups: [], orientation: 1 });

    expect(executeCommand).toHaveBeenCalledWith("vscode.getEditorLayout");
    expect(executeCommand).toHaveBeenCalledWith("vscode.setEditorLayout", {
      groups: [],
      orientation: 1,
    });
    expect(host.groupCount()).toBe(2);
    expect(host.animationDurationMs()).toBe(150);
  });
});
