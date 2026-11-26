// "What is changing in the sky for you": the slow changes an astrologer rings people about (Saturn,
// Jupiter or the nodes changing sign, a planet turning retrograde or direct, an eclipse, a life
// chapter or sub-chapter changing, Sāḍe Sātī starting, turning or ending), each dated from the
// ephemeris and worded for one chart. Pure and deterministic: a chart, a window and a place in,
// plain data out; nothing here reads the clock.
//
// The only rule of judgement used is the classical transit-from-Moon table the engine already
// holds (`GOCHAR_FAVOURABLE`, Phaladīpikā ch. 26): a passage is "supportive" when the house counted
// from the natal Moon is in that planet's list, otherwise it is "a time for patience". Stations,
// eclipses and chapter changes are described, never judged.
import { GRAHA_ENGLISH, GRAHA_NAMES, SIGN_NAMES, SIGN_WESTERN } from "../data/tables/names";
import { CHAPTER_SHORT } from "../data/traits";
import { ayanamsa } from "./ayanamsa";
import { houseFrom } from "./chart-helpers";
import { CITE } from "./citations";
import { currentDasha, DASHA_YEARS } from "./dasha";
import { astronomyEngineEphemeris, astroTime } from "./ephemeris";
import { type SkyEvent, skyEvents } from "./events";
import { GRAHA_THEME, ord } from "./forecast";
import { GOCHAR_FAVOURABLE, isGocharFavourable, type SaturnPhase, type SaturnSpell, sadeSati, transitsAt } from "./gochar";
import { norm360 } from "./math";
import { signOf } from "./nakshatra";
import { meanNode, trueNode } from "./nodes";
import { safeZone } from "./time";
import { chapterThemes, HOUSE_PLAIN, timeUnknownSlackYears } from "./timeline";
import type { Citation, Deg, EnginePreset, GrahaId, Patri, SignIdx } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const YEAR = 365.25 * DAY;

/** Sources that are not yet in `src/data/citations.json`: the lead may move them there. */
export const CITATIONS = {
  retrograde: { text: "BPHS", ref: "ṣaḍbala (ceṣṭā-bala)" },
  eclipse: { text: "Sūrya Siddhānta", ref: "ch. 4 and 5" },
} as const satisfies Record<string, Citation>;

export type AlertKind = "ingress" | "nodes" | "sade-sati" | "retrograde" | "direct" | "eclipse" | "chapter" | "sub-chapter";
/** How the one rule reads a passage; "neutral" for what is described and not judged. */
export type AlertTone = "supportive" | "patience" | "mixed" | "neutral";

export const ALERT_TONE_WORD: Record<AlertTone, string> = {
  supportive: "Counted supportive",
  patience: "A time for patience",
  mixed: "Mixed",
  neutral: "",
};

/** At or above this weight a change is one of the "big" ones. */
export const BIG_WEIGHT = 50;
/** The longest a phone reminder's one line may be. */
export const ONE_LINE_MAX = 110;

export interface PersonalAlert {
  /** Stable for the change itself, whatever window found it. */
  id: string;
  kind: AlertKind;
  whenMs: number;
  /** For a span (a retrograde stretch): when it ends. */
  endMs?: number;
  graha?: GrahaId;
  /** The sign entered, or the sign the eclipse or the station falls in. */
  sign?: SignIdx;
  /** That sign's house counted from the natal Moon's sign. */
  houseFromMoon?: number;
  /** The same from the rising sign; only when the birth time is known. */
  houseFromLagna?: number;
  /** Plain words: "Saturn moves into Aries". */
  title: string;
  /** One or two sentences on what tradition associates it with for this chart. */
  forYou: string;
  /** The Sanskrit term, for the small second line. */
  term: string;
  tone: AlertTone;
  /** What the reading is counted from, and what is left out without a birth time. */
  basis: string;
  /** Until the next change of the same kind, from the ephemeris' own dates. */
  howLong: string;
  /** The rule, for the fold. */
  why: string;
  citation: Citation;
  /** 0 to 100: how much the change matters, for ordering by importance. */
  weight: number;
  big: boolean;
  /** Under 110 characters, with no name in it: fit for a lock screen. */
  oneLine: string;
}

/** A slow mover as the picture draws it: where it is at the start of the window and where it goes next. */
export interface SlowMover {
  id: "JU" | "SA" | "RA" | "KE";
  lon: Deg;
  sign: SignIdx;
  houseFromMoon: number;
  /** Moving backward through the signs just now (the nodes always do; it is their ordinary motion). */
  retrograde: boolean;
  /** Its next change of sign; null when none is found within a few years. */
  next: { ms: number; sign: SignIdx; houseFromMoon: number } | null;
}

export interface AlertsRead {
  fromMs: number;
  toMs: number;
  moonSign: SignIdx;
  /** Null when the birth time is not recorded. */
  lagnaSign: SignIdx | null;
  timeKnown: boolean;
  /** Set when life-chapter changes are left out (no birth time): one sentence saying why. */
  chapterNote: string | null;
  /** Soonest first. */
  alerts: PersonalAlert[];
  movers: SlowMover[];
}

