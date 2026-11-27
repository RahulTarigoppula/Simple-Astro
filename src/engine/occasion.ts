// A date for a family occasion (muhūrta): each civil day of the months ahead is weighed for one
// occasion and for everyone it concerns, the way the muhūrta manuals and the printed pañcāṅgas do.
// It builds on the day picker (`pickday.ts`: the sky of a day, the tithi groups, the star classes,
// Tārā-bala, Candra-bala, the best stretch of daylight) and adds what a real occasion needs:
//   1. the stars, lunar days and weekdays accepted for that occasion;
//   2. the periods kept free of it: a leap lunar month, the Sun in Dhanus, Jupiter or Venus lost in
//      the Sun's light, the ancestors' fortnight, a day with an eclipse seen from the place;
//   3. every person involved, each counted from their own birth star and Moon sign.
// A day a rule excludes never reads better than "Mixed" and is never offered as a date. Customs that
// only some regions keep are noted on the day and marked as regional; they exclude nothing, but such
// a day is never called Strong.
// A wedding or a housewarming is often held in the evening, at night or before dawn, so for those two
// the day is read from sunrise to the next sunrise, as the printed lists read it: the day is offered
// when an accepted star and lunar day hold together, clear of the day's flaws, for two hours or more.
// Compared with published 2027 lists in docs/VERIFICATION-LOG.md ("Occasion dates against almanacs").
// Not weighed, and the screen says so: the rising sign of the chosen moment (lagna-śuddhi), the
// direction of a journey (dik-śūla), the partners' charts beyond their Moon, a family's own custom.
// Pure and deterministic: every function takes explicit instants and nothing reads the clock.
import * as A from "astronomy-engine";
import { TARA_NAMES } from "../data/tables/koota";
import { NAKSHATRA_NAMES, VARA_NAMES } from "../data/tables/names";
import { astroTime, isCombust } from "./ephemeris";
import { skyEvents } from "./events";
import { lunarMonthsBetween } from "./festivals";
import { chandraBala, taraBala, transitsAt } from "./gochar";
import { norm360, signedDelta } from "./math";
import { angasAt } from "./panchang";
import {
  type ActivityId,
  bestWindow,
  CANDRA_SET_ASIDE,
  type DaySky,
  daySkies,
  isVishti,
  type PickTone,
  type PickWindow,
  pickTone,
  STAR_CLASS_NAME,
  type StarClass,
  starClassOf,
  TARA_SET_ASIDE,
  tithiGroupOf,
} from "./pickday";
import { observerOf } from "./sunrise";
import type { Citation, EnginePreset, Patri, SignIdx } from "./types";

const DAY = 86_400_000;

/** Where the rules come from. (For the lead: these belong in `citations.json` when it is next edited.) */
export const CITATIONS = {
  manual: { text: "Muhūrta Cintāmaṇi", ref: "Saṃskāra, Vivāha, Yātrā and Gṛhapraveśa chapters" },
  almanac: { text: "Printed pañcāṅgas", ref: "Muhūrta lists" },
  naming: { text: "Gṛhya-sūtras; Manu-smṛti 2.30", ref: "Nāmakaraṇa on the tenth or twelfth day" },
} as const satisfies Record<string, Citation>;

// ─── the occasions ──────────────────────────────────────────────────────────

export type OccasionId = "wedding" | "house" | "vehicle" | "naming" | "business" | "journey";

export interface Occasion {
  id: OccasionId;
  /** On a chip: "Wedding". */
  label: string;
  /** After "a date for …": "a wedding". */
  phrase: string;
  /** The Sanskrit name, for the small second line. */
  sanskrit: string;
  /** How many people the day is usually weighed for, and who they are. */
  suggest: number;
  whoHint: string;
  /** The undertaking of the day picker whose planetary hours suit it (for the best stretch of the day). */
  activity: ActivityId;
}

export const OCCASIONS: readonly Occasion[] = [
  {
    id: "wedding",
    label: "Wedding",
    phrase: "a wedding",
    sanskrit: "Vivāha",
    suggest: 2,
    whoHint: "A wedding day is weighed for both partners: choose the two of them.",
    activity: "celebrate",
  },
  {
    id: "house",
    label: "Housewarming",
    phrase: "entering a new home",
    sanskrit: "Gṛha-praveśa",
    suggest: 1,
    whoHint: "Usually weighed for the head of the household, or for the couple.",
    activity: "home",
  },
  {
    id: "vehicle",
    label: "Buying a vehicle",
    phrase: "buying a vehicle",
    sanskrit: "Vāhana-kraya",
    suggest: 1,
    whoHint: "Weighed for the person the vehicle is for.",
    activity: "buy",
  },
  {
    id: "naming",
    label: "Naming ceremony",
    phrase: "a naming ceremony",
    sanskrit: "Nāmakaraṇa",
    suggest: 1,
    whoHint: "Weighed for the child: choose the child, once saved with birth details.",
    activity: "celebrate",
  },
  {
    id: "business",
    label: "Opening a business",
    phrase: "opening a business",
    sanskrit: "Vāṇijya-ārambha",
    suggest: 1,
    whoHint: "Weighed for the owner, or for each partner.",
    activity: "new",
  },
  {
    id: "journey",
    label: "A journey",
    phrase: "setting out on a journey",
    sanskrit: "Yātrā",
    suggest: 1,
    whoHint: "Weighed for everyone who travels.",
    activity: "travel",
  },
];

export const occasionOf = (id: string | null | undefined): Occasion => OCCASIONS.find((o) => o.id === id) ?? (OCCASIONS[0] as Occasion);

// ─── the tables ─────────────────────────────────────────────────────────────
// Star numbers: 0 Aśvinī, 1 Bharaṇī, 2 Kṛttikā, 3 Rohiṇī, 4 Mṛgaśīrṣa, 5 Ārdrā, 6 Punarvasu, 7 Puṣya,
// 8 Āśleṣā, 9 Maghā, 10 Pūrva Phalgunī, 11 Uttara Phalgunī, 12 Hasta, 13 Citrā, 14 Svātī, 15 Viśākhā,
// 16 Anurādhā, 17 Jyeṣṭhā, 18 Mūla, 19 Pūrva Āṣāḍhā, 20 Uttara Āṣāḍhā, 21 Śravaṇa, 22 Dhaniṣṭhā,
// 23 Śatabhiṣā, 24 Pūrva Bhādrapadā, 25 Uttara Bhādrapadā, 26 Revatī.

/**
 * The eleven wedding stars (Muhūrta Cintāmaṇi, vivāha-prakaraṇa): Rohiṇī, Mṛgaśīrṣa, Maghā,
 * Uttara Phalgunī, Hasta, Svātī, Anurādhā, Mūla, Uttara Āṣāḍhā, Uttara Bhādrapadā, Revatī.
 * A day under any other star is not a wedding day. (Some regional almanacs add a few more.)
 */
