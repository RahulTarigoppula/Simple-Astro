// Read aloud: any reading spoken by the device's own voice (the Web Speech API, `speechSynthesis`).
// No network and no dependency. A reading is prepared for the ear first (diacritics, times, symbols),
// cut into sentences, and spoken one sentence at a time: the next is queued when the last one ends,
// so a long reading never meets the engine's cut-off and the sentence being spoken is always known.
// Nothing here speaks by itself: only `speak()` starts a voice, and only a press calls `speak()`.
// Inside the Android app the WebView has no `speechSynthesis`: there the same queue speaks through
// the phone's own text-to-speech engine (`nativeSpeech.ts`), asked once at start-up whether it can.
import {
  GRAHA_NAMES,
  KARANA_FIXED,
  KARANA_MOVABLE,
  MASA_NAMES,
  NAKSHATRA_NAMES,
  RITU_NAMES,
  SIGN_NAMES,
  TITHI_NAMES,
  VARA_NAMES,
  YOGA_NAMES,
} from "../data/tables/names";
import { isNative } from "./native";
import { VyomSpeech, type VyomSpeechPlugin } from "./nativeSpeech";

export type SpeechRate = "slow" | "normal" | "fast";
export type SpeechStatus = "idle" | "speaking" | "paused";
export type SpeechLang = "en" | "hi" | "ta" | "te";

export interface SpeechState {
  status: SpeechStatus;
  /** The sentence being spoken (0-based), −1 when idle. */
  index: number;
  /** How many sentences the reading has. */
  total: number;
  /** Who asked for the reading (a button's id), so only that button shows as playing. */
  owner: string | null;
  rate: SpeechRate;
}

/** A piece of a reading. `lang` marks text that is written in that language; unmarked text is English. */
export interface SpeakItem {
  text: string;
  lang?: SpeechLang;
}
export type SpeakInput = string | ReadonlyArray<string | SpeakItem>;

export interface SpeakOptions {
  /** Who asked (a button's id): it comes back as `state.owner`. */
  owner?: string;
}

export const RATE_KEY = "vyom-speech-rate";
export const RATES: ReadonlyArray<{ id: SpeechRate; label: string; value: number }> = [
  { id: "slow", label: "Slow", value: 0.8 },
  { id: "normal", label: "Normal", value: 1 },
  { id: "fast", label: "Fast", value: 1.2 },
];
/** No utterance is longer than this, so even the slow rate stays well inside the engine's limit. */
export const MAX_CHUNK = 160;

// ── Text for the ear ────────────────────────────────────────────────────────

const IAST = /[āīūṛṝḷṅñṇṭḍśṣṃṁḥĀĪŪṚṜḶṄÑṆṬḌŚṢṂṀḤ]/;
const PAIRS: ReadonlyArray<readonly [RegExp, string]> = [
  [/jñ/g, "gy"],
  [/Jñ/g, "Gy"],
  [/[śṣ]/g, "sh"],
  [/[ŚṢ]/g, "Sh"],
  [/[ṛṝ]/g, "ri"],
  [/[ṚṜ]/g, "Ri"],
  // IAST "c" is the English "ch"; "ch" (the aspirate) is left as it is
  [/c(?!h)/g, "ch"],
  [/C(?!h)/g, "Ch"],
];

/** The rule: an IAST word as an English voice should meet it ("Śatabhiṣā" → "Shatabhisha"). */
export function romanise(word: string): string {
  let w = word.normalize("NFC");
  for (const [re, to] of PAIRS) w = w.replace(re, to);
  // every other mark (macrons, under-dots, the tilde and the over-dot) simply comes off
  w = w.normalize("NFD").replace(/[̀-ͯ]/g, "");
  // "sv", "shv", "dv" are said with a "w": Ashwini, Swati, Dwitiya
  return w.replace(/(sh|s|d)v/g, "$1w").replace(/(Sh|S|D)v/g, "$1w");
}

/** Where the rule is not how people say it. Keys are lower-case, with their diacritics. */
const BY_HAND: Readonly<Record<string, string>> = {
  kāla: "kaal",
  mīna: "meena",
  mūla: "moola",
  jyotiṣa: "jyotish",
  mṛgaśīrṣa: "mrigashira",
  śravaṇa: "shravan",
  maṅgala: "mangal",
  vāra: "vaar",
  ravivāra: "ravivaar",
  somavāra: "somvaar",
  maṅgalavāra: "mangalvaar",
  budhavāra: "budhvaar",
  guruvāra: "guruvaar",
  śukravāra: "shukravaar",
  śanivāra: "shanivaar",
  karaṇa: "karan",
  pañcāṅga: "panchang",
  ayanāṃśa: "ayanamsha",
  muhūrta: "muhurat",
  gocara: "gochar",
};

