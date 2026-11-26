// "Check the birth time": how much of a chart depends on the clock time it was cast for. A window of
// candidate birth times is scanned (the recorded time ± 2 hours, or the whole civil day when no time
// was recorded) and compressed into BANDS: stretches over which the rising sign, the Moon's star or
// its quarter stay the same, with their edges found to the minute. When the person has saved life
// events, each candidate is also held against them with the life timeline's own rule (`eventFit`)
// beside what chance alone would give (`fitShare`).
//
// This is a sensitivity check and a mirror. It does not, and cannot, find a "true" birth time.
// Pure and deterministic: no clock (today is passed in), no storage.
//
// Cost (measured, Node on a laptop): the rising sign and the Moon at one instant take about 0.02 ms,
// so every minute of the window is looked at; a full cast (`castCore`) takes about 4 ms and is only
// made, once per step, when there are events to judge (61 casts for the default window).
import { DateTime } from "luxon";
import type { LifeEventKind } from "../data/db";
import { ayanamsa } from "./ayanamsa";
import { currentDasha, vimshottari } from "./dasha";
import { astronomyEngineEphemeris, astroTime, type Ephemeris } from "./ephemeris";
import { EngineError } from "./errors";
import { lagna as solveLagna } from "./lagna";
import { norm360 } from "./math";
import { degInSignOf, nakshatraOf, signOf } from "./nakshatra";
import { castCore } from "./patri";
import { safeZone } from "./time";
import { eventFit, fitShare, lifeChapters, MATTERS, whenRange } from "./timeline";
import type { BirthMoment, Citation, EnginePreset, GrahaId, Patri, Profile, SignIdx } from "./types";
import { vargaSign } from "./vargas";

const MIN_MS = 60_000;
const DAY_MS = 86_400_000;
/** The most candidate times one scan will cast. */
export const MAX_SAMPLES = 400;
/** How far past the window the recorded rising sign's own edges are looked for, in minutes. */
const HOLD_REACH_MIN = 12 * 60;

/**
 * Where the practice stands. Correcting a birth time from life events ("rectification") is a working
 * practice of astrologers, not a procedure laid down in one classical text, and schools differ.
 */
export const CITATIONS = {
  lagna: { text: "BPHS", ref: "ch. 4-5" },
  dasha: { text: "BPHS", ref: "ch. 46" },
  rectification: { text: "Common practice", ref: "No single classical method; schools differ" },
} as const satisfies Record<string, Citation>;

/** Candidate times, in minutes from the recorded instant (negative is earlier). Both ends are cast. */
export interface ScanWindow {
  fromMin: number;
  toMin: number;
  stepMin: number;
}

/** What the scan needs of a saved life event. */
export interface ScanEvent {
  kind: LifeEventKind;
  /** "YYYY", "YYYY-MM" or "YYYY-MM-DD". */
  when: string;
}

/** A wall-clock time at the birthplace. */
export interface Clock {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  /** Civil days from the recorded birth date: -1 the evening before, 0 the day itself, 1 after midnight. */
  day: number;
}

export interface ScanSample {
  /** Minutes from the recorded instant. */
  offMin: number;
  utcMs: number;
  clock: Clock;
  lagnaSign: SignIdx;
  /** Degrees of the rising sign already risen, 0 to 30. */
  lagnaDeg: number;
  /** Rising sign of the ninth-part chart (navāṁśa). */
  navLagna: SignIdx;
  moonSign: SignIdx;
  /** The Moon's star, 0 to 26. */
  moonStar: number;
  moonPada: 1 | 2 | 3 | 4;
  /** Chapter and sub-chapter running at `nowMs` for this birth time; null past the count. */
  md: GrahaId | null;
  ad: GrahaId | null;
  /** When that chapter ends. */
  mdEndMs: number | null;
  /** Of the events the rule can judge, how many fall in a fitting period. Null when there are none. */
  fits: number | null;
  /** How many events the rule judged for this candidate. Null when there are none. */
  judged: number | null;
  /** How many would fit by chance alone (the rule's share of the life lived so far). Null with no events. */
  chance: number | null;
}

export type BandKind = "lagna" | "star" | "pada";

export interface Band {
  kind: BandKind;
  /** Sign 0-11, star 0-26, or star × 4 + quarter − 1. */
  value: number;
  /** First minute of the stretch (from the recorded instant) and the minute the next one begins. */
  startMin: number;
  endMin: number;
  start: Clock;
  end: Clock;
  /** The stretch runs on past this end of the window. */
  openStart: boolean;
  openEnd: boolean;
  /** Fewest and most events fitting among the candidates cast inside it; null with no events or no candidate. */
  fitMin: number | null;
  fitMax: number | null;
  chanceMin: number | null;
  chanceMax: number | null;
}

