import { describe, expect, it, vi } from "vitest";

import { createFileBrowser } from "../src/core/file-browser.js";
import { createMemoryFiles } from "./fixtures/memory-files.js";

vi.setConfig({ testTimeout: 5000 });

// The protocol names the top of the browser with a null folder id.
// oxlint-disable-next-line unicorn/no-null -- see above
const TOP: string | null = null;

const TREE = ["0:docs/", "0:docs/a.md", "0:docs/b.md", "0:src/", "0:readme.md"];

const single = (): {
  files: ReturnType<typeof createMemoryFiles>;
  browser: ReturnType<typeof createFileBrowser>;
} => {
  const files = createMemoryFiles(["project"], TREE);
  return { browser: createFileBrowser(files), files };
};

describe("getChildren", () => {
  it("lists the one workspace folder at the top, newest first", async () => {
    const { browser } = single();

    const nodes = await browser.getChildren({ parentId: TOP });

    expect(nodes.map((node) => [node.id, node.kind])).toStrictEqual([
      ["0:readme.md", "note"],
      ["0:src", "folder"],
      ["0:docs", "folder"],
    ]);
  });

  it("gives a file its size and modification time", async () => {
    const { browser } = single();

    const [readme] = await browser.getChildren({ parentId: "0:" });

    expect(readme).toMatchObject({ name: "readme.md", size: "2.0 KB" });
    expect(readme).toHaveProperty("updated");
  });

  it("lists the workspace folders at the top when there are several", async () => {
    const browser = createFileBrowser(createMemoryFiles(["web", "api"], []));

    await expect(browser.getChildren({ parentId: TOP })).resolves.toStrictEqual(
      [
        { id: "0:", kind: "folder", name: "web" },
        { id: "1:", kind: "folder", name: "api" },
      ],
    );
  });

  it("lists nothing when no folder is open", async () => {
    const browser = createFileBrowser(createMemoryFiles([], []));

    await expect(browser.getChildren({ parentId: TOP })).resolves.toStrictEqual(
      [],
    );
  });
});

describe("getPathTo", () => {
  it("leaves out the one workspace folder", () => {
    const { browser } = single();

    expect(browser.getPathTo({ id: "0:docs/a.md" })).toStrictEqual([
      { id: "0:docs", kind: "folder", name: "docs" },
    ]);
  });

  it("starts at the workspace folder when there are several", () => {
    const browser = createFileBrowser(createMemoryFiles(["web", "api"], []));

    expect(browser.getPathTo({ id: "1:src/a.ts" })).toStrictEqual([
      { id: "1:", kind: "folder", name: "api" },
      { id: "1:src", kind: "folder", name: "src" },
    ]);
  });
});

describe("createFile and createFolder", () => {
  it("creates a file at the top of the one workspace folder", async () => {
    const { browser, files } = single();

    const node = await browser.createFile({ name: " new.md ", parentId: TOP });

    expect(node).toMatchObject({
      id: "0:new.md",
      kind: "note",
      name: "new.md",
    });
    expect(files.ids()).toContain("0:new.md");
  });

  it("creates a folder inside another", async () => {
    const { browser, files } = single();

    const node = await browser.createFolder({ name: "lib", parentId: "0:src" });

    expect(node).toStrictEqual({
      id: "0:src/lib",
      kind: "folder",
      name: "lib",
    });
    expect(files.ids()).toContain("0:src/lib");
  });

  it("refuses a name that is taken", async () => {
    const { browser } = single();

    await expect(
      browser.createFile({ name: "a.md", parentId: "0:docs" }),
    ).rejects.toThrow("already exists");
  });

  it("refuses the top when there are several workspace folders", async () => {
    const browser = createFileBrowser(createMemoryFiles(["web", "api"], []));

    await expect(
      browser.createFolder({ name: "x", parentId: TOP }),
    ).rejects.toThrow("Choose a workspace folder first");
  });
});

describe("rename", () => {
  it("renames in place", async () => {
    const { browser, files } = single();

    await browser.rename({ id: "0:docs", name: "notes" });

    expect(files.ids()).toStrictEqual([
      "0:notes",
      "0:notes/a.md",
      "0:notes/b.md",
      "0:readme.md",
      "0:src",
    ]);
  });

  it("refuses a workspace folder", async () => {
    const { browser } = single();

    await expect(browser.rename({ id: "0:", name: "x" })).rejects.toThrow(
      "Cannot rename a workspace folder",
    );
  });
});

describe("remove", () => {
  it("removes files and folders with what they hold", async () => {
    const { browser, files } = single();

    await browser.remove({ ids: ["0:docs", "0:readme.md"] });

    expect(files.ids()).toStrictEqual(["0:src"]);
  });
});

describe("move", () => {
  it("moves items into a folder", async () => {
    const { browser, files } = single();

    await browser.move({
      ids: ["0:docs/a.md", "0:readme.md"],
      targetId: "0:src",
    });

    expect(files.ids()).toStrictEqual([
      "0:docs",
      "0:docs/b.md",
      "0:src",
      "0:src/a.md",
      "0:src/readme.md",
    ]);
  });

  it("refuses to move a folder into itself", async () => {
    const { browser } = single();

    await expect(
      browser.move({ ids: ["0:docs"], targetId: "0:docs" }),
    ).rejects.toThrow("Cannot move a folder into itself");
  });
});

describe("copy", () => {
  it("copies into another folder under the same name", async () => {
    const { browser, files } = single();

    await browser.copy({ ids: ["0:docs"], targetId: "0:src" });

    expect(files.ids()).toContain("0:src/docs/b.md");
    expect(files.ids()).toContain("0:docs/b.md");
  });

  it("picks free names for copies into the same folder", async () => {
    const { browser, files } = single();

    await browser.copy({
      ids: ["0:docs/a.md", "0:docs/a.md"],
      targetId: "0:docs",
    });

    expect(files.ids()).toStrictEqual(
      expect.arrayContaining(["0:docs/a copy.md", "0:docs/a copy 2.md"]),
    );
  });

  it("refuses to copy a folder into itself", async () => {
    const { browser } = single();

    await expect(
      browser.copy({ ids: ["0:docs"], targetId: "0:docs" }),
    ).rejects.toThrow("Cannot copy a folder into itself");
  });
});