export interface AlertOptions {
  /** The chart was cast without a birth time: everything is counted from the Moon only, and says so. */
  timeUnknown?: boolean;
}

// ─── words ───────────────────────────────────────────────────────────────────

const P = (id: GrahaId): string => GRAHA_ENGLISH[id];
const S = (s: SignIdx): string => SIGN_WESTERN[s] ?? "";
const plain = (house: number): string => HOUSE_PLAIN[house - 1] ?? "";
const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const fmt = (ms: number, zone: string, o: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat("en-GB", { ...o, timeZone: zone }).format(ms);
const dateLong = (ms: number, zone: string): string => fmt(ms, zone, { day: "numeric", month: "long", year: "numeric" });
const dateShort = (ms: number, zone: string): string => fmt(ms, zone, { day: "numeric", month: "short" });
const monthYear = (ms: number, zone: string): string => fmt(ms, zone, { month: "long", year: "numeric" });

/** "5 days", "6 weeks", "7 months", "2½ years": a length of time as people say it. */
export function durationWords(ms: number): string {
  const days = Math.max(1, Math.round(ms / DAY));
  if (days < 14) return `${days} ${days === 1 ? "day" : "days"}`;
  if (days < 60) return `${Math.round(days / 7)} weeks`;
  const months = Math.round(days / 30.44);
  if (months < 23) return `${months} months`;
  const halves = Math.round(days / 365.25 / 0.5);
  const whole = Math.floor(halves / 2);
  return `${whole}${halves % 2 ? "½" : ""} years`;
}

const listOrd = (xs: readonly number[]): string => {
  const w = xs.map(ord);
  return w.length <= 1 ? (w[0] ?? "") : `${w.slice(0, -1).join(", ")} and ${w[w.length - 1]}`;
};

/** Cut at a word so a line never passes the limit (the templates are written to fit; this is the guard). */
function trimLine(line: string, max = ONE_LINE_MAX): string {
  if (line.length < max) return line;
  const cut = line.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 40)).replace(/[,;:.]$/, "")}.`;
}

// ─── positions ───────────────────────────────────────────────────────────────

type Mover = "JU" | "SA" | "RA";
const MOVERS: readonly Mover[] = ["SA", "JU", "RA"];
const INGRESS_WEIGHT: Record<Mover, number> = { SA: 90, RA: 80, JU: 75 };
/** How far past the window the next change of sign is looked for. */
const AHEAD_DAYS: Record<Mover, number> = { SA: 1300, JU: 500, RA: 800 };

type Stationer = "MA" | "ME" | "VE" | "JU" | "SA";
const RETRO_WEIGHT: Record<Stationer, number> = { SA: 40, JU: 38, MA: 26, VE: 24, ME: 18 };
const DIRECT_WEIGHT: Partial<Record<Stationer, number>> = { SA: 30, JU: 28 };

/** One body's sidereal longitude in exactly the frame `transitsAt` uses, without the other eight. */
function lonOf(id: Mover | Stationer, ms: number, preset: EnginePreset): Deg {
  const t = astroTime(ms);
  const jdTt = t.tt + 2451545.0;
  const raw = id === "RA" ? (preset.node === "true" ? trueNode(t) : meanNode(jdTt)) : astronomyEngineEphemeris.position(id, t).lon;
  return norm360(raw - ayanamsa(jdTt, preset.ayanamsa));
}

const signAt = (id: Mover, ms: number, preset: EnginePreset): SignIdx => signOf(lonOf(id, ms, preset));

/** The first change of sign after `afterMs`, to within a minute; null when none within `maxDays`. */
function nextSignChange(id: Mover, afterMs: number, maxDays: number, preset: EnginePreset): { ms: number; sign: SignIdx } | null {
  const STEP = 3 * DAY;
  const s0 = signAt(id, afterMs, preset);
  for (let a = afterMs; a < afterMs + maxDays * DAY; a += STEP) {
    const sb = signAt(id, a + STEP, preset);
    if (sb === s0) continue;
    let lo = a;
    let hi = a + STEP;
    while (hi - lo > 60_000) {
      const mid = (lo + hi) / 2;
      if (signAt(id, mid, preset) === s0) lo = mid;
      else hi = mid;
    }
    return { ms: hi, sign: signAt(id, hi, preset) };
  }
  return null;
}

/** True when the body is moving backward through the signs at `ms` (a two-hour difference). */
function backwardAt(id: Stationer, ms: number, preset: EnginePreset): boolean {
  const d = lonOf(id, ms + HOUR, preset) - lonOf(id, ms - HOUR, preset);
  return ((d + 540) % 360) - 180 < 0;
}

/** The first turn (retrograde or direct) after `afterMs`, to within a few minutes; null when none within `maxDays`. */
function nextStation(id: Stationer, afterMs: number, maxDays: number, preset: EnginePreset): number | null {
  const STEP = 3 * DAY;
  const b0 = backwardAt(id, afterMs, preset);
  for (let a = afterMs; a < afterMs + maxDays * DAY; a += STEP) {
    if (backwardAt(id, a + STEP, preset) === b0) continue;
    let lo = a;
    let hi = a + STEP;
    while (hi - lo > 5 * 60_000) {
      const mid = (lo + hi) / 2;
      if (backwardAt(id, mid, preset) === b0) lo = mid;
      else hi = mid;
    }
    return hi;
  }
  return null;
}

// ─── the reading ─────────────────────────────────────────────────────────────

interface Ctx {
  patri: Patri;
  fromMs: number;
  toMs: number;
  zone: string;
  preset: EnginePreset;
  moonSign: SignIdx;
  lagnaSign: SignIdx | null;
  timeKnown: boolean;
  /** What a transit reading is counted from. */
  transitBasis: string;
}

type Draft = Omit<PersonalAlert, "id" | "big" | "oneLine"> & { oneLine: string };

const finish = (d: Draft): PersonalAlert => ({
  ...d,
  id: `${d.kind}-${d.graha ?? "x"}-${Math.round(d.whenMs / 60_000)}`,
  big: d.weight >= BIG_WEIGHT,
  oneLine: trimLine(d.oneLine),
});

const houses = (c: Ctx, sign: SignIdx): { houseFromMoon: number; houseFromLagna?: number } => ({
  houseFromMoon: houseFrom(c.moonSign, sign),
  ...(c.lagnaSign === null ? {} : { houseFromLagna: houseFrom(c.lagnaSign, sign) }),
});

/** "the 3rd house counted from your Moon (courage, …) and the 5th from your rising sign (children …)". */
function housePhrase(c: Ctx, sign: SignIdx): string {
  const h = houses(c, sign);
  const moon = `the ${ord(h.houseFromMoon)} house counted from your Moon (${plain(h.houseFromMoon)})`;
  if (h.houseFromLagna === undefined) return moon;
  return h.houseFromLagna === h.houseFromMoon
    ? `${moon}, which is also the ${ord(h.houseFromLagna)} from your rising sign`
    : `${moon} and the ${ord(h.houseFromLagna)} from your rising sign (${plain(h.houseFromLagna)})`;
}

function termFor(c: Ctx, id: GrahaId, sign: SignIdx, word = "in"): string {
  const h = houses(c, sign);
  const lagna = h.houseFromLagna === undefined ? "" : `, the ${ord(h.houseFromLagna)} from Lagna`;
  return `${GRAHA_NAMES[id]} ${word} ${SIGN_NAMES[sign]}: the ${ord(h.houseFromMoon)} from Candra${lagna}`;
}

const ruleWhy = (c: Ctx, id: GrahaId, sign: SignIdx): string => {
  const h = houseFrom(c.moonSign, sign);
  const nodes =
    id === "RA" || id === "KE" ? " Rāhu and Ketu are read here by the same three houses as Saturn, as everywhere in Vyomaphala." : "";
  return (
    `Phaladīpikā (ch. 26) reads a planet's passage by the house it is in, counted from the sign the Moon held at birth. ` +
    `For ${P(id)} the ${listOrd(GOCHAR_FAVOURABLE[id])} are counted supportive, and the other houses as times for patience. ` +
    `${S(sign)} is the ${ord(h)} sign from your Moon sign, ${S(c.moonSign)}.${nodes} ` +
    "The same chapter adds that a planet elsewhere can block a supportive passage for a while (vedha); that changes week by week and is not counted here. " +
    "Choices and circumstances decide how a passage goes."
  );
};

