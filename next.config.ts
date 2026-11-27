import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // HarfBuzz finds its .wasm file next to itself, so it's loaded from node_modules
  // rather than bundled.
  serverExternalPackages: ["harfbuzzjs"],
  // The PDF reads its fonts and HarfBuzz's .wasm from disk, so they ship with it.
  outputFileTracingIncludes: {
    "/start/declaration-pdf": [
      "./src/server/pdf/fonts/*.ttf",
      "./node_modules/harfbuzzjs/dist/*.wasm",
    ],
    "/sample-declaration.pdf": [
      "./src/server/pdf/fonts/*.ttf",
      "./node_modules/harfbuzzjs/dist/*.wasm",
    ],
  },
};

export default nextConfig;
