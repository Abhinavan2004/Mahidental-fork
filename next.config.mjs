const preview = process.env.MAHI_STATIC_PREVIEW === "1";
export default {
  ...(preview ? { output: "export", images: { unoptimized: true } } : { images: { formats: ["image/avif", "image/webp"] } }),
  compress: true,
  env: { NEXT_PUBLIC_STATIC_PREVIEW: preview ? "1" : "0" },
  distDir: process.env.MAHI_DEV ? ".next-dev" : ".next",
  devIndicators: false,
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: { cpus: 2 },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/(art|models|fonts)/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/:file*.webp",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};
