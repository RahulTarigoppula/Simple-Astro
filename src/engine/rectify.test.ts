import { describe, expect, it } from "vitest";
import { currentDasha } from "./dasha";
import { castCore, REFERENCE_PROFILE } from "./patri";
import { type Band, bandAt, clockAt, defaultWindow, holdMargin, MAX_SAMPLES, type ScanEvent, scanTimes } from "./rectify";
import { resolveBirthMoment } from "./time";
import { eventFit, whenRange } from "./timeline";
import { DEFAULT_PRESET, type Patri, type Profile } from "./types";

// 26 November 2026, as the life timeline's tests.
const NOW = Date.UTC(2026, 10, 26, 6, 0);
const P = REFERENCE_PROFILE; // 14 March 1994, 7:25 am, Bengaluru
const EVENTS: ScanEvent[] = [
  { kind: "study", when: "2011-06" },
  { kind: "work", when: "2016-07" },
  { kind: "move", when: "2018" },
  { kind: "marriage", when: "2021-11" },
  { kind: "home", when: "2024-02-10" },
  { kind: "travel", when: "2023-05" },
  { kind: "other", when: "2009" },
];

const castAt = (profile: Profile, offMin: number): Patri =>
  castCore({ ...profile, birth: { ...profile.birth, utcMs: profile.birth.utcMs + offMin * 60_000 } }, DEFAULT_PRESET) as Patri;

const plain = scanTimes(P, DEFAULT_PRESET, null, [], NOW);
const tested = scanTimes(P, DEFAULT_PRESET, null, EVENTS, NOW);

/** Every minute of the window lies in exactly one band, and the bands meet without a gap. */
function expectTiling(bands: readonly Band[], fromMin: number, toMin: number) {
  expect(bands[0]?.startMin).toBe(fromMin);
  expect(bands[bands.length - 1]?.endMin).toBe(toMin);
  expect(bands[0]?.openStart).toBe(true);
  expect(bands[bands.length - 1]?.openEnd).toBe(true);
  for (let i = 1; i < bands.length; i++) {
    expect(bands[i]?.startMin).toBe(bands[i - 1]?.endMin);
    expect(bands[i]?.value).not.toBe(bands[i - 1]?.value);
    expect(bands[i]?.openStart).toBe(false);
    expect(bands[i - 1]?.openEnd).toBe(false);
  }
}

