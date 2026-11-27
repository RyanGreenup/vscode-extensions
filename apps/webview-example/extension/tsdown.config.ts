import { defineConfig } from "tsdown";

// VS Code loads extensions as CommonJS, and the packaged extension ships
// without node_modules. So the bundle is one .cjs file with every dependency
// inlined, except `vscode`, which the extension host provides at runtime.
// The built page of the web package is copied next to it as dist/webview/;
// the workspace dependency on that package makes turbo build it first.
// `tsdown --minify` makes the release bundle; other builds get a sourcemap.
const WEB_DIST = "node_modules/@ryangreenup/webview-example-web/dist";

export default defineConfig(({ minify }) => ({
  copy: [{ from: `${WEB_DIST}/*`, to: "dist/webview" }],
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
