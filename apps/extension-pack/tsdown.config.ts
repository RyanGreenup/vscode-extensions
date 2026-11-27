import { defineConfig } from "tsdown";

// VS Code loads extensions as CommonJS, and the packaged pack ships without
// node_modules. So the bundle is one .cjs file, except `vscode`, which the
// extension host provides at runtime.
export default defineConfig({
  deps: { neverBundle: ["vscode"] },
  dts: false,
  entry: { extension: "src/extension.ts" },
  format: "cjs",
  platform: "node",
});
