/// <reference types="vitest/config" />
import solid from "@solidjs/vite-plugin";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { playwright } from "@vitest/browser-playwright";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
const dirname =
  typeof __dirname !== "undefined"
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

// More info at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon
export default defineConfig({
  // Turnkey client mode: no index.html and no mount file — the plugin generates
  // the entries around src/App.tsx (wrapped in src/Document.tsx) and `vite build`
  // prerenders the shell into a purely static dist/client.
  plugins: [
    tailwindcss(),
    // Generates src/routeTree.gen.ts from src/routes; must be registered
    // before solid().
    tanstackRouter({
      target: "solid",
      autoCodeSplitting: true,
    }),
    // Client mode only: TanStack's SSR needs per-request router wiring the
    // generated streaming entry doesn't perform — see the README's SSR note.
    solid({
      start: true,
      diagnostics: true,
    }),
  ],
  server: {
    port: 3000,
  },
  build: {
    target: "esnext",
    assetsInlineLimit: 0,
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          environment: "jsdom",
          globals: false,
          setupFiles: ["./vitest-setup.ts"],
          // if you have few tests, try commenting this
          // out to improve performance:
          isolate: false,
        },
      },
      {
        // Not `true`: the app's solid() plugin must not load here, because the
        // Storybook framework adds its own Solid compiler plugin.
        extends: "./.storybook/vite.config.ts",
        plugins: [
          // The plugin will run tests for the stories defined in your Storybook config
          // See options at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon#storybooktest
          storybookTest({
            configDir: path.join(dirname, ".storybook"),
          }),
        ],
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [
              {
                browser: "chromium",
              },
            ],
          },
        },
      },
    ],
  },
});
