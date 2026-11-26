// The life timeline: a person's Viṃśottarī chapters from birth onwards as one gap-free line, their
// own life events placed on it, and one simple, stated rule for whether tradition would have linked
// the period an event fell in with that kind of event. Pure and deterministic: no clock, no storage.
//
// The rule ("How this is judged"): the lord of the chapter (mahādaśā) or of the sub-chapter
// (antardaśā) running at the event
//   1. is a natural significator (kāraka) of the matter, or
//   2. rules a house of the matter in this chart, or
//   3. sits in a house of the matter, or
//   4. casts its full aspect on a house of the matter (7th from itself for every planet; Mars also
//      the 4th and 8th, Jupiter the 5th and 9th, Saturn the 3rd and 10th; the nodes are given none).
// 2 to 4 need the rising sign, so they are left out when the birth time is unknown.
import type { LifeEventKind } from "../data/db";
import { ASPECT_HOUSES } from "../data/tables/rulership";
import { houseFrom, lordOfHouse, signOfHouse } from "./chart-helpers";
import { currentDasha, DASHA_YEARS } from "./dasha";
import { MS_PER_DAY } from "./math";
import { nakshatraLordOf } from "./nakshatra";
import type { Citation, DashaNode, GrahaId, Patri } from "./types";

export const YEAR_MS = 365.25 * MS_PER_DAY;
/** Viṃśottarī counts 120 years; the chapters are laid out that far from birth. */
export const LIFE_YEARS = 120;
/** The span the picture shows. */
export const PICTURE_YEARS = 90;

/** Sources for the rule. Not yet in `src/data/citations.json`: the lead may move them there. */
export const CITATIONS = {
  dasha: { text: "BPHS", ref: "ch. 46" },
  houses: { text: "BPHS", ref: "ch. 11" },
  karakas: { text: "BPHS", ref: "ch. 32" },
  aspects: { text: "BPHS", ref: "ch. 26" },
  convention: { text: "Later tradition", ref: "Far places: the 12th house and Rāhu" },
} as const satisfies Record<string, Citation>;

// ─── chapters ────────────────────────────────────────────────────────────────

export interface SubChapter {
  lord: GrahaId;
  startMs: number;
  endMs: number;
}

export interface Chapter extends SubChapter {
  /** Where the chapter nominally began; before `startMs` only for the one running at birth. */
  nominalStartMs: number;
  subs: SubChapter[];
}

/** UTC instant of the birth a chart was cast for. */
export const birthMsOf = (patri: Patri): number => Math.round((patri.jdUt - 2440587.5) * MS_PER_DAY);

/**
 * The chapters from birth to `years` later, in order and without gaps: the first starts at birth
 * (the part of it spent before birth is cut off), each next one starts where the last ended, and
 * the last ends exactly `years` after birth. The daśā tree holds one 120-year cycle from the
 * nominal start of the birth chapter, so the cycle is entered a second time to reach the end.
 */
export function lifeChapters(tree: readonly DashaNode[], birthMs: number, years: number = LIFE_YEARS): Chapter[] {
  const first = tree[0];
  const last = tree[tree.length - 1];
  if (!first || !last) return [];
  const endMs = birthMs + years * YEAR_MS;
  const cycle = last.endMs - first.startMs;
  if (!(cycle > 0)) return [];
  const out: Chapter[] = [];
  for (let k = 0; first.startMs + k * cycle < endMs; k++) {
    const by = k * cycle;
    for (const md of tree) {
      const s = md.startMs + by;
      const e = md.endMs + by;
      if (e <= birthMs || s >= endMs) continue;
      const subs: SubChapter[] = [];
      for (const ad of md.children ?? []) {
        const as = ad.startMs + by;
        const ae = ad.endMs + by;
        if (ae <= birthMs || as >= endMs) continue;
        subs.push({ lord: ad.lord, startMs: Math.max(as, birthMs), endMs: Math.min(ae, endMs) });
      }
      out.push({ lord: md.lord, startMs: Math.max(s, birthMs), endMs: Math.min(e, endMs), nominalStartMs: s, subs });
    }
  }
  return out;
}

