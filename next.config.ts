import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Heavy native/wasm deps used by the PDF OCR fallback (src/lib/server/ocr.ts)
  // must not be bundled by webpack/turbopack.
  serverExternalPackages: ["tesseract.js", "@napi-rs/canvas", "pdfjs-dist"],
};

export default nextConfig;