export const WEDDING_STARS: readonly number[] = [3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26];
/**
 * Entering a new home: the four fixed and the four gentle stars: Rohiṇī, the three Uttaras,
 * Mṛgaśīrṣa, Citrā, Anurādhā, Revatī.
 */
export const HOUSE_STARS: readonly number[] = [3, 4, 11, 13, 16, 20, 25, 26];
/** Setting out: the nine stars the yātrā chapter puts first. */
export const JOURNEY_STARS: readonly number[] = [0, 4, 6, 7, 12, 16, 21, 22, 26];
/** Setting out: stars in the yātrā chapter's list of those to avoid (all of them fierce, sharp or mixed). */
export const JOURNEY_AVOID: readonly number[] = [1, 2, 5, 8, 9, 15];

/** Lunar days set aside for every occasion here: the "empty" 4th, 9th and 14th (the new Moon is handled apart). */
export const RIKTA: readonly number[] = [4, 9, 14];

/** The lunar days (number within the fortnight, 1 … 15) accepted for each occasion. */
export const TITHI_FAVOURED: Record<OccasionId, readonly number[]> = {
  wedding: [2, 3, 5, 7, 10, 11, 12, 13],
  house: [2, 3, 5, 7, 10, 11, 12, 13],
  vehicle: [2, 3, 5, 7, 10, 11, 12, 13],
  naming: [1, 2, 3, 5, 7, 10, 11, 12, 13],
  business: [2, 3, 5, 7, 10, 11, 12, 13],
  journey: [2, 3, 5, 7, 10, 11, 13],
};
/** Lunar days outside the usual list that count a little against the occasion (not an exclusion). */
const TITHI_WEAK: Record<OccasionId, readonly number[]> = {
  wedding: [1, 6, 8],
  house: [],
  vehicle: [],
  naming: [],
  business: [],
  journey: [6, 8, 12, 15],
};

/**
 * Weekday fit, index 0 = Sunday: 1 favoured, between 0 and 1 accepted, 0 middling, −1 against,
 * null = the weekday is excluded for the occasion (Sunday and Tuesday for entering a home).
 * Tuesday counts against a wedding day without excluding it: the manuals do not choose it, but the
 * printed wedding lists keep Tuesdays (all three 2027 lists compared in the verification log do).
 */
export const WEEKDAY_FIT: Record<OccasionId, ReadonlyArray<number | null>> = {
  //        Sun   Mon Tue   Wed Thu Fri Sat
  wedding: [0.25, 1, -1, 1, 1, 1, 0.25],
  house: [null, 1, null, 1, 1, 1, 0],
  vehicle: [0, 1, -1, 1, 1, 1, -1],
  naming: [0, 1, -1, 1, 1, 1, -1],
  business: [0, 1, -1, 1, 1, 1, -1],
  journey: [0, 1, -1, 1, 1, 1, -1],
};

/** By star class, for the occasions that go by class: 1 favoured … 0 middling; a class left out is excluded. */
const CLASS_FIT: Partial<Record<OccasionId, Partial<Record<StarClass, number>>>> = {
  // movable stars are the ones "for vehicles"; swift ones for setting out and trade; gentle ones accepted
  vehicle: { movable: 1, swift: 1, soft: 0.5, fixed: 0 },
  // the sixteen naming stars: every fixed, movable, swift and gentle star
  naming: { fixed: 1, movable: 1, swift: 1, soft: 1 },
  // swift stars are the ones "for trade"; fixed for what should last; gentle accepted; movable fair
  business: { swift: 1, fixed: 1, soft: 1, movable: 0.5 },
};

/** The periods kept free of each occasion. */
export type PeriodId = "adhika" | "dhanus" | "guru" | "shukra" | "pitri";
export const PERIODS: Record<OccasionId, readonly PeriodId[]> = {
  wedding: ["adhika", "dhanus", "guru", "shukra", "pitri"],
  house: ["adhika", "dhanus", "guru", "shukra", "pitri"],
  vehicle: ["adhika", "pitri"],
  // a naming ceremony follows the birth, so the long periods are not applied to it
  naming: [],
  business: ["adhika", "pitri"],
  journey: [],
};
/** Customs only some regions keep: noted on the day, never an exclusion. */
export type RegionalId = "chaturmasa" | "mina";
export const REGIONAL: Record<OccasionId, readonly RegionalId[]> = {
  wedding: ["chaturmasa", "mina"],
  house: ["chaturmasa", "mina"],
  vehicle: [],
  naming: [],
  business: [],
  journey: [],
};

// ─── the sky of a day, with what an occasion needs to know ──────────────────

export interface OccasionSky extends DaySky {
  /** The Sun's sidereal sign at noon, 0 = Meṣa. */
  sunSign: SignIdx;
  /** The amānta lunar month, 0 = Caitra … 11 = Phālguna; −1 when it could not be read. */
  masa: number;
  /** A leap lunar month. */
  adhika: boolean;
  /** Moon − Sun angle at noon (0 new, 180 full), for a true picture of the Moon. */
  elongation: number;
  /** Jupiter within 11° of the Sun at noon. */
  guruAsta: boolean;
  /** Venus rising or setting within 8° of time (32 minutes) of the Sun at the place: see `venusHidden`. */
  shukraAsta: boolean;
  /** An eclipse that can be seen from the place on this civil day (penumbral ones are not counted). */
  eclipse: "solar" | "lunar" | null;
  /**
   * The stretches from this day's sunrise to the next, in each of which the star, the lunar day, the
   * Moon's sign and the flaws of the moment stay the same. Absent on a hand-made sky: the day is then
   * read at noon only.
   */
  parts?: DayPart[];
}

/** One stretch of a day (sunrise to the next sunrise) with nothing changing in it. */
export interface DayPart {
  fromMs: number;
  toMs: number;
  /** 0..26. */
  star: number;
  /** 1..30. */
  tithi: number;
  tithiName: string;
  moonSign: SignIdx;
  /** Vyatīpāta or Vaidhṛti in force, else null. */
  badYoga: string | null;
  /** Viṣṭi karaṇa (Bhadrā) in force. */
  vishti: boolean;
}

const HOUR = 3_600_000;
const BAD_YOGA: readonly number[] = [17, 27];

