import { defineConfig } from "tsdown";

// VS Code loads extensions as CommonJS, and the packaged extension ships
// without node_modules. So the bundle is one .cjs file with every dependency
// inlined, except `vscode`, which the extension host provides at runtime.
// `tsdown --minify` makes the release bundle; other builds get a sourcemap.
export default defineConfig(({ minify }) => ({
  deps: {
    alwaysBundle: [/^(?!vscode$)/u],
    neverBundle: ["vscode"],
  },
  dts: false,
  entry: { extension: "src/extension.ts" },
  format: "cjs",
  platform: "node",
  sourcemap: minify !== true,
}));
