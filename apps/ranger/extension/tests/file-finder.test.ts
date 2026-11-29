import { describe, expect, it, vi } from "vitest";

import { createFileFinder } from "../src/core/file-finder.js";
import { createMemoryFiles } from "./fixtures/memory-files.js";

vi.setConfig({ testTimeout: 5000 });

// The protocol names the top of the browser with a null folder id.
// oxlint-disable-next-line unicorn/no-null -- see above
const TOP: string | null = null;

const TREE = [
  "0:docs/",
  "0:docs/a.md",
  "0:docs/deep/",
  "0:docs/deep/b.md",
  "0:readme.md",
];

describe("listFiles", () => {
  it("lists every file below a folder, with paths relative to it", async () => {
    const finder = createFileFinder(createMemoryFiles(["project"], TREE));

    await expect(
      finder.listFiles({ folderId: "0:docs" }),
    ).resolves.toStrictEqual({
      files: [
        { id: "0:docs/a.md", path: "a.md" },
        { id: "0:docs/deep/b.md", path: "deep/b.md" },
      ],
      truncated: false,
    });
  });

  it("lists the one workspace folder from the top", async () => {
    const finder = createFileFinder(createMemoryFiles(["project"], TREE));

    const { files } = await finder.listFiles({ folderId: TOP });

    expect(files.map((file) => file.path)).toStrictEqual([
      "docs/a.md",
      "docs/deep/b.md",
      "readme.md",
    ]);
  });

  it("starts each path with its workspace folder when there are several", async () => {
    const finder = createFileFinder(
      createMemoryFiles(["web", "api"], ["0:a.ts", "1:b.ts"]),
    );

    const { files } = await finder.listFiles({ folderId: TOP });

    expect(files).toStrictEqual([
      { id: "0:a.ts", path: "web/a.ts" },
      { id: "1:b.ts", path: "api/b.ts" },
    ]);
  });
});
