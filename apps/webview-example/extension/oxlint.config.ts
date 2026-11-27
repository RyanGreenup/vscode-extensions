import { base } from "@ryangreenup/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [base],
  ignorePatterns: ["dist-e2e/**", ".vscode-test/**"],
  overrides: [
    {
      // These run under mocha inside VS Code: `describe` and `it` are its
      // globals, vscode-test.config.mjs sets the timeout, and the assertions
      // come from node:assert, which the sonarjs rule does not recognise.
      // Mocha's before() is a hook, but the vitest rule only knows vitest's.
      files: ["tests/e2e/**"],
      rules: {
        "sonarjs/assertions-in-tests": "off",
        "vitest/prefer-importing-vitest-globals": "off",
        "vitest/require-hook": "off",
        "vitest/require-test-timeout": "off",
      },
    },
  ],
});
