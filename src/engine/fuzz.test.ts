// Property-style fuzzing of the engines this folder owns: thousands of seeded random births across
// 1900-2100, every latitude a person is born at (and a few nobody is), every longitude, odd clock
// offsets, clock-change gaps and folds, exact midnight and noon, 29 February, unknown birth times.
// Nothing may throw anything but an EngineError, and no output may carry NaN, Infinity, undefined
// or an index out of its range. The seed is fixed, so a failure names an input that fails again.
import tzlookup from "@photostructure/tz-lookup";
import { describe, expect, it } from "vitest";
import { ashtakavarga } from "./ashtakavarga";
import { milan, moonOf } from "./ashtakoota";
import { bondReading } from "./bond";
import { boundaryNote } from "./boundary";
import { monthCalendar } from "./calendar";
import { currentDasha, DASHA_TOTAL_YEARS, pratyantars } from "./dasha";
import { EngineError } from "./errors";
import { skyEvents } from "./events";
import { festivalsOfYear, nextFestival } from "./festivals";
import { forecast, type Period } from "./forecast";
import { currentDashaSummary, gocharReport, sadeSati } from "./gochar";
import { bhavaChalit, bhavaOf } from "./lagna";
import { manglikStatus } from "./manglik";
import { MS_PER_DAY, mulberry32 } from "./math";
import { choghadiya, horas } from "./muhurta";
import { nameSounds } from "./namesounds";
import { computePanchang } from "./panchang";
import { addVarga, computePatri } from "./patri";
import { dayGuide, personalReading } from "./personal";
import { poruthams } from "./porutham";
import { birthNumbers, chineseZodiac, nameNumber, personalYear, tropicalSunSign } from "./profile";
import { hinduDay, observerOf } from "./sunrise";
import { type BirthInput, checkLocalTime, daysInMonth, resolveBirthMoment } from "./time";
import type { DashaNode, EnginePreset, Panchang, Patri, Profile } from "./types";
import { VARGAS } from "./vargas";

// ─── the generator ──────────────────────────────────────────────────────────

const int = (r: () => number, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)] as T;

const PRESETS: readonly EnginePreset[] = (["se-true", "se-mean", "drik-mean"] as const).flatMap((ayanamsa) =>
  (["true", "mean"] as const).flatMap((node) =>
    ([365.25, 360] as const).flatMap((dashaYearDays) =>
      (["upper-limb-refracted", "disc-centre"] as const).flatMap((sunrise) =>
        (["whole-sign", "bhava-chalit"] as const).map((houseSystem) => ({ ayanamsa, node, dashaYearDays, sunrise, houseSystem })),
      ),
    ),
  ),
);

/** Places with a clock history worth meeting: half-hour and 45-minute zones, war time, date-line islands, the poles. */
const PLACES: ReadonlyArray<readonly [string, number, number]> = [
  ["Bengaluru", 12.9716, 77.5946],
  ["Mumbai", 19.076, 72.8777],
  ["Kolkata", 22.5726, 88.3639],
  ["Kathmandu", 27.7172, 85.324],
  ["Colombo", 6.9271, 79.8612],
  ["New York", 40.7128, -74.006],
  ["St John's", 47.5615, -52.7126],
  ["Chatham Islands", -43.95, -176.55],
  ["Apia", -13.8333, -171.75],
  ["Kiritimati", 1.87, -157.36],
  ["Lord Howe", -31.55, 159.08],
  ["Eucla", -31.68, 128.88],
  ["Reykjavik", 64.1466, -21.9426],
  ["Tromso", 69.6492, 18.9553],
  ["Longyearbyen", 78.2232, 15.6267],
  ["Murmansk", 68.9585, 33.0827],
  ["Utqiagvik", 71.2906, -156.7886],
  ["McMurdo", -77.85, 166.67],
  ["South Pole", -90, 0],
  ["North Pole", 90, 0],
  ["Alert", 82.5, -62.35],
  ["Null Island", 0, 0],
  ["Date line", 0, 180],
  ["Date line west", 0, -180],
  ["Ushuaia", -54.8019, -68.303],
  ["Quito", -0.1807, -78.4678],
];

interface Case {
  label: string;
  input: BirthInput;
  preset: EnginePreset;
  timeUnknown: boolean;
}

