import { beforeEach, describe, expect, it, vi } from "vitest";
import { commands, workspace } from "vscode";

import { workbenchHost } from "../src/vscode/workbench.js";

vi.setConfig({ testTimeout: 5000 });

// The fixture behind the `vscode` alias hands out one shared settings object.
const getSetting = vi.spyOn(workspace.getConfiguration(), "get");

describe("workbenchHost", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports the focused group and the group count", () => {
    expect(workbenchHost.activeGroupIndex()).toBe(1);
    expect(workbenchHost.groupCount()).toBe(2);
  });

  it("reads and writes the layout through VS Code commands", async () => {
    const layout = { groups: [], orientation: 0 } as const;
    vi.mocked(commands.executeCommand).mockResolvedValue(layout);

    await expect(workbenchHost.getLayout()).resolves.toBe(layout);

    await workbenchHost.setLayout(layout);

    expect(commands.executeCommand).toHaveBeenLastCalledWith(
      "vscode.setEditorLayout",
      layout,
    );
  });

  it("uses the configured animation duration", () => {
    getSetting.mockReturnValueOnce("off").mockReturnValueOnce(350);

    expect(workbenchHost.animationDurationMs()).toBe(350);
  });

  it("resizes instantly when reduced motion is on", () => {
    getSetting.mockReturnValueOnce("on");

    expect(workbenchHost.animationDurationMs()).toBe(0);
  });
});
