import { solid } from "@ryangreenup/oxlint-config";
import { defineConfig } from "oxlint";

// vendor/ is a copy of the nov-14 component library, linted there.
export default defineConfig({
  extends: [solid],
  ignorePatterns: ["dist/**", "vendor/**"],
});