/** Saturn, Jupiter and the nodes changing sign; Saturn's changes carry Sāḍe Sātī where it starts, turns or ends. */
function ingressAlerts(c: Ctx, events: readonly SkyEvent[], nexts: Record<Mover, { ms: number; sign: SignIdx } | null>): Draft[] {
  const out: Draft[] = [];
  const spells = sadeSati(c.patri, c.fromMs - 9 * YEAR, c.toMs + 9 * YEAR, c.preset).spells.filter((s) => s.kind === "sade-sati");
  for (const id of MOVERS) {
    const mine = events.filter((e) => e.kind === "ingress" && e.graha === id && e.sign !== undefined);
    let prev = signAt(id, c.fromMs, c.preset);
    mine.forEach((e, i) => {
      const sign = e.sign as SignIdx;
      const from = prev;
      prev = sign;
      const after = mine[i + 1];
      const next = after ? { ms: after.ms, sign: after.sign as SignIdx } : nexts[id];
      const step = (sign - from + 12) % 12;
      const back = id === "RA" ? step === 1 : step === 11;
      const verb = back ? "steps back into" : "moves into";
      const stay = next
        ? `${cap(durationWords(next.ms - e.ms))}, until ${dateLong(next.ms, c.zone)}, when ${P(id)} moves on to ${S(next.sign)}.`
        : `For some years: no further change of sign is found within ${durationWords(AHEAD_DAYS[id] * DAY)}.`;
      const when = dateShort(e.ms, c.zone);

      if (id === "RA") {
        const ketu = ((sign + 6) % 12) as SignIdx;
        const hr = houseFrom(c.moonSign, sign);
        const hk = houseFrom(c.moonSign, ketu);
        const fr = isGocharFavourable("RA", hr);
        const fk = isGocharFavourable("KE", hk);
        const tone = fr && fk ? "supportive" : !fr && !fk ? "patience" : "mixed";
        const judged =
          tone === "supportive"
            ? "Tradition counts both among the nodes' supportive passages."
            : tone === "patience"
              ? "Neither is among the passages tradition counts supportive for the nodes, so both are read as times for patience."
              : `Tradition counts ${fr ? "Rahu's" : "Ketu's"} passage supportive and reads ${fr ? "Ketu's" : "Rahu's"} as a time for patience.`;
        out.push({
          kind: "nodes",
          whenMs: e.ms,
          graha: "RA",
          sign,
          ...houses(c, sign),
          title: `Rahu ${verb} ${S(sign)}, Ketu ${back ? "back into" : "into"} ${S(ketu)}`,
          forYou: `Rahu enters the ${ord(hr)} house counted from your Moon (${plain(hr)}) and Ketu, always opposite, the ${ord(hk)} (${plain(hk)}). ${judged}`,
          term: `${termFor(c, "RA", sign)}; Ketu in ${SIGN_NAMES[ketu]}, the ${ord(hk)}`,
          tone,
          basis: c.transitBasis,
          howLong: next
            ? `${cap(durationWords(next.ms - e.ms))}, until ${dateLong(next.ms, c.zone)}, when the nodes change sign again.`
            : stay,
          why: ruleWhy(c, "RA", sign),
          citation: CITE.phaladipika26,
          weight: back ? 45 : INGRESS_WEIGHT.RA,
          oneLine: `Rahu ${verb} ${S(sign)} and Ketu ${S(ketu)} on ${when}: your ${ord(hr)} and ${ord(hk)} houses from the Moon.`,
        });
        return;
      }

      const h = houseFrom(c.moonSign, sign);
      const good = isGocharFavourable(id, h);
      const general: Draft = {
        kind: "ingress",
        whenMs: e.ms,
        graha: id,
        sign,
        ...houses(c, sign),
        title: `${P(id)} ${verb} ${S(sign)}`,
        forYou:
          `${P(id)} enters ${housePhrase(c, sign)}. ` +
          (good
            ? `Tradition counts this among ${P(id)}'s supportive passages, when ${GRAHA_THEME[id]} are said to come more easily.`
            : `It is not among the passages tradition counts supportive for ${P(id)} (the ${listOrd(GOCHAR_FAVOURABLE[id])}), so it is read as a time for patience in this part of life.`),
        term:
          termFor(c, id, sign) + (id === "SA" && h === 4 ? " (Kaṇṭaka Śani)" : id === "SA" && h === 8 ? " (Aṣṭama Śani)" : " (gochara)"),
        tone: good ? "supportive" : "patience",
        basis: c.transitBasis,
        howLong: stay,
        why: ruleWhy(c, id, sign),
        citation: CITE.phaladipika26,
        // A short step back during a retrograde loop matters less than the first entry.
        weight: back ? 45 : INGRESS_WEIGHT[id],
        oneLine: `${P(id)} ${verb} ${S(sign)} on ${when}: your ${ord(h)} house from the Moon, ${good ? "counted supportive" : "a time for patience"}.`,
      };
      out.push(id === "SA" ? (sadeSatiAlert(c, spells, general, from, back, next) ?? general) : general);
    });
  }
  return out;
}

