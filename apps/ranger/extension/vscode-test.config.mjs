import { defineConfig } from "@vscode/test-cli";
import { mkdir, mkdtemp } from "node:fs/promises";
import { join } from "node:path";

// A fresh, empty folder for the file browser to work in. It sits in
// .vscode-test, on the same file system as the home folder, so deleting to
// the trash works there (it does not on a tmpfs /tmp).
const freshFolder = async () => {
  const scratch = join(import.meta.dirname, ".vscode-test", "workspaces");
  await mkdir(scratch, { recursive: true });
  return mkdtemp(join(scratch, "ranger-"));
};

// Runs the bundled end-to-end tests inside a downloaded VS Code, with this
// package loaded as the extension under development.
export default defineConfig({
  files: "dist-e2e/**/*.e2e.test.cjs",
  mocha: { timeout: 20_000, ui: "bdd" },
  workspaceFolder: await freshFolder(),
});