/** The stretches of [fromMs, toMs] over which star, lunar day, Moon sign, bad yoga and Viṣṭi do not change. */
export function dayParts(fromMs: number, toMs: number, preset: EnginePreset): DayPart[] {
  if (!(toMs > fromMs)) return [];
  type Read = Omit<DayPart, "fromMs" | "toMs"> & { key: string };
  const read = (ms: number): Read => {
    const a = angasAt(ms, preset.ayanamsa);
    const moonSign = (Math.floor(norm360(a.moonSid) / 30) % 12) as SignIdx;
    const badYoga = BAD_YOGA.includes(a.yoga.index) ? a.yoga.name : null;
    const vishti = isVishti(a.karana.index);
    return {
      star: a.nakshatra.index,
      tithi: a.tithi.index,
      tithiName: a.tithi.name,
      moonSign,
      badYoga,
      vishti,
      key: `${a.nakshatra.index}|${a.tithi.index}|${moonSign}|${badYoga ?? ""}|${vishti ? 1 : 0}`,
    };
  };
  const out: DayPart[] = [];
  const push = (r: Read, from: number, to: number) => {
    const { key: _key, ...rest } = r;
    out.push({ fromMs: from, toMs: to, ...rest });
  };
  // Nothing here lasts under several hours (a karaṇa, the shortest, is about ten), so reading
  // every three hours misses no change; each change is then closed in on to under a minute. Two changes
  // inside one step are walked one after the other.
  let cur = read(fromMs);
  let start = fromMs;
  for (let t = fromMs; t < toMs; ) {
    const next = Math.min(t + 3 * HOUR, toMs);
    let r = read(next);
    let lo = t;
    while (r.key !== cur.key) {
      let a = lo;
      let b = next;
      let rb = r;
      while (b - a > 45_000) {
        const mid = (a + b) / 2;
        const rm = read(mid);
        if (rm.key === cur.key) a = mid;
        else {
          b = mid;
          rb = rm;
        }
      }
      push(cur, start, b);
      cur = rb;
      start = b;
      lo = b;
      r = read(next);
    }
    t = next;
  }
  push(cur, start, toMs);
  return out;
}

/** Venus is taken as hidden while it rises or sets within this many degrees of time of the Sun (4 minutes each). */
export const VENUS_HIDDEN_DEG = 8;

/**
 * Whether Venus is lost in the Sun's light at a place (Śukra asta). The siddhāntas define this by
 * kālāṁśa, degrees of time: how long before the Sun Venus rises as a morning star, or how long after
 * it Venus sets as an evening star. Under 8° (32 minutes) it is taken as hidden. Read this way, and
 * not as a plain distance along the zodiac, the days agree with the printed almanacs to within about
 * a week at both ends (three periods compared, 2025 to 2027; see the verification log).
 */
export function venusHidden(ms: number, place: { lat: number; lon: number }): boolean {
  const t = astroTime(ms);
  const obs = observerOf(place);
  const sun = A.Equator(A.Body.Sun, t, obs, true, true);
  const ven = A.Equator(A.Body.Venus, t, obs, true, true);
  const sunLon = A.Ecliptic(A.GeoVector(A.Body.Sun, t, true)).elon;
  const venLon = A.Ecliptic(A.GeoVector(A.Body.Venus, t, true)).elon;
  const ahead = signedDelta(sunLon, venLon); // > 0: east of the Sun, an evening star
  if (Math.abs(ahead) > 30) return false;
  const rad = Math.PI / 180;
  // half the arc a body spends above the horizon, in degrees of hour angle
  const semi = (dec: number) => Math.acos(Math.max(-1, Math.min(1, -Math.tan(place.lat * rad) * Math.tan(dec * rad)))) / rad;
  const gap =
    ahead >= 0
      ? signedDelta(sun.ra * 15 + semi(sun.dec), ven.ra * 15 + semi(ven.dec)) // sets this long after the Sun
      : signedDelta(ven.ra * 15 - semi(ven.dec), sun.ra * 15 - semi(sun.dec)); // rises this long before the Sun
  return gap < VENUS_HIDDEN_DEG;
}

/** The ancestors' fortnight: the dark half of amānta Bhādrapada. */
export const inPitriPaksha = (s: OccasionSky): boolean => s.masa === 5 && !s.adhika && s.tithi.index > 15;
/** Cāturmāsa: from the bright 11th of Āṣāḍha to the bright 11th of Kārttika. */
export const inChaturmasa = (s: OccasionSky): boolean =>
  (s.masa === 3 && !s.adhika && s.tithi.index >= 11) ||
  s.masa === 4 ||
  s.masa === 5 ||
  s.masa === 6 ||
  (s.masa === 7 && s.tithi.index < 11);

/**
 * The skies of `days` civil days from the day that contains `fromMs`, each with the Sun's sign, the
 * lunar month, the visibility of Jupiter and Venus, and any eclipse seen from the place.
 */
export function occasionSkies(
  fromMs: number,
  days: number,
  place: { lat: number; lon: number },
  zone: string,
  preset: EnginePreset,
): OccasionSky[] {
  const skies = daySkies(fromMs, days, place, zone, preset);
  const first = skies[0];
  const last = skies[skies.length - 1];
  if (!first || !last) return [];
  const months = lunarMonthsBetween(first.startMs, last.startMs + DAY, preset.ayanamsa);
  let eclipses: Array<{ ms: number; kind: "solar" | "lunar" }> = [];
  try {
    eclipses = skyEvents(first.startMs, Math.ceil((last.startMs - first.startMs) / DAY) + 1, place, preset)
      .filter((e) => (e.kind === "solar-eclipse" || e.kind === "lunar-eclipse") && e.visibleHere === true && e.eclipse !== "penumbral")
      .map((e) => ({ ms: e.ms, kind: e.kind === "solar-eclipse" ? "solar" : "lunar" }));
  } catch {
    eclipses = [];
  }
  return skies.map((sky, i) => {
    const endMs = skies[i + 1]?.startMs ?? sky.startMs + DAY;
    const t = transitsAt(sky.noonMs, preset);
    const month = months.find((m) => sky.noonMs >= m.startMs && sky.noonMs < m.endMs);
    const ecl = eclipses.find((e) => e.ms >= sky.startMs && e.ms < endMs);
    return {
      ...sky,
      sunSign: t.SU.sign,
      masa: month ? month.masa : -1,
      adhika: month ? month.adhika : false,
      elongation: norm360(t.MO.lonSidereal - t.SU.lonSidereal),
      guruAsta: isCombust("JU", t.JU.lonSidereal, t.SU.lonSidereal, t.JU.retrograde),
      shukraAsta: venusHidden(sky.noonMs, place),
      eclipse: ecl ? ecl.kind : null,
      parts: dayParts(sky.sunriseMs, sky.nextSunriseMs, preset),
    };
  });
}

// ─── the people ─────────────────────────────────────────────────────────────