const PART: Record<"rising" | "peak" | "setting", { name: string; enters: string; reads: string; term: string }> = {
  rising: {
    name: "first part",
    enters: "the sign before your Moon sign",
    reads: "the season settling in slowly",
    term: "Śani in the 12th from Candra",
  },
  peak: {
    name: "middle part",
    enters: "your own Moon sign",
    reads: "the one that asks most patience, and that rewards steady, unhurried work",
    term: "Śani on Candra, the 1st",
  },
  setting: {
    name: "last part",
    enters: "the sign after your Moon sign",
    reads: "the season easing towards its close",
    term: "Śani in the 2nd from Candra",
  },
};

const SADE_WHY =
  "Sade Sati is Saturn's passage through the sign before the birth Moon's sign, that sign itself, and the one after: about two and a half years in each, seven and a half in all, once in roughly thirty years. " +
  "It belongs to later tradition rather than the oldest texts, and it is counted from the Moon alone. " +
  "Tradition lists observances for it; Vyomaphala does not prescribe any. It is a season, not a verdict.";

/** A Saturn change of sign that starts, turns, pauses or ends Sāḍe Sātī; null when it does neither. */
function sadeSatiAlert(
  c: Ctx,
  spells: readonly SaturnSpell[],
  g: Draft,
  from: SignIdx,
  steppedBack: boolean,
  next: { ms: number; sign: SignIdx } | null,
): Draft | null {
  const ms = g.whenMs;
  const sign = g.sign as SignIdx;
  const h = houseFrom(c.moonSign, sign);
  const hPrev = houseFrom(c.moonSign, from);
  const inSpan = (x: number) => x === 12 || x === 1 || x === 2;
  if (!inSpan(h) && !inSpan(hPrev)) return null;
  const spell = spells.find((s) => ms >= s.startMs - HOUR && ms <= s.endMs + HOUR);
  if (!spell) return null;
  const when = dateShort(ms, c.zone);
  const whole = spell.endClipped ? "" : ` The whole season runs to ${monthYear(spell.endMs, c.zone)}.`;
  const base = { ...g, kind: "sade-sati" as const, citation: CITE.sadeSati, why: SADE_WHY, basis: "Counted from your Moon sign alone." };

  if (inSpan(h)) {
    const i = spell.intervals.findIndex((iv) => Math.abs(iv.startMs - ms) < HOUR);
    const iv = spell.intervals[i];
    if (!iv) return null;
    const phase = iv.phase as Exclude<SaturnPhase, "kantaka" | "ashtama">;
    const part = PART[phase];
    const again = spell.intervals.slice(0, i).some((x) => x.phase === phase);
    const begins = i === 0 && !spell.startClipped;
    const until = `${durationWords(iv.endMs - ms)}, until ${dateLong(iv.endMs, c.zone)}${next ? `, when Saturn moves on to ${S(next.sign)}` : ""}.`;
    const title = begins
      ? `Sade Sati begins: Saturn moves into ${S(sign)}`
      : again
        ? `Saturn ${steppedBack ? "steps back into" : "returns to"} ${S(sign)}: the ${part.name} of Sade Sati again`
        : `Sade Sati's ${part.name} begins: Saturn moves into ${S(sign)}`;
    return {
      ...base,
      title,
      forYou: begins
        ? `Saturn enters ${part.enters}, which opens what tradition calls Sade Sati: about seven and a half years in three parts, read as a slow season of steady effort. It is a season, not a verdict, and choices and circumstances decide how it goes.`
        : `Saturn enters ${part.enters}, the ${part.name} of Sade Sati${again ? ", once more as it loops" : ""}. Tradition reads this part as ${part.reads}.`,
      term: `Sāḍe-sātī: ${part.term} (${SIGN_NAMES[sign]})`,
      tone: "patience",
      howLong: `${begins ? "The first part: " : "This part: "}${until}${whole}`,
      weight: again ? 55 : 95,
      oneLine: begins
        ? `Sade Sati begins on ${when} as Saturn moves into ${S(sign)}: a slow season of steady effort.`
        : `Saturn moves into ${S(sign)} on ${when}: the ${part.name} of Sade Sati${again ? " again" : " begins"}.`,
    };
  }

  // Saturn leaves the three signs: for good, or only for a while during a loop.
  const ends = Math.abs(spell.endMs - ms) < HOUR && !spell.endClipped;
  if (ends) {
    return {
      ...base,
      title: `Sade Sati ends: Saturn moves into ${S(sign)}`,
      forYou: `Saturn leaves the sign after your Moon sign and Sade Sati closes. It enters ${housePhrase(c, sign)}, one of the three passages tradition counts supportive for Saturn.`,
      term: `Sāḍe-sātī ends: ${termFor(c, "SA", sign)}`,
      tone: "supportive",
      weight: 95,
      oneLine: `Sade Sati ends on ${when} as Saturn moves into ${S(sign)}, a passage tradition counts supportive.`,
    };
  }
  const back = spell.intervals.find((iv) => iv.startMs > ms + HOUR);
  return {
    ...base,
    title: `Saturn ${steppedBack ? "steps back into" : "moves into"} ${S(sign)}: Sade Sati pauses`,
    forYou: `Saturn leaves the three signs around your Moon for a while and enters ${housePhrase(c, sign)}. ${
      back
        ? `It returns on ${dateLong(back.startMs, c.zone)}, and the season carries on from there.`
        : "The season carries on when it returns."
    }`,
    term: `Sāḍe-sātī pauses: ${termFor(c, "SA", sign)}`,
    weight: 55,
    oneLine: `Saturn moves into ${S(sign)} on ${when}: Sade Sati pauses for a while.`,
  };
}

