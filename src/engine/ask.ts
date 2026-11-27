// "Ask the chart": a set of everyday questions, each answered from one person's own chart with a
// small number of classical, widely taught rules, and with the reasons shown.
//
// The rule families, and nothing beyond them:
//   1. what each house stands for (bhāva significations, BPHS ch. 11) and where its lord sits;
//   2. basic dignity of a planet in its sign (BPHS ch. 3) and combustion;
//   3. the natural significators (kārakas, BPHS ch. 32);
//   4. planets in a house and Jupiter's / Saturn's aspect on it (BPHS ch. 26);
//   5. the running Viṃśottarī chapter and sub-chapter, read through the houses their lords rule,
//      sit in and aspect (BPHS ch. 46-47);
//   6. Jupiter's and Saturn's passage counted from the natal Moon (Phaladīpikā ch. 26), with
//      Sāḍe-sātī named as the later tradition it is;
//   7. the Sarvāṣṭakavarga tally of a house and a planet's own bindus in a sign (BPHS ch. 66).
// Two conventions that are common practice rather than a verse are marked as such where they are
// used: transiting Jupiter's touch on a house counted from the Lagna, and a node acting through
// the lord of its sign. No yoga is invented and no number is shown as a percentage.
//
// Pure and deterministic: every function takes its instant; nothing here reads the clock.
import { GRAHA_ENGLISH, GRAHA_NAMES, SIGN_NAMES } from "../data/tables/names";
import { isSeven, naturalRelation } from "../data/tables/rulership";
import { ashtakavarga, binduFor, SAV_EFFORT, SAV_STRONG, TRANSIT_SMOOTH } from "./ashtakavarga";
import { ayanamsa } from "./ayanamsa";
import { aspects, houseFrom, lordOfHouse, signLord, signOfHouse } from "./chart-helpers";
import { CITE } from "./citations";
import { currentDasha } from "./dasha";
import { astronomyEngineEphemeris, astroTime, type Ephemeris } from "./ephemeris";
import { GOCHAR_FAVOURABLE, type SignInterval, sadeSati, saturnSignIntervals } from "./gochar";
import { MS_PER_DAY, norm360 } from "./math";
import { signOf } from "./nakshatra";
import type { Citation, Deg, Dignity, EnginePreset, Graha, GrahaId, Patri, SignIdx } from "./types";

// ─── the shapes ───────────────────────────────────────────────────────────────

export type AskGroupId = "work" | "love" | "home" | "travel" | "money" | "self" | "timing";
export type Verdict = "strong" | "good" | "mixed" | "gentle";
export type AskKind = "now" | "natal" | "windows" | "areas" | "chapter" | "next" | "saturn" | "jupiter";

/** The app's one scale of words. */
export const VERDICT_WORD: Record<Verdict, string> = { strong: "Strong", good: "Good", mixed: "Mixed", gentle: "Go gently" };

export const ASK_GROUPS: ReadonlyArray<{ id: AskGroupId; label: string }> = [
  { id: "work", label: "Work and study" },
  { id: "love", label: "Love and marriage" },
  { id: "home", label: "Home and family" },
  { id: "travel", label: "Travel and moving" },
  { id: "money", label: "Money and property" },
  { id: "self", label: "Self and direction" },
  { id: "timing", label: "Timing" },
];

type TopicId =
  | "work"
  | "venture"
  | "study"
  | "higher"
  | "partner"
  | "home"
  | "family"
  | "siblings"
  | "journey"
  | "abroad"
  | "money"
  | "gains"
  | "property"
  | "self"
  | "fortune";

export interface Question {
  id: string;
  group: AskGroupId;
  /** The question as the person asks it. */
  text: string;
  kind: AskKind;
  /** The matter in a few words, as it reads inside a sentence ("changing jobs"). */
  matter: string;
  /** Cannot be answered without a birth time (it rests on houses or on daśā dates alone). */
  needsTime: boolean;
  topic?: TopicId;
  /** Which end of the list an "areas" question reads. */
  pole?: "strong" | "patient";
}

export interface AskReason {
  id: string;
  /** Speaks for the matter, against it, or is context that leans neither way. */
  side: "for" | "against" | "neutral";
  /** A plain sentence. */
  text: string;
  /** The Sanskrit term, shown as the small second line. */
  term: string;
  cite: Citation;
  /** When what the sentence describes ends (a sub-chapter, a passage through a sign). */
  untilMs?: number;
  /** What the picture lights for this reason: natal planets and houses (as the chart counts them). */
  grahas: GrahaId[];
  houses: number[];
}

export interface AskWindow {
  startMs: number;
  endMs: number;
  strength: "strong" | "good" | "fair";
  /** What makes the stretch stand out, as a short phrase. */
  why: string;
  /** True when the window runs on past the ten years that were read. */
  open: boolean;
}

export interface AskChange {
  atMs: number;
  /** What happens on that date, as a clause that follows "On <date>, ". */
  text: string;
  term: string;
}

export interface AskFocus {
  /** Houses are counted from the rising sign, or from the Moon sign when the birth time is unknown. */
  from: "lagna" | "moon";
  /** The sign that is house 1 of the picture. */
  firstSign: SignIdx;
  houses: number[];
  grahas: GrahaId[];
  /** Where Jupiter and Saturn are at `nowMs` (sidereal longitude). */
  jupiterLon: Deg;
  saturnLon: Deg;
}

export interface Answer {
  questionId: string;
  kind: AskKind;
  /** False when the question needs a birth time that is not known. */
  available: boolean;
  /** A word from the scale; null for timing questions answered with windows. */
  verdict: Verdict | null;
  word: string | null;
  /** The one-line plain answer. */
  headline: string;
  /** One to three dated stretches, in time order (timing questions only). */
  windows: AskWindow[];
  reasons: AskReason[];
  /** The next dates the picture shifts, soonest first. */
  changes: AskChange[];
  /** What tradition cannot say. */
  honest: string;
  /** Set when the birth time is unknown: what was left out. */
  limits: string | null;
  focus: AskFocus;
  sources: Citation[];
}

/** The slow planets over the years an answer looks at. The same for everyone on a given day. */
export interface AskSky {
  nowMs: number;
  /** Jupiter's sign intervals from `nowMs` to ten years on. */
  jupiter: SignInterval[];
  /** Saturn's sign intervals from nine years back (a long season already running) to ten years on. */
  saturn: SignInterval[];
  jupiterLon: Deg;
  saturnLon: Deg;
}

export interface AskOptions {
  /** The clock time of birth was not recorded: answer from the Moon only. */
  timeUnknown?: boolean;
  /** A sky already worked out for this `nowMs` and preset (see `askSky`). */
  sky?: AskSky;
}

// ─── citations (not in src/data/citations.json: this file does not own it) ────

const c = (text: string, ref: string): Citation => ({ text, ref });
export const CITATIONS = {
  houses: c("BPHS", "ch. 11"),
  dignity: c("BPHS", "ch. 3"),
  karaka: c("BPHS", "ch. 32"),
  aspect: CITE.bphs26,
  dasha: CITE.bphs46,
  dashaFruit: c("BPHS", "ch. 47"),
  gochara: CITE.phaladipika26,
  sadeSati: CITE.sadeSati,
  kantaka: CITE.kantakaAshtama,
  sav: CITE.sav28,
  bindu: CITE.bphs66,
  practice: c("Common practice", "Guru's transit on a house"),
} as const satisfies Record<string, Citation>;

// ─── the questions ────────────────────────────────────────────────────────────

const q = (
  id: string,
  group: AskGroupId,
  kind: AskKind,
  text: string,
  matter: string,
  extra: Partial<Pick<Question, "topic" | "needsTime" | "pole">> = {},
): Question => ({ id, group, kind, text, matter, needsTime: false, ...extra });

export const QUESTIONS: readonly Question[] = [
  // Work and study
  q("job-change", "work", "now", "Is this a good time to change jobs?", "a change of work", { topic: "work" }),
  q("own-venture", "work", "now", "Is this a good time to start something of my own?", "starting a venture of your own", {
    topic: "venture",
  }),
  q("work-chart", "work", "natal", "What does my chart say about my work?", "work and standing", { topic: "work" }),
  q("work-years", "work", "windows", "Which years ahead look strongest for work?", "work", { topic: "work" }),
  q("study-now", "work", "now", "Is this a good year to study?", "study", { topic: "study" }),
  q("higher-study", "work", "natal", "Is higher study shown in my chart?", "higher study", { topic: "higher" }),
  // Love and marriage
  q("marriage-when", "love", "windows", "When does tradition see marriage favoured for me?", "marriage", { topic: "partner" }),
  q("partner-now", "love", "now", "Is this a good time to commit to a partnership?", "committing to a partnership", { topic: "partner" }),
  q("partner-chart", "love", "natal", "What does my chart say about marriage and partnership?", "marriage and partnership", {
    topic: "partner",
  }),
  // Home and family
  q("move-home", "home", "now", "Is this a good time to move home?", "moving home", { topic: "home" }),
  q("home-calm", "home", "now", "Is this a calm time at home?", "life at home", { topic: "family" }),
  q("home-chart", "home", "natal", "What does my chart say about home and family life?", "home and family life", { topic: "family" }),
  q("siblings", "home", "natal", "What does my chart say about brothers and sisters?", "the bond with brothers and sisters", {
    topic: "siblings",
  }),
  // Travel and moving
  q("abroad-chart", "travel", "natal", "Is travel or living abroad shown in my chart?", "travel or living abroad", {
    topic: "abroad",
    needsTime: true,
  }),
  q("journey-now", "travel", "now", "Is this a good time for a long journey?", "a long journey", { topic: "journey" }),
  q("abroad-now", "travel", "now", "Is this a good time to move far from home?", "a move far from home", { topic: "abroad" }),
  q("abroad-when", "travel", "windows", "When does tradition see travel abroad favoured?", "travel abroad", { topic: "abroad" }),
  // Money and property (a life area, never advice)
  q("money-chart", "money", "natal", "What does my chart say about earning and saving?", "earning and saving", { topic: "money" }),
  q("gains-years", "money", "windows", "Which years ahead look strongest for earnings?", "earnings", { topic: "gains" }),
  q("property-chart", "money", "natal", "Is a home or land of my own shown in my chart?", "a home or land of your own", {
    topic: "property",
  }),
  q("property-when", "money", "windows", "When does tradition see a home of my own favoured?", "a home of your own", {
    topic: "property",
  }),
  // Self and direction
  q("strong-at", "self", "areas", "What is my chart strong at?", "your strengths", { pole: "strong" }),
  q("patience-at", "self", "areas", "Where does my chart ask for patience?", "where patience is asked", { pole: "patient" }),
  q("self-chart", "self", "natal", "What does my chart say about my confidence?", "confidence and bearing", { topic: "self" }),
  q("fortune-now", "self", "now", "Is fortune with me right now?", "fortune", { topic: "fortune" }),
  // Timing
  q("chapter-now", "timing", "chapter", "What is this period of my life about?", "this period of life", { needsTime: true }),
  q("chapter-next", "timing", "next", "What comes after this period?", "the next period", { needsTime: true }),
  q("sade-sati", "timing", "saturn", "Am I in Saturn's seven and a half years?", "Saturn's long passage"),
  q("guru-bala", "timing", "jupiter", "When is Jupiter's support next with me?", "Jupiter's support"),
  q("bright-years", "timing", "windows", "Which years ahead look brightest overall?", "good fortune", { topic: "fortune" }),
];

