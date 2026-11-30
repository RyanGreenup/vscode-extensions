import { describe, expect, it, vi } from "vitest";

import {
  createFilePreview,
  MAX_PREVIEW_BYTES,
} from "../src/core/file-preview.js";
import { createMemoryFiles } from "./fixtures/memory-files.js";

vi.setConfig({ testTimeout: 5000 });

const TREE = ["0:docs/", "0:docs/a.md", "0:logo.png", "0:big.txt"];

const preview = createFilePreview(
  createMemoryFiles(["project"], TREE, {
    "0:big.txt": "x".repeat(MAX_PREVIEW_BYTES + 10),
    "0:docs/a.md": "# Title\n",
    "0:logo.png": "\u0089PNG\u0000\u0000",
  }),
);

describe("readFile", () => {
  it("reads the text of a file", async () => {
    await expect(preview.readFile({ id: "0:docs/a.md" })).resolves.toBe(
      "# Title\n",
    );
  });

  it("reads no more than the preview limit", async () => {
    const text = await preview.readFile({ id: "0:big.txt" });

    expect(text).toHaveLength(MAX_PREVIEW_BYTES);
  });

  it("shows nothing for a binary file", async () => {
    await expect(preview.readFile({ id: "0:logo.png" })).resolves.toBeNull();
  });

  it("shows nothing for a folder", async () => {
    await expect(preview.readFile({ id: "0:docs" })).resolves.toBeNull();
  });

  it("fails for a file that is gone", async () => {
    await expect(preview.readFile({ id: "0:missing.md" })).rejects.toThrow(
      "not found",
    );
  });
});
