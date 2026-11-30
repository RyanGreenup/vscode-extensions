import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Serves the playground from this folder. The component is imported from
// `../src` as source, so edits to the library reload here at once.
//
// Start mode generates the entries around src/app.tsx, wrapped in
// src/document.tsx, so there is no index.html or mount file. It also detects
// @solidjs/start-devtools and wraps the app in its toolbar during `vite dev`.
export default defineConfig({
  plugins: [
    solid({
      diagnostics: true,
      // vault-fs.ts is a "use server" module: the ranger reads the disk.
      serverFunctions: true,
      start: { document: "src/document.tsx" },
    }),
    tailwindcss(),
  ],
  root: import.meta.dirname,
});
