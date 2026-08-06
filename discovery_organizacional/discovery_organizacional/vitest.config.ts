import path from "path";
import { fileURLToPath } from "url";
import { defineConfig, type Plugin } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

/** Vite não propaga alias para sub-imports de `openai/helpers/zod.mjs` (zod/v4). */
function resolveZodV4(): Plugin {
  const zodV4 = path.resolve(root, "./node_modules/zod/v4/index.js");
  return {
    name: "resolve-zod-v4",
    resolveId(id) {
      if (id === "zod/v4") return zodV4;
      return null;
    },
  };
}

export default defineConfig({
  plugins: [resolveZodV4()],
  root,
  test: {
    environment: "node",
    pool: "forks",
    exclude: [
      "**/node_modules/**",
      "**/.next/**",
      "**/.planning/spikes/**",
      "**/dist/**",
      "**/e2e/**",
    ],
    server: {
      deps: {
        external: ["bcrypt"],
        inline: [
          "zod",
          "openai",
          "@xyflow/react",
          "d3-shape",
          "d3-path",
          "svgson",
          "cheerio",
          "xml-reader",
          "deep-rename-keys",
          "pdfjs-dist",
          "pdfjs-dist/legacy/build/pdf.mjs",
        ],
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(root, "./src"),
      zod: path.resolve(root, "./node_modules/zod/index.js"),
      "zod/v4": path.resolve(root, "./node_modules/zod/v4/index.js"),
      svgson: path.resolve(root, "./node_modules/svgson/dist/svgson.esm.js"),
    },
  },
});
