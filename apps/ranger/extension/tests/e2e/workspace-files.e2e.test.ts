// Runs the file operations of the browser against the real workspace.fs, in
// the empty folder that vscode-test.config.mjs opens.

import assert from "node:assert/strict";
import { Uri, workspace } from "vscode";

import { createFileBrowser } from "../../src/core/file-browser.js";
import { createFileFinder } from "../../src/core/file-finder.js";
import { createFilePreview } from "../../src/core/file-preview.js";
import {
  createWorkspaceFiles,
  uriId,
} from "../../src/vscode/workspace-files.js";

const port = createWorkspaceFiles();
const browser = createFileBrowser(port);
const finder = createFileFinder(port);
const preview = createFilePreview(port);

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

  it("lists every file below a folder for the finder, skipping .git", async () => {
    await browser.createFolder({ name: ".git", parentId: "0:" });
    await browser.createFile({ name: "HEAD", parentId: "0:.git" });
    await browser.createFolder({ name: "deep", parentId: "0:docs" });
    await browser.createFile({ name: "c.md", parentId: "0:docs/deep" });

    const { files, truncated } = await finder.listFiles({ folderId: "0:" });
    const paths = files.map((file) => file.path).toSorted();

    assert.equal(truncated, false);
    assert.deepEqual(paths, [
      "archive/b copy.md",
      "docs/b.md",
      "docs/deep/c.md",
    ]);
    assert.ok(files.some((file) => file.id === "0:docs/deep/c.md"));
  });

  it("reads the text of a file for the preview, and none of a folder", async () => {
    await workspace.fs.writeFile(
      Uri.joinPath(folderUri(), "docs", "b.md"),
      new TextEncoder().encode("# B\n"),
    );

    assert.equal(await preview.readFile({ id: "0:docs/b.md" }), "# B\n");
    // oxlint-disable-next-line unicorn/no-null -- the protocol says "no text" with null
    assert.equal(await preview.readFile({ id: "0:docs" }), null);
  });

  it("deletes a folder with what it holds", async () => {
    await browser.remove({ ids: ["0:archive"] });

    assert.deepEqual(await childNames("0:"), [".git", "docs"]);
    await assert.rejects(async () => {
      await workspace.fs.stat(Uri.joinPath(folderUri(), "archive"));
    });
  });

  it("gives a file in the workspace its page id, and nothing outside it", () => {
    const file = Uri.joinPath(folderUri(), "docs", "a.md");
    const outside = Uri.file("/not/in/the/workspace.md");

    assert.equal(uriId(file), "0:docs/a.md");
    assert.equal(uriId(folderUri()), "0:");
    assert.equal(uriId(outside), undefined);
  });
});
