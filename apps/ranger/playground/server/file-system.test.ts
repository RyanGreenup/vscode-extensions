import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createPlaygroundFileSystem, MAX_PREVIEW_BYTES } from "./file-system";

vi.setConfig({ testTimeout: 5000 });

const paths = { base: "", root: "" };

describe("createPlaygroundFileSystem", () => {
  beforeAll(async () => {
    paths.base = await mkdtemp(join(tmpdir(), "ranger-playground-"));
    paths.root = join(paths.base, "root");
    const { base, root } = paths;
    await mkdir(join(root, "docs"), { recursive: true });
    await writeFile(join(root, "docs", "a.md"), "# A");
    await writeFile(join(root, "big.txt"), "x".repeat(MAX_PREVIEW_BYTES + 1));
    await writeFile(join(root, "blob.bin"), Buffer.from([1, 0, 2]));
    await writeFile(join(base, "secret.txt"), "outside");
    await symlink(join(base, "secret.txt"), join(root, "escape.txt"));
  });

  afterAll(async () => {
    await rm(paths.base, { force: true, recursive: true });
  });

  it("lists a folder's children with paths as ids", async () => {
    const files = createPlaygroundFileSystem(paths.root);
    const top = await files.list("");
    expect(top.map(({ id, kind }) => `${kind}:${id}`).toSorted()).toStrictEqual(
      [
        "folder:docs",
        "note:big.txt",
        "note:blob.bin",
        "note:escape.txt",
      ].toSorted(),
    );
    const docs = await files.list("docs");
    expect(docs).toMatchObject([
      { id: "docs/a.md", kind: "note", syntax: "markdown" },
    ]);
  });

  it("reads text, and flags long and binary files", async () => {
    const files = createPlaygroundFileSystem(paths.root);
    await expect(files.read("docs/a.md")).resolves.toStrictEqual({
      binary: false,
      text: "# A",
      truncated: false,
    });
    const big = await files.read("big.txt");
    expect(big.truncated).toBe(true);
    expect(big.text).toHaveLength(MAX_PREVIEW_BYTES);
    await expect(files.read("blob.bin")).resolves.toMatchObject({
      binary: true,
    });
  });

  it("refuses ids that leave the root", async () => {
    const files = createPlaygroundFileSystem(paths.root);
    await expect(files.read("../secret.txt")).rejects.toThrow("Not a file id");
    await expect(files.list("..")).rejects.toThrow("Not a file id");
    await expect(files.read("escape.txt")).rejects.toThrow(
      "Outside the playground root",
    );
  });
});
