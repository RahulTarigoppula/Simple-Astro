// Wedding dates against published almanacs (docs/VERIFICATION-LOG.md, "Occasion dates against almanacs").
// The published figures below were read on 2026-11-27 from Drik Panchang's pages for New Delhi:
// the 2027 marriage dates, and the Śukra and Guru tārā asta periods of 2025 to 2027.
import { describe, expect, it } from "vitest";
import {
  bestDates,
  dayParts,
  MIN_HOLD_MS,
  type OccasionSky,
  occasionSkies,
  VENUS_HIDDEN_DEG,
  venusHidden,
  WEDDING_STARS,
  weighOccasion,
  weighOccasions,
} from "./occasion";
import { DEFAULT_PRESET } from "./types";

const DELHI = { lat: 28.6139, lon: 77.209 };
const Z = "Asia/Kolkata";
const DAY = 86_400_000;
const H = 3_600_000;
const ist = (ms: number) => new Date(ms + 5.5 * H).toISOString().slice(0, 10);
const noonIst = (iso: string) => Date.parse(`${iso}T06:30:00Z`);
const daysApart = (a: string, b: string) => Math.round((noonIst(a) - noonIst(b)) / DAY);

/** The 96 marriage dates the almanac lists for 2027 (month → days). */
const PUBLISHED_2027: Record<number, number[]> = {
  1: [15, 18, 19, 20, 24, 26, 27, 30, 31],
  2: [2, 3, 9, 10, 11, 14, 15, 21, 22, 25, 26, 27, 28],
  3: [1, 2, 3, 4, 9, 10, 14],
  4: [18, 19, 21, 23, 24, 25, 26, 27, 28],
  5: [4, 7, 9, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 30, 31],
  6: [1, 5, 9, 10, 11, 12, 13, 15, 16, 17, 19, 20, 21, 26, 27, 28],
  7: [1, 7, 8, 9, 11, 12],
  11: [10, 11, 15, 16, 20, 21, 23, 24, 25, 26, 29],
  12: [2, 7, 8, 9, 12, 13, 14],
};
const published = Object.entries(PUBLISHED_2027).flatMap(([m, ds]) =>
  ds.map((d) => `2027-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`),
);

describe("Venus and Jupiter out of sight, against the almanac's periods", () => {
  /** First and last hidden day of each run between two dates. */
  const runs = (from: string, to: string, hidden: (ms: number) => boolean) => {
    const out: Array<[string, string]> = [];
    let start: string | null = null;
    let last = "";
    for (let ms = noonIst(from); ms <= noonIst(to); ms += DAY) {
      const on = hidden(ms);
      if (on && !start) start = ist(ms);
      if (!on && start) {
        out.push([start, last]);
        start = null;
      }
      last = ist(ms);
    }
    if (start) out.push([start, last]);
    return out;
  };

  it("Venus: three periods, each end within eight days of the printed one, the starts within three", () => {
    expect(VENUS_HIDDEN_DEG).toBe(8);
    const got = runs("2025-11-01", "2027-12-31", (ms) => venusHidden(ms, DELHI));
    const printed: Array<[string, string]> = [
      ["2025-12-11", "2026-02-01"],
      ["2026-10-12", "2026-10-29"],
      ["2027-07-21", "2027-09-09"],
    ];
    expect(got).toHaveLength(3);
    got.forEach(([a, b], i) => {
      const p = printed[i] as [string, string];
      expect(Math.abs(daysApart(a, p[0])), `start ${a} vs ${p[0]}`).toBeLessThanOrEqual(3);
      expect(Math.abs(daysApart(b, p[1])), `end ${b} vs ${p[1]}`).toBeLessThanOrEqual(8);
    });
  });

  it("is never hidden far from the Sun, and is the same sky at any longitude on a day", () => {
    // greatest elongation, mid-2026 (an evening star, far from the Sun)
    expect(venusHidden(noonIst("2026-06-15"), DELHI)).toBe(false);
    expect(venusHidden(noonIst("2027-08-10"), DELHI)).toBe(true);
    expect(venusHidden(noonIst("2027-08-10"), { lat: 13, lon: 80 })).toBe(true);
  });

  it("Jupiter: the 2027 period is within two days of the printed one (17 August to 13 September)", () => {
    const skies = occasionSkies(noonIst("2027-07-20"), 80, DELHI, Z, DEFAULT_PRESET);
    const on = skies.filter((s) => s.guruAsta).map((s) => ist(s.noonMs));
    expect(Math.abs(daysApart(on[0] ?? "", "2027-08-17"))).toBeLessThanOrEqual(2);
    expect(Math.abs(daysApart(on[on.length - 1] ?? "", "2027-09-13"))).toBeLessThanOrEqual(2);
  });
});

