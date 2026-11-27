import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Vite config for Storybook only (dev server, static build and story tests).
// It deliberately leaves out the app's router and Solid Start plugins.
//
// Do not add solid() here: storybook-solidjs-vite adds the Solid compiler
// itself by importing "vite-plugin-solid", which package.json aliases to
// @solidjs/vite-plugin (the Solid 2 compiler). Adding it twice compiles JSX
// twice.
export default defineConfig({
  plugins: [tailwindcss()],
});
