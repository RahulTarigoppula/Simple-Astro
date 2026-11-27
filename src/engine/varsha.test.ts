// The yearly chart: the Sun's return (the property itself, the spacing of the years, the birth
// instant), the Munthā, the chart of the year, what is deliberately not worked out, and the words.
import { describe, expect, it } from "vitest";
import { SIGN_LORD } from "../data/tables/names";
import { BANNED_WORDS } from "../test/banned-words";
import { AYANAMSA_PRESETS } from "./ayanamsa";
import { wholeSignHouse } from "./lagna";
import { signedDelta } from "./math";
import { computePatri, REFERENCE_PROFILE } from "./patri";
import { DEFAULT_PRESET } from "./types";
import {
  birthMsOf,
  guessVarshaYear,
  MAX_VARSHA_YEAR,
  MUNTHA_BEST,
  MUNTHA_CARE,
  MUNTHA_GOOD,
  munthaGroup,
  munthaSign,
  SIDEREAL_YEAR_DAYS,
  settleVarshaYear,
  solarReturn,
  sunSiderealAt,
  tajikaSees,
  varshaChart,
} from "./varsha";

const DAY = 86_400_000;
const P = DEFAULT_PRESET;
const patri = computePatri(REFERENCE_PROFILE, P, 0);
const BIRTH = REFERENCE_PROFILE.birth.utcMs;
const BLR = { name: "Bengaluru", lat: 12.9716, lon: 77.5946 };
const chart = (year: number, over: Partial<Parameters<typeof varshaChart>[0]> = {}) =>
  varshaChart({ patri, year, place: BLR, preset: P, ...over });

describe("solarReturn", () => {
  it("finds the birth instant itself for year 0", () => {
    expect(birthMsOf(patri)).toBe(BIRTH);
    for (const ayanamsa of AYANAMSA_PRESETS) {
      expect(Math.abs(solarReturn(patri, 0, { ...P, ayanamsa }) - BIRTH)).toBeLessThanOrEqual(1);
    }
  });

  it("puts the Sun back on its birth longitude, to well within a second of time, under every preset", () => {
    for (const ayanamsa of AYANAMSA_PRESETS) {
      const natal = sunSiderealAt(BIRTH, ayanamsa);
      for (const year of [1, 2, 17, 32, 33, 60, 90, MAX_VARSHA_YEAR]) {
        const ms = solarReturn(patri, year, { ...P, ayanamsa });
        const off = (at: number) => signedDelta(natal, sunSiderealAt(at, ayanamsa));
        // under a thousandth of an arcsecond; the Sun covers 0.04″ in a second of time
        expect(Math.abs(off(ms)) * 3600).toBeLessThan(0.001);
        expect(off(ms - 1000)).toBeLessThan(0);
        expect(off(ms + 1000)).toBeGreaterThan(0);
      }
    }
  });

  it("uses the chart's own Sun: the natal longitude is the one the birth chart shows", () => {
    expect(sunSiderealAt(BIRTH, P.ayanamsa)).toBeCloseTo(patri.grahas.SU.lonSidereal, 9);
  });

  it("spaces the years about one sidereal year apart, always forwards", () => {
    let prev = solarReturn(patri, 0, P);
    for (let year = 1; year <= 100; year++) {
      const ms = solarReturn(patri, year, P);
      const days = (ms - prev) / DAY;
      expect(days).toBeGreaterThan(SIDEREAL_YEAR_DAYS - 0.02);
      expect(days).toBeLessThan(SIDEREAL_YEAR_DAYS + 0.02);
      prev = ms;
    }
    expect((prev - BIRTH) / DAY / 100).toBeCloseTo(365.2564, 3);
  });

  it("is deterministic and refuses a year outside a life", () => {
    expect(solarReturn(patri, 32, P)).toBe(solarReturn(patri, 32, P));
    expect(() => solarReturn(patri, -1, P)).toThrow();
    expect(() => solarReturn(patri, 1.5, P)).toThrow();
    expect(() => solarReturn(patri, MAX_VARSHA_YEAR + 2, P)).toThrow();
    expect(() => chart(MAX_VARSHA_YEAR + 1)).toThrow();
  });

  it("finds the running year from a guess and one worked-out year", () => {
    const v = chart(32);
    expect(guessVarshaYear(BIRTH, v.startMs + DAY)).toBe(32);
    expect(settleVarshaYear(v, v.startMs)).toBe(32);
    expect(settleVarshaYear(v, v.startMs - 1)).toBe(31);
    expect(settleVarshaYear(v, v.endMs)).toBe(33);
    expect(settleVarshaYear(chart(0), BIRTH - DAY)).toBe(0);
    expect(guessVarshaYear(BIRTH, BIRTH - DAY)).toBe(0);
  });
});

