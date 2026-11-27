// Runs the file operations of the browser against the real workspace.fs, in
// the empty folder that vscode-test.config.mjs opens.

import assert from "node:assert/strict";
import { Uri, workspace } from "vscode";

import { createFileBrowser } from "../../src/core/file-browser.js";
import { createWorkspaceFiles } from "../../src/vscode/workspace-files.js";

const browser = createFileBrowser(createWorkspaceFiles());

const folderUri = (): Uri => {
  const [folder] = workspace.workspaceFolders ?? [];
  if (folder === undefined) {
    throw new Error("vscode-test.config.mjs opens no folder");
  }
  return folder.uri;
};

const childNames = async (parentId: string): Promise<string[]> => {
  const nodes = await browser.getChildren({ parentId });
  return nodes.map((node) => node.name).toSorted();
};

describe("file operations on workspace.fs", () => {
  before(async () => {
    const entries = await workspace.fs.readDirectory(folderUri());
    assert.deepEqual(entries, [], "the test folder is not empty");
  });

  it("creates a folder and a file in it", async () => {
    await browser.createFolder({ name: "docs", parentId: "0:" });
    const file = await browser.createFile({ name: "a.md", parentId: "0:docs" });

    assert.equal(file.id, "0:docs/a.md");
    assert.equal(file.size, "0 B");
    assert.deepEqual(await childNames("0:docs"), ["a.md"]);
  });

  it("refuses to create over an existing file", async () => {
    await assert.rejects(
      browser.createFile({ name: "a.md", parentId: "0:docs" }),
      /already exists/u,
    );
  });

  it("renames", async () => {
    await browser.rename({ id: "0:docs/a.md", name: "b.md" });

    assert.deepEqual(await childNames("0:docs"), ["b.md"]);
  });

  it("copies next to itself under a free name", async () => {
    await browser.copy({ ids: ["0:docs/b.md"], targetId: "0:docs" });

    assert.deepEqual(await childNames("0:docs"), ["b copy.md", "b.md"]);
  });

  it("moves into another folder", async () => {
    await browser.createFolder({ name: "archive", parentId: "0:" });
    await browser.move({ ids: ["0:docs/b copy.md"], targetId: "0:archive" });

    assert.deepEqual(await childNames("0:archive"), ["b copy.md"]);
    assert.deepEqual(await childNames("0:docs"), ["b.md"]);
  });

  it("deletes a folder with what it holds", async () => {
    await browser.remove({ ids: ["0:archive"] });

    assert.deepEqual(await childNames("0:"), ["docs"]);
    await assert.rejects(async () => {
      await workspace.fs.stat(Uri.joinPath(folderUri(), "archive"));
    });
  });
});