describe("scanTimes, a recorded time", () => {
  it("casts the recorded time ± 2 hours in 4-minute steps", () => {
    expect(defaultWindow(P)).toEqual({ fromMin: -120, toMin: 120, stepMin: 4 });
    expect(plain.window).toEqual({ fromMin: -120, toMin: 120, stepMin: 4 });
    expect(plain.samples).toHaveLength(61);
    expect(plain.samples.map((s) => s.offMin)).toEqual(Array.from({ length: 61 }, (_, i) => -120 + i * 4));
    expect(plain.timeUnknown).toBe(false);
    expect(plain.recorded).toEqual({ y: 1994, mo: 3, d: 14, h: 7, mi: 25, day: 0 });
    expect(plain.samples[0]?.clock).toMatchObject({ h: 5, mi: 25, day: 0 });
    expect(plain.samples[60]?.clock).toMatchObject({ h: 9, mi: 25, day: 0 });
  });

  it("agrees with a direct cast at every candidate time", () => {
    for (const s of plain.samples) {
      const c = castAt(P, s.offMin);
      expect(s.utcMs).toBe(P.birth.utcMs + s.offMin * 60_000);
      expect(s.lagnaSign).toBe(c.lagna.sign);
      expect(s.lagnaDeg).toBeCloseTo(c.lagna.degInSign, 9);
      expect(s.moonSign).toBe(c.grahas.MO.sign);
      expect(s.moonStar).toBe(c.grahas.MO.nakshatra);
      expect(s.moonPada).toBe(c.grahas.MO.pada);
      expect(s.navLagna).toBe(c.vargas[9]?.ascendantSign);
      const cur = currentDasha(c.dasha, NOW);
      expect(s.md).toBe(cur?.md.lord);
      expect(s.ad).toBe(cur?.ad.lord);
      expect(s.mdEndMs).toBe(cur?.md.endMs);
    }
  });

  it("puts the edges of the rising-sign bands where direct casts put them, to the minute", () => {
    const bands = plain.lagnaBands;
    expectTiling(bands, -120, 120);
    // a rising sign lasts about two hours, so four hours hold two or three of them, in zodiac order
    expect(bands.length).toBeGreaterThanOrEqual(2);
    expect(bands.length).toBeLessThanOrEqual(4);
    for (let i = 1; i < bands.length; i++) {
      const b = bands[i] as Band;
      expect(b.value).toBe(((bands[i - 1]?.value ?? 0) + 1) % 12);
      // the minute before the edge is still the earlier sign, the edge itself the later one
      expect(castAt(P, b.startMin - 1).lagna.sign).toBe(bands[i - 1]?.value);
      expect(castAt(P, b.startMin).lagna.sign).toBe(b.value);
      // and so to the step: the candidates either side of the edge differ
      const before = plain.samples.filter((s) => s.offMin < b.startMin).pop();
      const after = plain.samples.find((s) => s.offMin >= b.startMin);
      expect(before?.lagnaSign).toBe(bands[i - 1]?.value);
      expect(after?.lagnaSign).toBe(b.value);
      expect((after?.offMin ?? 0) - (before?.offMin ?? 0)).toBe(4);
      expect(b.start).toEqual(clockAt(P.birth, b.startMin));
    }
    for (const s of plain.samples) expect(bandAt(bands, s.offMin)?.value).toBe(s.lagnaSign);
  });

  it("holds the recorded time in exactly one band of each kind", () => {
    for (const bands of [plain.lagnaBands, plain.starBands, plain.padaBands]) {
      const holding = bands.filter((b) => b.startMin <= 0 && (b.openEnd ? 0 <= b.endMin : 0 < b.endMin));
      expect(holding).toHaveLength(1);
      expect(bandAt(bands, 0)).toBe(holding[0]);
    }
    expect(bandAt(plain.lagnaBands, 0)?.value).toBe(11); // Pisces rising
    expect(bandAt(plain.starBands, 0)?.value).toBe(26); // Revatī
    expectTiling(plain.starBands, -120, 120);
    expectTiling(plain.padaBands, -120, 120);
    for (const s of plain.samples) {
      expect(bandAt(plain.starBands, s.offMin)?.value).toBe(s.moonStar);
      expect(bandAt(plain.padaBands, s.offMin)?.value).toBe(s.moonStar * 4 + s.moonPada - 1);
    }
  });

  it("finds the recorded rising sign's real edges, inside the window or past it", () => {
    const h = plain.hold;
    if (!h) throw new Error("no hold");
    expect(h.sign).toBe(11);
    expect(h.startMin).toBeLessThanOrEqual(0);
    expect(h.endMin).toBeGreaterThan(0);
    expect(castAt(P, h.startMin).lagna.sign).toBe(11);
    expect(castAt(P, h.startMin - 1).lagna.sign).toBe(10);
    expect(castAt(P, h.endMin - 1).lagna.sign).toBe(11);
    expect(castAt(P, h.endMin).lagna.sign).toBe(0);
    expect(h.before).toBe(-h.startMin);
    expect(h.after).toBe(h.endMin - 1);
    expect(holdMargin(h)).toBe(Math.min(h.before, h.after));
    expect(h.openStart || h.openEnd).toBe(false);
    // where the edges fall inside the window they are the band's own
    const band = bandAt(plain.lagnaBands, 0) as Band;
    if (!band.openStart) expect(band.startMin).toBe(h.startMin);
    if (!band.openEnd) expect(band.endMin).toBe(h.endMin);

    // a narrow window: both edges lie outside it, and are still found
    const narrow = scanTimes(P, DEFAULT_PRESET, { fromMin: -8, toMin: 8, stepMin: 4 }, [], NOW);
    expect(narrow.samples).toHaveLength(5);
    expect(narrow.lagnaBands).toHaveLength(1);
    expect(narrow.lagnaBands[0]).toMatchObject({ openStart: true, openEnd: true, value: 11 });
    expect(narrow.hold).toEqual(h);
  });

  it("measures how far the chapter dates slide for ten minutes of birth time", () => {
    const a = castAt(P, 0).dasha[0]?.startMs ?? 0;
    const b = castAt(P, 10).dasha[0]?.startMs ?? 0;
    expect(plain.slideMsPer10Min).toBe(b - a);
    // Mercury's 17 years over one star: a later birth moves every date about six weeks earlier
    const days = plain.slideMsPer10Min / 86_400_000;
    expect(days).toBeLessThan(-30);
    expect(days).toBeGreaterThan(-60);
  });

  it("is deterministic", () => {
    expect(scanTimes(P, DEFAULT_PRESET, null, [], NOW)).toEqual(plain);
    expect(scanTimes(P, DEFAULT_PRESET, null, EVENTS, NOW)).toEqual(tested);
    expect(JSON.parse(JSON.stringify(tested))).toEqual(tested); // plain data, fit for a worker
  });

  it("refuses an empty or an enormous window", () => {
    expect(() => scanTimes(P, DEFAULT_PRESET, { fromMin: 10, toMin: 0, stepMin: 4 }, [], NOW)).toThrow();
    expect(() => scanTimes(P, DEFAULT_PRESET, { fromMin: 0, toMin: 60, stepMin: 0 }, [], NOW)).toThrow();
    expect(() => scanTimes(P, DEFAULT_PRESET, { fromMin: 0, toMin: MAX_SAMPLES, stepMin: 1 }, [], NOW)).toThrow();
  });
});