export interface OccasionPerson {
  id: string;
  name: string;
  /** Birth star, 0..26. */
  nakshatra: number;
  /** Birth Moon sign, 0..11. */
  sign: SignIdx;
}
export const occasionPersonOf = (id: string, name: string, patri: Patri): OccasionPerson => ({
  id,
  name,
  nakshatra: patri.grahas.MO.nakshatra,
  sign: patri.grahas.MO.sign,
});

export interface PersonStand {
  id: string;
  name: string;
  /** 1..9. */
  tara: number;
  taraName: string;
  /** 1..12, the day's Moon counted from the birth Moon sign. */
  candraHouse: number;
  /** favoured: both counts are kind · fair: nothing against · aside: one of the counts is set aside. */
  stand: "favoured" | "fair" | "aside";
  /** "Star kind, Moon supportive". */
  text: string;
  /** "Sampat tārā · Moon 3rd from birth sign". */
  term: string;
}

const CANDRA_GOOD: readonly number[] = [1, 3, 6, 7, 10, 11];

// ─── the verdict on a day ───────────────────────────────────────────────────

/** Why a day is not offered: a rule of the occasion excludes it. */
export type ExclusionId = "star" | "tithi" | "weekday" | "yoga" | "vishti" | "eclipse" | PeriodId;

/** In plain words, for "Why some dates are missing". */
export const EXCLUSION_LABEL: Record<ExclusionId, { text: string; term: string }> = {
  star: { text: "The Moon's star is not one accepted for the occasion", term: "Nakṣatra" },
  tithi: { text: 'An "empty" lunar day or the new Moon', term: "Riktā tithi, Amāvasyā" },
  weekday: { text: "A weekday set aside for the occasion", term: "Vāra" },
  yoga: { text: "A meeting of Sun and Moon avoided for beginnings", term: "Vyatīpāta, Vaidhṛti" },
  vishti: { text: "The middle of the day falls in an avoided half lunar day", term: "Viṣṭi karaṇa (Bhadrā)" },
  eclipse: { text: "An eclipse can be seen from here", term: "Grahaṇa" },
  adhika: { text: "A leap lunar month", term: "Adhika māsa" },
  dhanus: { text: "The Sun is in Sagittarius", term: "Dhanur-māsa (Kharmāsa)" },
  guru: { text: "Jupiter is lost in the Sun's light", term: "Guru asta" },
  shukra: { text: "Venus is lost in the Sun's light", term: "Śukra asta" },
  pitri: { text: "The fortnight kept for the ancestors", term: "Pitṛ-pakṣa" },
};
export const EXCLUSION_ORDER: readonly ExclusionId[] = [
  "star",
  "tithi",
  "weekday",
  "guru",
  "shukra",
  "dhanus",
  "adhika",
  "pitri",
  "eclipse",
  "yoga",
  "vishti",
];

export interface OccasionReason {
  factor: ExclusionId | RegionalId | "person" | "tara" | "candra";
  /** Plain English, one sentence. */
  text: string;
  /** The Sanskrit term behind it, for the small second line. */
  term: string;
  /** exclude: a rule of the occasion excludes the day · person: set aside for one person · regional: a custom some regions keep. */
  kind?: "exclude" | "person" | "regional";
}

export interface OccasionDay {
  startMs: number;
  noonMs: number;
  occasion: OccasionId;
  /** 0 … 1. */
  score: number;
  tone: PickTone;
  for: OccasionReason[];
  against: OccasionReason[];
  /** The rules of the occasion that exclude the day; empty for a day that can be offered. */
  excluded: ExclusionId[];
  /** True when the day is set aside for at least one of the people (it then never reads "Strong"). */
  personAside: boolean;
  /** True when a regional custom is noted on the day. */
  regional: boolean;
  /** How the day stands for each person involved, in the order given. */
  people: PersonStand[];
  /** The best stretch of daylight inside the day, when there is one (and, where `hold` is given, inside it). */
  window: PickWindow | null;
  /**
   * For a wedding or a housewarming: the stretch, between this day's sunrise and the next, in which
   * the star and lunar day the verdict rests on hold together. Null where the day is read at noon.
   */
  hold: { startMs: number; endMs: number } | null;
  /** The sky the verdict rests on: for a day with a `hold`, the star, lunar day and Moon sign of that stretch. */
  sky: OccasionSky;
}

/** The occasions read from sunrise to the next sunrise, because they are often held in the evening, at night or before dawn. */
export const WHOLE_DAY: readonly OccasionId[] = ["wedding", "house"];
/** The shortest stretch a whole-day occasion is offered for. */
export const MIN_HOLD_MS = 2 * HOUR;

/** Share of each factor in the score, as in the day picker. Without people the first three are re-weighed to one. */
const WEIGHT = { star: 0.3, tithi: 0.22, weekday: 0.18, tara: 0.15, candra: 0.15 } as const;
const FLAW = { yoga: 0.12, vishtiNoon: 0.12, vishtiPart: 0.05, period: 0.15, eclipse: 0.15, regional: 0.06 } as const;
/** An excluded day reads "Mixed" at best; a day set aside for one of the people, under a middling star, on a lunar day or weekday that counts against it, or inside a regional custom, reads "Good" at best. */
export const EXCLUDED_CAP = 0.49;
export const PERSON_CAP = 0.64;

const WEEKDAY_ENGLISH = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const CLASS_WORD: Record<StarClass, string> = {
  fixed: "a steady star",
  movable: "a moving star",
  swift: "a light, quick star",
  soft: "a gentle star",
  mixed: "a mixed star",
  fierce: "a fierce star",
  sharp: "a sharp star",
};
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ord = (n: number): string => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};
/** "Asha", "Asha and Ravi", "Asha, Ravi and Meera". */
export const nameList = (names: readonly string[]): string =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** How the day's star suits the occasion: a value −1 … 1, or null when the star is excluded for it. */
export function starFit(occasion: OccasionId, star: number, cls: StarClass): number | null {
  if (occasion === "wedding") return WEDDING_STARS.includes(star) ? 1 : null;
  if (occasion === "house") {
    if (HOUSE_STARS.includes(star)) return 1;
    return cls === "swift" || cls === "movable" ? 0 : null;
  }
  if (occasion === "journey") {
    if (JOURNEY_STARS.includes(star)) return 1;
    if (JOURNEY_AVOID.includes(star)) return null;
    return cls === "fierce" || cls === "sharp" ? -0.5 : 0;
  }
  const v = CLASS_FIT[occasion]?.[cls];
  return v === undefined ? null : v;
}

