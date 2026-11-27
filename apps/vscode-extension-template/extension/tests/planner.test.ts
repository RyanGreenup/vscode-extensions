// Contract tests between the two languages: they run the real Rust binary and
// compare its answers with the TypeScript library. `turbo run test` builds the
// binary first, because the Rust package is a workspace dependency.

import type { EditorLayout } from "@ryangreenup/vscode-extension-template-lib";

import {
  leafRatio,
  withLeafRatio,
} from "@ryangreenup/vscode-extension-template-lib";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

import { bundledBinaryPath, createRustPlanner } from "../src/rust/planner.js";

vi.setConfig({ testTimeout: 10_000 });

const BINARY_NAME =
  process.platform === "win32"
    ? "vscode-extension-template.exe"
    : "vscode-extension-template";
const binaryPath = fileURLToPath(
  new URL(
    `../node_modules/@ryangreenup/vscode-extension-template-rs/target/release/${BINARY_NAME}`,
    import.meta.url,
  ),
);
const planner = createRustPlanner(binaryPath);

const layout: EditorLayout = {
  groups: [
    { size: 600 },
    { groups: [{ size: 100 }, { size: 300 }], size: 400 },
  ],
  orientation: 0,
};

describe("createRustPlanner", () => {
  it("plans frames that end on the layout the TypeScript library computes", async () => {
    const outcome = await planner.plan({
      frames: 6,
      layout,
      leafIndex: 1,
      ratio: 0.5,
    });

    expect(outcome).toMatchObject({ from: 0.25, status: "planned", to: 0.5 });
    expect(outcome).toHaveProperty("frames.length", 6);
    expect(outcome).toHaveProperty(
      "frames[5]",
      withLeafRatio({ layout, leafIndex: 1, ratio: 0.5 }),
    );
  });

  it("moves on to the next preset when no ratio is given", async () => {
    const outcome = await planner.plan({ frames: 1, layout, leafIndex: 0 });

    expect(leafRatio({ layout, leafIndex: 0 })).toBeCloseTo(0.6);
    expect(outcome).toMatchObject({ status: "planned", to: 0.7 });
  });

  it("reports a layout without a split", async () => {
    const single: EditorLayout = { groups: [{ size: 1 }], orientation: 0 };

    await expect(
      planner.plan({ frames: 4, layout: single, leafIndex: 0 }),
    ).resolves.toStrictEqual({ status: "no-split" });
  });

  it("rejects with the binary's own message when it exits with an error", async () => {
    const broken = createRustPlanner(binaryPath);

    await expect(
      broken.plan({ frames: 1, layout, leafIndex: -1 }),
    ).rejects.toThrow(/exited with code 2/u);
  });

  it("rejects when the binary is missing", async () => {
    const missing = createRustPlanner(bundledBinaryPath("/nowhere"));

    await expect(
      missing.plan({ frames: 1, layout, leafIndex: 0 }),
    ).rejects.toThrow(/ENOENT/u);
  });
});

describe("bundledBinaryPath", () => {
  it("points into dist/bin of the extension", () => {
    expect(bundledBinaryPath("/extension")).toContain("/extension/dist/bin/");
  });
});