/** Built from the name tables: every word the rule changes, with the hand-made exceptions on top. */
const VOCAB: ReadonlyMap<string, string> = (() => {
  const m = new Map<string, string>();
  const tables: ReadonlyArray<ReadonlyArray<string>> = [
    SIGN_NAMES,
    NAKSHATRA_NAMES,
    Object.values(GRAHA_NAMES),
    TITHI_NAMES,
    VARA_NAMES,
    YOGA_NAMES,
    KARANA_MOVABLE,
    [KARANA_FIXED.first, ...KARANA_FIXED.last],
    MASA_NAMES,
    RITU_NAMES,
  ];
  for (const t of tables)
    for (const name of t)
      for (const word of name.split(/[\s.-]+/)) {
        const key = word.toLowerCase();
        const said = BY_HAND[key] ?? romanise(key);
        if (said !== key) m.set(key, said);
      }
  for (const [k, v] of Object.entries(BY_HAND)) m.set(k, v);
  return m;
})();

const recase = (from: string, to: string): string => {
  const head = from[0] ?? "";
  return head !== head.toLowerCase() ? (to[0] ?? "").toUpperCase() + to.slice(1) : to;
};

/** The app's vocabulary as a voice should say it: "Rāhu Kāla" → "Rahu Kaal", "Citrā" → "Chitra". */
export function pronounce(text: string): string {
  return text.normalize("NFC").replace(/[A-Za-zÀ-ɏḀ-ỿ]+/g, (word) => {
    const known = VOCAB.get(word.toLowerCase());
    if (known) return recase(word, known);
    return IAST.test(word) ? romanise(word) : word;
  });
}

const MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*";
const TIME = "\\d{1,2}(?:[:.]\\d{2})?";
const MERIDIEM = "(?:[ap]\\.m\\.|[ap]\\.?\\s?m\\b)";
// A meridiem is held as a private mark while sentences are cut, so its dots never end one.
const AM = "";
const PM = "";

/** Symbols into words and pauses, times into a form every voice reads as a time. */
function normalise(text: string): string {
  let t = text.normalize("NFC").replace(/[   ]/g, " ");
  // "8:14–9:11 am", "8:14 am - 9:11 am" → "… to …"
  t = t.replace(new RegExp(`(${TIME}(?:\\s*${MERIDIEM})?)\\s*[-–—]\\s*(?=${TIME}\\s*${MERIDIEM})`, "gi"), "$1 to ");
  // "8:14 am", "8.14am", "8:00 PM", "8 a.m." → the hour, the minutes when there are any, and the mark
  t = t.replace(
    new RegExp(`\\b(\\d{1,2})(?:[:.](\\d{2}))?\\s*(${MERIDIEM})`, "gi"),
    (_m, h: string, min: string | undefined, ap: string) => {
      const mark = ap[0]?.toLowerCase() === "a" ? AM : PM;
      return `${h}${min && min !== "00" ? `:${min}` : ""}${mark}`;
    },
  );
  // "14 Mar - 20 Mar", "Oct – Dec", "2026–2027": a stretch between two dates
  t = t.replace(new RegExp(`(\\d|\\b${MONTH})\\s+[-–]\\s+(?=\\d|${MONTH}\\b)`, "g"), "$1 to ");
  t = t.replace(/(\d)–(?=\d)/g, "$1 to ");
  return (
    t
      .replace(/\bQ([1-4])\b/g, "quarter $1")
      .replace(/\s*→\s*/g, " to ")
      .replace(/\s*±\s*/g, " plus or minus ")
      .replace(/(\d)\s*°/g, "$1 degrees ")
      .replace(/\s*&\s*/g, " and ")
      .replace(/…|\.{3}/g, ". ")
      // separators become a pause
      .replace(/\s*[·•|]\s*/g, ", ")
      .replace(/\s+[–—-]\s+|—/g, ", ")
      // marks no English voice can say: Devanagari, sign glyphs, the info mark, primes
      .replace(/[ऀ-ॿ♈-♓ⓘ′″°]/g, " ")
      .replace(/\(\s*\)/g, " ")
      .replace(/\s+/g, " ")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/,(?:\s*,)+/g, ",")
      .replace(/([.!?;:]),/g, "$1")
      .replace(/^[,\s]+|[,\s]+$/g, "")
  );
}

