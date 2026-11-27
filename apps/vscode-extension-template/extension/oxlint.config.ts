import { base } from "@ryangreenup/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [base],
  ignorePatterns: ["dist-e2e/**", ".vscode-test/**"],
  overrides: [
    {
      // These run under mocha inside VS Code: `describe` and `it` are its
      // globals, and vscode-test.config.mjs sets the timeout.
      files: ["tests/e2e/**"],
      rules: {
        "vitest/prefer-importing-vitest-globals": "off",
        "vitest/require-test-timeout": "off",
      },
    },
  ],
});
