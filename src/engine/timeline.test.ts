import { describe, expect, it } from "vitest";
import { signOfHouse } from "./chart-helpers";
import { currentDasha } from "./dasha";
import { computePatri, REFERENCE_PROFILE } from "./patri";
import {
  birthMsOf,
  chapterThemes,
  eventFit,
  fitShare,
  LIFE_YEARS,
  lifeChapters,
  locate,
  lordReasons,
  MATTERS,
  nextChanges,
  periodFit,
  placeEvent,
  timeUnknownSlackYears,
  whenRange,
  YEAR_MS,
} from "./timeline";
import { DEFAULT_PRESET, type GrahaId, type Patri, type SignIdx } from "./types";

const patri = computePatri(REFERENCE_PROFILE, DEFAULT_PRESET, 0);
const birthMs = REFERENCE_PROFILE.birth.utcMs;
const chapters = lifeChapters(patri.dasha, birthMs);
const IST = 330;

/** The reference chart with a chosen rising sign and some planets moved, houses kept consistent. */
function chart(lagna: SignIdx, at: Partial<Record<GrahaId, SignIdx>> = {}): Patri {
  const grahas = { ...patri.grahas };
  for (const id of Object.keys(grahas) as GrahaId[]) {
    const sign = at[id] ?? grahas[id].sign;
    grahas[id] = { ...grahas[id], sign, house: ((sign - lagna + 12) % 12) + 1 };
  }
  return { ...patri, lagna: { ...patri.lagna, sign: lagna }, grahas };
}

describe("lifeChapters", () => {
  it("covers birth to 120 years without a gap, chapters and sub-chapters alike", () => {
    expect(birthMsOf(patri)).toBe(birthMs);
    expect(chapters[0]?.startMs).toBe(birthMs);
    expect(chapters[chapters.length - 1]?.endMs).toBe(birthMs + LIFE_YEARS * YEAR_MS);
    for (let i = 1; i < chapters.length; i++) expect(chapters[i]?.startMs).toBe(chapters[i - 1]?.endMs);
    for (const ch of chapters) {
      expect(ch.endMs).toBeGreaterThan(ch.startMs);
      expect(ch.subs[0]?.startMs).toBe(ch.startMs);
      expect(ch.subs[ch.subs.length - 1]?.endMs).toBe(ch.endMs);
      for (let i = 1; i < ch.subs.length; i++) expect(ch.subs[i]?.startMs).toBe(ch.subs[i - 1]?.endMs);
    }
  });

  it("starts in the chapter running at birth and comes round to it again at the end", () => {
    // Mercury ran at birth (13.8 years of it left); the tenth entry is the part of it spent before birth.
    expect(chapters.map((c) => c.lord)).toEqual(["ME", "KE", "VE", "SU", "MO", "MA", "RA", "JU", "SA", "ME"]);
    expect(chapters[0]?.nominalStartMs).toBeLessThan(birthMs);
    expect(chapters[0]?.subs[0]?.lord).toBe("KE");
    expect(Math.abs((chapters[0]?.endMs ?? 0) - Date.parse("2008-01-04T02:32:00Z"))).toBeLessThan(86_400_000);
    const total = chapters.reduce((n, c) => n + (c.endMs - c.startMs), 0);
    expect(total).toBe(LIFE_YEARS * YEAR_MS);
  });

  it("agrees with the daśā engine at every sampled instant of the life", () => {
    for (let y = 0.01; y < LIFE_YEARS; y += 0.37) {
      const at = birthMs + y * YEAR_MS;
      const here = locate(chapters, at);
      const cur = currentDasha(patri.dasha, at);
      expect(here).not.toBeNull();
      const ch = chapters[here?.chapter ?? 0];
      expect(ch?.lord).toBe(cur?.md.lord);
      expect(ch?.subs[here?.sub ?? 0]?.lord).toBe(cur?.ad.lord);
    }
    expect(locate(chapters, birthMs - 1)).toBeNull();
    expect(locate(chapters, birthMs + LIFE_YEARS * YEAR_MS)).toBeNull();
  });
});

