import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // HarfBuzz finds its .wasm file next to itself, so it's loaded from node_modules
  // rather than bundled.
  serverExternalPackages: ["harfbuzzjs"],
  // Standard protections: no embedding in other sites, no type guessing, no full page
  // address sent elsewhere, and the microphone only for this site.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "microphone=(self), camera=(), geolocation=()",
          },
        ],
      },
    ];
  },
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
