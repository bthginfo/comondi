import type { NextConfig } from "next";

// The image optimizer only accepts this website's own Blob store, so it cannot be used to process images from other stores.
const blobStore =
  /^vercel_blob_rw_([a-z\d]+)_/i.exec(process.env.BLOB_READ_WRITE_TOKEN || "")?.[1]?.toLowerCase() ||
  "lzivon9se7zrnxwu";
// The typefaces in /cms-fonts are requested with ?v=<content version> (src/lib/font-preload.ts) and cached for good under
// that address. The plain address (documents of earlier versions) is reused for a day, then refreshed in the background.
// This website caches only this folder that way; the starter's list also names assets, media and placeholders.
const publicAssetDirs = "cms-fonts";
const publicAsset = `/:dir(${publicAssetDirs})/:file(.+\\.\\w+)`;
const dailyCache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
const immutableCache = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];

const config: NextConfig = {
  async redirects() {
    return [
      { source: "/home.html", destination: "/", permanent: true },
      { source: "/whats-new.html", destination: "/aktuelles", permanent: true },
      { source: "/impressum.html", destination: "/impressum", permanent: true },
      { source: "/datenschutz.html", destination: "/datenschutz", permanent: true },
      { source: "/news/:slug.html", destination: "/aktuelles/:slug", permanent: true },
    ];
  },
  poweredByHeader: false,
  // The Presentation Studio composes its document from the kit sources at runtime (engine, styles, library, guide) and
  // embeds the website's fonts (TrueType files of the CMS typefaces in src/assets/flyer-fonts).
  outputFileTracingIncludes: {
    "/api/presentations/studio/\\[id\\]": [
      "./src/lib/presentation-studio/kit/**/*",
      "./src/lib/presentation-studio/*.mjs",
      "./src/lib/presentation-studio/brands/site/**/*",
      "./src/assets/flyer-fonts/**/*",
    ],
    "/api/admin/presentations/\\[\\[\\.\\.\\.operation\\]\\]": [
      "./src/lib/presentation-studio/kit/**/*",
      "./src/lib/presentation-studio/*.mjs",
      "./src/lib/presentation-studio/brands/site/**/*",
      "./src/assets/flyer-fonts/**/*",
    ],
    "/api/mcp": [
      "./src/lib/presentation-studio/kit/**/*",
      "./src/lib/presentation-studio/*.mjs",
      "./src/lib/presentation-studio/brands/site/**/*",
      "./src/assets/flyer-fonts/**/*",
    ],
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: `${blobStore}.public.blob.vercel-storage.com`, pathname: "/**" }],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // OAuth return documents and the CMS (src/proxy.ts) generate a stricter per-request nonce policy.
      // A matching static Next header would overwrite that response policy.
      // The studio document of the Presentation Studio sends its own policy (script hash, sandbox, frame-ancestors 'self').
      // The CMS and the members area get theirs with a script nonce per request from src/proxy.ts.
      {
        source: "/:path((?!api/social/connectors/callback/|api/presentations/studio/|admin(?:/|$)|members(?:/|$)).*)",
        headers: [
          { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/coach/:path(access|edit|view)/:rest*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      // Share pages of the Presentation Studio only: a CMS page /praesentation stays indexable and cacheable.
      {
        source: "/praesentation/:path(zugang|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/members/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      { source: "/workspace-sw.js", headers: [{ key: "Cache-Control", value: "no-store" }] },
      // Later rules win for the same header: the versioned address overrides the daily default.
      { source: publicAsset, headers: dailyCache },
      { source: publicAsset, has: [{ type: "query", key: "v" }], headers: immutableCache },
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      // Preview pictures of the Presentation Studio: private, the address names the picture's revision (v=…).
      {
        source: "/api/admin/presentations/thumbnail",
        headers: [{ key: "Cache-Control", value: "private, max-age=86400" }],
      },
      // The offline studio download: a private attachment, never rendered on this origin.
      {
        source: "/api/admin/presentations/offline",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Content-Security-Policy", value: "sandbox; default-src 'none'" },
        ],
      },
      // Framed by the CMS editor and the share page of this website only.
      { source: "/api/presentations/studio/:id", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] },
      {
        source: "/demo/:creator/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};
export default config;