describe("placing an event", () => {
  it("reads a year, a month or a day as the stretch it covers, on the birthplace's clock", () => {
    expect(whenRange("2019", IST)).toEqual({ startMs: Date.UTC(2018, 11, 31, 18, 30), endMs: Date.UTC(2019, 11, 31, 18, 30) });
    expect(whenRange("2019-11")).toEqual({ startMs: Date.UTC(2019, 10, 1), endMs: Date.UTC(2019, 11, 1) });
    expect(whenRange("2020-02-29")).toEqual({ startMs: Date.UTC(2020, 1, 29), endMs: Date.UTC(2020, 2, 1) });
    expect(whenRange("2019-13")).toBeNull();
    expect(whenRange("soon")).toBeNull();
  });

  it("lands known dates in the right chapter and sub-chapter", () => {
    // Venus chapter from 4 Jan 2015: Venus to May 2018, the Sun to May 2019, the Moon to Jan 2021.
    const nov19 = placeEvent(chapters, whenRange("2019-11", IST) as never);
    expect(chapters[nov19?.chapter ?? 0]?.lord).toBe("VE");
    expect(chapters[nov19?.chapter ?? 0]?.subs[nov19?.sub ?? 0]?.lord).toBe("MO");
    expect(nov19?.exact).toBe(true);
    // Ketu chapter 2008 to 2015: its Moon stretch runs from Dec 2009 to Jul 2010.
    const jun10 = placeEvent(chapters, whenRange("2010-06-15", IST) as never);
    expect(chapters[jun10?.chapter ?? 0]?.lord).toBe("KE");
    expect(chapters[jun10?.chapter ?? 0]?.subs[jun10?.sub ?? 0]?.lord).toBe("MO");
    // A bare year that crosses a change of sub-chapter is placed at its middle and says it is not exact.
    const y2019 = placeEvent(chapters, whenRange("2019", IST) as never);
    expect(chapters[y2019?.chapter ?? 0]?.subs[y2019?.sub ?? 0]?.lord).toBe("MO");
    expect(y2019?.exact).toBe(false);
  });

  it("keeps the birth year inside the life and refuses what lies outside it", () => {
    const y1994 = placeEvent(chapters, whenRange("1994", IST) as never);
    expect(y1994?.chapter).toBe(0);
    expect(y1994?.atMs).toBeGreaterThan(birthMs);
    expect(placeEvent(chapters, whenRange("1990", IST) as never)).toBeNull();
    expect(placeEvent(chapters, whenRange("2200", IST) as never)).toBeNull();
    expect(eventFit(patri, whenRange("1990", IST) as never, "work")).toBeNull();
  });
});