/** How the lunar day suits the occasion: a value −1 … 1, or null when it is excluded (Riktā, the new Moon). */
export function tithiFit(occasion: OccasionId, tithiIndex: number): number | null {
  if (tithiIndex === 30) return null;
  const n = ((((tithiIndex - 1) % 15) + 15) % 15) + 1;
  if (RIKTA.includes(n)) return null;
  const dark = tithiIndex > 15;
  if (TITHI_FAVOURED[occasion].includes(n)) {
    // common convention: for a wedding the dark half is taken to its tenth day; later days are middling
    return occasion === "wedding" && dark && n > 10 ? 0 : 1;
  }
  if (TITHI_WEAK[occasion].includes(n)) return -0.5;
  // the full Moon is commonly accepted for the settled occasions
  if (n === 15 && occasion !== "naming") return 0.5;
  return 0;
}

/**
 * Weigh one day for one occasion and the people it concerns (none = for anyone). A wedding or a
 * housewarming is read over the whole day and night: of the stretches of at least two hours in which
 * nothing excludes the day, the best is taken (the longer of two equals), and the verdict, the
 * people's counts and `hold` all refer to it. Every other occasion, and a day with no such stretch,
 * is read at noon.
 */
export function weighOccasion(sky: OccasionSky, occasionId: OccasionId, people: readonly OccasionPerson[]): OccasionDay {
  const noon = weighAt(sky, occasionId, people);
  if (!sky.parts?.length || !WHOLE_DAY.includes(occasionId)) return noon;
  let best: OccasionDay | null = null;
  let bestLen = 0;
  for (const p of sky.parts) {
    const len = p.toMs - p.fromMs;
    if (len < MIN_HOLD_MS) continue;
    const at: OccasionSky = {
      ...sky,
      star: { index: p.star, name: NAKSHATRA_NAMES[p.star] ?? "", cls: starClassOf(p.star) },
      tithi: { index: p.tithi, name: p.tithiName, group: tithiGroupOf(p.tithi), newMoon: p.tithi === 30 },
      moonSign: p.moonSign,
      badYoga: p.badYoga,
      vishti: p.vishti ? "noon" : null,
    };
    const d = weighAt(at, occasionId, people);
    if (d.excluded.length) continue;
    const step = rankStep(d.score) - (best ? rankStep(best.score) : -1);
    if (step > 0 || (step === 0 && len > bestLen)) {
      const w = d.window && d.window.startMs >= p.fromMs && d.window.endMs <= p.toMs ? d.window : null;
      best = { ...d, window: w, hold: { startMs: p.fromMs, endMs: p.toMs } };
      bestLen = len;
    }
  }
  return best ?? noon;
}