export interface Located {
  /** Index into the chapters. */
  chapter: number;
  /** Index into that chapter's `subs`. */
  sub: number;
}

/** The chapter and sub-chapter running at `atMs` (half-open: a boundary belongs to the later one). */
export function locate(chapters: readonly Chapter[], atMs: number): Located | null {
  for (let c = 0; c < chapters.length; c++) {
    const ch = chapters[c] as Chapter;
    if (atMs < ch.startMs || atMs >= ch.endMs) continue;
    const s = ch.subs.findIndex((x) => atMs >= x.startMs && atMs < x.endMs);
    return s < 0 ? null : { chapter: c, sub: s };
  }
  return null;
}

// ─── when an event happened ──────────────────────────────────────────────────

export interface WhenRange {
  startMs: number;
  endMs: number;
}

/**
 * The stretch a remembered date covers: a whole year for "YYYY", a month for "YYYY-MM", a day for
 * "YYYY-MM-DD". `offsetMin` is the clock's offset east of UTC (the birthplace's); null when the
 * text is not a date.
 */
export function whenRange(when: string, offsetMin = 0): WhenRange | null {
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(when);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = m[2] ? Number(m[2]) : null;
  const d = m[3] ? Number(m[3]) : null;
  if (mo !== null && (mo < 1 || mo > 12)) return null;
  if (d !== null && (d < 1 || d > 31)) return null;
  const off = offsetMin * 60_000;
  const utc = (yy: number, mm: number, dd: number): number => {
    const t = new Date(0);
    t.setUTCFullYear(yy, mm, dd);
    return t.getTime() - off;
  };
  if (mo === null) return { startMs: utc(y, 0, 1), endMs: utc(y + 1, 0, 1) };
  if (d === null) return { startMs: utc(y, mo - 1, 1), endMs: utc(y, mo, 1) };
  return { startMs: utc(y, mo - 1, d), endMs: utc(y, mo - 1, d + 1) };
}

export interface Placement extends Located {
  /** The instant the event is placed at: the middle of what was remembered, within the life. */
  atMs: number;
  /** False when the remembered stretch crosses from one sub-chapter into another. */
  exact: boolean;
}

/** Where an event falls on the chapters; null when it lies wholly outside them. */
export function placeEvent(chapters: readonly Chapter[], when: number | WhenRange): Placement | null {
  const first = chapters[0];
  const last = chapters[chapters.length - 1];
  if (!first || !last) return null;
  const range = typeof when === "number" ? { startMs: when, endMs: when + 1 } : when;
  const a = Math.max(range.startMs, first.startMs);
  const b = Math.min(range.endMs, last.endMs);
  if (!(b > a)) return null;
  const atMs = Math.floor((a + b) / 2);
  const at = locate(chapters, atMs);
  const lo = locate(chapters, a);
  const hi = locate(chapters, b - 1);
  if (!at || !lo || !hi) return null;
  return { ...at, atMs, exact: lo.chapter === hi.chapter && lo.sub === hi.sub };
}

// ─── the matters and their houses ────────────────────────────────────────────

/** The twelve houses in plain words (BPHS ch. 11), as short noun phrases. */
export const HOUSE_PLAIN: readonly string[] = [
  "yourself and how you set out",
  "family, speech and what you gather",
  "courage, siblings and journeys",
  "home, mother and peace of mind",
  "children and learning",
  "service, effort and rivals",
  "partnership and marriage",
  "deep change and what is hidden",
  "fortune, teachers and faith",
  "work, standing and responsibility",
  "gains, friends and hopes met",
  "letting go, far places and rest",
];

export interface Matter {
  /** The matter in a word or two, as it reads after "the significator of". */
  matter: string;
  /** Houses of the matter, counted from the rising sign. */
  houses: readonly number[];
  /** Natural significators (kāraka) of the matter. */
  karakas: readonly GrahaId[];
  /** Set where part of the row is a widely taught convention rather than a line of one classical text. */
  convention?: string;
}