const STATION_WHY =
  "No planet really reverses. The Earth overtakes it, or is overtaken by it, and for a while it appears to move backward against the stars. " +
  "The classical reckoning of strength counts a retrograde planet as strong (ceṣṭā-bala). Reading these weeks as a time to revisit that planet's matters is a widely taught later convention, with no fixed results.";

/** A planet turning retrograde (a span, to the day it turns direct) and, for Jupiter and Saturn, turning direct. */
function stationAlerts(c: Ctx, events: readonly SkyEvent[]): Draft[] {
  const out: Draft[] = [];
  const ids: readonly Stationer[] = ["SA", "JU", "MA", "VE", "ME"];
  for (const id of ids) {
    const mine = events.filter((e) => e.kind === "station" && e.graha === id);
    mine.forEach((e, i) => {
      const retro = e.retro === true;
      const weight = retro ? RETRO_WEIGHT[id] : DIRECT_WEIGHT[id];
      if (weight === undefined) return;
      const sign = signOf(lonOf(id, e.ms, c.preset));
      const h = houses(c, sign);
      const nextMs = mine[i + 1]?.ms ?? nextStation(id, Math.max(e.ms + DAY, c.toMs), 300, c.preset);
      const when = dateShort(e.ms, c.zone);
      const common = {
        whenMs: e.ms,
        graha: id as GrahaId,
        sign,
        ...h,
        tone: "neutral" as const,
        basis: `It turns in ${S(sign)}, ${housePhrase(c, sign)}.${c.timeKnown ? "" : ` ${c.transitBasis}`}`,
        why: STATION_WHY,
        citation: CITATIONS.retrograde,
        weight,
      };
      if (retro) {
        out.push({
          ...common,
          kind: "retrograde",
          ...(nextMs === null ? {} : { endMs: nextMs }),
          title: `${P(id)} turns retrograde`,
          forYou:
            `Seen from Earth, ${P(id)} appears to stop and drift backward${nextMs === null ? " for a while" : ` until ${dateLong(nextMs, c.zone)}`}. ` +
            `Tradition speaks of a retrograde planet as one looking back: matters of ${P(id)} (${GRAHA_THEME[id]}) are revisited rather than begun afresh.`,
          term: termFor(c, id, sign, "vakrī in"),
          howLong:
            nextMs === null
              ? "Until it turns direct; that day lies beyond what was searched."
              : `${cap(durationWords(nextMs - e.ms))}, until ${dateLong(nextMs, c.zone)}, when it turns direct.`,
          oneLine:
            nextMs === null
              ? `${P(id)} turns retrograde on ${when}: tradition says its matters are revisited.`
              : `${P(id)} turns retrograde on ${when}, until ${dateShort(nextMs, c.zone)}: tradition says its matters are revisited.`,
        });
      } else {
        const prevMs = mine[i - 1]?.ms;
        out.push({
          ...common,
          kind: "direct",
          title: `${P(id)} turns direct`,
          forYou:
            `${P(id)} stops and moves forward again${prevMs === undefined ? "" : ` after ${durationWords(e.ms - prevMs)} of moving backward`}. ` +
            `Tradition reads matters of ${P(id)} (${GRAHA_THEME[id]}) as picking up their ordinary pace.`,
          term: termFor(c, id, sign, "mārgī in"),
          howLong:
            nextMs === null
              ? "Until its next retrograde turn, which lies beyond what was searched."
              : `It moves forward for ${durationWords(nextMs - e.ms)}, until ${dateLong(nextMs, c.zone)}, when it next turns retrograde.`,
          oneLine: `${P(id)} turns direct on ${when}: it moves forward again after its months of looking back.`,
        });
      }
    });
  }
  return out;
}

