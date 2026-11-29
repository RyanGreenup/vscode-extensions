import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// The @rs/* design system packages are vendored as source under vendor/rs
// (copied from the nov-14 component library). These aliases resolve them the
// way tsconfig.json's `paths` does for the type checker.
const vendor = fileURLToPath(new URL("vendor/rs", import.meta.url));

// `vite build` writes one script and one stylesheet with fixed names, so the
// extension can link them from the webview HTML without reading a manifest.
// `vite dev` serves index.html, to work on the page in a plain browser.
export default defineConfig({
  build: {
    modulePreload: false,
    rolldownOptions: {
      input: "src/main.tsx",
      output: {
        assetFileNames: "webview[extname]",
        entryFileNames: "webview.js",
      },
    },
    target: "es2022",
  },
  plugins: [solid({ diagnostics: true }), tailwindcss()],
  resolve: {
    alias: [
      {
        find: "@rs/ranger-modal",
        replacement: `${vendor}/ranger-modal/src/index.ts`,
      },
      {
        // Vite's alias replacement only knows numbered groups.
        // oxlint-disable-next-line prefer-named-capture-group
        find: /^@rs\/ui-(.+)$/u,
        replacement: `${vendor}/ui/$1/src/index.ts`,
      },
    ],
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
