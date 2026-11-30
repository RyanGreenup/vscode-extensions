import { base } from "@ryangreenup/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [base],
  overrides: [
    {
      // neverthrow names its test-only unwrappers with a leading underscore.
      files: ["tests/**/*.ts"],
      rules: {
        "eslint/no-underscore-dangle": [
          "error",
          { allow: ["_unsafeUnwrap", "_unsafeUnwrapErr"] },
        ],
      },
    },
  ],
});