/**
 * What each kind of event is judged by. Houses follow BPHS ch. 11 (4th home, 5th children and
 * learning, 7th partner, 10th work, 3rd journeys, 9th pilgrimage and long journeys, 8th and 12th
 * endings and loss); significators are the natural ones every school gives (Venus for partnership,
 * Jupiter for children and knowledge, Mercury for learning, the Sun for standing, Saturn for work and
 * for sorrow, the Moon for the home, Mars for land). "other" is placed but never judged.
 */
export const MATTERS: Readonly<Record<LifeEventKind, Matter | null>> = {
  study: {
    matter: "learning",
    houses: [4, 5],
    karakas: ["ME", "JU"],
    convention: "The 4th house for schooling is a later, widely taught reading.",
  },
  work: { matter: "work and standing", houses: [10], karakas: ["SU", "SA"] },
  move: {
    matter: "home and moving away",
    houses: [4, 12],
    karakas: ["RA"],
    convention: "The 12th house for living far from the birthplace, and Rāhu for foreign places, are widely taught conventions.",
  },
  partner: { matter: "partnership", houses: [7], karakas: ["VE"] },
  marriage: { matter: "partnership and marriage", houses: [7], karakas: ["VE"] },
  child: { matter: "children", houses: [5], karakas: ["JU"] },
  home: { matter: "home and land", houses: [4], karakas: ["MO", "MA"] },
  travel: { matter: "journeys", houses: [3, 9], karakas: ["RA"], convention: "Rāhu for far journeys is a widely taught convention." },
  loss: { matter: "endings and letting go", houses: [8, 12], karakas: ["SA", "KE"] },
  other: null,
};

// ─── the fit rule ────────────────────────────────────────────────────────────

export type FitWhy = "significator" | "rules" | "occupies" | "aspects";

export interface FitReason {
  /** Which lord gave the reason. */
  level: "chapter" | "sub";
  lord: GrahaId;
  why: FitWhy;
  /** The house of the matter involved; absent for a natural significator. */
  house?: number;
}

/** Every way `lord` is linked to the matter of `kind` under the rule, most direct first. */
export function lordReasons(patri: Patri, lord: GrahaId, kind: LifeEventKind, level: FitReason["level"], timeKnown = true): FitReason[] {
  const m = MATTERS[kind];
  if (!m) return [];
  const out: FitReason[] = [];
  if (m.karakas.includes(lord)) out.push({ level, lord, why: "significator" });
  if (!timeKnown) return out;
  const lagna = patri.lagna.sign;
  const g = patri.grahas[lord];
  for (const h of m.houses) if (lordOfHouse(lagna, h) === lord) out.push({ level, lord, why: "rules", house: h });
  for (const h of m.houses) if (g.house === h) out.push({ level, lord, why: "occupies", house: h });
  for (const h of m.houses) {
    if (g.house !== h && ASPECT_HOUSES[lord].includes(houseFrom(g.sign, signOfHouse(lagna, h))))
      out.push({ level, lord, why: "aspects", house: h });
  }
  return out;
}

export interface PeriodFit {
  /** False for a kind the rule has nothing to say about ("other"). */
  judged: boolean;
  fits: boolean;
  /** Chapter lord's reasons first, then the sub-chapter lord's. */
  reasons: FitReason[];
  /** False when only the significators could be used (birth time unknown). */
  housesUsed: boolean;
}

/** The rule for one chapter lord and sub-chapter lord. */
export function periodFit(patri: Patri, md: GrahaId, ad: GrahaId, kind: LifeEventKind, timeKnown = true): PeriodFit {
  if (!MATTERS[kind]) return { judged: false, fits: false, reasons: [], housesUsed: false };
  const reasons = [
    ...lordReasons(patri, md, kind, "chapter", timeKnown),
    ...(ad === md ? [] : lordReasons(patri, ad, kind, "sub", timeKnown)),
  ];
  return { judged: true, fits: reasons.length > 0, reasons, housesUsed: timeKnown };
}

export interface EventFit extends PeriodFit {
  /** Lord of the chapter (mahādaśā) at the event. */
  md: GrahaId;
  /** Lord of the sub-chapter (antardaśā) at the event. */
  ad: GrahaId;
  /** The instant judged: the event itself, or the middle of the remembered stretch. */
  atMs: number;
}

