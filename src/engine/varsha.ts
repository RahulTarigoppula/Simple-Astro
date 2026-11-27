// Varṣaphala, the Tājika annual chart: the chart cast for the instant the Sun comes back to the exact
// sidereal longitude it held at birth, and the few things tradition reads from it that can be stated
// safely. What is worked out here: the return instant (bisection, to a millisecond of the engine's own
// Sun), the chart of that instant at a place, the Munthā and its lord, the lord of the year's rising
// sign, four of the five office-bearers, and whether each stands in Tājika aspect to the rising sign.
// What is NOT worked out, and is never implied: the Pañcavargīya strength that chooses one lord of
// the year (Varṣeśvara), the tri-rāśi lord's table, the sahams, the yearly daśās and the Tājika yogas.
import { GRAHA_ENGLISH, GRAHA_NAMES, ORDINAL, SIGN_LORD, SIGN_NAMES, SIGN_WESTERN } from "../data/tables/names";
import { HOUSE_THEME } from "./ashtakavarga";
import { ayanamsa } from "./ayanamsa";
import { astronomyEngineEphemeris, astroTime } from "./ephemeris";
import { EngineError } from "./errors";
import { moonTransitAt } from "./gochar";
import { wholeSignHouse } from "./lagna";
import { jdToMs, msToJd, norm360, signedDelta } from "./math";
import { castCore } from "./patri";
import {
  type AyanamsaPreset,
  type Citation,
  type Deg,
  type Dignity,
  type EnginePreset,
  GRAHA_IDS,
  type GrahaId,
  type Patri,
  type PatriCore,
  type Profile,
  type SignIdx,
} from "./types";

const DAY = 86_400_000;
/** The sidereal year in days: the mean time the Sun takes to come back to the same star. */
export const SIDEREAL_YEAR_DAYS = 365.256363;
const YEAR_MS = SIDEREAL_YEAR_DAYS * DAY;
/** The furthest year of life the search will look at. */
export const MAX_VARSHA_YEAR = 120;

/** Sources. The lead may move these into `citations.ts`; until then they live with the feature. */
export const CITATIONS = {
  varshaPravesha: { text: "Tājika tradition (Nīlakaṇṭha, Tājika Nīlakaṇṭhī)", ref: "Varṣa-praveśa" },
  muntha: { text: "Tājika tradition (Nīlakaṇṭha, Tājika Nīlakaṇṭhī)", ref: "Munthā" },
  officers: { text: "Tājika tradition (Nīlakaṇṭha, Tājika Nīlakaṇṭhī)", ref: "Pañcādhikārī and Varṣeśvara" },
  aspects: { text: "Tājika tradition (Nīlakaṇṭha, Tājika Nīlakaṇṭhī)", ref: "Tājika dṛṣṭi" },
} as const satisfies Record<string, Citation>;

// ─── 1. the return instant ───────────────────────────────────────────────────

/** The Sun's sidereal longitude at `ms`: apparent, true ecliptic of date, minus the preset's ayanāṃśa
 *  (exactly the frame `castCore` uses for a chart). */
export function sunSiderealAt(ms: number, preset: AyanamsaPreset): Deg {
  const t = astroTime(ms);
  return norm360(astronomyEngineEphemeris.position("SU", t).lon - ayanamsa(t.tt + 2451545.0, preset));
}

/** The birth instant of a cast chart, UTC milliseconds. */
export const birthMsOf = (patri: Pick<Patri, "jdUt">): number => Math.round(jdToMs(patri.jdUt));

/**
 * The instant (UTC ms) in year `year` of life at which the Sun's sidereal longitude equals its
 * longitude at birth. `year` counts completed years: 0 is the birth itself, 1 the first return.
 * The Sun never turns back, so its distance from the birth point crosses zero once inside the
 * six-day bracket around the mean sidereal year, and bisection closes on it to a millisecond.
 */