const restore = (s: string): string =>
  s
    .replace(new RegExp(`${AM}\\.?$`), " a.m.")
    .replace(new RegExp(`${PM}\\.?$`), " p.m.")
    .replaceAll(AM, " a.m.")
    .replaceAll(PM, " p.m.");

/** Cut one long sentence at its commas and semicolons, then at spaces, into pieces no longer than `max`. */
function fold(sentence: string, max: number): string[] {
  if (sentence.length <= max) return [sentence];
  const out: string[] = [];
  let rest = sentence;
  while (rest.length > max) {
    const head = rest.slice(0, max + 1);
    // the strongest pause that leaves a fair piece: a semicolon, else a comma or colon, else a space
    const semi = head.lastIndexOf("; ");
    const soft = Math.max(head.lastIndexOf(", "), head.lastIndexOf(": "));
    let cut = semi >= max * 0.35 ? semi + 1 : soft >= max * 0.35 ? soft + 1 : head.lastIndexOf(" ");
    if (cut <= 0) cut = max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/** One string into the sentences a voice will say, in order, each ready to be spoken. */
export function toSentences(text: string, max = MAX_CHUNK): string[] {
  const out: string[] = [];
  for (const line of text.split(/\n+/)) {
    const clean = normalise(line);
    if (!clean) continue;
    for (const s of clean.split(/(?<=[.!?])["')\]]?\s+(?=["'(]?[A-Z0-9])/)) {
      const said = pronounce(restore(s.trim()));
      if (!/[A-Za-z0-9]/.test(said)) continue;
      out.push(...fold(said, max));
    }
  }
  return out;
}

interface Chunk {
  text: string;
  lang: SpeechLang;
}

/** A whole reading into its queue. English is prepared for the ear; marked text is only cut. */
export function prepareSpeech(input: SpeakInput): Chunk[] {
  const items = typeof input === "string" ? [input] : input;
  const out: Chunk[] = [];
  for (const it of items) {
    const item: SpeakItem = typeof it === "string" ? { text: it } : it;
    const lang = item.lang ?? "en";
    if (lang === "en") {
      for (const text of toSentences(item.text)) out.push({ text, lang });
    } else {
      for (const s of item.text.split(/(?<=[.!?।])\s+|\n+/)) {
        const text = s.trim();
        if (text) out.push(...fold(text, MAX_CHUNK).map((t) => ({ text: t, lang })));
      }
    }
  }
  return out;
}

// ── Voices ──────────────────────────────────────────────────────────────────

const langOf = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace(/_/g, "-");

/**
 * The voice for a sentence. English: an Indian English voice, then any English one. A marked
 * language: a voice in it. Only voices that live on the device are chosen (a remote voice would
 * send the words away); with none to choose, `null` leaves the engine its own default.
 */
export function pickVoice(voices: ReadonlyArray<SpeechSynthesisVoice>, lang: SpeechLang): SpeechSynthesisVoice | null {
  const local = voices.filter((v) => v.localService !== false);
  const first = (test: (l: string) => boolean) => local.find((v) => v.default && test(langOf(v))) ?? local.find((v) => test(langOf(v)));
  if (lang !== "en") return first((l) => l === lang || l.startsWith(`${lang}-`)) ?? null;
  return first((l) => l === "en-in") ?? first((l) => l === "en-gb") ?? first((l) => l === "en" || l.startsWith("en-")) ?? null;
}

const LANG_TAG: Record<SpeechLang, string> = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN" };

// ── The queue and its state ─────────────────────────────────────────────────

const synth = (): SpeechSynthesis | null =>
  typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis ? window.speechSynthesis : null;

/** The phone's own engine, once it has answered that it can speak (the Android app only). */
let bridge: VyomSpeechPlugin | null = null;
let probe: Promise<boolean> | null = null;
/** The sentence the phone's engine has in hand: its events are matched by id. */
let heard: { id: string; next: () => void } | null = null;
const session = Date.now().toString(36);

/** True when this device can speak at all. A button that reads aloud is not shown otherwise. */
export function canSpeak(): boolean {
  return bridge !== null || (synth() !== null && typeof SpeechSynthesisUtterance !== "undefined");
}

function storedRate(): SpeechRate {
  try {
    const v = typeof localStorage !== "undefined" ? localStorage.getItem(RATE_KEY) : null;
    return v === "slow" || v === "fast" ? v : "normal";
  } catch {
    return "normal";
  }
}

let state: SpeechState = { status: "idle", index: -1, total: 0, owner: null, rate: storedRate() };
const listeners = new Set<() => void>();
function set(next: Partial<SpeechState>): void {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

/** For `useSyncExternalStore(subscribeSpeech, getSpeechState)`. */
export function subscribeSpeech(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function getSpeechState(): SpeechState {
  return state;
}

/**
 * In the Android app: ask the phone's engine, once, whether it can speak. `canSpeak()` stays a plain
 * answer; when the engine says yes every subscriber is told, so a waiting button appears.
 */
export function primeSpeech(): Promise<boolean> {
  if (probe) return probe;
  if (!isNative()) return Promise.resolve(false);
  probe = (async () => {
    try {
      const done = (e: { id: string }) => {
        if (heard && e.id === heard.id) heard.next();
      };
      await VyomSpeech.addListener("end", done);
      // a sentence the engine cannot say (no voice for its language) is passed over
      await VyomSpeech.addListener("error", done);
      const answer = await VyomSpeech.available();
      if (!answer.available) return false;
      bridge = VyomSpeech;
      set({});
      return true;
    } catch {
      return false;
    }
  })();
  return probe;
}

let queue: Chunk[] = [];
/** Every start, pause and stop is a new turn: an event from an older turn is ignored. */
let turn = 0;
/** Held so the engine cannot lose the utterance (and its `onend`) to the garbage collector. */
let current: SpeechSynthesisUtterance | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let startedAt = "";
let watching = false;

const where = (): string => (typeof location === "undefined" ? "" : `${location.pathname}${location.hash.split("?")[0] ?? ""}`);

function hush(): void {
  turn++;
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  current = null;
  heard = null;
  if (bridge) {
    try {
      void bridge.stop().catch(() => undefined);
    } catch {
      // nothing to stop
    }
    return;
  }
  const s = synth();
  if (!s) return;
  try {
    s.cancel();
  } catch {
    // an engine that cannot cancel has nothing to cancel
  }
}

const rateNow = (): number => RATES.find((r) => r.id === state.rate)?.value ?? 1;
const patienceFor = (text: string, rate: number): number => 4000 + (text.length * 110) / rate;

/** One sentence through the phone's own engine: the same steps as below, with events matched by id. */
function sayNative(b: VyomSpeechPlugin, chunk: Chunk, i: number): void {
  const mine = ++turn;
  const id = `${session}-${mine}`;
  const rate = rateNow();
  const next = () => {
    if (mine !== turn) return;
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    heard = null;
    if (i + 1 < queue.length) sayAt(i + 1);
    else stop();
  };
  heard = { id, next };
  set({ status: "speaking", index: i, total: queue.length });
  try {
    b.speak({ text: chunk.text, lang: chunk.lang, rate, id }).catch(() => {
      // the engine itself has gone: there is no next sentence to hope for
      if (mine === turn) stop();
    });
  } catch {
    stop();
    return;
  }
  // If no end is ever reported and the engine has plainly fallen silent, go on.
  const check = () => {
    if (mine !== turn) return;
    b.speaking()
      .then(
        (r) => r.speaking === true,
        () => false,
      )
      .then((busy) => {
        if (mine !== turn) return;
        if (busy) timer = setTimeout(check, 1500);
        else next();
      });
  };
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(check, patienceFor(chunk.text, rate));
}

/** Stop on leaving: another screen, another app, a locked phone. Listeners are added once. */
function watch(): void {
  if (watching || typeof window === "undefined") return;
  watching = true;
  const moved = () => {
    if (state.status !== "idle" && where() !== startedAt) stop();
  };
  window.addEventListener("hashchange", moved);
  window.addEventListener("popstate", moved);
  window.addEventListener("pagehide", () => stop());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
}

function sayAt(i: number): void {
  const chunk = queue[i];
  // the reader has gone to another screen (a router push fires no event of its own)
  if (!chunk || where() !== startedAt) {
    stop();
    return;
  }
  if (bridge) {
    sayNative(bridge, chunk, i);
    return;
  }
  const s = synth();
  if (!s) {
    stop();
    return;
  }
  const mine = ++turn;
  const rate = rateNow();
  const u = new SpeechSynthesisUtterance(chunk.text);
  // a Hindi, Tamil or Telugu voice only for text marked as being in that language; all else is English
  let voices: SpeechSynthesisVoice[] = [];
  try {
    voices = s.getVoices();
  } catch {
    voices = [];
  }
  const voice = pickVoice(voices, chunk.lang);
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang.replace(/_/g, "-");
  } else if (voices.length === 0 || chunk.lang !== "en") {
    // no list yet (Android often answers late): the tag lets the engine choose its own voice
    u.lang = LANG_TAG[chunk.lang];
  }
  u.rate = rate;
  const next = () => {
    if (mine !== turn || current !== u) return;
    if (timer !== undefined) clearTimeout(timer);
    if (i + 1 < queue.length) sayAt(i + 1);
    else stop();
  };
  u.onend = next;
  u.onerror = (e) => {
    if (mine !== turn) return;
    // "interrupted" and "canceled" follow our own cancel; anything else means the voice failed
    if (e.error === "interrupted" || e.error === "canceled") return;
    stop();
  };
  current = u;
  set({ status: "speaking", index: i, total: queue.length });
  try {
    // an engine left paused by anything else would hold the new sentence for ever
    s.resume();
    s.speak(u);
  } catch {
    stop();
    return;
  }
  // Some engines never report the end of a sentence. If this one has plainly fallen silent, go on.
  const patience = patienceFor(chunk.text, rate);
  const check = () => {
    if (mine !== turn) return;
    if (s.speaking || s.pending) timer = setTimeout(check, 1500);
    else next();
  };
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(check, patience);
}

/** Begin (or begin again) at sentence `i`, giving the engine a moment after a cancel. */
function begin(i: number): void {
  if (bridge) {
    // the phone's engine takes a stop and the next sentence in the order they were sent
    hush();
    sayAt(i);
    return;
  }
  const s = synth();
  if (!s) return;
  const busy = s.speaking || s.pending;
  hush();
  if (!busy) {
    sayAt(i);
    return;
  }
  // Chrome drops a `speak()` made in the same breath as a `cancel()`
  const mine = turn;
  set({ status: "speaking", index: i, total: queue.length });
  timer = setTimeout(() => {
    if (mine === turn) sayAt(i);
  }, 80);
}

/** Speak a reading from its first sentence. Anything already being spoken stops. */
export function speak(input: SpeakInput, opts: SpeakOptions = {}): void {
  if (!canSpeak()) return;
  const chunks = prepareSpeech(input);
  if (chunks.length === 0) return;
  watch();
  queue = chunks;
  startedAt = where();
  state = { ...state, owner: opts.owner ?? null };
  begin(0);
}

/**
 * Pause after a press. The sentence in hand is given up and said again from its start on
 * `resume()`: the engine's own pause is unreliable on Android, this is the same everywhere.
 */
export function pause(): void {
  if (state.status !== "speaking") return;
  hush();
  set({ status: "paused" });
}

export function resume(): void {
  if (state.status !== "paused") return;
  if (where() !== startedAt) {
    stop();
    return;
  }
  begin(Math.max(0, state.index));
}

export function stop(): void {
  const was = state.status;
  hush();
  queue = [];
  if (was !== "idle" || state.owner !== null) set({ status: "idle", index: -1, total: 0, owner: null });
}

export function getSpeechRate(): SpeechRate {
  return state.rate;
}

/** Keep the speed for next time; a sentence being spoken starts again at the new speed. */
export function setSpeechRate(rate: SpeechRate): void {
  try {
    localStorage.setItem(RATE_KEY, rate);
  } catch {
    // private mode: the speed lasts for this visit only
  }
  if (rate === state.rate) return;
  set({ rate });
  if (state.status === "speaking") begin(Math.max(0, state.index));
}

/** Tests only: forget everything, as on a fresh load. */
export function resetSpeechForTests(): void {
  hush();
  queue = [];
  bridge = null;
  probe = null;
  state = { status: "idle", index: -1, total: 0, owner: null, rate: storedRate() };
}

// In the app the question is asked as soon as this module is first loaded, so the answer is
// usually in before the first button is drawn.
if (isNative()) void primeSpeech();