describe("scanTimes, against life events", () => {
  it("leaves the fit fields null, not zero, when there are no events", () => {
    expect(plain.judged).toBe(0);
    for (const s of plain.samples) {
      expect(s.fits).toBeNull();
      expect(s.judged).toBeNull();
      expect(s.chance).toBeNull();
    }
    for (const b of [...plain.lagnaBands, ...plain.starBands, ...plain.padaBands]) {
      expect(b.fitMin).toBeNull();
      expect(b.fitMax).toBeNull();
      expect(b.chanceMin).toBeNull();
      expect(b.chanceMax).toBeNull();
    }
    // events the rule has nothing to say about, or that are not dates, count as none
    const idle = scanTimes(P, DEFAULT_PRESET, { fromMin: -8, toMin: 8, stepMin: 4 }, [{ kind: "other", when: "2009" }], NOW);
    expect(idle.judged).toBe(0);
    expect(idle.samples.every((s) => s.fits === null && s.chance === null)).toBe(true);
    const junk = scanTimes(P, DEFAULT_PRESET, { fromMin: -8, toMin: 8, stepMin: 4 }, [{ kind: "work", when: "last year" }], NOW);
    expect(junk.samples.every((s) => s.fits === null)).toBe(true);
  });

  it("counts the fits with the timeline's own rule, houses included", () => {
    expect(tested.judged).toBe(6); // "other" is placed, never judged
    for (const s of tested.samples.filter((_, i) => i % 6 === 0)) {
      const c = castAt(P, s.offMin);
      let fits = 0;
      for (const e of EVENTS) {
        const range = whenRange(e.when, P.birth.offsetMin);
        const f = range ? eventFit(c, range, e.kind) : null;
        if (f?.judged && f.fits) fits++;
        if (f?.judged) expect(f.housesUsed).toBe(true);
      }
      expect(s.fits).toBe(fits);
      expect(s.judged).toBe(6);
      expect(s.chance).toBeGreaterThan(0);
      expect(s.chance).toBeLessThan(6);
    }
    // the same sky as the plain scan
    expect(tested.samples.map((s) => [s.lagnaSign, s.moonStar, s.md, s.ad])).toEqual(
      plain.samples.map((s) => [s.lagnaSign, s.moonStar, s.md, s.ad]),
    );
    expect(tested.lagnaBands.map((b) => [b.value, b.startMin, b.endMin])).toEqual(
      plain.lagnaBands.map((b) => [b.value, b.startMin, b.endMin]),
    );
  });

  it("gives each band the range of fits among its own candidates", () => {
    for (const b of tested.lagnaBands) {
      const inside = tested.samples.filter((s) => bandAt(tested.lagnaBands, s.offMin) === b);
      expect(inside.length).toBeGreaterThan(0);
      const fits = inside.map((s) => s.fits ?? -1);
      expect(b.fitMin).toBe(Math.min(...fits));
      expect(b.fitMax).toBe(Math.max(...fits));
      expect(b.chanceMin).toBeLessThanOrEqual(b.chanceMax ?? -1);
    }
  });

  it("passes over an event from before the birth", () => {
    const s = scanTimes(P, DEFAULT_PRESET, { fromMin: 0, toMin: 0, stepMin: 4 }, [{ kind: "child", when: "1990" }, ...EVENTS], NOW);
    expect(s.samples[0]?.judged).toBe(6);
  });
});