/** One reading of a day: the star, lunar day and Moon sign as `sky` gives them. */
function weighAt(sky: OccasionSky, occasionId: OccasionId, people: readonly OccasionPerson[]): OccasionDay {
  const occ = occasionOf(occasionId);
  type Item = { reason: OccasionReason; side: "for" | "against"; weight: number };
  const items: Item[] = [];
  const add = (side: "for" | "against", weight: number, reason: OccasionReason) => items.push({ side, weight, reason });
  const excluded: ExclusionId[] = [];
  let num = 0;
  let den = 0;
  const part = (w: number, v: number) => {
    num += w * v;
    den += w;
  };

  // 1. the star
  const sf = starFit(occasionId, sky.star.index, sky.star.cls);
  const starName = NAKSHATRA_NAMES[sky.star.index] ?? sky.star.name;
  const starTerm = `${starName} nakṣatra · ${STAR_CLASS_NAME[sky.star.cls]}`;
  part(WEIGHT.star, sf ?? -1);
  if (sf === null) {
    excluded.push("star");
    add("against", WEIGHT.star, {
      factor: "star",
      text: `The Moon is in ${starName}, ${CLASS_WORD[sky.star.cls]}, which is not among the stars tradition accepts for ${occ.phrase}.`,
      term: starTerm,
      kind: "exclude",
    });
  } else if (sf > 0) {
    add("for", WEIGHT.star * sf, {
      factor: "star",
      text:
        occasionId === "wedding"
          ? `The Moon is in ${starName}, one of the eleven stars tradition accepts for a wedding.`
          : `The Moon is in ${starName}, ${CLASS_WORD[sky.star.cls]}, which tradition ${sf >= 1 ? "favours" : "accepts"} for ${occ.phrase}.`,
      term: starTerm,
    });
  } else if (sf < 0) {
    add("against", WEIGHT.star * -sf, {
      factor: "star",
      text: `The Moon is in ${starName}, ${CLASS_WORD[sky.star.cls]}, which tradition does not choose for ${occ.phrase}.`,
      term: starTerm,
    });
  }

  // 2. the lunar day
  const tf = tithiFit(occasionId, sky.tithi.index);
  part(WEIGHT.tithi, tf ?? -1);
  if (tf === null) {
    excluded.push("tithi");
    add("against", WEIGHT.tithi, {
      factor: "tithi",
      text: sky.tithi.newMoon
        ? "It is the new Moon, which tradition sets aside for glad beginnings."
        : 'The lunar day is one of the "empty" days, which tradition sets aside for glad beginnings.',
      term: sky.tithi.newMoon ? "Amāvasyā" : `Riktā tithi · ${sky.tithi.name}`,
      kind: "exclude",
    });
  } else if (tf > 0) {
    add("for", WEIGHT.tithi * tf, {
      factor: "tithi",
      text: `The lunar day is one tradition ${tf >= 1 ? "favours" : "accepts"} for ${occ.phrase}.`,
      term: sky.tithi.name,
    });
  } else if (tf < 0) {
    add("against", WEIGHT.tithi * -tf, {
      factor: "tithi",
      text: `The lunar day is not one of those usually chosen for ${occ.phrase}.`,
      term: sky.tithi.name,
    });
  }

  // 3. the weekday
  const wf = WEEKDAY_FIT[occasionId][sky.weekday] ?? null;
  const wd = WEEKDAY_ENGLISH[sky.weekday];
  part(WEIGHT.weekday, wf ?? -1);
  if (wf === null) {
    excluded.push("weekday");
    add("against", WEIGHT.weekday, {
      factor: "weekday",
      text: `${wd} is a weekday tradition sets aside for ${occ.phrase}.`,
      term: VARA_NAMES[sky.weekday],
      kind: "exclude",
    });
  } else if (wf > 0) {
    add("for", WEIGHT.weekday * wf, {
      factor: "weekday",
      text: `${wd} is a weekday tradition ${wf >= 1 ? "favours" : "accepts"} for ${occ.phrase}.`,
      term: VARA_NAMES[sky.weekday],
    });
  } else if (wf < 0) {
    add("against", WEIGHT.weekday * -wf, {
      factor: "weekday",
      text:
        occasionId === "wedding"
          ? `${wd} is a weekday the manuals do not choose for a wedding, though printed lists keep it.`
          : `${wd} is a weekday tradition does not choose for ${occ.phrase}.`,
      term: VARA_NAMES[sky.weekday],
    });
  }

  // 4. the people: Tārā-bala and Candra-bala, each counted from their own birth
  const stands: PersonStand[] = [];
  let taraSum = 0;
  let candraSum = 0;
  for (const p of people) {
    const tb = taraBala(p.nakshatra, sky.star.index);
    const cb = chandraBala(p.sign, sky.moonSign);
    const taraAside = TARA_SET_ASIDE.includes(tb.tara);
    const candraAside = CANDRA_SET_ASIDE.includes(cb.house);
    const candraGood = CANDRA_GOOD.includes(cb.house);
    taraSum += taraAside ? -1 : tb.tara === 1 ? 0 : 1;
    candraSum += candraAside ? -1 : candraGood ? 1 : 0;
    const taraName = TARA_NAMES[tb.tara - 1] ?? tb.name;
    stands.push({
      id: p.id,
      name: p.name,
      tara: tb.tara,
      taraName,
      candraHouse: cb.house,
      stand: taraAside || candraAside ? "aside" : tb.tara !== 1 && candraGood ? "favoured" : "fair",
      text: `${taraAside ? "Star set aside" : tb.tara === 1 ? "Own birth star" : "Star kind"}, ${
        candraAside ? "Moon set aside" : candraGood ? "Moon supportive" : "Moon neutral"
      }`,
      term: `${taraName} tārā · Moon ${ord(cb.house)} from birth sign`,
    });
    if (taraAside)
      add("against", WEIGHT.tara, {
        factor: "tara",
        text: `For ${p.name}, the day's star is one of the three tradition sets aside, counted from the birth star.`,
        term: `${taraName} tārā (${ord(tb.tara)})`,
        kind: "person",
      });
    if (candraAside)
      add("against", WEIGHT.candra, {
        factor: "candra",
        text: `For ${p.name}, the Moon is in the ${ord(cb.house)} sign from the birth Moon sign, which tradition sets aside.`,
        term: `Candra-bala · ${ord(cb.house)}`,
        kind: "person",
      });
  }
  if (people.length) {
    part(WEIGHT.tara, taraSum / people.length);
    part(WEIGHT.candra, candraSum / people.length);
    const kind = stands.filter((s) => s.stand === "favoured").map((s) => s.name);
    if (kind.length)
      add("for", (WEIGHT.tara + WEIGHT.candra) * (kind.length / people.length), {
        factor: "person",
        text:
          kind.length === people.length && people.length > 1
            ? `The day's star and the Moon's sign are kind to ${nameList(kind)} alike.`
            : `The day's star and the Moon's sign are kind to ${nameList(kind)}.`,
        term: "Tārā-bala, Candra-bala",
      });
  }
  const personAside = stands.some((s) => s.stand === "aside");

  // 5. the flaws of the day
  let score = (num / den + 1) / 2;
  if (sky.badYoga) {
    score -= FLAW.yoga;
    excluded.push("yoga");
    add("against", FLAW.yoga * 2, {
      factor: "yoga",
      text: "The Sun and Moon stand in a combination tradition avoids for beginnings.",
      term: `${sky.badYoga} yoga`,
      kind: "exclude",
    });
  }
  if (sky.vishti === "noon") {
    score -= FLAW.vishtiNoon;
    excluded.push("vishti");
    add("against", FLAW.vishtiNoon * 2, {
      factor: "vishti",
      text: "The middle of the day falls in a half lunar day tradition avoids for beginnings.",
      term: "Viṣṭi karaṇa (Bhadrā)",
      kind: "exclude",
    });
  } else if (sky.vishti === "part") {
    score -= FLAW.vishtiPart;
    add("against", FLAW.vishtiPart * 2, {
      factor: "vishti",
      text: "Part of the daylight falls in a half lunar day tradition avoids for beginnings.",
      term: "Viṣṭi karaṇa (Bhadrā)",
    });
  }
  if (sky.eclipse) {
    score -= FLAW.eclipse;
    excluded.push("eclipse");
    add("against", 1, {
      factor: "eclipse",
      text: `An eclipse of the ${sky.eclipse === "solar" ? "Sun" : "Moon"} can be seen from here on this day, and tradition keeps such a day free of ceremonies.`,
      term: sky.eclipse === "solar" ? "Sūrya-grahaṇa" : "Candra-grahaṇa",
      kind: "exclude",
    });
  }

  // 6. the periods kept free of the occasion
  const period: Record<PeriodId, { on: boolean; text: string; term: string }> = {
    adhika: {
      on: sky.adhika,
      text: "This is a leap lunar month, which tradition keeps free of new ceremonies and undertakings.",
      term: "Adhika māsa (Puruṣottama māsa)",
    },
    dhanus: {
      on: sky.sunSign === 8,
      text: "The Sun is in Sagittarius, a month tradition keeps free of weddings and housewarmings.",
      term: "Dhanur-māsa (Kharmāsa)",
    },
    guru: {
      on: sky.guruAsta,
      text: "Jupiter is too close to the Sun to be seen; tradition waits for it to reappear.",
      term: "Guru asta (within about 11° of the Sun)",
    },
    shukra: {
      on: sky.shukraAsta,
      text: "Venus is too close to the Sun to be seen; tradition waits for it to reappear.",
      term: "Śukra asta (rising or setting within about half an hour of the Sun)",
    },
    pitri: {
      on: inPitriPaksha(sky),
      text: "This is the fortnight families keep for remembering their ancestors, not for glad beginnings.",
      term: "Pitṛ-pakṣa (Mahālaya)",
    },
  };
  for (const id of PERIODS[occasionId]) {
    const p = period[id];
    if (!p.on) continue;
    score -= FLAW.period;
    excluded.push(id);
    add("against", 0.9, { factor: id, text: p.text, term: p.term, kind: "exclude" });
  }
  let regional = false;
  for (const id of REGIONAL[occasionId]) {
    const on = id === "chaturmasa" ? inChaturmasa(sky) : sky.sunSign === 11;
    if (!on) continue;
    regional = true;
    score -= FLAW.regional;
    add(
      "against",
      0.05,
      id === "chaturmasa"
        ? {
            factor: id,
            text: "Regional: this falls in the four months many northern and western families keep free of weddings and housewarmings. Many southern almanacs do not.",
            term: "Cāturmāsa (Hariśayana)",
            kind: "regional",
          }
        : {
            factor: id,
            text: "Regional: the Sun is in Pisces, a month northern almanacs keep free of weddings and housewarmings.",
            term: "Mīna-māsa (Kharmāsa)",
            kind: "regional",
          },
    );
  }

  score = clamp01(score);
  if (excluded.length) score = Math.min(score, EXCLUDED_CAP);
  // Strong needs a star the occasion favours, nothing counted against the lunar day or the weekday,
  // and a day every region's almanac keeps open
  else if (personAside || regional || (sf ?? 0) <= 0 || (tf ?? 0) < 0 || (wf ?? 0) < 0) score = Math.min(score, PERSON_CAP);
  const side = (s: "for" | "against") =>
    items
      .filter((i) => i.side === s)
      .sort((a, b) => b.weight - a.weight)
      .map((i) => i.reason);

  return {
    startMs: sky.startMs,
    noonMs: sky.noonMs,
    occasion: occasionId,
    score,
    tone: pickTone(score),
    for: side("for"),
    against: side("against"),
    excluded,
    personAside,
    regional,
    people: stands,
    window: bestWindow(sky, occ.activity),
    hold: null,
    sky,
  };
}