export const DEFAULT_QUESTION = "strong-at";

export function questionOf(id: string | null | undefined): Question {
  return QUESTIONS.find((x) => x.id === id) ?? (QUESTIONS.find((x) => x.id === DEFAULT_QUESTION) as Question);
}

// ─── words ────────────────────────────────────────────────────────────────────

const P: Record<GrahaId, string> = {
  SU: "the Sun",
  MO: "the Moon",
  MA: "Mars",
  ME: "Mercury",
  JU: "Jupiter",
  VE: "Venus",
  SA: "Saturn",
  RA: "Rahu",
  KE: "Ketu",
};
const E = GRAHA_ENGLISH;
const S = GRAHA_NAMES;
const cap = (t: string): string => (t ? (t[0] ?? "").toUpperCase() + t.slice(1) : t);
const Pc = (g: GrahaId): string => cap(P[g]);
const an = (word: string): string => (/^[AEIOU]/i.test(word) ? "an" : "a");
export const ord = (n: number): string => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th");
  return `${n}${s}`;
};
const houseWord = (n: number): string => (n > 1 ? "houses" : "house");
const list = (xs: readonly string[]): string =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1] ?? ""}`;

/** What each house stands for, in a few plain words (BPHS ch. 11). */
export const HOUSE_PLAIN: readonly string[] = [
  "",
  "self and bearing",
  "family and savings",
  "courage, siblings and short journeys",
  "home and mother",
  "learning and children",
  "daily work and service",
  "marriage and partnership",
  "change and hidden matters",
  "fortune, teachers and long journeys",
  "work and standing",
  "gains and friends",
  "far places and letting go",
];
const BHAVA: readonly string[] = [
  "",
  "tanu",
  "dhana",
  "sahaja",
  "sukha",
  "putra",
  "ari",
  "yuvati",
  "randhra",
  "dharma",
  "karma",
  "lābha",
  "vyaya",
];

const DIGNITY_PLAIN: Record<Dignity, string> = {
  exalted: "in the sign where it is at its strongest",
  moolatrikona: "in its own root sign",
  own: "in its own sign",
  friend: "in a friendly sign",
  neutral: "in a neutral sign",
  enemy: "in an unfriendly sign",
  debilitated: "in the sign where it is at its weakest",
};
const DIGNITY_TERM: Record<Dignity, string> = {
  exalted: "ucca",
  moolatrikona: "mūlatrikoṇa",
  own: "svakṣetra",
  friend: "mitra-kṣetra",
  neutral: "sama",
  enemy: "śatru-kṣetra",
  debilitated: "nīca",
};
const DIGNITY_SCORE: Record<Dignity, number> = {
  exalted: 1,
  moolatrikona: 1,
  own: 1,
  friend: 0.5,
  neutral: 0,
  enemy: -0.5,
  debilitated: -1,
};

const KENDRA = [1, 4, 7, 10];
const TRIKONA = [5, 9];
const DUSTHANA = [6, 8, 12];
const UPACHAYA = [3, 6, 10, 11];
const SADE = [12, 1, 2];

const placeScore = (house: number): number =>
  KENDRA.includes(house) || TRIKONA.includes(house) ? 1 : house === 2 || house === 11 ? 0.5 : DUSTHANA.includes(house) ? -1 : 0;
const placePlain = (house: number): string =>
  KENDRA.includes(house)
    ? "one of the four pillars of the chart"
    : TRIKONA.includes(house)
      ? "one of the fortunate houses"
      : house === 2 || house === 11
        ? "a house of gain"
        : DUSTHANA.includes(house)
          ? "one of the three difficult houses"
          : "the house of effort";
const placeTerm = (house: number): string =>
  KENDRA.includes(house)
    ? "kendra"
    : TRIKONA.includes(house)
      ? "trikoṇa"
      : DUSTHANA.includes(house)
        ? "duḥsthāna"
        : house === 3
          ? "upacaya"
          : "dhana-lābha";

const clamp = (x: number, lo = -1, hi = 1): number => Math.max(lo, Math.min(hi, x));
const sideOf = (s: number): AskReason["side"] => (s >= 0.2 ? "for" : s <= -0.2 ? "against" : "neutral");

// ─── topics ───────────────────────────────────────────────────────────────────

interface Karaka {
  g: GrahaId;
  /** What it signifies here. */
  of: string;
  /** A later convention rather than the classical list. */
  later?: boolean;
}
interface Topic {
  id: TopicId;
  /** As it reads in a sentence. */
  name: string;
  /** The houses the matter is read from, the main one first. */
  houses: readonly number[];
  karakas: readonly Karaka[];
}

const TOPICS: Record<TopicId, Topic> = {
  work: {
    id: "work",
    name: "work and standing",
    houses: [10, 6],
    karakas: [
      { g: "SA", of: "work and steady effort" },
      { g: "SU", of: "standing and recognition" },
    ],
  },
  venture: { id: "venture", name: "work of your own", houses: [10, 7], karakas: [{ g: "ME", of: "trade and skill" }] },
  study: {
    id: "study",
    name: "learning",
    houses: [4, 5],
    karakas: [
      { g: "ME", of: "the intellect" },
      { g: "JU", of: "knowledge and teachers" },
    ],
  },
  higher: {
    id: "higher",
    name: "higher study",
    houses: [5, 9],
    karakas: [
      { g: "JU", of: "knowledge and teachers" },
      { g: "ME", of: "the intellect" },
    ],
  },
  partner: { id: "partner", name: "marriage and partnership", houses: [7], karakas: [{ g: "VE", of: "marriage" }] },
  home: { id: "home", name: "home", houses: [4], karakas: [{ g: "MO", of: "home, mother and peace of mind" }] },
  family: { id: "family", name: "home and family", houses: [4, 2], karakas: [{ g: "MO", of: "home, mother and peace of mind" }] },
  siblings: { id: "siblings", name: "brothers, sisters and courage", houses: [3], karakas: [{ g: "MA", of: "siblings and courage" }] },
  journey: { id: "journey", name: "long journeys", houses: [9, 3], karakas: [] },
  abroad: {
    id: "abroad",
    name: "far places",
    houses: [12, 9],
    karakas: [{ g: "RA", of: "foreign places", later: true }],
  },
  money: { id: "money", name: "earning and saving", houses: [2, 11], karakas: [{ g: "JU", of: "wealth" }] },
  gains: { id: "gains", name: "earnings", houses: [11, 2], karakas: [{ g: "JU", of: "wealth" }] },
  property: {
    id: "property",
    name: "home and land",
    houses: [4],
    karakas: [
      { g: "MA", of: "land" },
      { g: "VE", of: "comforts and vehicles" },
    ],
  },
  self: { id: "self", name: "confidence and bearing", houses: [1], karakas: [{ g: "SU", of: "the self and vitality" }] },
  fortune: { id: "fortune", name: "fortune", houses: [9, 1], karakas: [{ g: "JU", of: "fortune and good counsel" }] },
};

/** The areas "What is my chart strong at?" ranks. */
const AREAS: readonly TopicId[] = ["work", "study", "partner", "home", "money", "fortune", "siblings"];
const AREA_NAME: Partial<Record<TopicId, string>> = {
  work: "work and standing",
  study: "learning",
  partner: "partnership",
  home: "home life",
  money: "earning and saving",
  fortune: "fortune and guidance",
  siblings: "courage and initiative",
};

// ─── the sky over the years read ──────────────────────────────────────────────

const YEAR_MS = 365.25 * MS_PER_DAY;
export const ASK_YEARS = 10;
const BACK_YEARS = 9;

const siderealLon =
  (body: "JU" | "SA", preset: EnginePreset, eph: Ephemeris) =>
  (ms: number): Deg => {
    const t = astroTime(ms);
    return norm360(eph.tropicalLongitude(body, t) - ayanamsa(t.tt + 2451545.0, preset.ayanamsa));
  };

/**
 * Jupiter's sidereal sign intervals over [fromMs, toMs]: sampled every five days (Jupiter never
 * covers more than about 1.2° in that time), every day where it is within 1.5° of a sign edge so a
 * station there cannot hide a crossing, then each change narrowed to within a minute.
 */
export function jupiterSignIntervals(
  fromMs: number,
  toMs: number,
  preset: EnginePreset,
  eph: Ephemeris = astronomyEngineEphemeris,
): SignInterval[] {
  const lon = siderealLon("JU", preset, eph);
  const out: SignInterval[] = [];
  const edge = (l: Deg): number => Math.min(l % 30, 30 - (l % 30));
  let openMs = fromMs;
  let a = fromMs;
  let la = lon(a);
  let cur = signOf(la);
  const close = (lo: number, hi: number, next: SignIdx): void => {
    let x = lo;
    let y = hi;
    while (y - x > 60_000) {
      const m = (x + y) / 2;
      if (signOf(lon(m)) === cur) x = m;
      else y = m;
    }
    out.push({ sign: cur, startMs: openMs, endMs: y, startClipped: openMs === fromMs, endClipped: false });
    openMs = y;
    cur = next;
  };
  while (a < toMs) {
    const b = Math.min(a + 5 * MS_PER_DAY, toMs);
    const lb = lon(b);
    if (signOf(lb) !== cur || edge(la) < 1.5 || edge(lb) < 1.5) {
      let x = a;
      while (x < b) {
        const y = Math.min(x + MS_PER_DAY, b);
        const sy = signOf(lon(y));
        if (sy !== cur) close(x, y, sy);
        x = y;
      }
    }
    a = b;
    la = lb;
  }
  out.push({ sign: cur, startMs: openMs, endMs: toMs, startClipped: openMs === fromMs, endClipped: true });
  return out;
}

/** Jupiter and Saturn over the ten years an answer reads. Depends only on the instant and the preset. */
export function askSky(nowMs: number, preset: EnginePreset, eph: Ephemeris = astronomyEngineEphemeris): AskSky {
  const toMs = nowMs + ASK_YEARS * YEAR_MS;
  return {
    nowMs,
    jupiter: jupiterSignIntervals(nowMs, toMs, preset, eph),
    saturn: saturnSignIntervals(nowMs - BACK_YEARS * YEAR_MS, toMs, preset, eph),
    jupiterLon: siderealLon("JU", preset, eph)(nowMs),
    saturnLon: siderealLon("SA", preset, eph)(nowMs),
  };
}

const intervalAt = (ivs: readonly SignInterval[], ms: number): SignInterval | undefined =>
  ivs.find((i) => ms >= i.startMs && ms < i.endMs) ?? ivs[ivs.length - 1];

// ─── the working context ──────────────────────────────────────────────────────

interface Ctx {
  patri: Patri;
  G: Record<GrahaId, Graha>;
  lagna: SignIdx;
  moon: SignIdx;
  nowMs: number;
  sky: AskSky;
  /** False when the birth time is unknown: no houses, no daśā. */
  timed: boolean;
}

interface Scored {
  reason: AskReason;
  /** −1 … +1. */
  s: number;
  /** How much it counts. */
  w: number;
}

const strengthOf = (g: Graha, timed: boolean): number => {
  const d = g.id === "RA" || g.id === "KE" ? 0 : DIGNITY_SCORE[g.dignity];
  const p = timed ? placeScore(g.house) : 0;
  return clamp((d + p + (g.combust ? -0.5 : 0)) / 1.5);
};

const dignityClause = (g: Graha): string =>
  g.id === "RA" || g.id === "KE" ? "" : `${DIGNITY_PLAIN[g.dignity]}${g.combust ? ", though close to the Sun, which dims it" : ""}`;
const dignityTerm = (g: Graha): string =>
  g.id === "RA" || g.id === "KE" ? SIGN_NAMES[g.sign] : `${DIGNITY_TERM[g.dignity]}${g.combust ? " · asta" : ""}`;

/** The lord of a house: where it sits and how strong it is. A significator that is also the lord is said once, here. */
function lordReason(x: Ctx, house: number, topic: Topic | null, lead = ""): Scored {
  const id = lordOfHouse(x.lagna, house);
  const g = x.G[id];
  const own = g.house === house;
  const s = own ? 1 : strengthOf(g, true);
  const side = sideOf(s);
  const k = topic?.karakas.find((kk) => kk.g === id && !kk.later);
  const where = own
    ? `It sits in that very house, its own, where tradition reads a lord as most at home`
    : `It sits in your ${ord(g.house)} house, ${placePlain(g.house)}, ${dignityClause(g)}`;
  const sum = own
    ? ""
    : side === "for"
      ? ": a well-placed lord"
      : side === "against"
        ? ": a lord whose gifts come with effort"
        : ": a middling placement";
  const also = k ? ` It is also the natural significator of ${k.of}, so it counts twice here.` : "";
  return {
    s,
    w: k ? 1.6 : 1,
    reason: {
      id: `lord-${house}`,
      side,
      text: `${lead}${Pc(id)} rules your ${ord(house)} house (${HOUSE_PLAIN[house]}). ${where}${sum}.${also}`,
      term: `${ord(house)} lord ${S[id]} · ${ord(g.house)} bhāva (${placeTerm(g.house)}) · ${dignityTerm(g)}${k ? " · kāraka" : ""}`,
      cite: CITATIONS.houses,
      grahas: [id],
      houses: [house, g.house],
    },
  };
}

const GENTLE: readonly GrahaId[] = ["JU", "VE", "ME", "MO"];

/** Planets sitting in a house, or failing that Jupiter's and Saturn's aspect on it. Null when nothing touches it. */
function houseReason(x: Ctx, house: number): Scored | null {
  const sign = signOfHouse(x.lagna, house);
  const here = (Object.keys(x.G) as GrahaId[]).filter((id) => x.G[id].house === house);
  const plain = HOUSE_PLAIN[house];
  if (here.length > 0) {
    const gentle = here.filter((id) => GENTLE.includes(id));
    const stern = here.filter((id) => !GENTLE.includes(id));
    const grows = UPACHAYA.includes(house);
    const s = clamp((gentle.length * 0.7 + stern.length * (grows ? 0.4 : -0.6)) / here.length);
    const parts: string[] = [];
    if (gentle.length)
      parts.push(
        `${cap(list(gentle.map((id) => P[id])))}, counted among the gentle planets, ${gentle.length > 1 ? "sit" : "sits"} in your ${ord(house)} house (${plain}), which helps it`,
      );
    if (stern.length) {
      const who = cap(list(stern.map((id) => P[id])));
      const verb = stern.length > 1 ? "sit" : "sits";
      parts.push(
        grows
          ? `${who}, counted among the stern planets, ${verb} in your ${ord(house)} house${gentle.length ? "" : ` (${plain})`}; stern planets do well in this house, which grows with effort`
          : `${who}, counted among the stern planets, ${verb} in your ${ord(house)} house${gentle.length ? "" : ` (${plain})`}, which asks for patience there`,
      );
    }
    return {
      s,
      w: 0.6,
      reason: {
        id: `in-${house}`,
        side: sideOf(s),
        text: `${parts.join(". ")}.`,
        term: `${list(here.map((id) => S[id]))} in the ${ord(house)} bhāva (${BHAVA[house]})${stern.length && grows ? " · pāpa in upacaya" : ""}`,
        cite: CITATIONS.houses,
        grahas: here,
        houses: [house],
      },
    };
  }
  const ju = aspects(x.G.JU, sign);
  const sa = aspects(x.G.SA, sign);
  if (!ju && !sa) return null;
  const s = ju && sa ? 0.1 : ju ? 0.6 : -0.4;
  const text =
    ju && sa
      ? `No planet sits in your ${ord(house)} house (${plain}); Jupiter and Saturn both look on it, which tradition reads as protection together with delay.`
      : ju
        ? `No planet sits in your ${ord(house)} house (${plain}), and Jupiter looks on it from your ${ord(x.G.JU.house)}, which tradition reads as protection.`
        : `No planet sits in your ${ord(house)} house (${plain}), and Saturn looks on it from your ${ord(x.G.SA.house)}, which tradition reads as slowness and seriousness, not denial.`;
  return {
    s,
    w: 0.5,
    reason: {
      id: `aspect-${house}`,
      side: sideOf(s),
      text,
      term: `${list([...(ju ? ["Guru"] : []), ...(sa ? ["Śani"] : [])])} dṛṣṭi on the ${ord(house)} bhāva`,
      cite: CITATIONS.aspect,
      grahas: [...(ju ? (["JU"] as const) : []), ...(sa ? (["SA"] as const) : [])],
      houses: [house],
    },
  };
}

/** A natural significator: its dignity, and (when houses can be trusted) where it sits. */
function karakaReason(x: Ctx, k: Karaka, topic: Topic, lead = ""): Scored | null {
  const g = x.G[k.g];
  if (k.later) {
    // Rāhu for foreign places: a later convention, read only by the house it sits in.
    if (!x.timed) return null;
    const inTopic = topic.houses.includes(g.house);
    return {
      s: inTopic ? 0.6 : 0,
      w: 0.5,
      reason: {
        id: `karaka-${k.g}`,
        side: inTopic ? "for" : "neutral",
        text: inTopic
          ? `${lead}${Pc(k.g)}, which later tradition links with ${k.of}, sits in your ${ord(g.house)} house (${HOUSE_PLAIN[g.house]}), one of the houses this matter is read from.`
          : `${lead}${Pc(k.g)}, which later tradition links with ${k.of}, sits in your ${ord(g.house)} house (${HOUSE_PLAIN[g.house]}), away from the houses this matter is read from.`,
        term: `${S[k.g]} · ${ord(g.house)} bhāva (a later convention)`,
        cite: CITATIONS.karaka,
        grahas: [k.g],
        houses: [g.house],
      },
    };
  }
  const s = strengthOf(g, x.timed);
  const side = sideOf(s);
  const where = x.timed ? ` and sits in your ${ord(g.house)} house, ${placePlain(g.house)}` : "";
  const sum =
    side === "for"
      ? "Tradition reads that as support"
      : side === "against"
        ? "Tradition reads that as needing more effort"
        : "Tradition reads that as middling";
  return {
    s,
    w: 0.8,
    reason: {
      id: `karaka-${k.g}`,
      side,
      text: `${lead}${Pc(k.g)}, the natural significator of ${k.of}, is ${dignityClause(g)}${where}. ${sum}.`,
      term: `Kāraka ${S[k.g]} · ${dignityTerm(g)}${x.timed ? ` · ${ord(g.house)} bhāva` : ""}`,
      cite: CITATIONS.karaka,
      grahas: [k.g],
      houses: x.timed ? [g.house] : [],
    },
  };
}

/** The house's tally in the Sarvāṣṭakavarga, said only when it is clearly high or low. */
function tallyReason(x: Ctx, house: number): Scored | null {
  const n = ashtakavarga(x.patri).byHouse[house - 1] ?? 0;
  if (n >= SAV_EFFORT && n < SAV_STRONG) return null;
  const high = n >= SAV_STRONG;
  return {
    s: high ? 0.6 : -0.6,
    w: 0.4,
    reason: {
      id: `tally-${house}`,
      side: high ? "for" : "against",
      text: high
        ? `Your ${ord(house)} house (${HOUSE_PLAIN[house]}) holds ${n} points in the chart's eight-fold tally; ${SAV_STRONG} or more is read as a well-supported house.`
        : `Your ${ord(house)} house (${HOUSE_PLAIN[house]}) holds ${n} points in the chart's eight-fold tally; under ${SAV_EFFORT} is read as a house that asks for more effort.`,
      term: `Sarvāṣṭakavarga · ${n} bindus (later tradition sets ${SAV_STRONG} as the mark)`,
      cite: CITATIONS.sav,
      grahas: [],
      houses: [house],
    },
  };
}

