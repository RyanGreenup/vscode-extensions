import { afterEach, describe, expect, it, vi } from "vitest";

import { createWorkbenchOrgHost } from "../src/vscode/org-host.js";
import { commands, window, workspace } from "./fixtures/vscode.js";

vi.setConfig({ testTimeout: 5000 });

const ID = "file:///notes.md";

const regions = {
  open: vi.fn<() => Promise<void>>(() => Promise.resolve()),
};

const editorAt = (
  selection: Readonly<{ end: number; start: number }>,
): NonNullable<typeof window.activeTextEditor> => ({
  document: {
    getText: () => "| a |\nprose",
    languageId: "markdown",
    lineAt: () => ({ text: "| a |" }),
    uri: { path: "/notes.md", toString: () => ID },
  },
  revealRange: vi.fn<() => void>(),
  selection: {
    active: { character: selection.end, line: 0 },
    end: { character: selection.end, line: 0 },
    isEmpty: selection.start === selection.end,
    start: { character: selection.start, line: 0 },
  },
});

describe("createWorkbenchOrgHost", () => {
  afterEach(() => {
    vi.clearAllMocks();
    window.activeTextEditor = undefined;
  });

  it("has no document without an editor", () => {
    expect(createWorkbenchOrgHost(regions).activeDocument()).toBeUndefined();
  });

  it("reads the cursor, and the selection only when there is one", () => {
    window.activeTextEditor = editorAt({ end: 3, start: 1 });
    const host = createWorkbenchOrgHost(regions);

    expect(host.activeDocument()).toStrictEqual({
      cursor: { character: 3, line: 0 },
      id: ID,
      isMarkdown: true,
      path: "/notes.md",
      selection: {
        end: { character: 3, line: 0 },
        start: { character: 1, line: 0 },
      },
      text: "| a |\nprose",
    });

    window.activeTextEditor = editorAt({ end: 2, start: 2 });

    expect(host.activeDocument()?.selection).toBeUndefined();
  });

  it("applies edits as one workspace edit", async () => {
    const host = createWorkbenchOrgHost(regions);

    await expect(
      host.applyEdits(ID, [
        {
          newText: "x",
          range: {
            end: { character: 1, line: 0 },
            start: { character: 0, line: 0 },
          },
        },
      ]),
    ).resolves.toBe(true);
    expect(workspace.applyEdit).toHaveBeenCalledOnce();
  });

  it("enters vscode-neovim's insert mode only when asked", () => {
    window.activeTextEditor = editorAt({ end: 0, start: 0 });
    const host = createWorkbenchOrgHost(regions);

    host.placeCursor(ID, {
      position: { character: 1, line: 0 },
      startInsert: false,
    });

    expect(commands.executeCommand).not.toHaveBeenCalled();

    host.placeCursor(ID, {
      position: { character: 5, line: 0 },
      startInsert: true,
    });

    expect(commands.executeCommand).toHaveBeenCalledWith(
      "vscode-neovim.lua",
      "vim.api.nvim_win_set_cursor(0, { 1, 0 }); vim.cmd.startinsert({ bang = true })",
    );
  });

  it("falls back to the library's settings", () => {
    expect(createWorkbenchOrgHost(regions).settings()).toMatchObject({
      footnoteKeyLength: 7,
      keepWithinList: true,
      outputMode: "stdout",
    });
  });

  it("warns without waiting, and hands regions to the region editor", async () => {
    const host = createWorkbenchOrgHost(regions);

    host.warn("nope");
    await host.openRegion({
      cursor: { character: 0, line: 0 },
      path: "/x.md",
      save: () => Promise.resolve(true),
      sourceId: ID,
      text: "",
    });

    expect(window.showWarningMessage).toHaveBeenCalledWith("nope");
    expect(regions.open).toHaveBeenCalledOnce();
  });
});