/** Eclipses: when, whether it can be seen from the place, and the custom of quiet stated as custom. */
function eclipseAlerts(c: Ctx, events: readonly SkyEvent[]): Draft[] {
  const out: Draft[] = [];
  for (const e of events) {
    if (e.kind !== "lunar-eclipse" && e.kind !== "solar-eclipse") continue;
    const lunar = e.kind === "lunar-eclipse";
    const sky = transitsAt(e.ms, c.preset);
    const sign = (lunar ? sky.MO : sky.SU).sign;
    const h = houses(c, sign);
    const faint = e.eclipse === "penumbral";
    const seen = e.visibleHere === true;
    const name = `${cap(e.eclipse ?? "")} ${lunar ? "lunar" : "solar"} eclipse`.trim();
    const own = h.houseFromMoon === 1 ? ", your own Moon sign" : "";
    out.push({
      kind: "eclipse",
      whenMs: e.ms,
      graha: lunar ? "MO" : "SU",
      sign,
      ...h,
      title: name,
      forYou:
        `It falls in ${S(sign)}, the ${ord(h.houseFromMoon)} sign counted from your Moon${own} (${plain(h.houseFromMoon)}). ` +
        (seen && faint
          ? "It can be seen from where you are, though a penumbral eclipse only dims the Moon slightly, and by the usual custom nothing is asked of the day."
          : seen
            ? "It can be seen from where you are, weather permitting. By custom many families keep the hours of an eclipse quiet and begin nothing new; that is a custom, not a forecast."
            : "It cannot be seen from where you are. By the usual custom the quiet of an eclipse is kept only where it can be seen, so nothing is asked of the day here."),
      term: `${lunar ? "Candra" : "Sūrya"} grahaṇa in ${SIGN_NAMES[sign]}`,
      tone: "neutral",
      basis: `Visibility is worked out for the place you are in. ${c.transitBasis}`,
      howLong: "A few hours at most. The time shown is the middle of the eclipse.",
      why:
        (lunar
          ? "A lunar eclipse is the Earth's shadow crossing the full Moon. "
          : "A solar eclipse is the new Moon crossing in front of the Sun. ") +
        "Both happen only near the two points where the Moon's path crosses the Sun's, which tradition names Rāhu and Ketu. " +
        "The house it falls in is stated as a fact of the sky; no result is read from it here." +
        (!lunar && seen ? " If you watch, use eclipse glasses and never look at the Sun directly." : ""),
      citation: CITATIONS.eclipse,
      weight: seen ? (faint ? 25 : 55) : faint ? 15 : 30,
      oneLine: `${name} on ${dateShort(e.ms, c.zone)}, ${seen ? `visible from where you are${faint ? "" : ". By custom, a quiet day"}` : "not visible from where you are"}.`,
    });
  }
  return out;
}

