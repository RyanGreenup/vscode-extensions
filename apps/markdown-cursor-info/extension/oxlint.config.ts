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
      files: ["tests/e2e/**"],
      rules: {
        "sonarjs/assertions-in-tests": "off",
        "vitest/prefer-importing-vitest-globals": "off",
        "vitest/require-test-timeout": "off",
      },
    },
    {
      // A fake of the `vscode` module has to mirror its shape: several
      // classes in one module, and constructors as wide as the real ones.
      files: ["tests/fixtures/vscode.ts"],
      rules: {
        "eslint/max-classes-per-file": "off",
        "eslint/max-params": "off",
        "import/exports-last": "off",
      },
    },
  ],
});
