// The bridge to the Rust logic. The extension ships the Rust CLI as a binary
// (see tsdown.config.ts) and runs it as a child process: the editor layout
// goes in on stdin as JSON, and the planned frames come back on stdout.

import type {
  ResizePlanner,
  ResizePlanRequest,
} from "@ryangreenup/vscode-extension-template-lib";

import { parseResizePlanOutcome } from "@ryangreenup/vscode-extension-template-lib";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { join } from "node:path";
import { text } from "node:stream/consumers";

const BINARY_NAME = "vscode-extension-template";

const planArguments = (request: ResizePlanRequest): string[] => [
  "--format",
  "json",
  "resize-plan",
  "--leaf-index",
  String(request.leafIndex),
  "--frames",
  String(request.frames),
  ...(request.ratio === undefined ? [] : ["--ratio", String(request.ratio)]),
];

/**
 * Locate the Rust binary that the build copies into the extension.
 *
 * @param extensionPath - The directory the extension is installed in.
 * @returns The absolute path of the binary for this platform.
 */
export const bundledBinaryPath = (extensionPath: string): string =>
  join(
    extensionPath,
    "dist",
    "bin",
    process.platform === "win32" ? `${BINARY_NAME}.exe` : BINARY_NAME,
  );

/**
 * Create a resize planner that is backed by the Rust CLI.
 *
 * @param binaryPath - The path of the Rust binary to run.
 * @returns The planner. Its plan() rejects when the binary is missing, exits
 * with an error, or prints something that is not a resize plan outcome.
 */
export const createRustPlanner = (binaryPath: string): ResizePlanner => ({
  plan: async (request) => {
    const child = spawn(binaryPath, planArguments(request));
    child.stdin.end(JSON.stringify(request.layout));
    // once() rejects when the process cannot start, such as a missing binary.
    const [stdout, stderr, closed] = await Promise.all([
      text(child.stdout),
      text(child.stderr),
      once(child, "close"),
    ]);
    const exitCode: unknown = closed[0];
    if (exitCode !== 0) {
      throw new Error(
        `${BINARY_NAME} exited with code ${String(exitCode)}: ${stderr.trim()}`,
      );
    }
    const outcome: unknown = JSON.parse(stdout);

    return parseResizePlanOutcome(outcome);
  },
});
