import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const pkg = JSON.parse(readFileSync("./package.json", "utf8")) as {
  version: string;
  dependencies: Record<string, string>;
};
const isAndroid = process.env.VITE_PLATFORM === "android";
const base = process.env.VITE_BASE_PATH ?? "/";
const empty = fileURLToPath(new URL("./src/shims/empty.ts", import.meta.url));
const noPwaRegister = fileURLToPath(new URL("./src/shims/pwa-register-none.ts", import.meta.url));

/** Keeps the CSP script hashes in step with the inline scripts actually shipped in index.html. */
function cspInlineHashes(): Plugin {
  return {
    name: "csp-inline-hashes",
    enforce: "post",
    transformIndexHtml(html) {
      const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
        (m) =>
          `'sha256-${createHash("sha256")
            .update(m[1] ?? "")
            .digest("base64")}'`,
      );
      return html.replace(/(script-src [^;]*?)(?: 'sha256-[^']+')+/, `$1 ${hashes.join(" ")}`);
    },
  };
}

/** The two faces every screen's first words are set in; the other subsets load only when their letters appear. */
const FIRST_FONTS = /^assets\/(source-serif-4|inter)-latin-wght-normal-[\w-]+\.woff2$/;

/**
 * Lets the browser fetch the first screen alongside the entry instead of after it: the two fonts above the
 * fold are preloaded, and Home's chunk with everything it imports is hinted (`data-first-screen`, so the
 * bundle gate can tell the hints from the entry graph itself).
 */
function firstScreenHints(): Plugin {
  return {
    name: "first-screen-hints",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        const chunks = Object.values(bundle).flatMap((f) => (f.type === "chunk" ? [f] : []));
        const home = chunks.find((c) => c.facadeModuleId?.replaceAll("\\", "/").endsWith("/features/home/HomeScreen.tsx"));
        const want = new Set<string>();
        const walk = (name: string): void => {
          if (want.has(name)) return;
          want.add(name);
          const c = bundle[name];
          if (c?.type === "chunk") for (const dep of c.imports) walk(dep);
        };
        if (home) walk(home.fileName);
        const tags = [
          ...Object.keys(bundle)
            .filter((f) => FIRST_FONTS.test(f))
            .sort()
            .map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${base}${f}">`),
          ...[...want]
            .filter((f) => !html.includes(`${base}${f}"`))
            .map((f) => `<link rel="modulepreload" crossorigin data-first-screen href="${base}${f}">`),
        ];
        return tags.length ? html.replace("</head>", `  ${tags.join("\n    ")}\n  </head>`) : html;
      },
    },
  };
}

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __ENGINE_BUILD__: JSON.stringify(pkg.dependencies["astronomy-engine"]),
  },
  resolve: {
    // @techstark/opencv-js reaches for Node built-ins that never run in the browser.
    // Exact-match regexes only, so `node:fs` and our own paths are untouched.
    alias: [
      { find: /^fs$/, replacement: empty },
      { find: /^path$/, replacement: empty },
      { find: /^crypto$/, replacement: empty },
      // No service worker inside the Capacitor WebView: the register module becomes a no-op.
      ...(isAndroid ? [{ find: /^virtual:pwa-register$/, replacement: noPwaRegister }] : []),
    ],
  },
  worker: { format: "es" },
  plugins: [
    react(),
    tailwindcss(),
    cspInlineHashes(),
    firstScreenHints(),
    // No service worker inside the Capacitor WebView: the APK ships every asset.
    ...(isAndroid
      ? []
      : [
          VitePWA({
            registerType: "autoUpdate",
            injectRegister: false,
            includeAssets: ["favicon.svg", "grain.svg", "seal-edge.svg", "icon.svg"],
            manifest: {
              name: "Vyomaphala",
              short_name: "Vyomaphala",
              description: "Your sky, explained, Indian astrology in plain English, private and offline",
              lang: "en-IN",
              theme_color: "#0f0e0c",
              background_color: "#0f0e0c",
              display: "standalone",
              orientation: "portrait",
              start_url: base,
              scope: base,
              icons: [
                { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
                { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
                { src: "maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
              ],
            },
            workbox: {
              // A new deploy takes over at once; IndexedDB (people, charts, settings) is untouched.
              skipWaiting: true,
              clientsClaim: true,
              cleanupOutdatedCaches: true,
              globPatterns: ["**/*.{js,css,html,svg,png,woff2,webmanifest,webm,mp3,bin,gz}"],
              // Kept out of the first visit's download: the palm reader's engines (cached when first used) and
              // the font subsets no screen has letters for (Cyrillic, Greek, Vietnamese; the browser only ever
              // asks for one when such a letter is typed, and a system face stands in offline).
              globIgnores: [
                "**/models/**",
                "**/mediapipe/**",
                "**/*.wasm",
                "**/opencv*.js",
                "**/cv-*.js",
                "**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-wght-*.woff2",
              ],
              maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
              navigateFallback: `${base}index.html`,
              runtimeCaching: [
                {
                  urlPattern: /\/models\/.*\.task$/,
                  handler: "CacheFirst",
                  // MediaPipe fetches its loader in CORS mode; the cached copy carries Vary: Origin, so the
                  // match must ignore Vary or the model never opens offline.
                  options: { cacheName: "chowki-models", expiration: { maxEntries: 4 }, matchOptions: { ignoreVary: true } },
                },
                {
                  urlPattern: /\/(mediapipe|assets\/(opencv|cv)).*\.(wasm|js)$/,
                  handler: "CacheFirst",
                  options: { cacheName: "chowki-cv", expiration: { maxEntries: 12 }, matchOptions: { ignoreVary: true } },
                },
                { urlPattern: /geocoding-api\.open-meteo\.com/, handler: "NetworkOnly" },
                { urlPattern: /nominatim\.openstreetmap\.org/, handler: "NetworkOnly" },
              ],
            },
          }),
        ]),
  ],
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 12000,
    rolldownOptions: {
      output: {
        // The libraries change far less often than the app: in a chunk of their own, an update leaves
        // them in the cache and the entry itself stays small. Only modules already in the entry graph.
        codeSplitting: {
          groups: [
            {
              name: "vendor",
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|motion|motion-dom|motion-utils|framer-motion|zustand)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