/** How a daśā lord is tied to a matter: the houses it rules, sits in or aspects, or its being the significator. */
interface Ties {
  says: string[];
  /** Rules or sits in a house of the matter, or is its classical significator (an aspect alone is a lighter tie). */
  firm: boolean;
}
function tiesOf(x: Ctx, id: GrahaId, topic: Topic): Ties {
  const g = x.G[id];
  const says: string[] = [];
  let firm = false;
  const ruled = topic.houses.filter((h) => lordOfHouse(x.lagna, h) === id);
  if (ruled.length) {
    says.push(`rules your ${list(ruled.map(ord))} ${houseWord(ruled.length)}`);
    firm = true;
  }
  if (topic.houses.includes(g.house)) {
    says.push(`sits in your ${ord(g.house)} house`);
    firm = true;
  }
  const seen = topic.houses.filter((h) => h !== g.house && aspects(g, signOfHouse(x.lagna, h)));
  if (seen.length) says.push(`looks on your ${list(seen.map(ord))} ${houseWord(seen.length)}`);
  const k = topic.karakas.find((kk) => kk.g === id);
  if (k) {
    says.push(k.later ? `is linked by later tradition with ${k.of}` : `is the natural significator of ${k.of}`);
    if (!k.later) firm = true;
  }
  if (says.length === 0 && (id === "RA" || id === "KE")) {
    // A node gives the results of the lord of its sign: widely taught, marked as such in the term.
    const d = signLord(g.sign);
    const dr = topic.houses.filter((h) => lordOfHouse(x.lagna, h) === d);
    if (dr.length)
      says.push(`acts through ${P[d]}, the lord of the sign it sits in, which rules your ${list(dr.map(ord))} ${houseWord(dr.length)}`);
  }
  return { says, firm };
}