function randomCase(r: () => number, i: number): Case {
  const style = i % 10;
  let lat: number;
  let lon: number;
  let name = "somewhere";
  if (style < 6) {
    lat = -66 + r() * 132;
    lon = -180 + r() * 360;
  } else if (style < 9) {
    [name, lat, lon] = pick(r, PLACES);
  } else {
    lat = pick(r, [-90, -89.9, -80, -70, 67, 70, 78, 85, 89.99, 90]);
    lon = -180 + r() * 360;
  }
  const y = int(r, 1900, 2100);
  let mo = int(r, 1, 12);
  let d = int(r, 1, daysInMonth(y, mo));
  let h = int(r, 0, 23);
  let mi = int(r, 0, 59);
  const edge = int(r, 0, 9);
  if (edge === 0) [h, mi] = [0, 0];
  if (edge === 1) [h, mi] = [12, 0];
  if (edge === 2) [h, mi] = [23, 59];
  if (edge === 3 && daysInMonth(y, 2) === 29) [mo, d] = [2, 29];
  if (edge === 4)
    [mo, d] = pick(r, [
      [1, 1],
      [12, 31],
      [3, 21],
      [6, 21],
      [9, 23],
      [12, 21],
    ] as const);
  const timeUnknown = int(r, 0, 5) === 0;
  if (timeUnknown) [h, mi] = [12, 0];
  const input: BirthInput = {
    localY: y,
    localMo: mo,
    localD: d,
    localH: h,
    localMi: mi,
    place: { name, country: "", lat, lon, source: "manual" },
  };
  // One in eight is written with a clock offset set by hand, some of them odd (Bombay Time, +05:53:20).
  if (int(r, 0, 7) === 0) input.offsetOverrideMin = pick(r, [291, 353.3333, 330, 345, -210, 765, -720, 840, 0, 20.5, -1080, 1080]);
  return { label: `#${i} ${JSON.stringify(input)}`, input, preset: pick(r, PRESETS), timeUnknown };
}

const profileOf = (c: Case, id: string): Profile | EngineError => {
  try {
    const birth = resolveBirthMoment(c.input);
    return { id, name: `Person ${id}`, birth, handedness: "right", timeUnknown: c.timeUnknown, createdAt: 0, updatedAt: 0 };
  } catch (e) {
    if (e instanceof EngineError) return e;
    throw new Error(`resolveBirthMoment threw a ${(e as Error)?.name}: ${(e as Error)?.message} for ${c.label}`);
  }
};

// ─── the checks ─────────────────────────────────────────────────────────────

/** Every number finite, nothing undefined, no "NaN" or "undefined" leaking into a sentence. */
function sound(v: unknown, path: string, bad: string[], depth = 0): void {
  if (bad.length > 5 || depth > 12) return;
  if (v === undefined) bad.push(`${path} is undefined`);
  else if (typeof v === "number") {
    if (!Number.isFinite(v)) bad.push(`${path} is ${v}`);
  } else if (typeof v === "string") {
    if (/\b(NaN|undefined|Infinity|null)\b|\[object/.test(v)) bad.push(`${path} reads "${v.slice(0, 120)}"`);
  } else if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) sound(v[i], `${path}[${i}]`, bad, depth + 1);
  } else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) sound(x, `${path}.${k}`, bad, depth + 1);
}

function expectSound(v: unknown, what: string, label: string): void {
  const bad: string[] = [];
  sound(v, what, bad);
  if (bad.length) throw new Error(`${bad.join("; ")}\n  input ${label}`);
}

const within = (x: number, lo: number, hi: number): boolean => Number.isInteger(x) && x >= lo && x <= hi;

function must(ok: boolean, what: string, label: string): void {
  if (!ok) throw new Error(`${what}\n  input ${label}`);
}

function checkTree(nodes: readonly DashaNode[], startMs: number, endMs: number, what: string, label: string): void {
  must(nodes.length === 9, `${what}: ${nodes.length} periods`, label);
  must(nodes[0]?.startMs === startMs && nodes[8]?.endMs === endMs, `${what}: does not span its parent`, label);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i] as DashaNode;
    must(n.endMs > n.startMs, `${what}[${i}] is empty or backwards`, label);
    if (i) must(n.startMs === (nodes[i - 1] as DashaNode).endMs, `${what}[${i}] leaves a gap`, label);
  }
  must(new Set(nodes.map((n) => n.lord)).size === 9, `${what}: a lord repeats`, label);
}