describe("the fit rule", () => {
  // Aries rising: Venus rules the 2nd and 7th, Saturn the 10th and 11th, the Moon the 4th.
  const aries = chart(0, { VE: 2, SA: 9, MA: 3, JU: 10, SU: 5, MO: 8, ME: 4, RA: 11, KE: 4 });

  it("1. a natural significator of the matter fits", () => {
    expect(lordReasons(aries, "VE", "marriage", "chapter")[0]).toEqual({ level: "chapter", lord: "VE", why: "significator" });
    expect(lordReasons(aries, "JU", "child", "sub")[0]).toEqual({ level: "sub", lord: "JU", why: "significator" });
    expect(lordReasons(aries, "RA", "move", "chapter")).toContainEqual({ level: "chapter", lord: "RA", why: "significator" });
  });

  it("2. the lord of a house of the matter fits", () => {
    expect(lordReasons(aries, "SA", "work", "chapter")).toContainEqual({ level: "chapter", lord: "SA", why: "rules", house: 10 });
    // Libra rising: Mars rules the 7th.
    expect(lordReasons(chart(6), "MA", "marriage", "chapter")).toContainEqual({ level: "chapter", lord: "MA", why: "rules", house: 7 });
  });

  it("3. a planet sitting in a house of the matter fits", () => {
    // Mercury in Leo is in the 5th from Aries.
    expect(lordReasons(aries, "ME", "child", "chapter")).toEqual([{ level: "chapter", lord: "ME", why: "occupies", house: 5 }]);
    expect(lordReasons(aries, "KE", "child", "chapter")).toEqual([{ level: "chapter", lord: "KE", why: "occupies", house: 5 }]);
  });

  it("4. a full aspect on a house of the matter fits: the 7th for all, and the special aspects", () => {
    // Mars in Cancer (4th): aspects the 7th (its 4th), the 10th (its 7th) and the 11th (its 8th).
    expect(lordReasons(aries, "MA", "marriage", "chapter")).toEqual([{ level: "chapter", lord: "MA", why: "aspects", house: 7 }]);
    expect(lordReasons(aries, "MA", "work", "chapter")).toEqual([{ level: "chapter", lord: "MA", why: "aspects", house: 10 }]);
    // Jupiter in Aquarius (11th) aspects the 5th by its 7th and the 7th by its 9th.
    expect(lordReasons(aries, "JU", "marriage", "chapter")).toEqual([{ level: "chapter", lord: "JU", why: "aspects", house: 7 }]);
    // Saturn in Capricorn (10th) aspects the 12th (its 3rd), the 4th (its 7th) and the 7th (its 10th).
    expect(lordReasons(aries, "SA", "marriage", "chapter")).toEqual([{ level: "chapter", lord: "SA", why: "aspects", house: 7 }]);
    // The Sun in Virgo (6th) aspects only the 12th.
    expect(lordReasons(aries, "SU", "marriage", "chapter")).toEqual([]);
    // The nodes are given no aspect: Rāhu in Pisces (12th) does not reach the 6th's opposite matters.
    expect(lordReasons(aries, "RA", "work", "chapter")).toEqual([]);
  });

  it("judges by the chapter lord or the sub-chapter lord, and says when neither is linked", () => {
    const both = periodFit(aries, "VE", "JU", "marriage");
    expect(both.fits).toBe(true);
    expect(both.reasons.map((r) => `${r.level}:${r.lord}:${r.why}`)).toEqual([
      "chapter:VE:significator",
      "chapter:VE:rules",
      "sub:JU:aspects",
    ]);
    expect(periodFit(aries, "SU", "JU", "marriage").reasons).toEqual([{ level: "sub", lord: "JU", why: "aspects", house: 7 }]);
    const none = periodFit(aries, "SU", "ME", "marriage");
    expect(none).toEqual({ judged: true, fits: false, reasons: [], housesUsed: true });
    // the same lord twice is counted once
    expect(periodFit(aries, "VE", "VE", "marriage").reasons).toHaveLength(2);
  });

  it("places 'other' without judging it", () => {
    expect(periodFit(aries, "VE", "JU", "other")).toEqual({ judged: false, fits: false, reasons: [], housesUsed: false });
    expect(MATTERS.other).toBeNull();
  });

  it("uses only the significators when the birth time is unknown", () => {
    expect(lordReasons(aries, "SA", "work", "chapter", false)).toEqual([{ level: "chapter", lord: "SA", why: "significator" }]);
    expect(lordReasons(aries, "ME", "child", "chapter", false)).toEqual([]);
    const fit = periodFit(aries, "MA", "ME", "marriage", false);
    expect(fit).toEqual({ judged: true, fits: false, reasons: [], housesUsed: false });
    expect(chapterThemes(aries, "VE", false)).toEqual({ rules: [], sits: null });
  });

  it("judges an event of the reference chart by the period it fell in", () => {
    const fit = eventFit(patri, whenRange("2019-11", IST) as never, "marriage");
    expect(fit?.md).toBe("VE");
    expect(fit?.ad).toBe("MO");
    expect(fit?.fits).toBe(true);
    expect(fit?.reasons[0]).toEqual({ level: "chapter", lord: "VE", why: "significator" });
    // an instant works as well as a stretch
    expect(eventFit(patri, Date.UTC(2019, 10, 15), "marriage")?.ad).toBe("MO");
    const unknown = eventFit(patri, whenRange("2019-11", IST) as never, "marriage", { timeKnown: false });
    expect(unknown?.housesUsed).toBe(false);
    expect(unknown?.reasons).toEqual([{ level: "chapter", lord: "VE", why: "significator" }]);
  });

  it("knows how often the rule would fit by chance", () => {
    const to = birthMs + 90 * YEAR_MS;
    for (const kind of ["marriage", "work", "study", "travel"] as const) {
      const share = fitShare(patri, chapters, kind, birthMs, to);
      expect(share).toBeGreaterThan(0);
      expect(share).toBeLessThanOrEqual(1);
      // without the houses the rule can only be narrower
      expect(fitShare(patri, chapters, kind, birthMs, to, false)).toBeLessThanOrEqual(share);
    }
    expect(fitShare(patri, chapters, "other", birthMs, to)).toBe(0);
    // Venus alone, by significator: her own chapter (20 of 120) plus her stretch in each other chapter.
    const venus = fitShare(
      patri,
      lifeChapters(patri.dasha, chapters[0]?.nominalStartMs ?? 0),
      "partner",
      chapters[0]?.nominalStartMs ?? 0,
      (chapters[0]?.nominalStartMs ?? 0) + 120 * YEAR_MS,
      false,
    );
    expect(venus).toBeCloseTo(20 / 120 + (100 / 120) * (20 / 120), 6);
  });
});