/** Every day of the range, in date order, weighed for the occasion and the people. */
export const weighOccasions = (skies: readonly OccasionSky[], occasion: OccasionId, people: readonly OccasionPerson[]): OccasionDay[] =>
  skies.map((s) => weighOccasion(s, occasion, people));

const rankStep = (score: number) => Math.round(score * 20);
const isWeekend = (d: OccasionDay) => d.sky.weekday === 0 || d.sky.weekday === 6;

/**
 * The dates worth offering: no day a rule excludes; the Strong ones first, soonest first; then the
 * rest by how good they are (within a twentieth counts as equal), the sooner first among equals.
 */
export function bestDates(days: readonly OccasionDay[], opts: { weekendsOnly?: boolean } = {}): OccasionDay[] {
  const open = days.filter((d) => d.excluded.length === 0 && (!opts.weekendsOnly || isWeekend(d)));
  const strong = open.filter((d) => d.tone === "bright").sort((a, b) => a.startMs - b.startMs);
  const rest = open.filter((d) => d.tone !== "bright").sort((a, b) => rankStep(b.score) - rankStep(a.score) || a.startMs - b.startMs);
  return [...strong, ...rest];
}

export interface Missing {
  /** Days read. */
  total: number;
  /** Days at least one rule of the occasion excludes. */
  excluded: number;
  /** Days no rule excludes, but which are set aside for one of the people. */
  personAside: number;
  /** Days outside Saturday and Sunday, when only weekends are wanted (else 0). */
  weekdays: number;
  /** Per rule, the number of days it excludes (a day can fall under several), largest first. */
  by: Array<{ id: ExclusionId; count: number }>;
}