function checkPanchang(p: Panchang, atMs: number, label: string): void {
  expectSound({ ...p, moonriseMs: p.moonriseMs ?? 0, moonsetMs: p.moonsetMs ?? 0, abhijit: p.abhijit ?? 0 }, "panchang", label);
  must(p.sunriseMs < p.sunsetMs && p.sunsetMs < p.nextSunriseMs, "sunrise, sunset and the next sunrise are out of order", label);
  must(p.sunriseMs <= atMs && atMs < p.nextSunriseMs, "the instant is outside its own Hindu day", label);
  must(p.nextSunriseMs - p.sunriseMs < 2 * MS_PER_DAY, "a Hindu day longer than two days", label);
  must(within(p.tithi.index, 1, 30), `tithi ${p.tithi.index}`, label);
  must(within(p.nakshatra.index, 0, 26) && within(p.nakshatra.pada, 1, 4), `nakshatra ${p.nakshatra.index}/${p.nakshatra.pada}`, label);
  must(within(p.yoga.index, 1, 27), `yoga ${p.yoga.index}`, label);
  must(within(p.karana.index, 1, 60), `karana ${p.karana.index}`, label);
  must(within(p.vara.index, 0, 6), `vara ${p.vara.index}`, label);
  for (const [k, end, maxH] of [
    ["tithi", p.tithi.endMs, 28],
    ["karana", p.karana.endMs, 14],
    ["nakshatra", p.nakshatra.endMs, 28],
    ["yoga", p.yoga.endMs, 28],
  ] as const) {
    must(end >= atMs && end - atMs <= maxH * 3_600_000, `${k} ends ${((end - atMs) / 3_600_000).toFixed(2)} h from the instant`, label);
  }
  must(p.karana.endMs <= p.tithi.endMs + 1000, "the karana outlasts its tithi", label);
  for (const [a, b] of [p.rahuKaal, p.yamaganda, p.gulika, ...(p.abhijit ? [p.abhijit] : [])]) {
    must(a < b && a >= p.sunriseMs - 1 && b <= p.sunsetMs + 1, "a day division falls outside the daylight", label);
  }
  must(p.moonIllumination >= 0 && p.moonIllumination <= 1, `moon illumination ${p.moonIllumination}`, label);
  must(
    !!p.tithi.name && !!p.nakshatra.name && !!p.yoga.name && !!p.karana.name && !!p.masaAmanta && !!p.ritu,
    "an anga has no name",
    label,
  );
}

function checkPatri(p: Patri, profile: Profile, preset: EnginePreset, label: string): void {
  expectSound({ ...p, birthPanchang: null }, "patri", label);
  for (const g of Object.values(p.grahas)) {
    must(within(g.sign, 0, 11), `${g.id} sign ${g.sign}`, label);
    must(within(g.nakshatra, 0, 26) && within(g.pada, 1, 4), `${g.id} star ${g.nakshatra}/${g.pada}`, label);
    must(within(g.house, 1, 12), `${g.id} house ${g.house}`, label);
    must(g.degInSign >= 0 && g.degInSign < 30, `${g.id} degInSign ${g.degInSign}`, label);
    must(g.lonSidereal >= 0 && g.lonSidereal < 360 && g.lonTropical >= 0 && g.lonTropical < 360, `${g.id} longitude out of range`, label);
    must(g.sign === Math.floor(g.lonSidereal / 30), `${g.id} sign disagrees with its longitude`, label);
  }
  const L = p.lagna;
  must(within(L.sign, 0, 11) && within(L.nakshatra, 0, 26) && within(L.pada, 1, 4), "lagna index out of range", label);
  must(L.lonSidereal >= 0 && L.lonSidereal < 360 && L.degInSign >= 0 && L.degInSign < 30, "lagna longitude out of range", label);
  must(within(p.mc.sign, 0, 11), `mc sign ${p.mc.sign}`, label);

  const year = preset.dashaYearDays * MS_PER_DAY;
  const first = p.dasha[0] as DashaNode;
  const last = p.dasha[8] as DashaNode;
  checkTree(p.dasha, first.startMs, last.endMs, "mahadasha", label);
  must(Math.abs(last.endMs - first.startMs - DASHA_TOTAL_YEARS * year) < 2, "the nine mahadashas do not sum to 120 years", label);
  must(first.startMs <= profile.birth.utcMs && profile.birth.utcMs < first.endMs, "birth is outside the first mahadasha", label);
  for (const md of p.dasha) {
    checkTree(md.children ?? [], md.startMs, md.endMs, `antardasha of ${md.lord}`, label);
    const ad = (md.children ?? [])[4] as DashaNode;
    checkTree(pratyantars(md, ad, preset.dashaYearDays), ad.startMs, ad.endMs, "pratyantardasha", label);
  }
  checkPanchang(p.birthPanchang, profile.birth.utcMs, label);

  let all = p;
  for (const v of VARGAS) all = addVarga(all, v);
  for (const v of VARGAS) {
    const chart = all.vargas[v];
    must(!!chart && within(chart.ascendantSign, 0, 11), `D${v} ascendant`, label);
    for (const s of Object.values(chart?.placements ?? {})) must(within(s, 0, 11), `D${v} placement ${s}`, label);
  }
  for (const y of p.yogas) must(!!y.name && !!y.reading && y.because.length > 0, `yoga ${y.id} is empty`, label);
}