describe("the Munthā", () => {
  it("moves on one sign from the birth rising sign with every completed year", () => {
    expect(munthaSign(11, 0)).toBe(11);
    expect(munthaSign(11, 1)).toBe(0);
    expect(munthaSign(11, 32)).toBe(7);
    expect(munthaSign(3, 12)).toBe(3);
    expect(munthaSign(3, 120)).toBe(3);
  });

  it("groups the twelve houses the way Tājika convention does, each house once", () => {
    expect([...MUNTHA_BEST, ...MUNTHA_GOOD, ...MUNTHA_CARE].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect([9, 10, 11].map(munthaGroup)).toEqual(["best", "best", "best"]);
    expect([1, 2, 3, 5].map(munthaGroup)).toEqual(["good", "good", "good", "good"]);
    expect([4, 6, 7, 8, 12].map(munthaGroup)).toEqual(["care", "care", "care", "care", "care"]);
  });

  it("looks on a sign from every house but the 2nd, 6th, 8th and 12th", () => {
    expect([1, 3, 4, 5, 7, 9, 10, 11].every(tajikaSees)).toBe(true);
    expect([2, 6, 8, 12].some(tajikaSees)).toBe(false);
  });
});

describe("varshaChart", () => {
  it("casts the reference chart's year from age 32 (14 March 2026, Bengaluru)", () => {
    const v = chart(32);
    expect(new Date(v.startMs).toISOString().slice(0, 16)).toBe("2026-03-14T06:59");
    expect(v.endMs).toBe(solarReturn(patri, 33, P));
    expect(v.residualArcsec).toBeLessThan(0.001);
    expect(v.byDay).toBe(true);
    expect(v.lagna?.sign).toBe(2);
    expect(v.natalLagnaSign).toBe(patri.lagna.sign);
    expect(v.muntha).toEqual({ sign: 7, house: 6, group: "care", lord: "MA", lordHouse: 9 });
    expect(v.lagnaLord).toMatchObject({ id: "ME", house: 9 });
    expect(v.lagnaNatalHouse).toBe(4);
    expect(v.angles).toEqual(["JU", "VE", "SA"]);
  });

  it("keeps the Sun of the year's chart on the Sun of the birth chart, and counts houses from the year's rising sign", () => {
    for (const year of [1, 20, 32, 33, 70]) {
      const v = chart(year);
      const sun = v.grahas.find((g) => g.id === "SU");
      expect(sun?.sign).toBe(patri.grahas.SU.sign);
      expect(sun?.degInSign).toBeCloseTo(patri.grahas.SU.degInSign, 6);
      for (const g of v.grahas) expect(g.house).toBe(wholeSignHouse(g.sign, v.lagna?.sign ?? 0));
      expect(v.muntha?.sign).toBe(munthaSign(patri.lagna.sign, year));
      expect(v.muntha?.lord).toBe(SIGN_LORD[v.muntha?.sign ?? 0]);
      expect(v.angles.every((id) => [1, 4, 7, 10].includes(v.grahas.find((g) => g.id === id)?.house ?? 0))).toBe(true);
    }
  });

  it("gives the birth chart back for year 0", () => {
    const v = chart(0);
    expect(v.lagna?.sign).toBe(patri.lagna.sign);
    expect(v.muntha?.house).toBe(1);
    expect(v.lagnaNatalHouse).toBe(1);
    for (const g of v.grahas) expect(g.sign).toBe(patri.grahas[g.id].sign);
  });

  it("names four office-holders, leaves the tri-rāśi lord unnamed, and never names a lord of the year", () => {
    const v = chart(32);
    expect(v.officers.map((o) => o.role)).toEqual(["muntha", "year-lagna", "birth-lagna", "day-night", "tri-rashi"]);
    expect(v.officers.map((o) => o.graha)).toEqual(["MA", "ME", "JU", "SA", null]);
    expect(v.officers[4]).toMatchObject({ graha: null, house: null, sees: null });
    for (const o of v.officers.slice(0, 4)) expect(o.sees).toBe(tajikaSees(o.house ?? 0));
    expect(Object.keys(v).some((k) => /lord$|varshesh|yearLord/i.test(k) && k !== "lagnaLord")).toBe(false);
    // by night the office passes to the lord of the Moon's sign
    const night = chart(31);
    expect(night.byDay).toBe(false);
    const moon = night.grahas.find((g) => g.id === "MO");
    expect(night.officers[3]?.graha).toBe(SIGN_LORD[moon?.sign ?? 0]);
    expect(night.officers[3]?.title).toBe("Lord of the night");
  });

  it("keeps the moment and changes only the rising sign and houses when cast for another place", () => {
    const a = chart(32);
    const b = chart(32, { place: { name: "London", lat: 51.5074, lon: -0.1278 } });
    expect(b.startMs).toBe(a.startMs);
    expect(b.grahas.map((g) => g.sign)).toEqual(a.grahas.map((g) => g.sign));
    expect(b.lagna?.sign).not.toBe(a.lagna?.sign);
    expect(b.muntha?.sign).toBe(a.muntha?.sign);
  });

  it("without a birth time: no rising sign, no Munthā, no office-holders, and it says why", () => {
    const v = chart(32, { timeUnknown: true });
    expect(v.timeUnknown).toBe(true);
    expect(v.lagna).toBeNull();
    expect(v.muntha).toBeNull();
    expect(v.lagnaLord).toBeNull();
    expect(v.byDay).toBeNull();
    expect(v.officers).toEqual([]);
    expect(v.angles).toEqual([]);
    expect(v.grahas).toHaveLength(9);
    expect(v.grahas.every((g) => g.house === 0)).toBe(true);
    expect(v.lines.map((l) => l.id)).toEqual(["no-time"]);
    expect(v.lines[0]?.text).toMatch(/Without a birth time neither can be found/);
  });

  it("is plain data and the same every time", () => {
    const v = chart(33);
    expect(JSON.parse(JSON.stringify(v))).toEqual(v);
    expect(chart(33)).toEqual(v);
  });

  it("says six plain lines, each with its Sanskrit second line, and nothing banned or foretold", () => {
    for (let year = 0; year <= 60; year++) {
      const v = chart(year);
      expect(v.lines.map((l) => l.id)).toEqual(["muntha", "muntha-lord", "lagna", "lagna-lord", "natal-house", "angles"]);
      const words = [...v.lines.flatMap((l) => [l.text, l.term]), ...v.officers.flatMap((o) => [o.title, o.why])]
        .join(" \n ")
        .toLowerCase()
        // the sign Cancer is named in plain sentences; the banned word is the illness
        .replace(/\b(in|rules|from) cancer\b|\(cancer\)|\bcancer is\b/g, "$1 the-crab-sign");
      for (const w of BANNED_WORDS) expect(words).not.toContain(w);
      expect(words).not.toMatch(/you will|will bring|will be |danger|bad |evil|malefic|fear/);
      for (const l of v.lines) {
        expect(l.text.endsWith(".")).toBe(true);
        expect(l.term.length).toBeGreaterThan(5);
      }
    }
  });
});
