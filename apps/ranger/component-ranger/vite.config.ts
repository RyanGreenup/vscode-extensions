import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [solid()],
  build: {
    lib: {
      entry: "src/index.ts",
      fileName: "index",
      formats: ["es"],
    },
    rolldownOptions: {
      // Keep the host's Solid runtime and the design-system dependencies shared.
      external:
        /^(?:@ark-ui\/solid|@lucide\/solid|@solidjs\/web|solid-js|cn|highlight\.js|tailwind-variants)(?:\/|$)/u,
    },
    target: "es2022",
  },
});