/**
 * Would tradition have linked the period an event fell in with that kind of event? `when` is an
 * instant or the stretch remembered (its middle is judged). Null when the event lies before the
 * birth or past the chapters. Pass `timeKnown: false` for a chart cast without a birth time.
 */
export function eventFit(patri: Patri, when: number | WhenRange, kind: LifeEventKind, opts: { timeKnown?: boolean } = {}): EventFit | null {
  const birthMs = birthMsOf(patri);
  const endMs = birthMs + LIFE_YEARS * YEAR_MS;
  const a = Math.max(typeof when === "number" ? when : when.startMs, birthMs);
  const b = Math.min(typeof when === "number" ? when + 1 : when.endMs, endMs);
  if (!(b > a)) return null;
  const atMs = Math.floor((a + b) / 2);
  const cur = currentDasha(patri.dasha, atMs);
  if (!cur) return null;
  return { ...periodFit(patri, cur.md.lord, cur.ad.lord, kind, opts.timeKnown ?? true), md: cur.md.lord, ad: cur.ad.lord, atMs };
}

/**
 * The share (0..1) of the time between two instants that the rule would call fitting for `kind`:
 * how often an event of that kind dropped at random would "fit". It keeps the tally honest.
 */
export function fitShare(
  patri: Patri,
  chapters: readonly Chapter[],
  kind: LifeEventKind,
  fromMs: number,
  toMs: number,
  timeKnown = true,
): number {
  if (!MATTERS[kind] || !(toMs > fromMs)) return 0;
  let fit = 0;
  let all = 0;
  for (const ch of chapters) {
    for (const s of ch.subs) {
      const span = Math.min(s.endMs, toMs) - Math.max(s.startMs, fromMs);
      if (span <= 0) continue;
      all += span;
      if (periodFit(patri, ch.lord, s.lord, kind, timeKnown).fits) fit += span;
    }
  }
  return all > 0 ? fit / all : 0;
}

// ─── what a chapter is read through, for this chart ──────────────────────────

export interface ChapterThemes {
  /** Houses the chapter's planet rules in this chart (none for the nodes, or without a birth time). */
  rules: number[];
  /** The house it sits in; null without a birth time. */
  sits: number | null;
}

export function chapterThemes(patri: Patri, lord: GrahaId, timeKnown = true): ChapterThemes {
  if (!timeKnown) return { rules: [], sits: null };
  const rules: number[] = [];
  for (let h = 1; h <= 12; h++) if (lordOfHouse(patri.lagna.sign, h) === lord) rules.push(h);
  return { rules, sits: patri.grahas[lord].house };
}

// ─── looking ahead ───────────────────────────────────────────────────────────

export interface Change {
  atMs: number;
  /** A new chapter begins, or only a new sub-chapter inside the running one. */
  level: "chapter" | "sub";
  md: GrahaId;
  ad: GrahaId;
}

/** The next `n` changes of chapter or sub-chapter after `nowMs`. */
export function nextChanges(chapters: readonly Chapter[], nowMs: number, n = 3): Change[] {
  const out: Change[] = [];
  for (const ch of chapters) {
    for (let i = 0; i < ch.subs.length && out.length < n; i++) {
      const s = ch.subs[i] as SubChapter;
      if (s.startMs <= nowMs) continue;
      out.push({ atMs: s.startMs, level: s.startMs === ch.startMs ? "chapter" : "sub", md: ch.lord, ad: s.lord });
    }
    if (out.length >= n) break;
  }
  return out;
}

// ─── a chart without a birth time ────────────────────────────────────────────

/**
 * How far every chapter date may slide, in years either way, when only the birth day is known and
 * the chart was cast for noon: the Moon moves about half a birth star in twelve hours, and the
 * chapters are counted from how far through its star the Moon was.
 */
export function timeUnknownSlackYears(patri: Patri): number {
  const moon = patri.grahas.MO;
  const perDay = Math.abs(moon.speed) || 13.2;
  return ((perDay * 0.5) / (360 / 27)) * DASHA_YEARS[nakshatraLordOf(moon.nakshatra)];
}
