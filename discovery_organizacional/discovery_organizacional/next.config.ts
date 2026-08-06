import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // pdf-parse, pdf-to-img, pdfjs-dist e sharp usam bindings nativos do Node.js
  // que quebram quando bundladas pelo webpack — mantê-los como external
  // garante que o require() em runtime aponte para node_modules diretamente.
  serverExternalPackages: ["pdf-parse", "pdf-to-img", "pdfjs-dist", "sharp", "@napi-rs/canvas", "mammoth", "@plussub/srt-vtt-parser"],
  // libvips (@img/sharp-libvips-*), @napi-rs/canvas-* e pdfjs-dist não entram no file trace do standalone
  outputFileTracingIncludes: {
    "/*": [
      "./node_modules/sharp/**/*",
      "./node_modules/@img/**/*",
      "./node_modules/@napi-rs/**/*",
      "./node_modules/pdf-to-img/**/*",
      "./node_modules/pdfjs-dist/**/*",
    ],
  },
};

export default nextConfig;
