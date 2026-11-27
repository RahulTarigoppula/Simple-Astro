import { describe, expect, it } from "vitest";
import {
  type Answer,
  ASK_GROUPS,
  ASK_YEARS,
  answer,
  askSky,
  DEFAULT_QUESTION,
  jupiterSignIntervals,
  QUESTIONS,
  questionOf,
  questionsFor,
} from "./ask";
import { currentDasha } from "./dasha";
import { saturnSignIntervals, transitsAt } from "./gochar";
import { MS_PER_DAY } from "./math";
import { computePatri, REFERENCE_PROFILE } from "./patri";
import { resolveBirthMoment } from "./time";
import { DEFAULT_PRESET, type Patri, type Profile } from "./types";

const YEAR = 365.25 * MS_PER_DAY;
const NOW = Date.UTC(2026, 10, 26, 6);
const place = { name: "Hyderabad", country: "IN", lat: 17.385, lon: 78.4867, source: "manual" as const };
const person = (y: number, mo: number, d: number, h: number, mi: number): Profile => ({
  ...REFERENCE_PROFILE,
  id: `p-${y}-${mo}`,
  birth: resolveBirthMoment({ localY: y, localMo: mo, localD: d, localH: h, localMi: mi, place, zoneOverride: "Asia/Kolkata" }),
});

const PEOPLE: Profile[] = [
  REFERENCE_PROFILE,
  person(1996, 8, 22, 18, 40),
  person(1968, 1, 3, 4, 10),
  person(2004, 11, 30, 12, 5),
  person(1981, 6, 17, 22, 50),
  person(2019, 4, 9, 9, 15),
];
const PATRIS: Patri[] = PEOPLE.map((p) => computePatri(p, DEFAULT_PRESET, 0));
const SKY = askSky(NOW, DEFAULT_PRESET);
const reference = PATRIS[0] as Patri;

const textOf = (a: Answer): string =>
  [
    a.headline,
    a.honest,
    a.limits ?? "",
    ...a.reasons.flatMap((r) => [r.text, r.term]),
    ...a.windows.map((w) => w.why),
    ...a.changes.map((c) => c.text),
  ].join("\n");

/** Words this feature must never say: promises, remedies, health, fear, advice. */
const FORBIDDEN =
  /will definitely|\bdefinitely\b|\bguarantee|\bcertain(ly)?\b|\byou will\b|\bcure[sd]?\b|\bgemstones?\b|\bmantras?\b|\bpuj?as?\b|\bdonat|\bremed(y|ies)\b|\bdoom|\bcurse|\bdeath\b|\bdie[sd]?\b|\bdisease|\billness|\bdanger|\bmalefic|\bshould (buy|sell|invest)|\bpredict/i;

