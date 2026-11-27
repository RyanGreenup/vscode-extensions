import { defineConfig } from "tsdown";

// VS Code loads extensions as CommonJS, and the packaged extension ships
// without node_modules. So the bundle is one .cjs file with every dependency
// inlined, except `vscode`, which the extension host provides at runtime.
// The Rust CLI is copied next to it as dist/bin/, for src/rust/planner.ts to
// run; the workspace dependency on the Rust package makes turbo build it first.
// `tsdown --minify` makes the release bundle; other builds get a sourcemap.
const RUST_RELEASE_DIR =
  "node_modules/@ryangreenup/vscode-extension-template-rs/target/release";
const RUST_BINARY =
  process.platform === "win32"
    ? "vscode-extension-template.exe"
    : "vscode-extension-template";

export default defineConfig(({ minify }) => ({
  copy: [{ from: `${RUST_RELEASE_DIR}/${RUST_BINARY}`, to: "dist/bin" }],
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