const housesRuled = (x: Ctx, id: GrahaId): number[] =>
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((h) => lordOfHouse(x.lagna, h) === id);

/** The running chapter and sub-chapter, and whether their lords are tied to the matter. */
function dashaReason(x: Ctx, topic: Topic): Scored | null {
  const cur = currentDasha(x.patri.dasha, x.nowMs);
  if (!cur) return null;
  const md = cur.md.lord;
  const ad = cur.ad.lord;
  const same = md === ad;
  const tMd = tiesOf(x, md, topic);
  const tAd = same ? tMd : tiesOf(x, ad, topic);
  const weak = (id: GrahaId) => strengthOf(x.G[id], true) <= -0.6;
  const val = (ties: Ties, id: GrahaId) => (ties.says.length === 0 ? -0.3 : weak(id) ? 0.2 : ties.firm ? 1 : 0.5);
  const s = clamp(same ? val(tMd, md) : 0.6 * val(tAd, ad) + 0.4 * val(tMd, md));
  const open = same
    ? `You are in ${an(E[md])} ${E[md]} chapter of life, in its own opening sub-chapter.`
    : `You are in ${an(E[md])} ${E[md]} chapter of life and, inside it, ${an(E[ad])} ${E[ad]} sub-chapter.`;
  const says: string[] = [];
  if (tAd.says.length) {
    says.push(
      `${Pc(ad)} ${list(tAd.says)}, so this ${same ? "chapter" : "sub-chapter"} speaks to ${topic.name} directly${weak(ad) ? ", though it is weakly placed and works with effort" : ""}.`,
    );
  }
  if (!same && tMd.says.length)
    says.push(
      `${tAd.says.length ? "The chapter's own lord, " : ""}${tAd.says.length ? P[md] : Pc(md)}${tAd.says.length ? "," : ""} ${list(tMd.says)}${tAd.says.length ? " too" : `, so the chapter as a whole leans towards ${topic.name}`}.`,
    );
  if (says.length === 0) {
    says.push(`Neither planet rules, sits in or looks on the houses of ${topic.name}, so the chapter's attention lies elsewhere for now.`);
  }
  const node = [md, ad].some((id) => (id === "RA" || id === "KE") && tiesOf(x, id, topic).says.some((t) => t.startsWith("acts through")));
  return {
    s,
    w: 1,
    reason: {
      id: "dasha",
      side: sideOf(s),
      text: `${open} ${says.join(" ")}`,
      term: `${S[md]} mahādaśā · ${S[ad]} antardaśā${node ? " · a node acts through its sign lord (widely taught)" : ""}`,
      cite: CITATIONS.dashaFruit,
      untilMs: cur.ad.endMs,
      grahas: same ? [md] : [md, ad],
      houses: [],
    },
  };
}

/** Does Jupiter in `sign` sit in, or cast its 5th, 7th or 9th look on, the house? */
const jupiterTouches = (x: Ctx, sign: SignIdx, house: number): "in" | "on" | null => {
  const target = signOfHouse(x.lagna, house);
  const d = houseFrom(sign, target);
  return d === 1 ? "in" : d === 5 || d === 7 || d === 9 ? "on" : null;
};

/** Jupiter's passage now: its house from the Moon and, when houses can be trusted, its touch on the matter's house. */
function jupiterReason(x: Ctx, house: number | null): Scored {
  const iv = intervalAt(x.sky.jupiter, x.nowMs);
  const sign = iv?.sign ?? signOf(x.sky.jupiterLon);
  const h = houseFrom(x.moon, sign);
  const kind = GOCHAR_FAVOURABLE.JU.includes(h);
  const touch = x.timed && house != null ? jupiterTouches(x, sign, house) : null;
  const s = clamp((kind ? 0.7 : -0.5) + (touch ? (kind ? 0.3 : 0.5) : 0));
  const base = kind
    ? `Jupiter is passing through the ${ord(h)} sign from your Moon, one of its five kind places.`
    : `Jupiter is passing through the ${ord(h)} sign from your Moon, which is not one of its five kind places (the 2nd, 5th, 7th, 9th and 11th).`;
  const more =
    touch && house != null
      ? ` It is ${touch === "in" ? "in" : "also looking on"} your ${ord(house)} house (${HOUSE_PLAIN[house]}), which practitioners read as its blessing on the matter.`
      : "";
  return {
    s,
    w: 0.8,
    reason: {
      id: "jupiter",
      side: sideOf(s),
      text: base + more,
      term: `Guru gochara · ${ord(h)} from Candra${touch && house != null ? ` · ${touch === "in" ? "in" : "dṛṣṭi on"} the ${ord(house)} bhāva (common practice)` : ""}`,
      cite: CITATIONS.gochara,
      ...(iv && !iv.endClipped ? { untilMs: iv.endMs } : {}),
      grahas: [],
      houses: touch && house != null ? [house] : [],
    },
  };
}

const saturnScore = (h: number): number =>
  GOCHAR_FAVOURABLE.SA.includes(h) ? 0.8 : SADE.includes(h) ? -0.8 : h === 4 || h === 8 ? -0.6 : -0.15;

/** Saturn's passage now, counted from the Moon. A hard stretch is said once, with what it asks. */
function saturnReason(x: Ctx): Scored {
  const iv = intervalAt(x.sky.saturn, x.nowMs);
  const sign = iv?.sign ?? signOf(x.sky.saturnLon);
  const h = houseFrom(x.moon, sign);
  const s = saturnScore(h);
  let text: string;
  let term = `Śani gochara · ${ord(h)} from Candra`;
  let cite: Citation = CITATIONS.gochara;
  if (GOCHAR_FAVOURABLE.SA.includes(h)) {
    text = `Saturn is passing through the ${ord(h)} sign from your Moon, one of its three kind places, where steady effort is read as paying off.`;
  } else if (SADE.includes(h)) {
    const third = h === 12 ? "first" : h === 1 ? "middle" : "last";
    text = `Saturn is in the ${third} part of its seven-and-a-half-year passage around your Moon. Tradition reads this as a slower, more serious stretch that asks for patience and steady work, and it passes.`;
    term = `Sāḍe-sātī · Śani ${h === 1 ? "on" : `${ord(h)} from`} Candra`;
    cite = CITATIONS.sadeSati;
  } else if (h === 4 || h === 8) {
    text = `Saturn is passing through the ${ord(h)} sign from your Moon, which later tradition reads as a slower, heavier stretch of about two and a half years.`;
    term = `${h === 4 ? "Kaṇṭaka" : "Aṣṭama"} Śani · ${ord(h)} from Candra`;
    cite = CITATIONS.kantaka;
  } else {
    text = `Saturn is passing through the ${ord(h)} sign from your Moon, which is not one of its three kind places (the 3rd, 6th and 11th), so it neither lifts nor weighs much.`;
  }
  return {
    s,
    w: 0.6,
    reason: {
      id: "saturn",
      side: sideOf(s),
      text,
      term,
      cite,
      ...(iv && !iv.endClipped ? { untilMs: iv.endMs } : {}),
      grahas: [],
      houses: [],
    },
  };
}

