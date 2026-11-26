// The message system without React: the four tables, `translate`, and the remembered language.
// Pure code (engine presentation maps, the Find index) imports from here; screens use `useT` in index.ts.
import { en, type Key } from "./en";

export type { Key } from "./en";
export type Lang = "en" | "hi" | "ta" | "te";
export const LANGS: readonly Lang[] = ["en", "te", "hi", "ta"];
/** Each language named in its own script. */
export const LANG_NAME: Record<Lang, string> = { en: "English", te: "తెలుగు", hi: "हिन्दी", ta: "தமிழ்" };

/** Keys a translation may leave out (they fall back to English). Every other key must be present. */
export type OptionalKey = Extract<Key, `opt.${string}`>;
export type Translation = Record<Exclude<Key, OptionalKey>, string> & Partial<Record<OptionalKey, string>>;

// English ships with the app's first script; each other language is its own file, fetched the first
// time it is needed (about 25 kB), so English readers never pay for three tables they do not read.
export const TABLES: Record<Lang, Partial<Record<Key, string>>> = { en, hi: {}, ta: {}, te: {} };

const ready = new Set<Lang>(["en"]);
const pending = new Map<Lang, Promise<void>>();
const watchers = new Set<() => void>();
let version = 0;

/** Put a language's table in place (the loader below, and the test setup, call this). */
export function registerTable(lang: Lang, table: Partial<Record<Key, string>>): void {
  TABLES[lang] = table;
  ready.add(lang);
  version++;
  for (const w of watchers) w();
}
export const langReady = (lang: Lang): boolean => ready.has(lang);
/** For `useSyncExternalStore`: changes each time a table arrives. */
export const tablesVersion = (): number => version;
export function watchTables(cb: () => void): () => void {
  watchers.add(cb);
  return () => {
    watchers.delete(cb);
  };
}

/** Fetch a language's table if it is not here yet. Until it arrives its messages read in English. */
export function ensureLang(lang: Lang): Promise<void> {
  if (ready.has(lang)) return Promise.resolve();
  let p = pending.get(lang);
  if (!p) {
    const load =
      lang === "hi"
        ? import("./hi").then((m) => m.hi)
        : lang === "ta"
          ? import("./ta").then((m) => m.ta)
          : import("./te").then((m) => m.te);
    p = load.then(
      (table) => registerTable(lang, table),
      () => {
        // offline before the file was ever cached: stay in English and try again next time
        pending.delete(lang);
      },
    );
    pending.set(lang, p);
  }
  return p;
}

export type Vars = Record<string, string | number>;

/** The raw template for a key: the language's own, else English. "one|many" pairs are settled by {n}. */
export function template(lang: Lang, key: Key, n?: string | number): string {
  const raw = TABLES[lang][key] ?? en[key];
  if (typeof n !== "number" || !raw.includes("|")) return raw;
  const [one = raw, many = one] = raw.split("|");
  return n === 1 ? one : many;
}

/** A message in a language, with its {placeholders} filled. */
export function translate(lang: Lang, key: Key, vars?: Vars): string {
  const raw = template(lang, key, vars?.n);
  return vars ? raw.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole)) : raw;
}

export const isLang = (v: unknown): v is Lang => v === "en" || v === "hi" || v === "ta" || v === "te";

// ─── the remembered language ────────────────────────────────────────────────
// Settings live in IndexedDB and answer a moment after the first paint. The language last seen is kept
// here (and in localStorage for the next cold start) so a Telugu reader never sees a flash of English.

const STORE = "vyom-lang";
function stored(): Lang {
  try {
    const v = globalThis.localStorage?.getItem(STORE);
    return isLang(v) ? v : "en";
  } catch {
    return "en";
  }
}
let current: Lang = stored();

export const currentLang = (): Lang => current;

/** Remember the language and keep <html lang> in step. */
export function rememberLang(lang: Lang): void {
  if (typeof document !== "undefined" && document.documentElement.lang !== lang) document.documentElement.lang = lang;
  void ensureLang(lang);
  if (lang === current) return;
  current = lang;
  try {
    globalThis.localStorage?.setItem(STORE, lang);
  } catch {
    // storage may be unavailable: the language is simply read from Settings again next time
  }
}