/** The recorded time's own rising sign, with its real edges even where they lie outside the window. */
export interface Hold {
  sign: SignIdx;
  startMin: number;
  endMin: number;
  start: Clock;
  end: Clock;
  /** Minutes the time can be earlier, or later, and the rising sign stay the same. */
  before: number;
  after: number;
  /** No edge was found within twelve hours on that side (far north or south). */
  openStart: boolean;
  openEnd: boolean;
}

export interface RectifyScan {
  timeUnknown: boolean;
  window: ScanWindow;
  /** The recorded clock time (noon when it is not known). */
  recorded: Clock;
  samples: ScanSample[];
  lagnaBands: Band[];
  starBands: Band[];
  padaBands: Band[];
  /** Null when the time is not known. */
  hold: Hold | null;
  /** How far every chapter date moves when the birth is 10 minutes later (negative: earlier). */
  slideMsPer10Min: number;
  /** Events the rule could judge at the recorded time; 0 leaves every fit field null. */
  judged: number;
}

// ─── the clock at the birthplace ─────────────────────────────────────────────

/** The offset is fixed when it was set by hand; otherwise the zone's own rules apply. */
function localParts(birth: BirthMoment, utcMs: number): [number, number, number, number, number] {
  if (birth.offsetOverrideMin != null) {
    const w = new Date(utcMs + birth.offsetOverrideMin * MIN_MS);
    return [w.getUTCFullYear(), w.getUTCMonth() + 1, w.getUTCDate(), w.getUTCHours(), w.getUTCMinutes()];
  }
  const dt = DateTime.fromMillis(utcMs, { zone: safeZone(birth.zone) });
  return [dt.year, dt.month, dt.day, dt.hour, dt.minute];
}

const dayNumber = (y: number, mo: number, d: number): number => {
  const t = new Date(0);
  t.setUTCFullYear(y, mo - 1, d);
  return Math.round(t.getTime() / DAY_MS);
};

/** The wall-clock time at the birthplace, `offMin` minutes from the recorded instant. */
export function clockAt(birth: BirthMoment, offMin: number): Clock {
  const [y, mo, d, h, mi] = localParts(birth, birth.utcMs + offMin * MIN_MS);
  return { y, mo, d, h, mi, day: dayNumber(y, mo, d) - dayNumber(birth.localY, birth.localMo, birth.localD) };
}

/** UTC instants of the local midnights that open and close the recorded civil day. */
function civilDay(birth: BirthMoment): [number, number] {
  const { localY: y, localMo: mo, localD: d } = birth;
  if (birth.offsetOverrideMin != null) {
    const a = dayNumber(y, mo, d) * DAY_MS - birth.offsetOverrideMin * MIN_MS;
    return [a, a + DAY_MS];
  }
  const start = DateTime.fromObject({ year: y, month: mo, day: d }, { zone: safeZone(birth.zone) }).startOf("day");
  return [start.toMillis(), start.plus({ days: 1 }).startOf("day").toMillis()];
}

/**
 * The window scanned when none is given: the recorded time ± 2 hours in 4-minute steps, or, when the
 * time was not recorded, the whole civil day of the birth in 10-minute steps from its midnight.
 */
export function defaultWindow(profile: Profile): ScanWindow {
  if (!profile.timeUnknown) return { fromMin: -120, toMin: 120, stepMin: 4 };
  const [a, b] = civilDay(profile.birth);
  const fromMin = Math.round((a - profile.birth.utcMs) / MIN_MS);
  const span = Math.max(10, Math.round((b - a) / MIN_MS));
  return { fromMin, toMin: fromMin + Math.floor((span - 1) / 10) * 10, stepMin: 10 };
}

// ─── one instant, cheaply ────────────────────────────────────────────────────

interface Glance {
  ascSid: number;
  moonSid: number;
}

/** The rising degree and the Moon at an instant, by the same steps `castCore` takes. */
function glance(utcMs: number, profile: Profile, preset: EnginePreset, eph: Ephemeris): Glance {
  const t = astroTime(utcMs);
  const ay = ayanamsa(t.tt + 2451545.0, preset.ayanamsa);
  const L = solveLagna(t, profile.birth.place.lat, profile.birth.place.lon, ay, eph);
  return { ascSid: L.ascSid, moonSid: norm360(eph.position("MO", t).lon - ay) };
}

const VALUE: Record<BandKind, (g: Glance) => number> = {
  lagna: (g) => signOf(g.ascSid),
  star: (g) => nakshatraOf(g.moonSid).index,
  pada: (g) => {
    const n = nakshatraOf(g.moonSid);
    return n.index * 4 + n.pada - 1;
  },
};