/** The Moon itself, said when it is all the reading has to stand on. */
function moonReason(x: Ctx): Scored {
  const g = x.G.MO;
  const s = clamp(DIGNITY_SCORE[g.dignity]);
  return {
    s,
    w: 0.3,
    reason: {
      id: "moon",
      side: sideOf(s),
      text: `The Moon, which this reading stands on, is ${DIGNITY_PLAIN[g.dignity]} (${SIGN_NAMES[g.sign]}).`,
      term: `Candra · ${SIGN_NAMES[g.sign]} · ${DIGNITY_TERM[g.dignity]}`,
      cite: CITATIONS.dignity,
      grahas: ["MO"],
      houses: [],
    },
  };
}

const mean = (xs: readonly Scored[]): number => {
  const w = xs.reduce((a, b) => a + b.w, 0);
  return w ? xs.reduce((a, b) => a + b.s * b.w, 0) / w : 0;
};
const verdictOf = (s: number): Verdict => (s >= 0.4 ? "strong" : s >= 0.1 ? "good" : s >= -0.2 ? "mixed" : "gentle");

/** Without a birth time a standing answer rests on one or two significators alone, so it is never called "Strong". */
const untimedCap = (x: Ctx, v: Verdict): Verdict => (!x.timed && v === "strong" ? "good" : v);

/** The standing reasons of a matter in the birth chart, the weightiest first. */
function natalReasons(x: Ctx, topic: Topic): Scored[] {
  const out: Scored[] = [];
  if (x.timed) {
    const [main, second] = topic.houses;
    if (main != null) out.push(lordReason(x, main, topic));
    for (const k of topic.karakas) {
      if (main != null && !k.later && lordOfHouse(x.lagna, main) === k.g) continue; // said with the lord
      const r = karakaReason(x, k, topic);
      if (r) out.push(r);
    }
    if (main != null) {
      const r = houseReason(x, main);
      if (r) out.push(r);
    }
    if (second != null) {
      const r = lordReason(x, second, null);
      out.push({ ...r, w: 0.5 });
    }
    if (main != null) {
      const r = tallyReason(x, main);
      if (r) out.push(r);
    }
  } else {
    for (const k of topic.karakas) {
      const r = karakaReason(x, k, topic);
      if (r) out.push(r);
    }
  }
  return out;
}

/** The reasons an answer about timing must keep. */
const KEEP = new Set(["dasha", "jupiter", "saturn"]);

/** Keep at most `n`, in the order given; when one side would go unsaid, a spare from it replaces a reason that can be spared. */
function pick(all: readonly Scored[], n: number): AskReason[] {
  const kept = all.slice(0, n);
  for (const side of ["for", "against"] as const) {
    if (kept.some((r) => r.reason.side === side)) continue;
    const spare = all.slice(n).find((r) => r.reason.side === side);
    if (!spare) continue;
    const free = (i: number) => i >= 1 && !KEEP.has((kept[i] as Scored).reason.id);
    const count = (sd: AskReason["side"]) => kept.filter((r) => r.reason.side === sd).length;
    let at = -1;
    for (let i = kept.length - 1; i >= 1 && at < 0; i--) if (free(i) && (kept[i] as Scored).reason.side === "neutral") at = i;
    for (let i = kept.length - 1; i >= 1 && at < 0; i--) if (free(i) && count((kept[i] as Scored).reason.side) > 1) at = i;
    if (at >= 0) kept[at] = spare;
  }
  return kept.map((r) => r.reason);
}

// ─── what would change the picture ────────────────────────────────────────────

function changesOf(x: Ctx): AskChange[] {
  const out: AskChange[] = [];
  if (x.timed) {
    const cur = currentDasha(x.patri.dasha, x.nowMs);
    if (cur) {
      const next = currentDasha(x.patri.dasha, cur.ad.endMs + 1000);
      if (next) {
        const newMd = next.md.lord !== cur.md.lord || next.md.startMs !== cur.md.startMs;
        out.push({
          atMs: cur.ad.endMs,
          text: newMd
            ? `your ${E[cur.md.lord]} chapter ends and ${an(E[next.md.lord])} ${E[next.md.lord]} chapter begins`
            : `your ${E[cur.ad.lord]} sub-chapter ends and ${an(E[next.ad.lord])} ${E[next.ad.lord]} sub-chapter begins`,
          term: newMd ? `${S[next.md.lord]} mahādaśā begins` : `${S[next.ad.lord]} antardaśā begins`,
        });
      }
    }
  }
  const slow = (ivs: readonly SignInterval[], id: "JU" | "SA"): void => {
    const i = ivs.findIndex((v) => x.nowMs >= v.startMs && x.nowMs < v.endMs);
    const cur = ivs[i];
    const next = ivs[i + 1];
    if (!cur || !next) return;
    const h = houseFrom(x.moon, next.sign);
    const kind = GOCHAR_FAVOURABLE[id].includes(h);
    out.push({
      atMs: cur.endMs,
      text: `${P[id]} moves into the ${ord(h)} sign from your Moon, ${kind ? "one of its kind places" : SADE.includes(h) && id === "SA" ? "part of its long passage around the Moon" : "not one of its kind places"}`,
      term: `${S[id]} enters ${SIGN_NAMES[next.sign]}`,
    });
  };
  slow(x.sky.jupiter, "JU");
  slow(x.sky.saturn, "SA");
  return out.sort((a, b) => a.atMs - b.atMs);
}

// ─── windows ──────────────────────────────────────────────────────────────────

interface Seg {
  startMs: number;
  endMs: number;
  score: number;
  why: string[];
  /** The sub-chapter the piece lies in (its start), 0 when chapters are not read: a window never spans two. */
  key: number;
}

const MIN_WINDOW_MS = 60 * MS_PER_DAY;
const BRIDGE_MS = 45 * MS_PER_DAY;
/** Inside one sub-chapter, a dip that stays within a point of the floor is bridged for this long. */
const SOFT_BRIDGE_MS = 240 * MS_PER_DAY;

/** Cut the ten years at every sub-chapter and slow-planet change, and score each piece for the matter. */
function segments(x: Ctx, topic: Topic | null, mode: "matter" | "jupiter"): Seg[] {
  const from = x.nowMs;
  const to = x.nowMs + ASK_YEARS * YEAR_MS;
  const cuts = new Set<number>([from, to]);
  const periods: Array<{ md: GrahaId; ad: GrahaId; startMs: number; endMs: number }> = [];
  if (x.timed && mode === "matter") {
    let t = from;
    for (let guard = 0; guard < 200 && t < to; guard++) {
      const cur = currentDasha(x.patri.dasha, t);
      if (!cur) break;
      periods.push({ md: cur.md.lord, ad: cur.ad.lord, startMs: cur.ad.startMs, endMs: cur.ad.endMs });
      if (cur.ad.endMs > from && cur.ad.endMs < to) cuts.add(cur.ad.endMs);
      t = cur.ad.endMs + 1000;
    }
  }
  for (const iv of x.sky.jupiter) if (iv.endMs > from && iv.endMs < to) cuts.add(iv.endMs);
  if (mode === "matter") for (const iv of x.sky.saturn) if (iv.endMs > from && iv.endMs < to) cuts.add(iv.endMs);
  const marks = [...cuts].sort((a, b) => a - b);
  const main = topic?.houses[0] ?? null;
  const tie = new Map<GrahaId, { ties: boolean; firm: boolean; weak: boolean }>();
  const tied = (id: GrahaId) => {
    let v = tie.get(id);
    if (!v) {
      const t = topic ? tiesOf(x, id, topic) : null;
      v = { ties: !!t && t.says.length > 0, firm: !!t?.firm, weak: strengthOf(x.G[id], true) <= -0.6 };
      tie.set(id, v);
    }
    return v;
  };
  const out: Seg[] = [];
  for (let i = 0; i + 1 < marks.length; i++) {
    const a = marks[i] as number;
    const b = marks[i + 1] as number;
    const mid = (a + b) / 2;
    let score = 0;
    let p0 = 0;
    const why: string[] = [];
    const ju = intervalAt(x.sky.jupiter, mid);
    if (ju) {
      const h = houseFrom(x.moon, ju.sign);
      if (GOCHAR_FAVOURABLE.JU.includes(h)) {
        score += mode === "jupiter" ? 3 : 1;
        why.push(`Jupiter in the ${ord(h)} from your Moon, a kind place`);
      }
      if (mode === "matter" && x.timed && main != null && jupiterTouches(x, ju.sign, main)) {
        score += 1;
        why.push(`Jupiter on your ${ord(main)} house`);
      }
    }
    if (mode === "matter") {
      const p = periods.find((pp) => mid >= pp.startMs && mid < pp.endMs);
      if (p) p0 = p.startMs;
      if (p && topic) {
        const ad = tied(p.ad);
        const md = tied(p.md);
        if (ad.ties) {
          score += ad.weak || !ad.firm ? 1 : 2;
          why.unshift(`${an(E[p.ad])} ${E[p.ad]} sub-chapter, tied to ${topic.name}`);
        }
        if (md.ties && p.md !== p.ad) {
          score += md.firm ? 1 : 0.5;
          if (!ad.ties) why.unshift(`${an(E[p.md])} ${E[p.md]} chapter, tied to ${topic.name}`);
        }
      }
      const sa = intervalAt(x.sky.saturn, mid);
      if (sa) {
        const h = houseFrom(x.moon, sa.sign);
        if (GOCHAR_FAVOURABLE.SA.includes(h)) {
          score += 0.5;
          why.push("Saturn in a kind place");
        } else if (SADE.includes(h) || h === 8) score -= 0.5;
      }
    }
    out.push({ startMs: a, endMs: b, score, why, key: p0 });
  }
  return out;
}