/** Why some dates are missing: how many days each rule takes out of the range. */
export function missingDates(days: readonly OccasionDay[], opts: { weekendsOnly?: boolean } = {}): Missing {
  const counts = new Map<ExclusionId, number>();
  for (const d of days) for (const id of d.excluded) counts.set(id, (counts.get(id) ?? 0) + 1);
  return {
    total: days.length,
    excluded: days.filter((d) => d.excluded.length > 0).length,
    personAside: days.filter((d) => d.excluded.length === 0 && d.personAside).length,
    weekdays: opts.weekendsOnly ? days.filter((d) => !isWeekend(d)).length : 0,
    by: EXCLUSION_ORDER.map((id) => ({ id, count: counts.get(id) ?? 0 }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count),
  };
}

// ─── the rules, as the screen states them ───────────────────────────────────

export interface RuleLine {
  /** Bold lead: "The Moon's star." */
  head: string;
  text: string;
  /** Sanskrit second line. */
  term: string;
  /** classical: from the muhūrta manuals · convention: common in printed almanacs · custom: family custom · regional: kept in some regions only. */
  kind: "classical" | "convention" | "custom" | "regional";
}

const starNames = (list: readonly number[]) => list.map((n) => NAKSHATRA_NAMES[n] ?? "").join(", ");
const DAYS_GENTLE = "Monday, Wednesday, Thursday and Friday are favoured";
const TITHI_COMMON = "The 4th, 9th and 14th and the new Moon are set aside.";

const PERIOD_RULE: Record<PeriodId, RuleLine> = {
  adhika: {
    head: "A leap lunar month.",
    text: "The extra month that comes about every third year is kept free of new ceremonies and undertakings.",
    term: "Adhika māsa",
    kind: "classical",
  },
  dhanus: {
    head: "The Sun in Sagittarius.",
    text: "About mid-December to mid-January is kept free of weddings and housewarmings almost everywhere.",
    term: "Dhanur-māsa, Kharmāsa",
    kind: "convention",
  },
  guru: {
    head: "Jupiter out of sight.",
    text: "While Jupiter is within about 11° of the Sun and cannot be seen, tradition waits. Almanacs reckon the exact days from visibility and may differ by a day or two.",
    term: "Guru asta",
    kind: "classical",
  },
  shukra: {
    head: "Venus out of sight.",
    text: "While Venus rises or sets within about half an hour of the Sun where you are and cannot be seen, tradition waits. Almanacs reckon the exact days from visibility in their own ways and may differ by up to a week at either end.",
    term: "Śukra asta",
    kind: "classical",
  },
  pitri: {
    head: "The ancestors' fortnight.",
    text: "The dark half of Bhādrapada is kept for remembering ancestors, and families begin nothing glad in it.",
    term: "Pitṛ-pakṣa",
    kind: "custom",
  },
};
const REGIONAL_RULE: Record<RegionalId, RuleLine> = {
  chaturmasa: {
    head: "The four months.",
    text: "From the bright 11th of Āṣāḍha to the bright 11th of Kārttika many northern and western families hold no weddings or housewarmings; many southern almanacs do. Such days are marked, not removed, and are never called Strong.",
    term: "Cāturmāsa (Hariśayana)",
    kind: "regional",
  },
  mina: {
    head: "The Sun in Pisces.",
    text: "About mid-March to mid-April is kept free in northern almanacs. Such days are marked, not removed, and are never called Strong.",
    term: "Mīna-māsa (Kharmāsa)",
    kind: "regional",
  },
};
const COMMON_RULES: readonly RuleLine[] = [
  {
    head: "Flaws of the day.",
    text: "Two meetings of Sun and Moon, and the avoided half lunar day when it covers midday, take a day out. So does an eclipse that can be seen from where you are (a faint penumbral one is not counted).",
    term: "Vyatīpāta, Vaidhṛti, Viṣṭi (Bhadrā), Grahaṇa",
    kind: "classical",
  },
  {
    head: "Each person.",
    text: "The day's star is counted from each person's birth star, and the day's Moon sign from their birth Moon sign. The 3rd, 5th and 7th stars and the 4th, 8th and 12th signs are set aside; a day set aside for anyone involved is never called Strong.",
    term: "Tārā-bala, Candra-bala",
    kind: "classical",
  },
];

const WHOLE_DAY_RULE: RuleLine = {
  head: "The whole day and night.",
  text: "These ceremonies are often held in the evening, at night or before dawn, so the day is read from its sunrise to the next, as printed lists read it. A date is offered when an accepted star and lunar day hold together, clear of the flaws below, for two hours or more; each date says when. The stretch may run past midnight into the next calendar date.",
  term: "Sūryodaya to sūryodaya",
  kind: "convention",
};

const OWN_RULES: Record<OccasionId, readonly RuleLine[]> = {
  wedding: [
    {
      head: "The Moon's star.",
      text: `Eleven stars are accepted: ${starNames(WEDDING_STARS)}. A day under any other star is left out. Some regional almanacs add a few more.`,
      term: "Vivāha nakṣatra",
      kind: "classical",
    },
    {
      head: "The lunar day.",
      text: `The 2nd, 3rd, 5th, 7th, 10th, 11th, 12th and 13th are favoured. ${TITHI_COMMON} Some printed lists keep the 4th, 9th and 14th; here they follow the manuals and are left out. By common convention the dark half counts in full only to its 10th day.`,
      term: "Tithi",
      kind: "classical",
    },
    {
      head: "The weekday.",
      text: `${DAYS_GENTLE}; Saturday and Sunday are accepted as middling. Tuesday counts against the day: the manuals do not choose it, printed lists keep it, so it is shown but never as Strong.`,
      term: "Vāra",
      kind: "classical",
    },
    WHOLE_DAY_RULE,
  ],
  house: [
    {
      head: "The Moon's star.",
      text: `The steady and the gentle stars are favoured: ${starNames(HOUSE_STARS)}. The quick and the moving stars count as middling (some almanacs accept them); the fierce, sharp and mixed stars are left out.`,
      term: "Dhruva and Mṛdu nakṣatra",
      kind: "classical",
    },
    {
      head: "The lunar day.",
      text: `The 2nd, 3rd, 5th, 7th, 10th, 11th, 12th and 13th are favoured; the full Moon is accepted. ${TITHI_COMMON}`,
      term: "Tithi",
      kind: "classical",
    },
    {
      head: "The weekday.",
      text: `${DAYS_GENTLE}; Saturday is middling; Sunday and Tuesday are left out.`,
      term: "Vāra",
      kind: "classical",
    },
    WHOLE_DAY_RULE,
  ],
  vehicle: [
    {
      head: "The Moon's star.",
      text: "The moving stars (Punarvasu, Svātī, Śravaṇa, Dhaniṣṭhā, Śatabhiṣā) and the quick ones (Aśvinī, Puṣya, Hasta) are favoured; the gentle stars are accepted; the steady ones are middling; the fierce, sharp and mixed stars are left out.",
      term: "Cara and Kṣipra nakṣatra",
      kind: "classical",
    },
    {
      head: "The lunar day.",
      text: `The 2nd, 3rd, 5th, 7th, 10th, 11th, 12th and 13th are favoured; the full Moon is accepted. ${TITHI_COMMON}`,
      term: "Tithi",
      kind: "convention",
    },
    {
      head: "The weekday.",
      text: `${DAYS_GENTLE}; Sunday is middling; Tuesday and Saturday count against the day.`,
      term: "Vāra",
      kind: "convention",
    },
  ],
  naming: [
    {
      head: "The customary day.",
      text: "By custom a child is named on the 10th, 11th or 12th day after birth, and many families keep that day whatever the almanac says. Where the ceremony is held later, a date is chosen as below.",
      term: "Nāmakaraṇa · Gṛhya-sūtras, Manu-smṛti 2.30",
      kind: "custom",
    },
    {
      head: "The Moon's star.",
      text: "Sixteen stars are accepted: every steady, moving, quick and gentle star. The fierce, sharp and mixed stars are left out.",
      term: "Dhruva, Cara, Kṣipra and Mṛdu nakṣatra",
      kind: "classical",
    },
    {
      head: "The lunar day.",
      text: `The 1st, 2nd, 3rd, 5th, 7th, 10th, 11th, 12th and 13th are favoured. ${TITHI_COMMON}`,
      term: "Tithi",
      kind: "classical",
    },
    {
      head: "The weekday.",
      text: `${DAYS_GENTLE}; Sunday is middling; Tuesday and Saturday count against the day.`,
      term: "Vāra",
      kind: "classical",
    },
  ],
  business: [
    {
      head: "The Moon's star.",
      text: "The quick stars (Aśvinī, Puṣya, Hasta), the steady ones (Rohiṇī and the three Uttaras) and the gentle ones (Mṛgaśīrṣa, Citrā, Anurādhā, Revatī) are favoured; the moving stars are accepted; the fierce, sharp and mixed stars are left out.",
      term: "Kṣipra, Dhruva and Mṛdu nakṣatra",
      kind: "classical",
    },
    {
      head: "The lunar day.",
      text: `The 2nd, 3rd, 5th, 7th, 10th, 11th, 12th and 13th are favoured; the full Moon is accepted. ${TITHI_COMMON}`,
      term: "Tithi",
      kind: "convention",
    },
    {
      head: "The weekday.",
      text: `${DAYS_GENTLE}; Sunday is middling; Tuesday and Saturday count against the day.`,
      term: "Vāra",
      kind: "convention",
    },
  ],
  journey: [
    {
      head: "The Moon's star.",
      text: `Nine stars are put first for setting out: ${starNames(JOURNEY_STARS)}. Left out: ${starNames(JOURNEY_AVOID)}. The other fierce and sharp stars count against the day; the rest are middling.`,
      term: "Yātrā nakṣatra",
      kind: "classical",
    },
    {
      head: "The lunar day.",
      text: `The 2nd, 3rd, 5th, 7th, 10th, 11th and 13th are favoured; the 6th, 8th, 12th and the full Moon count against the day. ${TITHI_COMMON}`,
      term: "Tithi",
      kind: "classical",
    },
    {
      head: "The weekday.",
      text: `${DAYS_GENTLE}; Sunday is middling; Tuesday and Saturday count against the day.`,
      term: "Vāra",
      kind: "convention",
    },
    {
      head: "The direction, which is not weighed here.",
      text: "Tradition also avoids setting out east on Monday and Saturday, north on Tuesday and Wednesday, south on Thursday, and west on Friday and Sunday. Vyomaphala does not ask where you are going, so check this yourself.",
      term: "Dik-śūla",
      kind: "classical",
    },
  ],
};

/** Every rule applied for the occasion, exactly as it is applied, for the fold on the screen. */
export function occasionRules(id: OccasionId): RuleLine[] {
  return [...OWN_RULES[id], ...PERIODS[id].map((p) => PERIOD_RULE[p]), ...COMMON_RULES, ...REGIONAL[id].map((r) => REGIONAL_RULE[r])];
}
