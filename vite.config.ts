import { defineConfig } from "vite";

// One output file per source file, with lit left as an import so apps share
// one copy. Type declarations come from tsc (see the build script).
export default defineConfig({
  build: {
    lib: {
      entry: ["src/oklch.ts", "src/oklch-wheel.ts", "src/oklch-palette.ts"],
      formats: ["es"],
    },
    rollupOptions: {
      external: [/^lit($|\/)/],
      output: { preserveModules: true, preserveModulesRoot: "src", entryFileNames: "[name].js" },
    },
  },
});