const DASHA_WHY =
  "The Viṃśottarī reckoning (BPHS ch. 46) shares 120 years among the nine planets in a fixed order, beginning with the planet that rules the star the Moon was in at birth. " +
  "Each chapter is divided again in the same proportions into sub-chapters. The dates follow from the Moon's exact place at birth; what a chapter holds is tradition's reading, for reflection.";

/** Chapter (mahādaśā) and sub-chapter (antardaśā) changes inside the window. */
function chapterAlerts(c: Ctx): Draft[] {
  const out: Draft[] = [];
  // Without a birth time the dates could be years out (see `chapterNote`), so none is given.
  if (!c.timeKnown) return [];
  let cur = currentDasha(c.patri.dasha, c.fromMs);
  const basis = "Counted from the Moon's place in its star at your birth time.";
  for (let guard = 0; cur && guard < 24 && cur.ad.endMs <= c.toMs; guard++) {
    const at = cur.ad.endMs;
    const next = currentDasha(c.patri.dasha, at);
    if (!next || next.ad.startMs <= cur.ad.startMs) break;
    const when = dateShort(at, c.zone);
    if (next.md.startMs !== cur.md.startMs) {
      const lord = next.md.lord;
      const sits = chapterThemes(c.patri, lord, c.timeKnown).sits;
      out.push({
        kind: "chapter",
        whenMs: at,
        graha: lord,
        title: `A new life chapter begins: ${P(lord)}'s`,
        forYou:
          `${P(cur.md.lord)}'s chapter of your life closes and ${P(lord)}'s opens, for ${DASHA_YEARS[lord]} years. ` +
          `Tradition reads ${P(lord)}'s years as a time of ${CHAPTER_SHORT[lord]}${sits === null ? "" : `; in your chart ${P(lord)} sits in the ${ord(sits)} house (${plain(sits)})`}.`,
        term: `${GRAHA_NAMES[lord]} mahādaśā (Viṃśottarī)`,
        tone: "neutral",
        basis,
        howLong: `${cap(durationWords(next.md.endMs - at))}, until ${monthYear(next.md.endMs, c.zone)}.`,
        why: DASHA_WHY,
        citation: CITE.bphs46,
        weight: 100,
        oneLine: `A new life chapter begins on ${when}: ${P(lord)}'s, for ${DASHA_YEARS[lord]} years, a time of ${CHAPTER_SHORT[lord]}.`,
      });
    } else {
      const lord = next.ad.lord;
      const md = next.md.lord;
      out.push({
        kind: "sub-chapter",
        whenMs: at,
        graha: lord,
        title: `A new sub-chapter begins: ${P(lord)}'s, inside ${P(md)}'s chapter`,
        forYou:
          `Inside ${P(md)}'s chapter of your life, ${P(cur.ad.lord)}'s sub-chapter closes and ${P(lord)}'s opens. ` +
          `Tradition reads it as bringing ${CHAPTER_SHORT[lord]} forward within the larger time of ${CHAPTER_SHORT[md]}.`,
        term: `${GRAHA_NAMES[md]}–${GRAHA_NAMES[lord]} antardaśā (Viṃśottarī)`,
        tone: "neutral",
        basis,
        howLong: `${cap(durationWords(next.ad.endMs - at))}, until ${monthYear(next.ad.endMs, c.zone)}.`,
        why: DASHA_WHY,
        citation: CITE.bphs46,
        weight: 60,
        oneLine: `A new sub-chapter begins on ${when}: ${P(lord)}'s, inside ${P(md)}'s chapter of your life.`,
      });
    }
    cur = next;
  }
  return out;
}

/**
 * Everything that changes for this chart between `fromMs` and `days` later (at most 400), soonest
 * first, with the slow movers as the picture needs them. `place` is where the person is now (for
 * eclipses), `zone` the clock the dates are written in.
 */
