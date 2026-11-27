import { defineConfig } from "vitest/config";

export default defineConfig({
  // Only src/core is unit tested; it never imports `vscode`.
  test: { include: ["tests/*.test.ts"] },
});