function wellFormed(a: Answer, nowMs: number): void {
  expect(a.available).toBe(true);
  expect(a.headline.length).toBeGreaterThan(20);
  expect(a.headline.trim().endsWith(".")).toBe(true);
  // a word from the scale, or dated windows
  expect(a.verdict !== null || a.windows.length > 0).toBe(true);
  if (a.verdict) expect(["Strong", "Good", "Mixed", "Go gently"]).toContain(a.word);
  else expect(a.word).toBeNull();
  expect(a.windows.length).toBeLessThanOrEqual(3);
  // why: three to five reasons, each a sentence with its term
  expect(a.reasons.length).toBeGreaterThanOrEqual(3);
  expect(a.reasons.length).toBeLessThanOrEqual(5);
  expect(new Set(a.reasons.map((r) => r.id)).size).toBe(a.reasons.length);
  for (const r of a.reasons) {
    expect(["for", "against", "neutral"]).toContain(r.side);
    expect(r.text.length).toBeGreaterThan(30);
    expect(r.text.trim().endsWith(".")).toBe(true);
    expect(r.text).not.toMatch(/undefined|NaN|\[object/);
    expect(r.term.length).toBeGreaterThan(3);
    expect(r.cite.text.length).toBeGreaterThan(0);
    if (r.untilMs != null) expect(r.untilMs).toBeGreaterThan(nowMs);
    for (const h of r.houses) {
      expect(h).toBeGreaterThanOrEqual(1);
      expect(h).toBeLessThanOrEqual(12);
    }
  }
  // what would change this: real dates ahead, soonest first
  expect(a.changes.length).toBeGreaterThanOrEqual(1);
  a.changes.forEach((c, i) => {
    expect(c.atMs).toBeGreaterThan(nowMs);
    expect(c.atMs).toBeLessThan(nowMs + ASK_YEARS * YEAR);
    expect(c.text.length).toBeGreaterThan(10);
    if (i > 0) expect(c.atMs).toBeGreaterThanOrEqual((a.changes[i - 1] as (typeof a.changes)[number]).atMs);
  });
  expect(a.honest.length).toBeGreaterThan(40);
  expect(a.sources.length).toBeGreaterThan(0);
  expect(textOf(a)).not.toMatch(FORBIDDEN);
  expect(textOf(a)).not.toMatch(/undefined|NaN/);
  for (const h of a.focus.houses) {
    expect(h).toBeGreaterThanOrEqual(1);
    expect(h).toBeLessThanOrEqual(12);
  }
}

function windowsInRange(a: Answer, nowMs: number): void {
  a.windows.forEach((w, i) => {
    expect(w.endMs).toBeGreaterThan(w.startMs);
    expect(w.endMs).toBeGreaterThan(nowMs);
    // only Saturn's long passage may already be running; nothing else starts in the past
    if (a.kind === "saturn") expect(w.startMs).toBeGreaterThan(nowMs - 9 * YEAR);
    else expect(w.startMs).toBeGreaterThanOrEqual(nowMs);
    expect(w.endMs).toBeLessThanOrEqual(nowMs + ASK_YEARS * YEAR + 1);
    expect(w.endMs - w.startMs).toBeGreaterThanOrEqual(30 * MS_PER_DAY);
    expect(["strong", "good", "fair"]).toContain(w.strength);
    expect(w.why.length).toBeGreaterThan(5);
    if (i > 0) expect(w.startMs).toBeGreaterThanOrEqual((a.windows[i - 1] as (typeof a.windows)[number]).endMs);
  });
}

describe("the questions", () => {
  it("are about thirty, with unique ids, each under a known heading", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(28);
    expect(QUESTIONS.length).toBeLessThanOrEqual(34);
    expect(new Set(QUESTIONS.map((x) => x.id)).size).toBe(QUESTIONS.length);
    for (const g of ASK_GROUPS) expect(QUESTIONS.filter((x) => x.group === g.id).length).toBeGreaterThanOrEqual(3);
    for (const x of QUESTIONS) {
      expect(ASK_GROUPS.some((g) => g.id === x.group)).toBe(true);
      expect(x.text.endsWith("?")).toBe(true);
      expect(x.id).toMatch(/^[a-z-]+$/);
      expect(x.text).not.toMatch(FORBIDDEN);
    }
  });
  it("fall back to the default for an id that does not exist", () => {
    expect(questionOf("nope").id).toBe(DEFAULT_QUESTION);
    expect(questionOf(null).id).toBe(DEFAULT_QUESTION);
    expect(answer(reference, "nope", NOW, DEFAULT_PRESET, { sky: SKY }).questionId).toBe(DEFAULT_QUESTION);
  });
  it("leave out, for a leaf without a birth time, the questions that rest on houses alone", () => {
    const some = questionsFor(true);
    expect(some.length).toBeLessThan(QUESTIONS.length);
    expect(some.some((x) => x.needsTime)).toBe(false);
    expect(questionsFor(false)).toHaveLength(QUESTIONS.length);
  });
});

