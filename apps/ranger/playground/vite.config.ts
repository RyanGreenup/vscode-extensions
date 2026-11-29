import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

import { rangerFileSystem } from "./server/vite-plugin";

export default defineConfig(({ mode }) => {
  // The folder the playground browses: RANGER_ROOT from the environment or
  // a .env file, else the working directory.
  const cwd = process.cwd();
  const root = loadEnv(mode, cwd, "RANGER_")["RANGER_ROOT"] ?? cwd;
  return {
    plugins: [
      solid({ diagnostics: true }),
      tailwindcss(),
      rangerFileSystem(root),
    ],
    test: {
      environment: "node",
      include: ["server/**/*.test.ts", "src/**/*.test.{ts,tsx}"],
    },
  };
});