// ─── the scan ────────────────────────────────────────────────────────────────

interface Judged {
  fits: number;
  judged: number;
  chance: number;
}

/** The candidate's chart held against the events, with the rising sign and so the houses in use. */
function judge(core: Patri, utcMs: number, events: readonly ScanEvent[], offsetMin: number, nowMs: number): Judged {
  const chapters = lifeChapters(core.dasha, utcMs);
  const upTo = Math.max(utcMs + 1, Math.min(nowMs, chapters[chapters.length - 1]?.endMs ?? nowMs));
  const share = new Map<LifeEventKind, number>();
  let fits = 0;
  let judged = 0;
  let chance = 0;
  for (const ev of events) {
    if (!MATTERS[ev.kind]) continue;
    const range = whenRange(ev.when, offsetMin);
    const fit = range ? eventFit(core, range, ev.kind) : null;
    if (!fit?.judged) continue;
    judged++;
    if (fit.fits) fits++;
    let s = share.get(ev.kind);
    if (s === undefined) {
      s = fitShare(core, chapters, ev.kind, utcMs, upTo, true);
      share.set(ev.kind, s);
    }
    chance += s;
  }
  return { fits, judged, chance };
}

function bandsOf(kind: BandKind, minutes: readonly Glance[], win: ScanWindow, birth: BirthMoment, samples: readonly ScanSample[]): Band[] {
  const read = VALUE[kind];
  const out: Band[] = [];
  let from = 0;
  let value = read(minutes[0] as Glance);
  const close = (to: number, last: boolean): void => {
    const startMin = win.fromMin + from;
    const endMin = win.fromMin + to;
    let fitMin: number | null = null;
    let fitMax: number | null = null;
    let chanceMin: number | null = null;
    let chanceMax: number | null = null;
    for (const s of samples) {
      if (s.offMin < startMin || (last ? s.offMin > endMin : s.offMin >= endMin) || s.fits === null || s.chance === null) continue;
      fitMin = fitMin === null ? s.fits : Math.min(fitMin, s.fits);
      fitMax = fitMax === null ? s.fits : Math.max(fitMax, s.fits);
      chanceMin = chanceMin === null ? s.chance : Math.min(chanceMin, s.chance);
      chanceMax = chanceMax === null ? s.chance : Math.max(chanceMax, s.chance);
    }
    out.push({
      kind,
      value,
      startMin,
      endMin,
      start: clockAt(birth, startMin),
      end: clockAt(birth, endMin),
      openStart: from === 0,
      openEnd: last,
      fitMin,
      fitMax,
      chanceMin,
      chanceMax,
    });
  };
  for (let i = 1; i < minutes.length; i++) {
    const v = read(minutes[i] as Glance);
    if (v === value) continue;
    close(i, false);
    from = i;
    value = v;
  }
  close(minutes.length - 1, true);
  return out;
}

/** The recorded rising sign's stretch, followed minute by minute until it changes on each side. */
function holdOf(profile: Profile, preset: EnginePreset, eph: Ephemeris): Hold {
  const birth = profile.birth;
  const at = (m: number): number => signOf(glance(birth.utcMs + m * MIN_MS, profile, preset, eph).ascSid);
  const sign = at(0);
  let lo = 0;
  while (lo > -HOLD_REACH_MIN && at(lo - 1) === sign) lo--;
  let hi = 1;
  while (hi < HOLD_REACH_MIN && at(hi) === sign) hi++;
  return {
    sign: sign as SignIdx,
    startMin: lo,
    endMin: hi,
    start: clockAt(birth, lo),
    end: clockAt(birth, hi),
    before: -lo,
    after: hi - 1,
    openStart: lo === -HOLD_REACH_MIN,
    openEnd: hi === HOLD_REACH_MIN,
  };
}

/**
 * Scan candidate birth times around the recorded one. `window` null takes `defaultWindow`. `events`
 * are the person's saved life events (any the rule cannot judge are passed over); `nowMs` is today,
 * for the chapter running now and for the share of the life lived so far.
 */