describe("every question, for every chart", () => {
  PATRIS.forEach((patri, pi) => {
    it(`is answered in a well-formed way for ${PEOPLE[pi]?.id}`, () => {
      for (const x of QUESTIONS) {
        const a = answer(patri, x.id, NOW, DEFAULT_PRESET, { sky: SKY });
        expect(a.questionId).toBe(x.id);
        expect(a.kind).toBe(x.kind);
        wellFormed(a, NOW);
        windowsInRange(a, NOW);
        expect(a.limits).toBeNull();
        expect(a.focus.from).toBe("lagna");
        if (x.kind === "windows" || x.kind === "jupiter" || x.kind === "next") {
          expect(a.verdict).toBeNull();
          expect(a.windows.length).toBeGreaterThanOrEqual(1);
        }
        if (x.kind === "now" || x.kind === "natal" || x.kind === "areas" || x.kind === "chapter") {
          expect(a.verdict).not.toBeNull();
          expect(a.windows).toHaveLength(0);
        }
      }
    });
  });

  it("is answered at other instants too (the past, and well ahead)", () => {
    for (const at of [Date.UTC(2015, 1, 3), Date.UTC(2031, 6, 19, 18), Date.UTC(2040, 11, 31, 23)]) {
      for (const patri of PATRIS.slice(0, 3)) {
        for (const x of QUESTIONS) {
          const a = answer(patri, x.id, at, DEFAULT_PRESET);
          wellFormed(a, at);
          windowsInRange(a, at);
        }
      }
    }
  });

  it("uses the whole scale across people, not one word for everyone", () => {
    const words = new Set<string>();
    for (const patri of PATRIS) for (const x of QUESTIONS) words.add(answer(patri, x.id, NOW, DEFAULT_PRESET, { sky: SKY }).word ?? "");
    for (const w of ["Strong", "Good", "Mixed", "Go gently"]) expect(words.has(w)).toBe(true);
  });

  it("shows reasons on both sides wherever the chart has both", () => {
    let both = 0;
    let total = 0;
    for (const patri of PATRIS) {
      for (const x of QUESTIONS) {
        const a = answer(patri, x.id, NOW, DEFAULT_PRESET, { sky: SKY });
        total++;
        if (a.reasons.some((r) => r.side === "for") && a.reasons.some((r) => r.side === "against")) both++;
      }
    }
    expect(both / total).toBeGreaterThan(0.6);
  });
});

describe("determinism", () => {
  it("gives the same answer twice, with or without a sky handed in", () => {
    for (const x of QUESTIONS) {
      const a = answer(reference, x.id, NOW, DEFAULT_PRESET, { sky: SKY });
      const b = answer(reference, x.id, NOW, DEFAULT_PRESET, { sky: SKY });
      const c = answer(reference, x.id, NOW, DEFAULT_PRESET);
      expect(b).toEqual(a);
      expect(c).toEqual(a);
    }
  });
  it("ignores a sky worked out for another instant", () => {
    const stale = askSky(NOW - 400 * MS_PER_DAY, DEFAULT_PRESET);
    expect(answer(reference, "marriage-when", NOW, DEFAULT_PRESET, { sky: stale })).toEqual(
      answer(reference, "marriage-when", NOW, DEFAULT_PRESET, { sky: SKY }),
    );
  });
  it("reads from a sky worked out earlier the same day (the screen keeps one a day), with the same windows and reasons", () => {
    const morning = askSky(NOW - 9 * 3_600_000, DEFAULT_PRESET);
    for (const id of ["marriage-when", "job-change", "sade-sati", "guru-bala", "chapter-next"]) {
      const a = answer(reference, id, NOW, DEFAULT_PRESET, { sky: morning });
      const b = answer(reference, id, NOW, DEFAULT_PRESET, { sky: SKY });
      expect(a.headline).toBe(b.headline);
      expect(a.reasons).toEqual(b.reasons);
      expect(a.changes).toEqual(b.changes);
      expect(a.windows.map((w) => [w.startMs, w.strength, w.why])).toEqual(b.windows.map((w) => [w.startMs, w.strength, w.why]));
    }
  });
  it("does not change the chart it reads", () => {
    const before = JSON.stringify(reference);
    for (const x of QUESTIONS) answer(reference, x.id, NOW, DEFAULT_PRESET, { sky: SKY });
    expect(JSON.stringify(reference)).toBe(before);
  });
});