/** Join neighbouring pieces at or above `floor` into windows, never across a sub-chapter; a short dip is bridged. */
function windowsFrom(segs: readonly Seg[], floor: number, strongAt: number, endOfRead: number): Array<AskWindow & { peak: number }> {
  type Open = AskWindow & { peak: number; best: Seg; key: number };
  const out: Open[] = [];
  let cur: Open | null = null;
  let gap = 0;
  let soft = true;
  for (const s of segs) {
    if (s.score >= floor) {
      const joins = cur != null && cur.key === s.key && (gap <= BRIDGE_MS || (soft && gap <= SOFT_BRIDGE_MS));
      if (cur && joins) {
        cur.endMs = s.endMs;
        if (s.score > cur.peak || (s.score === cur.peak && s.endMs - s.startMs > cur.best.endMs - cur.best.startMs)) {
          cur.peak = s.score;
          cur.best = s;
        }
      } else {
        if (cur) out.push(cur);
        cur = { startMs: s.startMs, endMs: s.endMs, strength: "good", why: "", open: false, peak: s.score, best: s, key: s.key };
      }
      gap = 0;
      soft = true;
    } else {
      gap += s.endMs - s.startMs;
      if (s.score < floor - 1) soft = false;
    }
  }
  if (cur) out.push(cur);
  return out
    .filter((w) => w.endMs - w.startMs >= MIN_WINDOW_MS)
    .map(({ best, key: _key, ...w }) => ({
      ...w,
      strength: w.peak >= strongAt ? ("strong" as const) : ("good" as const),
      why: cap(best.why.slice(0, 2).join("; ")),
      open: w.endMs >= endOfRead,
    }));
}

/** One to three windows for a matter: the strongest stretches of the ten years, in time order. */
function matterWindows(x: Ctx, topic: Topic): { windows: AskWindow[]; standsOut: boolean } {
  const segs = segments(x, topic, "matter");
  const end = x.nowMs + ASK_YEARS * YEAR_MS;
  const floors = x.timed ? [3, 2, 1] : [1.5, 1, 0.5];
  const strongAt = x.timed ? 4 : 99; // without chapters no stretch is called strong
  for (const [i, floor] of floors.entries()) {
    const found = windowsFrom(segs, floor, strongAt, end);
    if (found.length === 0) continue;
    const top = [...found].sort((a, b) => b.peak - a.peak || a.startMs - b.startMs).slice(0, 3);
    const windows = top
      .sort((a, b) => a.startMs - b.startMs)
      .map(({ peak: _peak, ...w }) => (i === 0 ? w : { ...w, strength: "fair" as const }));
    return { windows, standsOut: i === 0 };
  }
  // Nothing in the old rules marks any stretch: say the soonest long piece, plainly as "fair".
  const long = segs.filter((sg) => sg.endMs - sg.startMs >= MIN_WINDOW_MS);
  const longest = [...(long.length ? long : segs)].sort((a, b) => b.score - a.score || b.endMs - b.startMs - (a.endMs - a.startMs))[0];
  return {
    windows: longest
      ? [
          {
            startMs: longest.startMs,
            endMs: longest.endMs,
            strength: "fair",
            why: cap(longest.why[0] ?? "The least held-back stretch"),
            open: longest.endMs >= end,
          },
        ]
      : [],
    standsOut: false,
  };
}

// ─── honest lines ─────────────────────────────────────────────────────────────

const HONEST: Record<AskGroupId, string> = {
  work: "Tradition reads seasons, not offers or results: it cannot say which job, which employer or how it turns out. This is for reflection, not career advice. Your choices and circumstances decide.",
  love: "Tradition cannot say whom you meet, whether you marry or how a marriage goes; it only marks seasons the old rules call favourable. Two people and their choices decide.",
  home: "Tradition cannot see the people in your home or what you decide together; it only reads the season. Your choices and circumstances decide.",
  travel:
    "Tradition cannot say where you go, whether a visa or a posting comes, or whether a move suits you. It reads a leaning, not an event. Your choices and circumstances decide.",
  money:
    "This reads a life area the way tradition does. It is not financial advice, it cannot see prices, incomes or risks, and it is no reason to buy, sell, borrow or lend. Your choices and circumstances decide.",
  self: "Tradition describes leanings, not a fixed character and not a fate. Schools weigh these factors differently. What you practise and choose decides.",
  timing:
    "Tradition marks seasons, never events or dates. Schools differ on how much weight each factor carries. What happens in any season is decided by your choices and circumstances.",
};

const LIMITS =
  "Birth time is unknown, so the houses and the life-chapter dates cannot be trusted and are left out. This answer reads only the Moon sign, the natural significators and Jupiter's and Saturn's passage.";

// ─── the answers ──────────────────────────────────────────────────────────────