// ─── the runs ───────────────────────────────────────────────────────────────

/** FUZZ_N=n casts more (or fewer) births; FUZZ_SEED=n walks a different set of them. */
const N = Number(process.env.FUZZ_N ?? 2000);
const SEED = Number(process.env.FUZZ_SEED ?? 0) * 7919;

describe("fuzz: resolving the clock", () => {
  it("a wall-clock time either resolves to one instant or is refused with an EngineError", () => {
    const r = mulberry32(0xc10c + SEED);
    let resolved = 0;
    for (let i = 0; i < N * 2; i++) {
      const c = randomCase(r, i);
      const p = profileOf(c, "x");
      if (p instanceof EngineError) {
        must(["TIME_INVALID", "TIME_AMBIGUOUS"].includes(p.code), `refused with ${p.code}: ${p.detail}`, c.label);
        continue;
      }
      resolved++;
      const b = p.birth;
      expectSound(b, "birth", c.label);
      must(Math.abs(b.offsetMin) <= 18 * 60, `offset ${b.offsetMin}`, c.label);
      const wall = Date.UTC(b.localY, b.localMo - 1, b.localD, b.localH, b.localMi);
      must(Math.abs(wall - b.offsetMin * 60_000 - b.utcMs) < 1000, "the instant is not the wall clock minus the offset", c.label);
      must(Math.abs(b.jdUt - (b.utcMs / MS_PER_DAY + 2440587.5)) < 1e-9, "jdUt disagrees with utcMs", c.label);
    }
    expect(resolved).toBeGreaterThan(N);
  });

  it("clock-change gaps and folds, war time and odd zones", () => {
    const at = (y: number, mo: number, d: number, h: number, mi: number, lat: number, lon: number, zoneOverride?: string): BirthInput => ({
      localY: y,
      localMo: mo,
      localD: d,
      localH: h,
      localMi: mi,
      place: { name: "", country: "", lat, lon, source: "manual" },
      ...(zoneOverride ? { zoneOverride } : {}),
    });
    const code = (i: BirthInput): string => {
      try {
        return String(resolveBirthMoment(i).offsetMin);
      } catch (e) {
        if (e instanceof EngineError) return e.code;
        throw e;
      }
    };
    // New York: 02:30 on a spring-forward day never happened, 01:30 on a fall-back day happened twice.
    expect(code(at(2021, 3, 14, 2, 30, 40.7128, -74.006))).toBe("TIME_INVALID");
    expect(code(at(2021, 11, 7, 1, 30, 40.7128, -74.006))).toBe("TIME_AMBIGUOUS");
    expect(code(at(2021, 3, 14, 3, 0, 40.7128, -74.006))).toBe("-240");
    expect(code({ ...at(2021, 11, 7, 1, 30, 40.7128, -74.006), offsetOverrideMin: -300 })).toBe("-300");
    // India kept war time (+06:30) from September 1942 to October 1945.
    expect(code(at(1943, 6, 1, 12, 0, 12.9716, 77.5946, "Asia/Kolkata"))).toBe("390");
    expect(code(at(1950, 6, 1, 12, 0, 12.9716, 77.5946, "Asia/Kolkata"))).toBe("330");
    // Nepal: +05:30 until 1986, +05:45 since.
    expect(code(at(1980, 1, 1, 12, 0, 27.7172, 85.324))).toBe("330");
    expect(code(at(2000, 1, 1, 12, 0, 27.7172, 85.324))).toBe("345");
    // Samoa skipped 30 December 2011 altogether.
    expect(code(at(2011, 12, 30, 12, 0, -13.8333, -171.75))).toBe("TIME_INVALID");
    expect(code(at(2023, 2, 29, 12, 0, 0, 0))).toBe("TIME_INVALID");
    expect(code(at(2024, 2, 29, 12, 0, 0, 0))).toBe("0");
    expect(code(at(1599, 1, 1, 12, 0, 0, 0))).toBe("EPHEMERIS_RANGE");
    expect(code(at(2000, 1, 1, 12, 0, 91, 0))).toBe("PLACE_MISSING");
    expect(code(at(2000, 1, 1, 12, 0, Number.NaN, 0))).toBe("PLACE_MISSING");
    expect(code(at(2000, 1, 1, 12, 0, 0, 0, "Mars/Olympus"))).toBe("TIME_INVALID");
    expect(code({ ...at(2000, 1, 1, 12, 0, 0, 0), offsetOverrideMin: Number.NaN })).toBe("TIME_INVALID");
    // Every minute of a spring-forward night is classified, never thrown as something else.
    for (let m = 0; m < 240; m++) {
      const s = checkLocalTime(2021, 3, 14, Math.floor(m / 60), m % 60, "America/New_York");
      expect(["ok", "nonexistent"]).toContain(s);
    }
  });
});

