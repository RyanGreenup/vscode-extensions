import type { SplitResizer } from "@ryangreenup/vscode-extension-template-lib";

import { beforeEach, describe, expect, it, vi } from "vitest";
import { commands, window } from "vscode";

import manifest from "../package.json" with { type: "json" };
import { commandTable } from "../src/commands.js";

vi.setConfig({ testTimeout: 5000 });

const createResizer = (
  result: Awaited<ReturnType<SplitResizer["resize"]>>,
): SplitResizer => ({
  cancel: vi.fn<() => void>(),
  resize: vi.fn<SplitResizer["resize"]>().mockResolvedValue(result),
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

  it("splits the editor to the right", async () => {
    const handler = commandTable["vscode-extension-template.createSplit"]({
      resizer: createResizer("resized"),
    });

    await handler();

    expect(commands.executeCommand).toHaveBeenCalledWith(
      "workbench.action.splitEditorRight",
    );
  });

  it("greets the user", async () => {
    const handler = commandTable["vscode-extension-template.helloWorld"]({
      resizer: createResizer("resized"),
    });

    await handler();

    expect(window.showInformationMessage).toHaveBeenCalledOnce();
  });

  it("passes a numeric ratio on to the resizer", async () => {
    const resizer = createResizer("resized");
    const handler = commandTable["vscode-extension-template.resizeSplit"]({
      resizer,
    });

    await handler(0.7);

    expect(resizer.resize).toHaveBeenCalledWith(0.7);
    expect(window.showInformationMessage).not.toHaveBeenCalled();
  });

  it("cycles the presets when the argument is not a number", async () => {
    const resizer = createResizer("resized");
    const handler = commandTable["vscode-extension-template.resizeSplit"]({
      resizer,
    });

    await handler({ unexpected: true });

    expect(resizer.resize).toHaveBeenCalledWith(undefined);
  });

  it("tells the user when there is no split to resize", async () => {
    const handler = commandTable["vscode-extension-template.resizeSplit"]({
      resizer: createResizer("no-split"),
    });

    await handler();

    expect(window.showInformationMessage).toHaveBeenCalledOnce();
  });
});