export function alertsRead(
  patri: Patri,
  fromMs: number,
  days: number,
  place: { lat: number; lon: number },
  zone: string,
  preset: EnginePreset = patri.preset,
  opts: AlertOptions = {},
): AlertsRead {
  const span = Math.min(400, Math.max(1, Math.round(days)));
  const toMs = fromMs + span * DAY;
  const timeKnown = !opts.timeUnknown;
  const moon = patri.grahas.MO;
  // Cast for noon, the Moon may be up to about 6.6° either side of where it really was.
  const edge = !timeKnown && (moon.degInSign < 6.6 || moon.degInSign > 23.4);
  const c: Ctx = {
    patri,
    fromMs,
    toMs,
    zone: safeZone(zone),
    preset,
    moonSign: moon.sign,
    lagnaSign: timeKnown ? patri.lagna.sign : null,
    timeKnown,
    transitBasis: timeKnown
      ? "Counted from your Moon sign and from your rising sign."
      : `Counted from your Moon sign only: your birth time is not recorded, so nothing is counted from the rising sign.${
          edge ? " The Moon was near the edge of its sign that day, so the Moon sign itself is not certain." : ""
        }`,
  };

  const events = skyEvents(fromMs, span, place, preset);
  const nexts = {} as Record<Mover, { ms: number; sign: SignIdx } | null>;
  for (const id of MOVERS) nexts[id] = nextSignChange(id, toMs, AHEAD_DAYS[id], preset);

  const alerts = [...ingressAlerts(c, events, nexts), ...stationAlerts(c, events), ...eclipseAlerts(c, events), ...chapterAlerts(c)]
    .filter((a) => a.whenMs >= fromMs && a.whenMs <= toMs)
    .map(finish)
    .sort((a, b) => a.whenMs - b.whenMs || b.weight - a.weight || a.id.localeCompare(b.id));

  const first = (id: Mover): { ms: number; sign: SignIdx } | null => {
    const e = events.find((x) => x.kind === "ingress" && x.graha === id && x.sign !== undefined);
    return e ? { ms: e.ms, sign: e.sign as SignIdx } : nexts[id];
  };
  const mover = (id: SlowMover["id"]): SlowMover => {
    const src: Mover = id === "KE" ? "RA" : id;
    const turn = id === "KE" ? 180 : 0;
    const lon = norm360(lonOf(src, fromMs, preset) + turn);
    const sign = signOf(lon);
    const n = first(src);
    const nextSign = n ? (((n.sign + (id === "KE" ? 6 : 0)) % 12) as SignIdx) : null;
    return {
      id,
      lon,
      sign,
      houseFromMoon: houseFrom(c.moonSign, sign),
      retrograde: src === "RA" ? true : backwardAt(src, fromMs, preset),
      next: n && nextSign !== null ? { ms: n.ms, sign: nextSign, houseFromMoon: houseFrom(c.moonSign, nextSign) } : null,
    };
  };

  return {
    fromMs,
    toMs,
    moonSign: c.moonSign,
    lagnaSign: c.lagnaSign,
    timeKnown,
    chapterNote: timeKnown
      ? null
      : `Changes of life chapter are left out: they are counted from the Moon's exact place at birth, and without a birth time their dates could fall up to ${durationWords(timeUnknownSlackYears(patri) * YEAR)} earlier or later.`,
    alerts,
    movers: [mover("SA"), mover("JU"), mover("RA"), mover("KE")],
  };
}

/** The dated list alone: every change for this chart in the next `days` days, soonest first. */
export function personalAlerts(
  patri: Patri,
  fromMs: number,
  days: number,
  place: { lat: number; lon: number },
  zone: string,
  preset: EnginePreset = patri.preset,
  opts: AlertOptions = {},
): PersonalAlert[] {
  return alertsRead(patri, fromMs, days, place, zone, preset, opts).alerts;
}

/** The same list, most important first (then soonest). */
export const byImportance = (alerts: readonly PersonalAlert[]): PersonalAlert[] =>
  [...alerts].sort((a, b) => b.weight - a.weight || a.whenMs - b.whenMs);

/** The single most important change still ahead of `nowMs`; null when there is none. */
export const headlineAlert = (alerts: readonly PersonalAlert[], nowMs: number): PersonalAlert | null =>
  byImportance(alerts.filter((a) => a.whenMs >= nowMs))[0] ?? null;

/** The big changes within `withinDays` of `nowMs`, soonest first: what a home card shows. */
export const soonAlerts = (alerts: readonly PersonalAlert[], nowMs: number, withinDays = 45, n = 2): PersonalAlert[] =>
  alerts.filter((a) => a.big && a.whenMs >= nowMs && a.whenMs <= nowMs + withinDays * DAY).slice(0, n);

/** Whole days from `nowMs` to an instant, never below zero. */
export const daysUntil = (ms: number, nowMs: number): number => Math.max(0, Math.round((ms - nowMs) / DAY));