describe("fuzz: the cast", () => {
  it(`${N} random births cast to a sound chart`, () => {
    const r = mulberry32(0x5eed + SEED);
    let cast = 0;
    for (let i = 0; i < N; i++) {
      const c = randomCase(r, i);
      const profile = profileOf(c, `p${i}`);
      if (profile instanceof EngineError) continue;
      let patri: Patri;
      try {
        patri = computePatri(profile, c.preset, 0);
      } catch (e) {
        throw new Error(
          `computePatri threw ${(e as Error)?.name}: ${(e as Error)?.message}\n  input ${c.label}\n  preset ${JSON.stringify(c.preset)}`,
        );
      }
      checkPatri(patri, profile, c.preset, c.label);
      cast++;
    }
    expect(cast).toBeGreaterThan(N * 0.9);
  }, 600_000);
});

describe("fuzz: the almanac", () => {
  it("the day's almanac anywhere on Earth, any day", () => {
    const r = mulberry32(0xa1a + SEED);
    for (let i = 0; i < N; i++) {
      const c = randomCase(r, i);
      const { lat, lon } = c.input.place;
      const ms = Date.UTC(c.input.localY, c.input.localMo - 1, c.input.localD, c.input.localH, c.input.localMi);
      const label = `${c.label} at ${new Date(ms).toISOString()} preset ${JSON.stringify(c.preset)}`;
      let p: Panchang;
      try {
        p = computePanchang(ms, { lat, lon }, c.preset);
      } catch (e) {
        throw new Error(`computePanchang threw ${(e as Error)?.message}\n  input ${label}`);
      }
      checkPanchang(p, ms, label);
      const day = hinduDay(observerOf({ lat, lon }), ms, c.preset.sunrise);
      must(day.sunriseMs === p.sunriseMs, "hinduDay and the panchang disagree", label);
      if (Math.abs(lat) < 60) must(!p.polar, "a polar day below 60 degrees", label);
      const ch = choghadiya(p.sunriseMs, p.sunsetMs, p.nextSunriseMs, p.vara.index);
      const ho = horas(p.sunriseMs, p.sunsetMs, p.nextSunriseMs, p.vara.index);
      expectSound({ ch, ho }, "muhurta", label);
      must(
        ch.day.length === 8 && ch.night.length === 8 && ho.day.length === 12 && ho.night.length === 12,
        "wrong count of day parts",
        label,
      );
      const parts = [...ch.day, ...ch.night];
      must(
        Math.abs((parts[0]?.startMs ?? 0) - p.sunriseMs) < 2 && Math.abs((parts[15]?.endMs ?? 0) - p.nextSunriseMs) < 2,
        "choghadiya do not fill the day",
        label,
      );
      for (let k = 1; k < parts.length; k++)
        must(Math.abs((parts[k]?.startMs ?? 0) - (parts[k - 1]?.endMs ?? 1)) < 2, "choghadiya leave a gap", label);
    }
  }, 600_000);

  it("the month leaf and the festival year, in the polar circles too", () => {
    const r = mulberry32(0xca1 + SEED);
    for (let i = 0; i < 60; i++) {
      const c = randomCase(r, i * 10 + (i % 3 === 0 ? 9 : 6));
      const { lat, lon } = c.input.place;
      let zone = "UTC";
      try {
        zone = tzlookup(lat, lon);
      } catch {
        // no zone at this point: UTC
      }
      const label = `${c.input.localY}-${c.input.localMo} at ${lat}, ${lon} (${zone}) preset ${JSON.stringify(c.preset)}`;
      let cal: ReturnType<typeof monthCalendar>;
      try {
        cal = monthCalendar(c.input.localY, c.input.localMo, { lat, lon, zone }, c.preset);
      } catch (e) {
        throw new Error(`monthCalendar threw ${(e as Error)?.message}\n  input ${label}`);
      }
      expectSound(cal, "calendar", label);
      must(cal.days.length === daysInMonth(c.input.localY, c.input.localMo), `${cal.days.length} days in the month`, label);
      must(within(cal.leadingBlanks, 0, 6), `leading blanks ${cal.leadingBlanks}`, label);
      cal.days.forEach((d, k) => {
        must(d.day === k + 1 && within(d.weekday, 0, 6), `day ${d.day} weekday ${d.weekday}`, label);
        must(d.weekday === (cal.leadingBlanks + k) % 7, `day ${d.day} is on the wrong weekday`, label);
        must(within(d.tithi.index, 1, 30) && within(d.nakshatra, 0, 26), `day ${d.day} tithi ${d.tithi.index} star ${d.nakshatra}`, label);
        if (k) must(d.sunriseMs > (cal.days[k - 1]?.sunriseMs ?? 0), `day ${d.day} sunrise is not after the day before`, label);
      });
      if (i < 24) {
        let fs: ReturnType<typeof festivalsOfYear>;
        try {
          fs = festivalsOfYear(c.input.localY, { lat, lon }, zone, c.preset);
        } catch (e) {
          throw new Error(`festivalsOfYear threw ${(e as Error)?.message}\n  input ${label}`);
        }
        expectSound(fs, "festivals", label);
        must(fs.length > 20, `only ${fs.length} festivals in the year`, label);
      }
    }
  }, 600_000);
});

