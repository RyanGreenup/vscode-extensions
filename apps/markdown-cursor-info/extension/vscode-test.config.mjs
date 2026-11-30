import { defineConfig } from "@vscode/test-cli";

// Runs the bundled end-to-end tests inside a downloaded VS Code, with this
// package loaded as the extension under development.
export default defineConfig({
  files: "dist-e2e/**/*.e2e.test.cjs",
  mocha: { timeout: 20_000, ui: "bdd" },
});