const sourcesOf = (reasons: readonly AskReason[]): Citation[] => {
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const r of reasons) {
    const k = `${r.cite.text}|${r.cite.ref}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(r.cite);
    }
  }
  return out;
};

const NOW_LINE: Record<Verdict, (m: string) => string> = {
  strong: (m) => `The chart leans clearly towards ${m} now.`,
  good: (m) => `The chart leans towards ${m} now, with a caution or two.`,
  mixed: (m) => `The chart is in two minds about ${m} now: part of it helps and part holds back.`,
  gentle: (m) => `For ${m}, the chart reads this as a slower season: one to go gently in, not a closed door.`,
};
const NATAL_LINE: Record<Verdict, (m: string) => string> = {
  strong: (m) => `${cap(m)} is one of the strong places in your chart.`,
  good: (m) => `${cap(m)} is well supported in your chart.`,
  mixed: (m) => `${cap(m)} is shown in part: some of the chart supports it and some asks for effort.`,
  gentle: (m) => `${cap(m)} is lightly marked in your chart: tradition sees it coming through patience and effort.`,
};

function focusOf(x: Ctx, houses: readonly number[], reasons: readonly AskReason[]): AskFocus {
  const grahas = new Set<GrahaId>();
  for (const r of reasons) for (const g of r.grahas) grahas.add(g);
  if (!x.timed) grahas.add("MO");
  return {
    from: x.timed ? "lagna" : "moon",
    firstSign: x.timed ? x.lagna : x.moon,
    houses: x.timed ? [...new Set(houses)] : [],
    grahas: [...grahas],
    jupiterLon: x.sky.jupiterLon,
    saturnLon: x.sky.saturnLon,
  };
}

function finish(
  x: Ctx,
  question: Question,
  part: { verdict: Verdict | null; headline: string; windows?: AskWindow[]; reasons: AskReason[]; houses?: readonly number[] },
): Answer {
  return {
    questionId: question.id,
    kind: question.kind,
    available: true,
    verdict: part.verdict,
    word: part.verdict ? VERDICT_WORD[part.verdict] : null,
    headline: part.headline,
    windows: part.windows ?? [],
    reasons: part.reasons,
    changes: changesOf(x),
    honest: HONEST[question.group],
    limits: x.timed ? null : LIMITS,
    focus: focusOf(x, part.houses ?? [], part.reasons),
    sources: sourcesOf(part.reasons),
  };
}

/** "Is this a good time to …": the birth chart's promise, the running chapter and the two slow planets. */
function answerNow(x: Ctx, question: Question, topic: Topic): Answer {
  const natal = natalReasons(x, topic);
  const main = topic.houses[0] ?? null;
  const ju = jupiterReason(x, main);
  const sa = saturnReason(x);
  const timing: Scored[] = [];
  const shown: Scored[] = [];
  if (x.timed) {
    const d = dashaReason(x, topic);
    // lord, significator, chapter, Jupiter, Saturn: the five an astrologer names first
    const lord = natal[0];
    const kar = natal.find((r) => r.reason.id.startsWith("karaka-")) ?? natal[1];
    if (lord) shown.push(lord);
    if (kar && kar !== lord) shown.push(kar);
    if (d) {
      shown.push(d);
      timing.push(d);
    }
    shown.push(ju, sa);
    for (const r of natal) if (!shown.includes(r)) shown.push(r);
  } else {
    shown.push(...natal, ju, sa, moonReason(x));
  }
  timing.push(ju, sa);
  const score = natal.length ? (0.8 * mean(natal) + 2.4 * mean(timing)) / 3.2 : mean(x.timed ? timing : [...timing, moonReason(x)]);
  const verdict = verdictOf(score);
  return finish(x, question, {
    verdict,
    headline: NOW_LINE[verdict](question.matter),
    reasons: pick(shown, 5),
    houses: topic.houses,
  });
}

/** "What does my chart say about …": the birth chart, with the running chapter as context. */
function answerNatal(x: Ctx, question: Question, topic: Topic): Answer {
  const natal = natalReasons(x, topic);
  const extra: Scored[] = [];
  if (x.timed) {
    const d = dashaReason(x, topic);
    if (d) extra.push(d);
    if (natal.length + extra.length < 3) extra.push(jupiterReason(x, topic.houses[0] ?? null));
  } else {
    extra.push(jupiterReason(x, null), saturnReason(x), moonReason(x));
  }
  const verdict = untimedCap(x, verdictOf(natal.length ? mean(natal) : mean(extra)));
  // The chapter is context: it is kept, after the strongest standing reasons.
  const shown = [...natal.slice(0, 4), ...extra, ...natal.slice(4)];
  return finish(x, question, {
    verdict,
    headline: NATAL_LINE[verdict](question.matter),
    reasons: pick(shown, 5),
    houses: topic.houses,
  });
}

/** "When / which years": one to three windows in the next ten years. */
function answerWindows(x: Ctx, question: Question, topic: Topic): Answer {
  const { windows, standsOut } = matterWindows(x, topic);
  const natal = natalReasons(x, topic);
  const shown: Scored[] = [];
  const main = topic.houses[0] ?? null;
  if (x.timed) {
    const d = dashaReason(x, topic);
    if (natal[0]) shown.push(natal[0]);
    const kar = natal.find((r) => r.reason.id.startsWith("karaka-")) ?? natal[1];
    if (kar && kar !== natal[0]) shown.push(kar);
    if (d) shown.push(d);
    shown.push(jupiterReason(x, main), saturnReason(x));
    for (const r of natal) if (!shown.includes(r)) shown.push(r);
  } else {
    shown.push(...natal, jupiterReason(x, null), saturnReason(x), moonReason(x));
  }
  const n = windows.length;
  const headline = standsOut
    ? `Tradition sees ${question.matter} most favoured in ${n === 1 ? "one window" : `${n === 2 ? "two" : "three"} windows`} of the next ten years.`
    : `No stretch of the next ten years stands out strongly for ${question.matter}; ${n === 1 ? "this is the kindest of them" : "these are the kindest of them"}.`;
  return finish(x, question, { verdict: null, headline, windows, reasons: pick(shown, 5), houses: topic.houses });
}

/** "What is my chart strong at?" and its gentle opposite: the life areas ranked by their standing reasons. */
function answerAreas(x: Ctx, question: Question): Answer {
  const ranked = AREAS.map((id) => {
    const topic = TOPICS[id];
    const rs = natalReasons(x, topic);
    return { id, topic, rs, score: mean(rs), name: AREA_NAME[id] ?? topic.name };
  })
    .filter((a) => a.rs.length > 0)
    .sort((a, b) => b.score - a.score || AREAS.indexOf(a.id) - AREAS.indexOf(b.id));
  const strongPole = question.pole !== "patient";
  const order = strongPole ? ranked : [...ranked].reverse();
  const lead = order[0];
  const second = order[1];
  const other = order[order.length - 1];
  const leadOf = (a: (typeof ranked)[number], want: "for" | "against"): Scored | undefined => {
    const sorted = [...a.rs].sort((p, r) => (want === "for" ? r.s - p.s : p.s - r.s));
    const best = sorted[0];
    if (!best) return undefined;
    return { ...best, reason: { ...best.reason, id: `${a.id}-${best.reason.id}`, text: `${cap(a.name)}: ${best.reason.text}` } };
  };
  const shown: Scored[] = [];
  const want = strongPole ? "for" : "against";
  for (const a of order.slice(0, 3)) {
    const r = leadOf(a, want);
    if (r) shown.push(r);
  }
  if (other && other !== lead) {
    const r = leadOf(other, strongPole ? "against" : "for");
    if (r && !shown.some((s0) => s0.reason.id === r.reason.id)) shown.push(r);
  }
  if (!x.timed) shown.push(moonReason(x));
  const verdict = untimedCap(x, verdictOf(lead?.score ?? 0));
  const names = [lead?.name, second?.name].filter((n): n is string => !!n);
  const headline = strongPole
    ? `Your chart is strongest in ${names.join(", then ")}.`
    : `Your chart asks for the most patience in ${names.join(", then ")}; tradition reads that as slower ground, not closed ground.`;
  const houses = lead ? [...lead.topic.houses, ...(second ? [second.topic.houses[0] ?? 0] : [])].filter((h) => h > 0) : [];
  return finish(x, question, { verdict, headline, reasons: pick(shown, 5), houses });
}

/** A daśā lord described for itself: the houses it rules and sits in, and how strong it is. */
function lordPortrait(x: Ctx, id: GrahaId, role: string, untilMs: number | undefined): Scored {
  const g = x.G[id];
  const ruled = housesRuled(x, id);
  const s = strengthOf(g, true);
  const side = sideOf(s);
  const rules = ruled.length ? `rules your ${list(ruled.map((h) => `${ord(h)} (${HOUSE_PLAIN[h]})`))}` : "rules no house of its own";
  const tail =
    side === "for"
      ? "Tradition reads a well-placed lord as a chapter that flows."
      : side === "against"
        ? "Tradition reads this as a chapter that asks for effort and gives its results slowly."
        : "Tradition reads this as a chapter of middling ease.";
  const dig = dignityClause(g);
  return {
    s,
    w: 1,
    reason: {
      id: `portrait-${role}-${id}`,
      side,
      text: `${Pc(id)}, the lord of ${role}, ${rules} and sits in your ${ord(g.house)} house (${HOUSE_PLAIN[g.house]})${dig ? `, ${dig}` : ""}. ${tail}`,
      term: `${S[id]} · ${ord(g.house)} bhāva (${placeTerm(g.house)}) · ${dignityTerm(g)}`,
      cite: CITATIONS.dashaFruit,
      ...(untilMs != null ? { untilMs } : {}),
      grahas: [id],
      houses: [...ruled, g.house],
    },
  };
}

/** Whether two lords are natural friends (the seven planets only). */
function friendshipReason(a: GrahaId, b: GrahaId): Scored | null {
  if (a === b || !isSeven(a) || !isSeven(b)) return null;
  const r1 = naturalRelation(a, b);
  const r2 = naturalRelation(b, a);
  const friends = r1 === "friend" && r2 === "friend";
  const foes = r1 === "enemy" || r2 === "enemy";
  if (!friends && !foes) return null;
  return {
    s: friends ? 0.6 : -0.5,
    w: 0.5,
    reason: {
      id: "friendship",
      side: friends ? "for" : "against",
      text: friends
        ? `${Pc(a)} and ${P[b]} are natural friends, so the chapter and the sub-chapter pull the same way.`
        : `${Pc(a)} and ${P[b]} are not natural friends, so the chapter and the sub-chapter pull in two directions.`,
      term: `Naisargika maitrī · ${S[a]} and ${S[b]}`,
      cite: CITATIONS.dignity,
      grahas: [a, b],
      houses: [],
    },
  };
}

const THEME: Record<GrahaId, string> = {
  SU: "standing, purpose and the father's side of life",
  MO: "home, feeling and the people close to you",
  MA: "drive, courage and getting things done",
  ME: "learning, skill, speech and trade",
  JU: "growth, teachers, family and good counsel",
  VE: "partnership, comfort and the arts",
  SA: "work, duty and patient building",
  RA: "ambition, new ground and things far from home",
  KE: "simplifying, the inner life and letting go",
};

/** "What is this period of my life about?" */
function answerChapter(x: Ctx, question: Question): Answer | null {
  const cur = currentDasha(x.patri.dasha, x.nowMs);
  if (!cur) return null;
  const md = cur.md.lord;
  const ad = cur.ad.lord;
  const a = lordPortrait(x, md, "this chapter", cur.md.endMs);
  const shown: Scored[] = [a];
  const scored: Scored[] = [a];
  if (ad !== md) {
    const b = { ...lordPortrait(x, ad, "the sub-chapter", cur.ad.endMs), w: 0.6 };
    shown.push(b);
    scored.push(b);
    const f = friendshipReason(md, ad);
    if (f) {
      shown.push(f);
      scored.push(f);
    }
  }
  const ju = jupiterReason(x, null);
  const sa = saturnReason(x);
  shown.push(ju, sa);
  const verdict = verdictOf((2 * mean(scored) + mean([ju, sa])) / 3);
  const g = x.G[md];
  return finish(x, question, {
    verdict,
    headline: `You are in ${an(E[md])} ${E[md]} chapter of life: tradition links it with ${THEME[md]}.`,
    reasons: pick(shown, 5),
    houses: [...housesRuled(x, md), g.house],
  });
}

/** "What comes after this period?": the next sub-chapter (or chapter), as one dated window. */
function answerNext(x: Ctx, question: Question): Answer | null {
  const cur = currentDasha(x.patri.dasha, x.nowMs);
  if (!cur) return null;
  const next = currentDasha(x.patri.dasha, cur.ad.endMs + 1000);
  if (!next) return null;
  const newMd = next.md.startMs !== cur.md.startMs;
  const lord = next.ad.lord;
  const a = lordPortrait(x, lord, newMd ? "the next sub-chapter, which opens a new chapter" : "the next sub-chapter", undefined);
  const shown: Scored[] = [a];
  const f = friendshipReason(next.md.lord, lord);
  if (f) shown.push(f);
  if (newMd && next.md.lord !== lord) shown.push({ ...lordPortrait(x, next.md.lord, "the new chapter", undefined), w: 0.8 });
  // where the two slow planets are when it opens
  const at = next.ad.startMs + MS_PER_DAY;
  const ju = intervalAt(x.sky.jupiter, at);
  if (ju && at < x.sky.nowMs + ASK_YEARS * YEAR_MS) {
    const h = houseFrom(x.moon, ju.sign);
    const kind = GOCHAR_FAVOURABLE.JU.includes(h);
    shown.push({
      s: kind ? 0.7 : -0.4,
      w: 0.6,
      reason: {
        id: "jupiter-then",
        side: kind ? "for" : "against",
        text: `When it opens, Jupiter is in the ${ord(h)} sign from your Moon, ${kind ? "one of its five kind places" : "which is not one of its five kind places"}.`,
        term: `Guru gochara · ${ord(h)} from Candra`,
        cite: CITATIONS.gochara,
        grahas: [],
        houses: [],
      },
    });
  }
  const sat = intervalAt(x.sky.saturn, at);
  if (sat) {
    const h = houseFrom(x.moon, sat.sign);
    const sc = saturnScore(h);
    shown.push({
      s: sc,
      w: 0.5,
      reason: {
        id: "saturn-then",
        side: sideOf(sc),
        text: `When it opens, Saturn is in the ${ord(h)} sign from your Moon, ${GOCHAR_FAVOURABLE.SA.includes(h) ? "one of its three kind places" : SADE.includes(h) ? "part of its seven-and-a-half-year passage around the Moon, a slower stretch that asks for patience" : "which is not one of its three kind places"}.`,
        term: `Śani gochara · ${ord(h)} from Candra`,
        cite: SADE.includes(h) ? CITATIONS.sadeSati : CITATIONS.gochara,
        grahas: [],
        houses: [],
      },
    });
  }
  shown.push({
    s: 0,
    w: 0,
    reason: {
      id: "chapter-span",
      side: "neutral",
      text: newMd
        ? `Your ${E[cur.md.lord]} chapter closes with the sub-chapter you are in now; ${an(E[next.md.lord])} ${E[next.md.lord]} chapter follows.`
        : `Your ${E[cur.md.lord]} chapter itself goes on; only the sub-chapter inside it changes.`,
      term: `${S[cur.md.lord]} mahādaśā`,
      cite: CITATIONS.dasha,
      untilMs: cur.md.endMs,
      grahas: [cur.md.lord],
      houses: [],
    },
  });
  const s = mean(shown);
  const g = x.G[lord];
  return finish(x, question, {
    verdict: null,
    headline: newMd
      ? `Next comes a new chapter of life, ${E[next.md.lord]}'s: tradition links it with ${THEME[next.md.lord]}.`
      : `Next comes ${an(E[lord])} ${E[lord]} sub-chapter inside your ${E[cur.md.lord]} chapter: tradition links it with ${THEME[lord]}.`,
    windows: [
      {
        startMs: next.ad.startMs,
        endMs: next.ad.endMs,
        strength: s >= 0.4 ? "strong" : s >= 0.1 ? "good" : "fair",
        why: `${cap(an(E[lord]))} ${E[lord]} sub-chapter${newMd ? `, opening the ${E[next.md.lord]} chapter` : ""}`,
        open: false,
      },
    ],
    reasons: pick(shown, 5),
    houses: [...housesRuled(x, lord), g.house],
  });
}

