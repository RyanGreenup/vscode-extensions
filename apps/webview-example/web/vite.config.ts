import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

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
  plugins: [solid()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
