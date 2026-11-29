import { solid } from "@ryangreenup/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [solid],
  ignorePatterns: ["dist/**", "vendor/**"],
});
