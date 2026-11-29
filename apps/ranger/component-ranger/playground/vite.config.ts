import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Serves the playground from this folder. The component is imported from
// `../src` as source, so edits to the library reload here at once.
export default defineConfig({
  plugins: [solid(), tailwindcss()],
  root: import.meta.dirname,
});
