import { defineConfig } from "tsdown";

// Bundles the end-to-end tests for the extension host. Mocha is supplied by
// @vscode/test-cli, and `vscode` by the extension host.
export default defineConfig({
  deps: {
    alwaysBundle: [/^(?!vscode$)/u],
    neverBundle: ["vscode"],
  },
  dts: false,
  entry: ["tests/e2e/*.e2e.test.ts"],
  format: "cjs",
  outDir: "dist-e2e",
  platform: "node",
});