export function solarReturn(patri: Pick<Patri, "jdUt">, year: number, preset: EnginePreset): number {
  // one past the last year, so that the last year has an end
  if (!Number.isInteger(year) || year < 0 || year > MAX_VARSHA_YEAR + 1) {
    throw new EngineError("TIME_INVALID", `year of life ${year} is outside 0-${MAX_VARSHA_YEAR}`);
  }
  const birthMs = birthMsOf(patri);
  const natal = sunSiderealAt(birthMs, preset.ayanamsa);
  const ahead = (ms: number): number => signedDelta(natal, sunSiderealAt(ms, preset.ayanamsa));
  const guess = birthMs + year * YEAR_MS;
  let lo = guess - 3 * DAY;
  let hi = guess + 3 * DAY;
  if (!(ahead(lo) < 0 && ahead(hi) > 0)) throw new EngineError("ORACLE_MISMATCH", "the Sun's return is not inside its bracket");
  while (hi - lo > 1) {
    const mid = (lo + hi) / 2;
    if (ahead(mid) < 0) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/** A first guess at the running year of life at `nowMs` (it can be one out within a day of a birthday). */
export const guessVarshaYear = (birthMs: number, nowMs: number): number =>
  Math.min(MAX_VARSHA_YEAR, Math.max(0, Math.floor((nowMs - birthMs) / YEAR_MS)));

/** The running year of life, settled from one worked-out year and the clock. */
export function settleVarshaYear(v: Pick<VarshaChart, "year" | "startMs" | "endMs">, nowMs: number): number {
  const y = nowMs < v.startMs ? v.year - 1 : nowMs >= v.endMs ? v.year + 1 : v.year;
  return Math.min(MAX_VARSHA_YEAR, Math.max(0, y));
}

// ─── 2. the chart of the year ────────────────────────────────────────────────

export interface VarshaPlace {
  name: string;
  lat: number;
  lon: number;
}

export interface VarshaGraha {
  id: GrahaId;
  sign: SignIdx;
  degInSign: number;
  /** Whole-sign house from the year's rising sign; 0 when the rising sign is not known. */
  house: number;
  retrograde: boolean;
  dignity: Dignity;
  nakshatra: number;
  pada: 1 | 2 | 3 | 4;
}

export type MunthaGroup = "best" | "good" | "care";
export type OfficerRole = "muntha" | "birth-lagna" | "year-lagna" | "day-night" | "tri-rashi";

/** One of the five office-bearers (pañcādhikārī) from whom tradition chooses the lord of the year. */
export interface VarshaOfficer {
  role: OfficerRole;
  title: string;
  sanskrit: string;
  /** Null for the one office this engine does not reckon. */
  graha: GrahaId | null;
  /** What makes this planet the holder of the office: one plain sentence. */
  why: string;
  house: number | null;
  /** Whether it stands in Tājika aspect to the year's rising sign (any house but the 2nd, 6th, 8th, 12th). */
  sees: boolean | null;
}

export interface VarshaLine {
  id: "muntha" | "muntha-lord" | "lagna" | "lagna-lord" | "natal-house" | "angles" | "no-time";
  text: string;
  /** The Sanskrit second line. */
  term: string;
}

export interface VarshaChart {
  /** Completed years at the start of this year of life. */
  year: number;
  /** The return that opens the year, and the next one, which closes it. UTC ms. */
  startMs: number;
  endMs: number;
  /** The Sun's sidereal longitude at birth. */
  natalSun: Deg;
  /** How far the Sun at `startMs` is from the birth point, in arcseconds: the check on the search. */
  residualArcsec: number;
  place: VarshaPlace;
  timeUnknown: boolean;
  /** True when the Sun is above the horizon at the return; null without a birth time. */
  byDay: boolean | null;
  lagna: { sign: SignIdx; degInSign: number } | null;
  grahas: VarshaGraha[];
  /** Without a birth time the return can fall half a day either way: true when the Moon changes sign inside that. */
  moonUnsure: boolean;
  natalLagnaSign: SignIdx | null;
  muntha: { sign: SignIdx; house: number; group: MunthaGroup; lord: GrahaId; lordHouse: number } | null;
  lagnaLord: { id: GrahaId; house: number; dignity: Dignity } | null;
  /** Which house of the birth chart the year's rising sign is. */
  lagnaNatalHouse: number | null;
  /** Planets in the 1st, 4th, 7th and 10th of the year's chart. */
  angles: GrahaId[];
  officers: VarshaOfficer[];
  lines: VarshaLine[];
}

/** Where tradition places the Munthā's houses (Tājika convention). */
export const MUNTHA_BEST: readonly number[] = [9, 10, 11];
export const MUNTHA_GOOD: readonly number[] = [1, 2, 3, 5];
export const MUNTHA_CARE: readonly number[] = [4, 6, 7, 8, 12];
export const munthaGroup = (house: number): MunthaGroup =>
  MUNTHA_BEST.includes(house) ? "best" : MUNTHA_GOOD.includes(house) ? "good" : "care";

/** The Munthā's sign: one sign on from the birth rising sign for every completed year. */
export const munthaSign = (natalLagnaSign: number, year: number): SignIdx => ((((natalLagnaSign + year) % 12) + 12) % 12) as SignIdx;

/** Tājika aspect by houses: every place but the 2nd, 6th, 8th and 12th from a sign looks on it. */
export const tajikaSees = (house: number): boolean => ![2, 6, 8, 12].includes(house);

const list = (xs: readonly string[]): string =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1] ?? ""}`;
const theme = (house: number): string => HOUSE_THEME[house - 1] ?? "";
const theGraha = (id: GrahaId): string => (id === "SU" || id === "MO" ? `the ${GRAHA_ENGLISH[id]}` : GRAHA_ENGLISH[id]);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** The everyday name of a sign for a plain sentence; the Sanskrit name stays in the small term line beside it. */
const EN = (sign: number): string => SIGN_WESTERN[((sign % 12) + 12) % 12] ?? "";

/** Only the four states of a planet's own making are worded; friend and enemy signs follow a
 *  different (Tājika) scheme in the annual chart and are left unsaid. */
const DIGNITY_PLAIN: Partial<Record<Dignity, string>> = {
  exalted: "in the sign where tradition counts it strongest",
  moolatrikona: "in its own favoured stretch of sign",
  own: "in its own sign",
  debilitated: "in the sign where tradition counts it least at ease",
};
const DIGNITY_TERM: Partial<Record<Dignity, string>> = {
  exalted: "ucca",
  moolatrikona: "mūlatrikoṇa",
  own: "svakṣetra",
  debilitated: "nīca",
};
export const dignityPlain = (d: Dignity): string | null => DIGNITY_PLAIN[d] ?? null;
export const dignityTerm = (d: Dignity): string | null => DIGNITY_TERM[d] ?? null;

const MUNTHA_SAYS: Record<MunthaGroup, string> = {
  best: "Tājika tradition counts the 9th, 10th and 11th as the Munthā's best places.",
  good: "Tājika tradition counts the 1st, 2nd, 3rd and 5th as good places for the Munthā.",
  care: "Tājika tradition counts the 4th, 6th, 7th, 8th and 12th as places where the Munthā asks for more care, for this one year.",
};

export interface VarshaInput {
  patri: Patri | PatriCore;
  /** Completed years of life: 0 is the birth year. */
  year: number;
  /** The place the chart is cast for: the birthplace by tradition. */
  place: VarshaPlace;
  preset: EnginePreset;
  /** The birth time was not recorded: nothing counted from a rising sign is given. */
  timeUnknown?: boolean;
}

function castAt(patri: Patri | PatriCore, ms: number, place: VarshaPlace, preset: EnginePreset): PatriCore {
  const d = new Date(ms);
  const profile: Profile = {
    id: patri.profileId,
    name: "",
    birth: {
      localY: d.getUTCFullYear(),
      localMo: d.getUTCMonth() + 1,
      localD: d.getUTCDate(),
      localH: d.getUTCHours(),
      localMi: d.getUTCMinutes(),
      place: { name: place.name, country: "", lat: place.lat, lon: place.lon, source: "manual" },
      zone: "UTC",
      utcMs: ms,
      offsetMin: 0,
      jdUt: msToJd(ms),
      offsetSource: "tzdb",
    },
    handedness: "right",
    createdAt: 0,
    updatedAt: 0,
  };
  return castCore(profile, preset);
}

/** The annual chart for one year of life, with everything the screen says about it. */
export function varshaChart({ patri, year, place, preset, timeUnknown = false }: VarshaInput): VarshaChart {
  if (year > MAX_VARSHA_YEAR) throw new EngineError("TIME_INVALID", `year of life ${year} is outside 0-${MAX_VARSHA_YEAR}`);
  const startMs = solarReturn(patri, year, preset);
  const endMs = solarReturn(patri, year + 1, preset);
  const natalSun = sunSiderealAt(birthMsOf(patri), preset.ayanamsa);
  const residualArcsec = Math.abs(signedDelta(natalSun, sunSiderealAt(startMs, preset.ayanamsa))) * 3600;
  const core = castAt(patri, startMs, place, preset);

  const known = !timeUnknown;
  const lagnaSign = core.lagna.sign;
  const grahas: VarshaGraha[] = GRAHA_IDS.map((id) => {
    const g = core.grahas[id];
    return {
      id,
      sign: g.sign,
      degInSign: g.degInSign,
      house: known ? g.house : 0,
      retrograde: g.retrograde,
      dignity: g.dignity,
      nakshatra: g.nakshatra,
      pada: g.pada,
    };
  });
  const base = {
    year,
    startMs,
    endMs,
    natalSun,
    residualArcsec,
    place: { name: place.name, lat: place.lat, lon: place.lon },
    grahas,
  };

  if (!known) {
    // The Sun's place at birth is unsure by up to half a degree, so the return is unsure by half a day.
    const moonUnsure =
      moonTransitAt(startMs - DAY / 2, preset).sign !== core.grahas.MO.sign ||
      moonTransitAt(startMs + DAY / 2, preset).sign !== core.grahas.MO.sign;
    return {
      ...base,
      timeUnknown: true,
      byDay: null,
      lagna: null,
      moonUnsure,
      natalLagnaSign: null,
      muntha: null,
      lagnaLord: null,
      lagnaNatalHouse: null,
      angles: [],
      officers: [],
      lines: [
        {
          id: "no-time",
          text: "The Munthā is counted from the rising sign at birth, and the year's own rising sign changes about every two hours. Without a birth time neither can be found, so only the day the year turns and the planets' signs are shown.",
          term: "Janma-lagna unknown: Munthā and Varṣa-lagna not reckoned",
        },
      ],
    };
  }

  const house = (sign: number): number => wholeSignHouse(sign, lagnaSign);
  const at = (id: GrahaId) => core.grahas[id];
  const natalLagnaSign = patri.lagna.sign;
  const mSign = munthaSign(natalLagnaSign, year);
  const mHouse = house(mSign);
  const mLord = SIGN_LORD[mSign] as GrahaId;
  const muntha = { sign: mSign, house: mHouse, group: munthaGroup(mHouse), lord: mLord, lordHouse: at(mLord).house };
  const lLord = SIGN_LORD[lagnaSign] as GrahaId;
  const lagnaLord = { id: lLord, house: at(lLord).house, dignity: at(lLord).dignity };
  const lagnaNatalHouse = wholeSignHouse(lagnaSign, natalLagnaSign);
  const angles = GRAHA_IDS.filter((id) => [1, 4, 7, 10].includes(at(id).house));
  const pan = core.birthPanchang;
  const byDay = startMs >= pan.sunriseMs && startMs < pan.sunsetMs;

  const officer = (role: OfficerRole, title: string, sanskrit: string, graha: GrahaId, why: string): VarshaOfficer => ({
    role,
    title,
    sanskrit,
    graha,
    why,
    house: at(graha).house,
    sees: tajikaSees(at(graha).house),
  });
  const birthLord = SIGN_LORD[natalLagnaSign] as GrahaId;
  const light: GrahaId = byDay ? "SU" : "MO";
  const lightLord = SIGN_LORD[at(light).sign] as GrahaId;
  const officers: VarshaOfficer[] = [
    officer("muntha", "Lord of the Munthā", "Munthādhipa", mLord, `${cap(theGraha(mLord))} rules ${EN(mSign)}, the Munthā's sign.`),
    officer(
      "year-lagna",
      "Lord of the year's rising sign",
      "Varṣa-lagnādhipa",
      lLord,
      `${cap(theGraha(lLord))} rules ${EN(lagnaSign)}, which rises as the year turns.`,
    ),
    officer(
      "birth-lagna",
      "Lord of the birth rising sign",
      "Janma-lagnādhipa",
      birthLord,
      `${cap(theGraha(birthLord))} rules ${EN(natalLagnaSign)}, the rising sign at birth.`,
    ),
    officer(
      "day-night",
      byDay ? "Lord of the day" : "Lord of the night",
      "Dina-rātri-pati",
      lightLord,
      byDay
        ? `The year turns by day, so the lord of the Sun's sign (${EN(at("SU").sign)}) holds this office: ${theGraha(lightLord)}.`
        : `The year turns by night, so the lord of the Moon's sign (${EN(at("MO").sign)}) holds this office: ${theGraha(lightLord)}.`,
    ),
    {
      role: "tri-rashi",
      title: "The tri-rāśi lord",
      sanskrit: "Tri-rāśi-pati",
      graha: null,
      why: "This one is taken from a table by rising sign and by day or night. Vyomaphala has not checked that table against the text, so it names no planet here.",
      house: null,
      sees: null,
    },
  ];

  const dPlain = dignityPlain(lagnaLord.dignity);
  const dTerm = dignityTerm(lagnaLord.dignity);
  const lines: VarshaLine[] = [
    {
      id: "muntha",
      text: `The Munthā is in ${EN(mSign)}, the ${ORDINAL(mHouse)} house of the year's chart (${theme(mHouse)}). ${MUNTHA_SAYS[muntha.group]}`,
      term: `Munthā ${SIGN_NAMES[mSign]}, ${ORDINAL(mHouse)} bhāva of the Varṣa-kuṇḍalī`,
    },
    {
      id: "muntha-lord",
      text: `${cap(theGraha(mLord))} rules the Munthā's sign and stands in the ${ORDINAL(muntha.lordHouse)} house of the year's chart (${theme(muntha.lordHouse)}).`,
      term: `Munthādhipa ${GRAHA_NAMES[mLord]}, ${ORDINAL(muntha.lordHouse)} bhāva`,
    },
    {
      id: "lagna",
      text: `${EN(lagnaSign)} is rising at the moment the year turns, so the twelve houses of the year are counted from ${EN(lagnaSign)}.`,
      term: `Varṣa-lagna ${SIGN_NAMES[lagnaSign]} ${Math.floor(core.lagna.degInSign)}°`,
    },
    {
      id: "lagna-lord",
      text: `Its lord, ${theGraha(lLord)}, stands in the ${ORDINAL(lagnaLord.house)} house of the year's chart (${theme(lagnaLord.house)})${dPlain ? `, ${dPlain}` : ""}.`,
      term: `Varṣa-lagneśa ${GRAHA_NAMES[lLord]}, ${ORDINAL(lagnaLord.house)} bhāva${dTerm ? `, ${dTerm}` : ""}`,
    },
    {
      id: "natal-house",
      text:
        lagnaNatalHouse === 1
          ? `${EN(lagnaSign)} is also the rising sign of the birth chart, so the year's houses and the birth chart's houses fall on the same signs.`
          : `${EN(lagnaSign)} is the ${ORDINAL(lagnaNatalHouse)} house of the birth chart (${theme(lagnaNatalHouse)}); practitioners read the year with that house's matters brought forward.`,
      term: `Varṣa-lagna = ${ORDINAL(lagnaNatalHouse)} bhāva of the Janma-kuṇḍalī`,
    },
    {
      id: "angles",
      text: angles.length
        ? `${cap(list(angles.map(theGraha)))} ${angles.length === 1 ? "stands" : "stand"} on the angles of the year's chart (its 1st, 4th, 7th and 10th houses), where tradition gives a planet the most say in the year.`
        : "No planet stands on the angles of the year's chart (its 1st, 4th, 7th and 10th houses) this year.",
      term: angles.length ? `Kendra: ${angles.map((id) => `${GRAHA_NAMES[id]} (${ORDINAL(at(id).house)})`).join(", ")}` : "Kendra: none",
    },
  ];

  return {
    ...base,
    timeUnknown: false,
    byDay,
    lagna: { sign: lagnaSign, degInSign: core.lagna.degInSign },
    moonUnsure: false,
    natalLagnaSign,
    muntha,
    lagnaLord,
    lagnaNatalHouse,
    angles,
    officers,
    lines,
  };
}