describe("a day read from sunrise to the next sunrise", () => {
  const from = noonIst("2027-01-17") - 6 * H;
  const skies = occasionSkies(from, 4, DELHI, Z, DEFAULT_PRESET);

  it("cuts the day into stretches that join end to end and each hold one star and lunar day", () => {
    for (const s of skies) {
      const parts = s.parts ?? [];
      expect(parts.length).toBeGreaterThan(0);
      expect(parts[0]?.fromMs).toBe(s.sunriseMs);
      expect(parts[parts.length - 1]?.toMs).toBe(s.nextSunriseMs);
      for (let i = 1; i < parts.length; i++) {
        expect(parts[i]?.fromMs).toBe(parts[i - 1]?.toMs);
        const a = parts[i - 1];
        const b = parts[i];
        expect(
          a?.star !== b?.star ||
            a?.tithi !== b?.tithi ||
            a?.moonSign !== b?.moonSign ||
            a?.badYoga !== b?.badYoga ||
            a?.vishti !== b?.vishti,
        ).toBe(true);
      }
    }
    expect(dayParts(10, 10, DEFAULT_PRESET)).toEqual([]);
    expect(dayParts(from, from + DAY, DEFAULT_PRESET)).toEqual(dayParts(from, from + DAY, DEFAULT_PRESET));
  });

  it("offers a wedding day whose star only comes in the evening, and says when it holds", () => {
    // Tue 19 Jan 2027: the almanac lists it under Rohiṇī and Mṛgaśīrṣa
    const d = weighOccasion(skies[2] as OccasionSky, "wedding", []);
    expect(ist(d.noonMs)).toBe("2027-01-19");
    expect(d.excluded).toEqual([]);
    expect(d.hold).not.toBeNull();
    expect(WEDDING_STARS).toContain(d.sky.star.index);
    expect((d.hold?.endMs ?? 0) - (d.hold?.startMs ?? 0)).toBeGreaterThanOrEqual(MIN_HOLD_MS);
    expect(d.hold?.startMs).toBeGreaterThanOrEqual(d.sky.sunriseMs);
    expect(d.hold?.endMs).toBeLessThanOrEqual(d.sky.nextSunriseMs);
    // the best time of day, when given, lies inside the stretch
    if (d.window) {
      expect(d.window.startMs).toBeGreaterThanOrEqual(d.hold?.startMs ?? 0);
      expect(d.window.endMs).toBeLessThanOrEqual(d.hold?.endMs ?? 0);
    }
    // a Tuesday: kept, never Strong
    expect(d.tone).not.toBe("bright");
  });

  it("reads the other occasions at noon, with no stretch", () => {
    for (const s of skies) expect(weighOccasion(s, "journey", []).hold).toBeNull();
  });

  it("a hand-made sky without stretches is read at noon", () => {
    const { parts: _parts, ...bare } = skies[0] as OccasionSky;
    expect(weighOccasion(bare, "wedding", []).hold).toBeNull();
  });
});

describe("a wedding in 2027, against the almanac's list for New Delhi", () => {
  const skies = occasionSkies(noonIst("2027-01-01") - 6 * H, 365, DELHI, Z, DEFAULT_PRESET);
  const days = weighOccasions(skies, "wedding", []);
  const open = bestDates(days);
  const openSet = new Set(open.map((d) => ist(d.noonMs)));

  it("offers at least three in four of the printed dates", () => {
    const hit = published.filter((d) => openSet.has(d));
    expect(published).toHaveLength(96);
    expect(hit.length).toBeGreaterThanOrEqual(72);
  });

  it("offers nothing inside the periods every list keeps free", () => {
    for (const d of open) {
      const day = ist(d.noonMs);
      // Sun in Sagittarius, Venus out of sight (printed 21 July to 9 September), Jupiter out of sight
      expect(day < "2027-01-15" && day > "2026-12-16", day).toBe(false);
      expect(day >= "2027-07-21" && day <= "2027-09-13", day).toBe(false);
      expect(day > "2027-12-16", day).toBe(false);
    }
  });

  it("never calls Strong a day inside the four months or the Sun's month in Pisces, which the northern lists leave out", () => {
    const strong = open.filter((d) => d.tone === "bright").map((d) => ist(d.noonMs));
    expect(strong.length).toBeGreaterThan(30);
    for (const day of strong) {
      expect(day >= "2027-03-15" && day <= "2027-04-14", day).toBe(false);
      expect(day >= "2027-07-14" && day <= "2027-11-09", day).toBe(false);
    }
    // such days are still shown, marked as regional
    expect(open.some((d) => d.regional)).toBe(true);
  });

  it("most Strong dates are dates the almanac prints", () => {
    const strong = open.filter((d) => d.tone === "bright").map((d) => ist(d.noonMs));
    const hit = strong.filter((d) => published.includes(d));
    expect(hit.length / strong.length).toBeGreaterThan(0.7);
  });
});