/** "Am I in Saturn's seven and a half years?" */
function answerSaturn(x: Ctx, question: Question, preset: EnginePreset): Answer {
  const to = x.nowMs + ASK_YEARS * YEAR_MS;
  // read three years past the ten, so a passage that begins late in them is seen whole, not as its first brief touch
  const spells = sadeSati(x.patri, x.nowMs - BACK_YEARS * YEAR_MS, to + 3 * YEAR_MS, preset).spells.filter((sp) => sp.kind === "sade-sati");
  const running = spells.find((sp) => x.nowMs >= sp.startMs && x.nowMs < sp.endMs);
  // a passage that only begins in the last weeks of the ten years is not offered as a window
  const coming = spells.find((sp) => sp.startMs > x.nowMs && sp.startMs < to - 90 * MS_PER_DAY);
  const sa = saturnReason(x);
  const iv = intervalAt(x.sky.saturn, x.nowMs);
  const h = houseFrom(x.moon, iv?.sign ?? signOf(x.sky.saturnLon));
  const shown: Scored[] = [sa];
  const g = x.G.SA;
  const ns = clamp(DIGNITY_SCORE[g.dignity] + (x.timed ? placeScore(g.house) * 0.5 : 0));
  shown.push({
    s: ns,
    w: 0.6,
    reason: {
      id: "saturn-birth",
      side: sideOf(ns),
      text: `At your birth Saturn is ${DIGNITY_PLAIN[g.dignity]}${x.timed ? `, in your ${ord(g.house)} house` : ""}. ${ns >= 0.2 ? "Tradition reads a well-placed Saturn as carrying its passages more lightly." : ns <= -0.2 ? "Tradition reads a strained Saturn as making its passages felt more, which steady routine softens." : "Tradition reads that as a Saturn of middling weight."}`,
      term: `Janma Śani · ${SIGN_NAMES[g.sign]} · ${DIGNITY_TERM[g.dignity]}`,
      cite: CITATIONS.dignity,
      grahas: ["SA"],
      houses: x.timed ? [g.house] : [],
    },
  });
  if (x.timed && iv) {
    const b = binduFor(ashtakavarga(x.patri), "SA", iv.sign);
    const smooth = b >= TRANSIT_SMOOTH;
    shown.push({
      s: smooth ? 0.5 : -0.4,
      w: 0.4,
      reason: {
        id: "saturn-bindus",
        side: smooth ? "for" : "against",
        text: `The sign Saturn is in holds ${b} of 8 points in Saturn's own tally in your chart; ${smooth ? "four or more is read as a smoother passage" : "under four is read as a passage that asks for more care"}.`,
        term: `Śani's Bhinnāṣṭakavarga · ${b} bindus in ${SIGN_NAMES[iv.sign]}`,
        cite: CITATIONS.bindu,
        grahas: [],
        houses: [],
      },
    });
  }
  shown.push(jupiterReason(x, null));
  if (!x.timed) shown.push(moonReason(x));
  const third = h === 12 ? "first" : h === 1 ? "middle" : "last";
  const verdict: Verdict = running
    ? h === 1
      ? "gentle"
      : "mixed"
    : h === 4 || h === 8
      ? "mixed"
      : GOCHAR_FAVOURABLE.SA.includes(h)
        ? "strong"
        : "good";
  const windows: AskWindow[] = [];
  if (running) {
    windows.push({
      startMs: running.startMs,
      endMs: Math.min(running.endMs, to),
      strength: "fair",
      why: `Sāḍe Sātī, now in its ${third} part`,
      open: running.endMs > to,
    });
  } else if (coming) {
    windows.push({
      startMs: coming.startMs,
      endMs: Math.min(coming.endMs, to),
      strength: "fair",
      why: "The next Sāḍe Sātī",
      open: coming.endMs > to,
    });
  }
  const headline = running
    ? `Yes: Saturn's seven-and-a-half-year passage around your Moon is running, in its ${third} part. Tradition reads it as a season of patience and maturing, and it ends.`
    : coming
      ? "No: Saturn's seven-and-a-half-year passage is not running for you now. The next one is some years off."
      : "No: Saturn's seven-and-a-half-year passage is not running for you, and none begins in the next ten years.";
  return finish(x, question, {
    verdict,
    headline,
    windows,
    reasons: pick(shown, 5),
    houses: x.timed ? [houseFrom(x.lagna, iv?.sign ?? x.moon)] : [],
  });
}

/** "When is Jupiter's support next with me?": Jupiter's kind places from the Moon, as windows. */
function answerJupiter(x: Ctx, question: Question): Answer {
  const end = x.nowMs + ASK_YEARS * YEAR_MS;
  const found = windowsFrom(segments(x, null, "jupiter"), 3, 3, end)
    .slice(0, 3)
    .map(({ peak: _peak, ...w }) => ({ ...w, strength: "good" as const }));
  const ju = jupiterReason(x, null);
  const now = ju.s > 0;
  const shown: Scored[] = [ju];
  const g = x.G.JU;
  const ns = clamp(DIGNITY_SCORE[g.dignity] + (x.timed ? placeScore(g.house) * 0.5 : 0));
  shown.push({
    s: ns,
    w: 0.6,
    reason: {
      id: "jupiter-birth",
      side: sideOf(ns),
      text: `At your birth Jupiter is ${dignityClause(g)}${x.timed ? `, in your ${ord(g.house)} house` : ""}. ${ns >= 0.2 ? "Tradition reads a well-placed Jupiter as giving its support more fully." : ns <= -0.2 ? "Tradition reads a strained Jupiter as giving its support more quietly." : "Tradition reads that as a Jupiter of middling strength."}`,
      term: `Janma Guru · ${SIGN_NAMES[g.sign]} · ${dignityTerm(g)}`,
      cite: CITATIONS.dignity,
      grahas: ["JU"],
      houses: x.timed ? [g.house] : [],
    },
  });
  const iv = intervalAt(x.sky.jupiter, x.nowMs);
  if (x.timed && iv) {
    const b = binduFor(ashtakavarga(x.patri), "JU", iv.sign);
    const smooth = b >= TRANSIT_SMOOTH;
    shown.push({
      s: smooth ? 0.5 : -0.4,
      w: 0.4,
      reason: {
        id: "jupiter-bindus",
        side: smooth ? "for" : "against",
        text: `The sign Jupiter is in holds ${b} of 8 points in Jupiter's own tally in your chart; ${smooth ? "four or more is read as a fuller passage" : "under four is read as a thinner passage"}.`,
        term: `Guru's Bhinnāṣṭakavarga · ${b} bindus in ${SIGN_NAMES[iv.sign]}`,
        cite: CITATIONS.bindu,
        grahas: [],
        houses: [],
      },
    });
  }
  shown.push(saturnReason(x));
  if (!x.timed) shown.push(moonReason(x));
  const headline = now
    ? "Jupiter's support (Guru-bala) is with you now; these are its windows in the next ten years."
    : "Jupiter's support (Guru-bala) is not with you just now; these are its next windows.";
  return finish(x, question, { verdict: null, headline, windows: found, reasons: pick(shown, 5), houses: [] });
}

function unavailable(x: Ctx, question: Question): Answer {
  return {
    questionId: question.id,
    kind: question.kind,
    available: false,
    verdict: null,
    word: null,
    headline:
      "This question needs a birth time. It rests on the houses and on life-chapter dates, and without the clock time those cannot be trusted.",
    windows: [],
    reasons: [],
    changes: changesOf(x),
    honest: HONEST[question.group],
    limits: LIMITS,
    focus: focusOf(x, [], []),
    sources: [],
  };
}

/**
 * Answer one question for one chart at one instant. Pure and deterministic. An unknown `questionId`
 * answers the default question. Pass `opts.timeUnknown` for a leaf cast at noon: houses and daśā
 * are then left out and the answer says so.
 */
export function answer(patri: Patri, questionId: string, nowMs: number, preset: EnginePreset, opts: AskOptions = {}): Answer {
  const question = questionOf(questionId);
  // A sky read earlier the same day serves: its intervals still hold `nowMs`, and ten years on they end a few hours short.
  const sky = opts.sky && opts.sky.nowMs <= nowMs && nowMs - opts.sky.nowMs < MS_PER_DAY ? opts.sky : askSky(nowMs, preset);
  const x: Ctx = {
    patri,
    G: patri.grahas,
    lagna: patri.lagna.sign,
    moon: patri.grahas.MO.sign,
    nowMs,
    sky,
    timed: !opts.timeUnknown,
  };
  if (!x.timed && question.needsTime) return unavailable(x, question);
  const topic = question.topic ? TOPICS[question.topic] : null;
  switch (question.kind) {
    case "now":
      return answerNow(x, question, topic as Topic);
    case "natal":
      return answerNatal(x, question, topic as Topic);
    case "windows":
      return answerWindows(x, question, topic as Topic);
    case "areas":
      return answerAreas(x, question);
    case "chapter":
      return answerChapter(x, question) ?? unavailable(x, question);
    case "next":
      return answerNext(x, question) ?? unavailable(x, question);
    case "saturn":
      return answerSaturn(x, question, preset);
    case "jupiter":
      return answerJupiter(x, question);
  }
}

/** The questions a person can be offered: without a birth time, those that rest on houses alone are left out. */
export function questionsFor(timeUnknown: boolean): Question[] {
  return QUESTIONS.filter((x) => !(timeUnknown && x.needsTime));
}
