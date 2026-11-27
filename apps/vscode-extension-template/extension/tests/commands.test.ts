import type { SplitResizer } from "@ryangreenup/vscode-extension-template-lib";

import { beforeEach, describe, expect, it, vi } from "vitest";
import { commands, window } from "vscode";

import type { Services } from "../src/commands.js";

import manifest from "../package.json" with { type: "json" };
import { commandTable } from "../src/commands.js";

vi.setConfig({ testTimeout: 5000 });

type ResizeResult = Awaited<ReturnType<SplitResizer["resize"]>>;

const createResizer = (result: ResizeResult): SplitResizer => ({
  cancel: vi.fn<() => void>(),
  resize: vi.fn<SplitResizer["resize"]>().mockResolvedValue(result),
});

const createServices = (result: ResizeResult = "resized"): Services => ({
  resizer: createResizer(result),
  rustResizer: createResizer(result),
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
    const handler =
      commandTable["vscode-extension-template.createSplit"](createServices());

    await handler();

    expect(commands.executeCommand).toHaveBeenCalledWith(
      "workbench.action.splitEditorRight",
    );
  });

  it("greets the user", async () => {
    const handler =
      commandTable["vscode-extension-template.helloWorld"](createServices());

    await handler();

    expect(window.showInformationMessage).toHaveBeenCalledOnce();
  });

  it("passes a numeric ratio on to the resizer", async () => {
    const services = createServices();
    const handler =
      commandTable["vscode-extension-template.resizeSplit"](services);

    await handler(0.7);

    expect(services.resizer.resize).toHaveBeenCalledWith(0.7);
    expect(services.rustResizer.resize).not.toHaveBeenCalled();
    expect(window.showInformationMessage).not.toHaveBeenCalled();
  });

  it("cycles the presets when the argument is not a number", async () => {
    const services = createServices();
    const handler =
      commandTable["vscode-extension-template.resizeSplit"](services);

    await handler({ unexpected: true });

    expect(services.resizer.resize).toHaveBeenCalledWith(undefined);
  });

  it("tells the user when there is no split to resize", async () => {
    const handler = commandTable["vscode-extension-template.resizeSplit"](
      createServices("no-split"),
    );

    await handler();

    expect(window.showInformationMessage).toHaveBeenCalledOnce();
  });

  it("sends the -rs command to the Rust-backed resizer", async () => {
    const services = createServices();
    const handler =
      commandTable["vscode-extension-template.resizeSplit-rs"](services);

    await handler(0.3);

    expect(services.rustResizer.resize).toHaveBeenCalledWith(0.3);
    expect(services.resizer.resize).not.toHaveBeenCalled();
  });

  it("shows the error when the Rust planner fails", async () => {
    const services = createServices();
    vi.mocked(services.rustResizer.resize).mockRejectedValue(
      new Error("spawn ENOENT"),
    );
    const handler =
      commandTable["vscode-extension-template.resizeSplit-rs"](services);

    await handler();

    expect(window.showErrorMessage).toHaveBeenCalledWith(
      "The Rust resize planner failed: spawn ENOENT",
    );
  });

  it("shows a failure that is not an Error as text", async () => {
    const services = createServices();
    vi.mocked(services.rustResizer.resize).mockRejectedValue("stopped");
    const handler =
      commandTable["vscode-extension-template.resizeSplit-rs"](services);

    await handler();

    expect(window.showErrorMessage).toHaveBeenCalledWith(
      "The Rust resize planner failed: stopped",
    );
  });
});