describe("a leaf without a birth time", () => {
  it("is answered from the Moon only, and says so", () => {
    for (const patri of PATRIS.slice(0, 4)) {
      for (const x of QUESTIONS) {
        const a = answer(patri, x.id, NOW, DEFAULT_PRESET, { sky: SKY, timeUnknown: true });
        expect(a.limits).toMatch(/Birth time is unknown/);
        expect(a.focus.from).toBe("moon");
        expect(a.focus.houses).toHaveLength(0);
        if (x.needsTime) {
          expect(a.available).toBe(false);
          expect(a.verdict).toBeNull();
          expect(a.reasons).toHaveLength(0);
          expect(a.windows).toHaveLength(0);
          expect(a.headline).toMatch(/needs a birth time/);
          continue;
        }
        wellFormed(a, NOW);
        windowsInRange(a, NOW);
        for (const r of a.reasons) {
          // no houses from a rising sign that is not known, and no life-chapter dates
          expect(`${r.text} ${r.term}`).not.toMatch(/\bhouse\b|bhāva|chapter|daśā/);
          expect(r.houses).toHaveLength(0);
        }
        for (const w of a.windows) expect(w.why).not.toMatch(/chapter|house/);
        for (const c of a.changes) expect(c.text).not.toMatch(/chapter/);
        // one or two significators are all a standing answer rests on here: never "Strong"
        if (x.kind === "natal" || x.kind === "areas") expect(a.verdict).not.toBe("strong");
      }
    }
  });
});

describe("the voice", () => {
  it("never has the chart advise: a held-back season is described, with the door left open", () => {
    for (const patri of PATRIS) {
      for (const x of QUESTIONS.filter((k) => k.kind === "now")) {
        const a = answer(patri, x.id, NOW, DEFAULT_PRESET, { sky: SKY });
        expect(a.headline).not.toMatch(/advis/i);
        if (a.verdict === "gentle") expect(a.headline).toMatch(/slower season.*not a closed door\.$/);
      }
    }
  });
  it("names the three parts of Saturn's passage as the alerts and the dosha check do: first, middle, last", () => {
    for (const patri of PATRIS) {
      const a = answer(patri, "sade-sati", NOW, DEFAULT_PRESET, { sky: SKY });
      expect(textOf(a)).not.toMatch(/\b(opening|closing|middle) third\b|\bpeak\b/);
    }
  });
});

describe("the rules, on the reference chart (26 November 2026)", () => {
  const get = (id: string) => answer(reference, id, NOW, DEFAULT_PRESET, { sky: SKY });

  it("reads the running chapter from the engine's own daśā", () => {
    const cur = currentDasha(reference.dasha, NOW);
    const a = get("chapter-now");
    expect(cur?.md.lord).toBe("VE");
    expect(a.headline).toMatch(/Venus chapter/);
    expect(a.reasons[0]?.untilMs).toBe(cur?.md.endMs);
    const sub = a.changes.find((c) => /sub-chapter/.test(c.text));
    expect(sub?.atMs).toBe(cur?.ad.endMs);
  });

  it("names the next sub-chapter with its real dates", () => {
    const cur = currentDasha(reference.dasha, NOW);
    const next = currentDasha(reference.dasha, (cur?.ad.endMs ?? 0) + 1000);
    const a = get("chapter-next");
    expect(a.windows).toHaveLength(1);
    expect(a.windows[0]?.startMs).toBe(next?.ad.startMs);
    expect(a.windows[0]?.endMs).toBe(next?.ad.endMs);
  });

  it("says Saturn's long passage is running (Moon in Mīna, Saturn in Mīna) and when it ends", () => {
    const a = get("sade-sati");
    expect(a.headline).toMatch(/^Yes/);
    expect(a.headline).toMatch(/middle part/);
    expect(a.verdict).toBe("gentle");
    expect(a.windows[0]?.startMs).toBeLessThan(NOW);
    expect(a.windows[0]?.endMs).toBeGreaterThan(NOW);
    // said once, with how long it lasts and what softens it; never with fear
    expect(textOf(a)).toMatch(/patience/);
    expect(textOf(a)).not.toMatch(/fear|suffer|bad luck|misfortune/i);
  });

  it("counts Jupiter from the Moon as the gochara table does", () => {
    const tr = transitsAt(NOW, DEFAULT_PRESET);
    const h = ((tr.JU.sign - reference.grahas.MO.sign + 12) % 12) + 1;
    const a = get("guru-bala");
    expect(a.reasons[0]?.term).toContain(`${h}`);
    const kind = [2, 5, 7, 9, 11].includes(h);
    expect(a.headline).toMatch(kind ? /is with you now/ : /not with you just now/);
    // every window is a stretch where Jupiter is in a kind place
    for (const w of a.windows) {
      const mid = transitsAt((w.startMs + w.endMs) / 2, DEFAULT_PRESET);
      expect([2, 5, 7, 9, 11]).toContain(((mid.JU.sign - reference.grahas.MO.sign + 12) % 12) + 1);
    }
  });

  it("describes the lord of the house the question is about", () => {
    const a = get("partner-chart");
    // Lagna Mīna: the 7th is Kanyā, ruled by Mercury; Venus is the significator
    expect(a.reasons[0]?.text).toMatch(/^Mercury rules your 7th house/);
    expect(a.reasons.some((r) => /Venus, the natural significator of marriage/.test(r.text))).toBe(true);
    expect(a.focus.houses).toContain(7);
    expect(a.focus.grahas).toEqual(expect.arrayContaining(["ME", "VE"]));
  });

  it("keeps the chapter, Jupiter and Saturn in every 'is this a good time' answer", () => {
    for (const x of QUESTIONS.filter((k) => k.kind === "now")) {
      const ids = get(x.id).reasons.map((r) => r.id);
      expect(ids).toEqual(expect.arrayContaining(["dasha", "jupiter", "saturn"]));
    }
  });

  it("marks later conventions as such", () => {
    const a = get("abroad-chart");
    const rahu = a.reasons.find((r) => r.id === "karaka-RA");
    expect(rahu?.text).toMatch(/later tradition/);
    expect(rahu?.term).toMatch(/later convention/);
  });

  it("adds the not-advice line to money and property", () => {
    for (const x of QUESTIONS.filter((k) => k.group === "money")) expect(get(x.id).honest).toMatch(/not financial advice/);
    for (const x of QUESTIONS) expect(get(x.id).honest).toMatch(/choices|choose/);
  });
});