export function scanTimes(
  profile: Profile,
  preset: EnginePreset,
  window: ScanWindow | null,
  events: readonly ScanEvent[],
  nowMs: number,
  eph: Ephemeris = astronomyEngineEphemeris,
): RectifyScan {
  const birth = profile.birth;
  if (!Number.isFinite(birth.utcMs)) throw new EngineError("TIME_INVALID", "birth instant is not a number");
  const win = window ?? defaultWindow(profile);
  const fromMin = Math.round(win.fromMin);
  const stepMin = Math.round(win.stepMin);
  if (!(stepMin >= 1) || !(win.toMin >= fromMin)) throw new EngineError("TIME_INVALID", "the window of times is empty");
  const count = Math.floor((Math.round(win.toMin) - fromMin) / stepMin) + 1;
  if (count > MAX_SAMPLES) throw new EngineError("TIME_INVALID", `more than ${MAX_SAMPLES} candidate times`);
  const toMin = fromMin + (count - 1) * stepMin;
  const used: ScanWindow = { fromMin, toMin, stepMin };

  // every minute of the window, cheaply: the edges of the bands
  const minutes: Glance[] = [];
  for (let m = fromMin; m <= toMin; m++) minutes.push(glance(birth.utcMs + m * MIN_MS, profile, preset, eph));

  const judgeable = events.filter((e) => MATTERS[e.kind] && whenRange(e.when, birth.offsetMin));
  const samples: ScanSample[] = [];
  for (let i = 0; i < count; i++) {
    const offMin = fromMin + i * stepMin;
    const utcMs = birth.utcMs + offMin * MIN_MS;
    const g = minutes[offMin - fromMin] as Glance;
    const star = nakshatraOf(g.moonSid);
    let fit: Judged | null = null;
    let cur: ReturnType<typeof currentDasha>;
    if (judgeable.length) {
      // the rule reads houses and every planet's place: this needs the whole cast
      const core = castCore({ ...profile, birth: { ...birth, utcMs } }, preset, eph) as Patri;
      cur = currentDasha(core.dasha, nowMs);
      fit = judge(core, utcMs, judgeable, birth.offsetMin, nowMs);
    } else {
      cur = currentDasha(vimshottari(g.moonSid, utcMs, preset.dashaYearDays), nowMs);
    }
    const has = fit !== null && fit.judged > 0;
    samples.push({
      offMin,
      utcMs,
      clock: clockAt(birth, offMin),
      lagnaSign: signOf(g.ascSid),
      lagnaDeg: degInSignOf(g.ascSid),
      navLagna: vargaSign(g.ascSid, 9),
      moonSign: signOf(g.moonSid),
      moonStar: star.index,
      moonPada: star.pada,
      md: cur?.md.lord ?? null,
      ad: cur?.ad.lord ?? null,
      mdEndMs: cur?.md.endMs ?? null,
      fits: has && fit ? fit.fits : null,
      judged: has && fit ? fit.judged : null,
      chance: has && fit ? fit.chance : null,
    });
  }

  // how far the chapter dates slide: the count's anchor ten minutes later, against the recorded one
  const anchor = (m: number): { star: number; ms: number } => {
    const g = glance(birth.utcMs + m * MIN_MS, profile, preset, eph);
    return {
      star: nakshatraOf(g.moonSid).index,
      ms: vimshottari(g.moonSid, birth.utcMs + m * MIN_MS, preset.dashaYearDays)[0]?.startMs ?? 0,
    };
  };
  const a0 = anchor(0);
  const a1 = anchor(10);
  const b1 = anchor(-10);
  const slideMsPer10Min = a1.star === a0.star ? a1.ms - a0.ms : b1.star === a0.star ? a0.ms - b1.ms : 0;

  const recordedSample = samples.find((s) => s.offMin === 0);
  return {
    timeUnknown: profile.timeUnknown === true,
    window: used,
    recorded: clockAt(birth, 0),
    samples,
    lagnaBands: bandsOf("lagna", minutes, used, birth, samples),
    starBands: bandsOf("star", minutes, used, birth, samples),
    padaBands: bandsOf("pada", minutes, used, birth, samples),
    hold: profile.timeUnknown ? null : holdOf(profile, preset, eph),
    slideMsPer10Min,
    judged: recordedSample?.judged ?? samples.reduce((n, s) => Math.max(n, s.judged ?? 0), 0),
  };
}

/** Everything one scan is made from, as plain data (the background worker's argument). */
export interface ScanArgs {
  profile: Profile;
  preset: EnginePreset;
  events: ScanEvent[];
  nowMs: number;
  /** Omit for `defaultWindow`. */
  window?: ScanWindow;
}

export const runScan = (a: ScanArgs): RectifyScan => scanTimes(a.profile, a.preset, a.window ?? null, a.events, a.nowMs);

/** The band of a kind that holds a minute of the window. */
export function bandAt(bands: readonly Band[], offMin: number): Band | undefined {
  return bands.find((b) => offMin >= b.startMin && (b.openEnd ? offMin <= b.endMin : offMin < b.endMin));
}

/** Minutes the recorded time can be off, either way, before the rising sign changes. */
export const holdMargin = (hold: Hold): number => Math.min(hold.before, hold.after);