describe("fuzz: the readings drawn from a chart", () => {
  it("every reading of a random chart at a random day is sound", () => {
    const r = mulberry32(0xfade + SEED);
    const made: Array<{ profile: Profile; patri: Patri; c: Case }> = [];
    for (let i = 0; made.length < 48; i++) {
      const c = randomCase(r, i);
      const profile = profileOf(c, `q${i}`);
      if (profile instanceof EngineError) continue;
      made.push({ profile, patri: computePatri(profile, c.preset, 0), c });
    }
    made.forEach(({ profile, patri, c }, i) => {
      const { lat, lon } = profile.birth.place;
      const zone = profile.birth.zone;
      const nowMs = Date.UTC(int(r, 1930, 2090), int(r, 0, 11), int(r, 1, 28), int(r, 0, 23), int(r, 0, 59));
      const label = `${c.label} now ${new Date(nowMs).toISOString()} zone ${zone} preset ${JSON.stringify(c.preset)}`;
      const run = <T>(what: string, f: () => T): T => {
        let out: T;
        try {
          out = f();
        } catch (e) {
          throw new Error(`${what} threw ${(e as Error)?.name}: ${(e as Error)?.message}\n  input ${label}`);
        }
        expectSound(out, what, label);
        return out;
      };

      const av = run("ashtakavarga", () => ashtakavarga(patri));
      must(av.byHouse.length === 12 && av.byHouse.reduce((a, b) => a + b, 0) === 337, "the sarvashtakavarga does not total 337", label);
      run("manglik", () => manglikStatus(patri));
      const table = run("bhavaChalit", () => bhavaChalit(patri.lagna.lonSidereal, patri.mc.lonSidereal));
      for (const g of Object.values(patri.grahas)) must(within(bhavaOf(g.lonSidereal, table), 1, 12), `${g.id} bhava`, label);
      for (const g of Object.values(patri.grahas))
        run("boundaryNote", () => boundaryNote(g.lonTropical, patri.jdTt, c.preset.ayanamsa) ?? 0);
      run("nameSounds", () => nameSounds(patri.grahas.MO.nakshatra, patri.grahas.MO.pada));
      const b = profile.birth;
      run("numbers", () => [
        birthNumbers(b.localY, b.localMo, b.localD),
        nameNumber(profile.name),
        personalYear(b.localMo, b.localD, new Date(nowMs).getUTCFullYear()),
        chineseZodiac(b.utcMs),
        tropicalSunSign(b.utcMs),
      ]);

      const other = made[(i + 7) % made.length] as (typeof made)[number];
      const m = run("milan", () => milan(profile, other.profile, patri, other.patri, { school: i % 2 ? "pyjhora" : "north-common" }));
      must(m.kootas.length === 8 && m.total >= 0 && m.total <= 36, `milan total ${m.total}`, label);
      must(Math.abs(m.kootas.reduce((a, k) => a + k.score, 0) - m.total) < 1e-9, "milan total is not the sum of its kootas", label);
      for (const k of m.kootas) must(k.score >= 0 && k.score <= k.max, `koota ${k.id} scores ${k.score} of ${k.max}`, label);
      run("poruthams", () => poruthams(moonOf(patri), moonOf(other.patri)));
      run("bond", () => bondReading(m, profile.name, other.profile.name));

      const g = run("gochar", () => gocharReport(patri, nowMs, c.preset));
      void g;
      const cd = run("currentDasha", () => currentDasha(patri.dasha, nowMs));
      if (nowMs >= b.utcMs) {
        must(
          !!cd && cd.md.startMs <= nowMs && nowMs < cd.md.endMs && cd.ad.startMs <= nowMs && nowMs < cd.ad.endMs,
          "no running dasha after birth",
          label,
        );
        must(
          !!cd && cd.pd.startMs <= nowMs && nowMs < cd.pd.endMs && cd.ad.startMs >= cd.md.startMs && cd.pd.endMs <= cd.ad.endMs + 1,
          "the running periods do not nest",
          label,
        );
      }
      run("dashaSummary", () => currentDashaSummary(patri, nowMs) ?? 0);
      const reading = run("personalReading", () => personalReading(patri, nowMs, c.preset));
      run("dayGuide", () => dayGuide(patri, nowMs, { lat, lon }, c.preset, reading.areas));
      for (const period of ["day", "week", "month", "quarter", "year"] as Period[]) {
        if ((period === "quarter" || period === "year") && i % 6) continue;
        const f = run(`forecast ${period}`, () => forecast(patri, period, nowMs, zone, c.preset, { lat, lon }));
        must(f.score >= -1 && f.score <= 1, `forecast ${period} score ${f.score}`, label);
      }
      if (i % 4 === 0) {
        const ss = run("sadeSati", () => sadeSati(patri, b.utcMs, b.utcMs + 90 * 365.25 * MS_PER_DAY, c.preset));
        for (let k = 1; k < ss.saturnSigns.length; k++) {
          must(ss.saturnSigns[k]?.startMs === ss.saturnSigns[k - 1]?.endMs, "Saturn's sign intervals leave a gap", label);
        }
        for (const s of ss.spells) must(s.endMs > s.startMs, "a Saturn spell is empty", label);
        const ev = run("skyEvents", () => skyEvents(nowMs, 120, { lat, lon }, c.preset));
        for (let k = 1; k < ev.length; k++) must((ev[k]?.ms ?? 0) >= (ev[k - 1]?.ms ?? 0), "sky events out of order", label);
        run("nextFestival", () => nextFestival(nowMs, { lat, lon }, zone, c.preset) ?? 0);
      }
    });
  }, 600_000);
});