describe("the slow planets over the ten years", () => {
  it("gives Jupiter's sign intervals end to end, one sign apart, matching the transit engine", () => {
    const from = NOW;
    const to = NOW + ASK_YEARS * YEAR;
    const ivs = jupiterSignIntervals(from, to, DEFAULT_PRESET);
    expect(ivs[0]?.startMs).toBe(from);
    expect(ivs[ivs.length - 1]?.endMs).toBe(to);
    expect(ivs.length).toBeGreaterThanOrEqual(10);
    ivs.forEach((iv, i) => {
      expect(iv.endMs).toBeGreaterThan(iv.startMs);
      const prev = ivs[i - 1];
      if (prev) {
        expect(iv.startMs).toBe(prev.endMs);
        expect([1, 11]).toContain((iv.sign - prev.sign + 12) % 12);
      }
      expect(transitsAt((iv.startMs + iv.endMs) / 2, DEFAULT_PRESET).JU.sign).toBe(iv.sign);
    });
    // each crossing is found to within a few minutes
    for (const iv of ivs.slice(0, -1)) {
      expect(transitsAt(iv.endMs - 10 * 60_000, DEFAULT_PRESET).JU.sign).toBe(iv.sign);
      expect(transitsAt(iv.endMs + 10 * 60_000, DEFAULT_PRESET).JU.sign).not.toBe(iv.sign);
    }
  });
  it("carries Saturn from nine years back, as the engine's own search gives it", () => {
    expect(SKY.saturn).toEqual(saturnSignIntervals(NOW - 9 * YEAR, NOW + ASK_YEARS * YEAR, DEFAULT_PRESET));
    const tr = transitsAt(NOW, DEFAULT_PRESET);
    expect(SKY.jupiterLon).toBeCloseTo(tr.JU.lonSidereal, 3);
    expect(SKY.saturnLon).toBeCloseTo(tr.SA.lonSidereal, 3);
  });
  it("is plain data (it crosses to the background worker)", () => {
    expect(structuredClone(SKY)).toEqual(SKY);
    const a = answer(reference, "work-years", NOW, DEFAULT_PRESET, { sky: SKY });
    expect(structuredClone(a)).toEqual(a);
  });
});