describe("a chapter for this chart, and what comes next", () => {
  it("names the houses the chapter's planet rules and sits in", () => {
    const t = chapterThemes(patri, "VE");
    expect(t.sits).toBe(patri.grahas.VE.house);
    expect(t.rules).toHaveLength(2);
    for (const h of t.rules)
      expect(["VE"]).toContain(["MA", "VE", "ME", "MO", "SU", "ME", "VE", "MA", "JU", "SA", "SA", "JU"][signOfHouse(patri.lagna.sign, h)]);
    expect(chapterThemes(patri, "RA").rules).toEqual([]);
    expect(chapterThemes(patri, "SU").rules).toHaveLength(1);
  });

  it("lists the next three changes in order, marking a new chapter", () => {
    const now = Date.UTC(2026, 10, 26);
    const next = nextChanges(chapters, now);
    expect(next).toHaveLength(3);
    expect(next[0]?.atMs).toBeGreaterThan(now);
    expect(next[1]?.atMs).toBeGreaterThan(next[0]?.atMs ?? 0);
    for (const n of next) {
      const cur = currentDasha(patri.dasha, n.atMs);
      expect(cur?.md.lord).toBe(n.md);
      expect(cur?.ad.lord).toBe(n.ad);
      expect(cur?.ad.startMs).toBeCloseTo(n.atMs, -1);
    }
    // just before Venus gives way to the Sun (4 Jan 2035) the first change is a new chapter
    const turn = nextChanges(chapters, Date.UTC(2034, 11, 1), 2);
    expect(turn[0]).toMatchObject({ level: "chapter", md: "SU", ad: "SU" });
    expect(turn[1]).toMatchObject({ level: "sub", md: "SU", ad: "MO" });
    expect(nextChanges(chapters, birthMs + 121 * YEAR_MS)).toEqual([]);
  });

  it("says how far the dates may slide when the birth time is unknown", () => {
    const slack = timeUnknownSlackYears(patri);
    // The Moon was in a star of Mercury (17 years): about half of that either way.
    expect(slack).toBeGreaterThan(17 * 0.4);
    expect(slack).toBeLessThan(17 * 0.6);
  });
});
