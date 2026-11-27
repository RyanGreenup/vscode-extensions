import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // The real module only exists inside the extension host.
      vscode: fileURLToPath(
        new URL("tests/fixtures/vscode.ts", import.meta.url),
      ),
    },
  },
  test: { include: ["tests/*.test.ts"] },
});
