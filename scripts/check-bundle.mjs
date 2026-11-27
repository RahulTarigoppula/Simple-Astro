#!/usr/bin/env node
// Blocking bundle gate: nothing forbidden reached dist/, the entry stays within budget, and the
// Android build carries no service worker.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const DIST = "dist";
if (!existsSync(DIST)) {
  console.error("check-bundle: dist/ does not exist, run the build first");
  process.exit(1);
}
const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else files.push(p);
  }
};
walk(DIST);
const errors = [];
// Code patterns, not credit lines: the colophon may name the oracles, the bundle may not import them.
const FORBIDDEN = [
  /(?:require\(|import\(|from)\s*["']@ishubhamx\/panchangam/,
  /(?:require\(|import\(|from)\s*["'][^"']*swisseph/,
  /\bswe_calc(?:_ut)?\(/,
  /require\(["']fs["']\)/,
  // Third-party trackers stay banned. The one allowed counter is GoatCounter (anonymous, no cookies),
  // sent with fetch from src/platform/stats.ts; sendBeacon stays banned so nothing else slips in.
  /gtag\(|google-analytics\.com|@sentry\/|posthog|plausible\.io|mixpanel|segment\.io|hotjar|sendBeacon\(/,
];
for (const f of files.filter((x) => x.endsWith(".js") && !x.includes(`${join(DIST, "mediapipe")}`))) {
  const src = readFileSync(f, "utf8");
  for (const re of FORBIDDEN) if (re.test(src) && !/opencv|cv-/.test(f)) errors.push(`${f} matches ${re}`);
}

// Initial JS = index.html's module entry plus its static imports (modulepreload links). The links marked
// data-first-screen are hints for Home's own chunks (fetched alongside the entry, see vite.config.ts): they
// are not part of the entry graph and are held to a budget of their own, entry and Home together.
const html = readFileSync(join(DIST, "index.html"), "utf8");
const tags = [...html.matchAll(/<(?:script|link)\s[^>]*>/g)].map((m) => m[0]);
const jsOf = (list) => [...new Set(list.flatMap((t) => [...t.matchAll(/(?:src|href)="[^"]*?(assets\/[^"]+\.js)"/g)].map((m) => m[1])))];
const gzOf = (list) => list.reduce((sum, f) => sum + gzipSync(readFileSync(join(DIST, f))).length, 0);
const entry = jsOf(tags.filter((t) => !t.includes("data-first-screen")));
const firstScreen = jsOf(tags);
const gz = gzOf(entry);
const firstGz = gzOf(firstScreen);
const css = [...html.matchAll(/href="[^"]*?(assets\/[^"]+\.css)"/g)].map((m) => m[1]);
let cssGz = 0;
for (const c of new Set(css)) cssGz += gzipSync(readFileSync(join(DIST, c))).length;
const ENTRY_KB = 325;
const FIRST_SCREEN_KB = 455;
console.log(
  `check-bundle: initial JS ${(gz / 1024).toFixed(1)} kB gz across ${entry.length} file(s); with Home ${(firstGz / 1024).toFixed(1)} kB gz across ${firstScreen.length}; CSS ${(cssGz / 1024).toFixed(1)} kB gz`,
);
if (gz > ENTRY_KB * 1024) errors.push(`initial JS ${(gz / 1024).toFixed(1)} kB gz exceeds ${ENTRY_KB} kB`);
if (firstGz > FIRST_SCREEN_KB * 1024)
  errors.push(`initial JS with Home ${(firstGz / 1024).toFixed(1)} kB gz exceeds ${FIRST_SCREEN_KB} kB`);
if (cssGz > 30 * 1024) errors.push(`initial CSS ${(cssGz / 1024).toFixed(1)} kB gz exceeds 30 kB`);
for (const e of firstScreen) {
  const src = readFileSync(join(DIST, e), "utf8");
  if (/HandLandmarker|cv\.Mat|WebGLRenderer/.test(src))
    errors.push(`${e}: a lazy-only module (MediaPipe/OpenCV/three) leaked into the entry graph`);
}
// The first visit's offline download: the palm engines, and the big lazy data files apart from the
// gazetteer (place search must work offline), stay out of it.
if (existsSync(join(DIST, "sw.js"))) {
  const sw = readFileSync(join(DIST, "sw.js"), "utf8");
  const urls = [...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]);
  const bytes = urls.reduce((sum, u) => sum + (existsSync(join(DIST, u)) ? statSync(join(DIST, u)).size : 0), 0);
  console.log(`check-bundle: offline precache ${urls.length} file(s), ${(bytes / 1048576).toFixed(2)} MB`);
  for (const u of urls) if (/opencv|\.wasm$|\.task$|mediapipe\//.test(u)) errors.push(`precache holds ${u}`);
  if (bytes > 6.6 * 1048576) errors.push(`offline precache ${(bytes / 1048576).toFixed(2)} MB exceeds 6.6 MB`);
}
if (process.env.VITE_PLATFORM === "android" && existsSync(join(DIST, "sw.js"))) errors.push("android build contains sw.js");

if (errors.length) {
  console.error(`check-bundle: ${errors.length} problem(s)\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
console.log("check-bundle: clean.");