describe("scanTimes, no recorded time", () => {
  const unknown: Profile = {
    ...P,
    id: "no-time",
    timeUnknown: true,
    birth: resolveBirthMoment({
      localY: 1994,
      localMo: 3,
      localD: 14,
      localH: 12,
      localMi: 0,
      place: P.birth.place,
      zoneOverride: "Asia/Kolkata",
    }),
  };
  const day = scanTimes(unknown, DEFAULT_PRESET, null, [], NOW);

  it("scans the whole civil day in 10-minute steps from midnight", () => {
    expect(defaultWindow(unknown)).toEqual({ fromMin: -720, toMin: 710, stepMin: 10 });
    expect(day.timeUnknown).toBe(true);
    expect(day.hold).toBeNull();
    expect(day.samples).toHaveLength(144);
    expect(day.samples[0]?.clock).toEqual({ y: 1994, mo: 3, d: 14, h: 0, mi: 0, day: 0 });
    expect(day.samples[143]?.clock).toEqual({ y: 1994, mo: 3, d: 14, h: 23, mi: 50, day: 0 });
    expect(day.recorded).toMatchObject({ h: 12, mi: 0 });
    expect(day.samples.some((s) => s.offMin === 0)).toBe(true);
  });

  it("sees every rising sign pass, each edge true to a direct cast", () => {
    expectTiling(day.lagnaBands, -720, 710);
    expect(new Set(day.lagnaBands.map((b) => b.value)).size).toBe(12);
    expect(day.lagnaBands.length).toBeGreaterThanOrEqual(12);
    expect(day.lagnaBands.length).toBeLessThanOrEqual(13);
    for (const b of day.lagnaBands.slice(1)) {
      expect(castAt(unknown, b.startMin - 1).lagna.sign).not.toBe(b.value);
      expect(castAt(unknown, b.startMin).lagna.sign).toBe(b.value);
    }
    for (const s of day.samples.filter((_, i) => i % 12 === 0)) {
      const c = castAt(unknown, s.offMin);
      expect(s.lagnaSign).toBe(c.lagna.sign);
      expect(s.moonStar).toBe(c.grahas.MO.nakshatra);
      expect(s.moonPada).toBe(c.grahas.MO.pada);
    }
    // the Moon moves about 13° in a day: one star all day, or two
    expectTiling(day.starBands, -720, 710);
    expect(day.starBands.length).toBeLessThanOrEqual(2);
  });

  it("follows the clock across midnight and under a hand-set offset", () => {
    const late: Profile = {
      ...P,
      id: "late",
      birth: resolveBirthMoment({
        localY: 1994,
        localMo: 3,
        localD: 14,
        localH: 23,
        localMi: 30,
        place: P.birth.place,
        offsetOverrideMin: 291,
      }),
    };
    const s = scanTimes(late, DEFAULT_PRESET, { fromMin: -60, toMin: 60, stepMin: 30 }, [], NOW);
    expect(s.samples.map((x) => [x.clock.d, x.clock.h, x.clock.mi, x.clock.day])).toEqual([
      [14, 22, 30, 0],
      [14, 23, 0, 0],
      [14, 23, 30, 0],
      [15, 0, 0, 1],
      [15, 0, 30, 1],
    ]);
    // each candidate's clock resolves back to its own instant, as the edit flow would save it
    for (const x of s.samples) {
      const back = resolveBirthMoment({
        localY: x.clock.y,
        localMo: x.clock.mo,
        localD: x.clock.d,
        localH: x.clock.h,
        localMi: x.clock.mi,
        place: late.birth.place,
        offsetOverrideMin: 291,
      });
      expect(back.utcMs).toBe(x.utcMs);
    }
    for (const x of plain.samples) {
      const back = resolveBirthMoment({
        localY: x.clock.y,
        localMo: x.clock.mo,
        localD: x.clock.d,
        localH: x.clock.h,
        localMi: x.clock.mi,
        place: P.birth.place,
      });
      expect(back.utcMs).toBe(x.utcMs);
    }
  });
});
