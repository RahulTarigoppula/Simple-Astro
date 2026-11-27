import { describe, expect, it } from "vitest";
import { BANNED_WORDS } from "../test/banned-words";
import {
  bestDates,
  EXCLUDED_CAP,
  EXCLUSION_LABEL,
  HOUSE_STARS,
  inChaturmasa,
  inPitriPaksha,
  JOURNEY_AVOID,
  JOURNEY_STARS,
  missingDates,
  nameList,
  OCCASIONS,
  type OccasionId,
  type OccasionPerson,
  type OccasionSky,
  occasionOf,
  occasionRules,
  occasionSkies,
  PERIODS,
  PERSON_CAP,
  starFit,
  tithiFit,
  WEDDING_STARS,
  WEEKDAY_FIT,
  weighOccasion,
  weighOccasions,
} from "./occasion";
import { starClassOf, tithiGroupOf } from "./pickday";
import { DEFAULT_PRESET, type SignIdx } from "./types";

const BLR = { lat: 12.9716, lon: 77.5946 };
const Z = "Asia/Kolkata";
const AT = Date.UTC(2026, 10, 17, 4); // Tue 17 Nov 2026, 09:30 IST
const istDay = (ms: number) => new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 10);
const ALL = OCCASIONS.map((o) => o.id);

// A made-up clean day: a Thursday, Śukla Pañcamī, Moon in Anurādhā (gentle; a wedding, house, naming,
// business and journey star), Sun in Makara, nothing in the way.
const H = 3_600_000;
const CLEAN: OccasionSky = {
  startMs: 0,
  noonMs: 12 * H,
  weekday: 4,
  tithi: { index: 5, name: "Śukla Pañcamī", group: "purna", newMoon: false },
  star: { index: 16, name: "Anurādhā", cls: "soft" },
  moonSign: 7,
  badYoga: null,
  vishti: null,
  sunriseMs: 6 * H,
  sunsetMs: 18 * H,
  nextSunriseMs: 30 * H,
  rahuKaal: [13.5 * H, 15 * H],
  abhijit: [11.6 * H, 12.4 * H],
  sunSign: 9,
  masa: 10,
  adhika: false,
  elongation: 54,
  guruAsta: false,
  shukraAsta: false,
  eclipse: null,
};
const withStar = (n: number, sky: OccasionSky = CLEAN): OccasionSky => ({
  ...sky,
  star: { index: n, name: `star ${n}`, cls: starClassOf(n) },
});
const withTithi = (index: number, sky: OccasionSky = CLEAN): OccasionSky => ({
  ...sky,
  tithi: { index, name: `tithi ${index}`, group: tithiGroupOf(index), newMoon: index === 30 },
});
/** A person for whom the made-up day's star is the n-th tārā and its Moon sign the h-th house. */
const personAt = (name: string, tara: number, house: number): OccasionPerson => ({
  id: name.toLowerCase(),
  name,
  nakshatra: (CLEAN.star.index - (tara - 1) + 27) % 27,
  sign: ((CLEAN.moonSign - (house - 1) + 12) % 12) as SignIdx,
});
const KIND = personAt("Asha", 2, 3);
const KIND2 = personAt("Ravi", 4, 7);
const TARA_ASIDE = personAt("Meera", 5, 3);
const CANDRA_ASIDE = personAt("Dev", 2, 8);

describe("the tables of each occasion", () => {
  it("a wedding takes the eleven stars and no other", () => {
    expect(WEDDING_STARS).toEqual([3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26]);
    for (let n = 0; n < 27; n++) expect(starFit("wedding", n, starClassOf(n)), `star ${n}`).toBe(WEDDING_STARS.includes(n) ? 1 : null);
  });

  it("entering a home takes the steady and gentle stars, tolerates quick and moving ones, excludes the rest", () => {
    expect(HOUSE_STARS).toEqual([3, 4, 11, 13, 16, 20, 25, 26]);
    for (let n = 0; n < 27; n++) {
      const c = starClassOf(n);
      const want = c === "fixed" || c === "soft" ? 1 : c === "swift" || c === "movable" ? 0 : null;
      expect(starFit("house", n, c), `star ${n}`).toBe(want);
    }
  });

  it("a vehicle goes by class: moving and quick first, gentle accepted, steady middling", () => {
    const fit = (n: number) => starFit("vehicle", n, starClassOf(n));
    expect([6, 14, 21, 22, 23, 0, 7, 12].map(fit)).toEqual(Array(8).fill(1));
    expect([4, 13, 16, 26].map(fit)).toEqual(Array(4).fill(0.5));
    expect([3, 11, 20, 25].map(fit)).toEqual(Array(4).fill(0));
    expect([1, 2, 5, 8, 9, 10, 15, 17, 18, 19, 24].map(fit)).toEqual(Array(11).fill(null));
  });

  it("a naming ceremony takes sixteen stars; a business the same sixteen with moving ones second", () => {
    const naming = Array.from({ length: 27 }, (_, n) => starFit("naming", n, starClassOf(n)));
    expect(naming.filter((v) => v === 1)).toHaveLength(16);
    expect(naming.filter((v) => v === null)).toHaveLength(11);
    const business = Array.from({ length: 27 }, (_, n) => starFit("business", n, starClassOf(n)));
    expect(business.filter((v) => v === 1)).toHaveLength(11);
    expect(business.filter((v) => v === 0.5)).toHaveLength(5);
    expect(business.filter((v) => v === null)).toHaveLength(11);
  });

  it("a journey puts nine stars first and excludes six", () => {
    expect(JOURNEY_STARS).toEqual([0, 4, 6, 7, 12, 16, 21, 22, 26]);
    expect(JOURNEY_AVOID).toEqual([1, 2, 5, 8, 9, 15]);
    for (let n = 0; n < 27; n++) {
      const v = starFit("journey", n, starClassOf(n));
      if (JOURNEY_STARS.includes(n)) expect(v).toBe(1);
      else if (JOURNEY_AVOID.includes(n)) expect(v).toBeNull();
      else expect(v === 0 || v === -0.5, `star ${n}`).toBe(true);
    }
  });

  it("the empty lunar days and the new Moon are excluded for every occasion, in both fortnights", () => {
    for (const o of ALL) {
      for (const t of [4, 9, 14, 19, 24, 29, 30]) expect(tithiFit(o, t), `${o} ${t}`).toBeNull();
      for (const t of [2, 3, 5, 7, 10]) expect(tithiFit(o, t), `${o} ${t}`).toBe(1);
      for (let t = 1; t <= 30; t++) {
        const v = tithiFit(o, t);
        if (v !== null) expect(Math.abs(v)).toBeLessThanOrEqual(1);
      }
    }
    // a wedding: the dark half counts in full only to its tenth day
    expect(tithiFit("wedding", 11)).toBe(1);
    expect(tithiFit("wedding", 26)).toBe(0);
    expect(tithiFit("wedding", 25)).toBe(1);
    expect(tithiFit("wedding", 1)).toBeLessThan(0);
    // a journey: the 6th, 8th, 12th and full Moon count against, without excluding
    expect([6, 8, 12, 15].map((t) => tithiFit("journey", t))).toEqual([-0.5, -0.5, -0.5, -0.5]);
    expect(tithiFit("house", 15)).toBe(0.5);
    expect(tithiFit("naming", 1)).toBe(1);
  });

  it("weekdays: Tuesday counts against a wedding without excluding it; Sunday and Tuesday are out for entering a home", () => {
    expect(WEEKDAY_FIT.wedding[2]).toBe(-1);
    expect(WEEKDAY_FIT.wedding.includes(null)).toBe(false);
    expect(WEEKDAY_FIT.house[0]).toBeNull();
    expect(WEEKDAY_FIT.house[2]).toBeNull();
    for (const o of ALL) {
      expect(WEEKDAY_FIT[o]).toHaveLength(7);
      for (const d of [1, 3, 4, 5]) expect(WEEKDAY_FIT[o][d]).toBe(1);
    }
    for (const o of ["vehicle", "naming", "business", "journey"] as const) expect(WEEKDAY_FIT[o].includes(null)).toBe(false);
  });

  it("knows the ancestors' fortnight and the four months from the lunar month and day", () => {
    const at = (masa: number, index: number, adhika = false) => ({ ...withTithi(index), masa, adhika });
    expect(inPitriPaksha(at(5, 16))).toBe(true);
    expect(inPitriPaksha(at(5, 30))).toBe(true);
    expect(inPitriPaksha(at(5, 15))).toBe(false);
    expect(inPitriPaksha(at(6, 20))).toBe(false);
    expect(inPitriPaksha(at(5, 20, true))).toBe(false);
    expect(inChaturmasa(at(3, 10))).toBe(false);
    expect(inChaturmasa(at(3, 11))).toBe(true);
    expect(inChaturmasa(at(5, 3))).toBe(true);
    expect(inChaturmasa(at(7, 10))).toBe(true);
    expect(inChaturmasa(at(7, 11))).toBe(false);
    expect(inChaturmasa(at(10, 5))).toBe(false);
  });
});

describe("weighing one day", () => {
  it("the clean day reads Strong for every occasion it suits, with nothing against it", () => {
    for (const o of ALL) {
      const d = weighOccasion(CLEAN, o, []);
      expect(d.excluded, o).toEqual([]);
      expect(d.against, o).toEqual([]);
      expect(d.tone, o).toBe("bright");
      expect(d.window, o).not.toBeNull();
      expect(d.for.map((r) => r.factor).sort()).toEqual(["star", "tithi", "weekday"]);
      for (const r of d.for) expect(r.term.length).toBeGreaterThan(0);
    }
  });

  it("a star outside the occasion's list excludes the day and it never reads Strong or Good", () => {
    const cases: Array<[OccasionId, number]> = [
      ["wedding", 7], // Puṣya: fine for most things, never for a wedding
      ["wedding", 21],
      ["house", 18],
      ["vehicle", 9],
      ["naming", 5],
      ["business", 2],
      ["journey", 8],
    ];
    for (const [o, n] of cases) {
      const d = weighOccasion(withStar(n), o, [KIND]);
      expect(d.excluded, `${o} ${n}`).toEqual(["star"]);
      expect(d.score).toBeLessThanOrEqual(EXCLUDED_CAP);
      expect(["mixed", "testing"]).toContain(d.tone);
      expect(d.against[0]).toMatchObject({ factor: "star", kind: "exclude" });
    }
  });

  it("an empty lunar day, the new Moon and an excluded weekday each exclude", () => {
    for (const o of ALL) {
      expect(weighOccasion(withTithi(9), o, []).excluded).toEqual(["tithi"]);
      expect(weighOccasion(withTithi(30), o, []).against[0]).toMatchObject({ factor: "tithi", term: "Amāvasyā", kind: "exclude" });
    }
    // a Tuesday wedding is kept, as the printed lists keep it, but never as Strong
    const tueWed = weighOccasion({ ...CLEAN, weekday: 2 }, "wedding", []);
    expect(tueWed.excluded).toEqual([]);
    expect(tueWed.tone).toBe("steady");
    expect(tueWed.against[0]).toMatchObject({ factor: "weekday", term: "Maṅgalavāra" });
    expect(tueWed.against[0]?.text).toContain("printed lists keep it");
    expect(weighOccasion({ ...CLEAN, weekday: 2 }, "house", []).excluded).toEqual(["weekday"]);
    expect(weighOccasion({ ...CLEAN, weekday: 0 }, "house", []).excluded).toEqual(["weekday"]);
    // elsewhere Tuesday counts against the day without excluding it
    const tue = weighOccasion({ ...CLEAN, weekday: 2 }, "vehicle", []);
    expect(tue.excluded).toEqual([]);
    expect(tue.against[0]).toMatchObject({ factor: "weekday", term: "Maṅgalavāra" });
    expect(tue.score).toBeLessThan(weighOccasion(CLEAN, "vehicle", []).score);
    expect(tue.tone).toBe("steady");
    expect(weighOccasion(withTithi(8), "journey", []).tone).toBe("steady");
    // a weekend wedding is accepted, a little under a Thursday one
    const sat = weighOccasion({ ...CLEAN, weekday: 6 }, "wedding", []);
    expect(sat.excluded).toEqual([]);
    expect(sat.tone).toBe("bright");
    expect(sat.score).toBeLessThan(weighOccasion(CLEAN, "wedding", []).score);
  });

  it("the flaws of the day exclude: Vyatīpāta, Vaidhṛti, Viṣṭi at midday, an eclipse seen from here", () => {
    for (const o of ALL) {
      expect(weighOccasion({ ...CLEAN, badYoga: "Vyatīpāta" }, o, []).excluded).toEqual(["yoga"]);
      expect(weighOccasion({ ...CLEAN, vishti: "noon" }, o, []).excluded).toEqual(["vishti"]);
      const ecl = weighOccasion({ ...CLEAN, eclipse: "lunar" }, o, []);
      expect(ecl.excluded).toEqual(["eclipse"]);
      expect(ecl.against[0]).toMatchObject({ factor: "eclipse", term: "Candra-grahaṇa" });
      const part = weighOccasion({ ...CLEAN, vishti: "part" }, o, []);
      expect(part.excluded).toEqual([]);
      expect(part.score).toBeLessThan(weighOccasion(CLEAN, o, []).score);
    }
  });

  it("the long periods exclude a wedding and a housewarming, and only those they apply to", () => {
    const periods = {
      adhika: { ...CLEAN, adhika: true },
      dhanus: { ...CLEAN, sunSign: 8 as SignIdx },
      guru: { ...CLEAN, guruAsta: true },
      shukra: { ...CLEAN, shukraAsta: true },
      pitri: { ...withTithi(20), masa: 5 }, // Kṛṣṇa Pañcamī of Bhādrapada
    } as const;
    for (const o of ALL)
      for (const [id, sky] of Object.entries(periods)) {
        const d = weighOccasion(sky, o, []);
        const applies = (PERIODS[o] as readonly string[]).includes(id);
        expect(d.excluded.includes(id as never), `${o} ${id}`).toBe(applies);
        if (applies) {
          expect(d.score).toBeLessThanOrEqual(EXCLUDED_CAP);
          expect(d.tone === "bright" || d.tone === "steady").toBe(false);
          expect(d.against.some((r) => r.factor === id && r.kind === "exclude")).toBe(true);
        } else expect(d.excluded).toEqual([]);
      }
    expect(PERIODS.wedding).toEqual(["adhika", "dhanus", "guru", "shukra", "pitri"]);
    expect(PERIODS.house).toEqual(PERIODS.wedding);
    expect(PERIODS.naming).toEqual([]);
    expect(PERIODS.journey).toEqual([]);
  });

  it("a regional custom is noted and marked as regional, excludes nothing, and is never Strong", () => {
    const four = weighOccasion({ ...CLEAN, masa: 4 }, "wedding", []);
    expect(four.excluded).toEqual([]);
    expect(four.regional).toBe(true);
    expect(four.against).toHaveLength(1);
    expect(four.against[0]).toMatchObject({ factor: "chaturmasa", kind: "regional" });
    expect(four.against[0]?.text).toMatch(/^Regional: /);
    expect(four.tone).toBe("steady");
    expect(four.score).toBe(PERSON_CAP);
    expect(bestDates([four, weighOccasion({ ...CLEAN, startMs: 24 * H, noonMs: 36 * H }, "wedding", [])])[1]).toBe(four);
    const mina = weighOccasion({ ...CLEAN, sunSign: 11 }, "house", []);
    expect(mina.against[0]).toMatchObject({ factor: "mina", kind: "regional" });
    expect(weighOccasion({ ...CLEAN, masa: 4, sunSign: 11 }, "journey", []).regional).toBe(false);
  });
});

describe("the people involved", () => {
  it("gives a row for each person, in order, counted from their own birth", () => {
    const d = weighOccasion(CLEAN, "wedding", [KIND, KIND2]);
    expect(d.people.map((p) => [p.name, p.tara, p.candraHouse, p.stand])).toEqual([
      ["Asha", 2, 3, "favoured"],
      ["Ravi", 4, 7, "favoured"],
    ]);
    expect(d.people[0]).toMatchObject({
      taraName: "Sampat",
      text: "Star kind, Moon supportive",
      term: "Sampat tārā · Moon 3rd from birth sign",
    });
    expect(d.tone).toBe("bright");
    expect(d.for.some((r) => r.factor === "person" && r.text.includes("Asha and Ravi alike"))).toBe(true);
    expect(weighOccasion(CLEAN, "wedding", []).people).toEqual([]);
  });

  it("a day set aside for either partner is never Strong, and says for whom", () => {
    for (const other of [TARA_ASIDE, CANDRA_ASIDE]) {
      for (const pair of [
        [KIND, other],
        [other, KIND],
      ]) {
        const d = weighOccasion(CLEAN, "wedding", pair);
        expect(d.personAside).toBe(true);
        expect(d.excluded).toEqual([]);
        expect(d.score).toBeLessThanOrEqual(PERSON_CAP);
        expect(d.tone).not.toBe("bright");
        expect(d.people.find((p) => p.id === other.id)?.stand).toBe("aside");
        expect(d.people.find((p) => p.id === KIND.id)?.stand).toBe("favoured");
        expect(d.against.some((r) => r.kind === "person" && r.text.startsWith(`For ${other.name},`))).toBe(true);
      }
    }
    expect(weighOccasion(CLEAN, "wedding", [KIND, TARA_ASIDE]).against[0]).toMatchObject({ factor: "tara", term: "Pratyari tārā (5th)" });
    expect(weighOccasion(CLEAN, "wedding", [KIND, CANDRA_ASIDE]).against[0]).toMatchObject({ factor: "candra", term: "Candra-bala · 8th" });
  });

  it("weighs everyone: the more people a day is unkind to, the lower it stands", () => {
    const both = weighOccasion(CLEAN, "wedding", [KIND, KIND2]).score;
    const fair = weighOccasion(CLEAN, "wedding", [KIND, personAt("Uma", 1, 2)]); // own birth star, neutral Moon
    const three = weighOccasion({ ...CLEAN, vishti: "part" }, "journey", [KIND, KIND2, TARA_ASIDE]);
    const two = weighOccasion({ ...CLEAN, vishti: "part" }, "journey", [KIND, TARA_ASIDE, CANDRA_ASIDE]);
    expect(fair.score).toBeLessThan(both);
    expect(fair.personAside).toBe(false);
    expect(fair.people[1]).toMatchObject({ stand: "fair", text: "Own birth star, Moon neutral" });
    expect(fair.tone).toBe("bright");
    expect(three.people).toHaveLength(3);
    // raw scores before the cap differ; both are capped under Strong
    expect(two.score).toBeLessThanOrEqual(three.score);
    expect(three.score).toBeLessThanOrEqual(PERSON_CAP);
    // a single person: the same day, personal
    const one = weighOccasion(CLEAN, "naming", [TARA_ASIDE]);
    expect(one.tone).not.toBe("bright");
    expect(one.people).toHaveLength(1);
  });

  it("keeps every score within 0 and 1, and no excluded or set-aside day ever reads Strong", () => {
    for (const o of ALL)
      for (let t = 1; t <= 30; t++)
        for (let wd = 0; wd < 7; wd++)
          for (let n = 0; n < 27; n += 2) {
            const sky: OccasionSky = {
              ...withStar(n, withTithi(t)),
              weekday: wd as OccasionSky["weekday"],
              badYoga: t % 11 === 0 ? "Vaidhṛti" : null,
              vishti: n % 9 === 0 ? "noon" : n % 5 === 0 ? "part" : null,
              guruAsta: t === 7,
              sunSign: (wd === 3 ? 8 : 9) as SignIdx,
              masa: t % 12,
            };
            for (const ppl of [[], [personAt("A", (n % 9) + 1, (t % 12) + 1)], [KIND, personAt("B", (t % 9) + 1, (n % 12) + 1)]]) {
              const d = weighOccasion(sky, o, ppl);
              expect(d.score).toBeGreaterThanOrEqual(0);
              expect(d.score).toBeLessThanOrEqual(1);
              if (d.excluded.length) expect(d.tone === "bright" || d.tone === "steady").toBe(false);
              if (d.personAside) expect(d.tone).not.toBe("bright");
              expect(d.excluded.length > 0).toBe(d.against.some((r) => r.kind === "exclude"));
            }
          }
  });
});

describe("the dates offered and the dates missing", () => {
  const sky = (day: number, over: Partial<OccasionSky>): OccasionSky => ({
    ...CLEAN,
    ...over,
    startMs: day * 24 * H,
    noonMs: day * 24 * H + 12 * H,
  });
  const skies = [
    sky(0, { weekday: 4, star: { index: 7, name: "Puṣya", cls: "swift" } }), // excluded: star
    sky(1, { weekday: 0, tithi: { index: 6, name: "Śukla Ṣaṣṭhī", group: "nanda", newMoon: false } }), // Good: a weak lunar day on a Sunday
    sky(2, { weekday: 6 }), // Strong, a Saturday
    sky(3, { weekday: 0, guruAsta: true, shukraAsta: true }), // excluded twice
    sky(4, { weekday: 1 }), // Strong
    sky(5, { weekday: 2 }), // Tuesday: Good at best
    sky(6, { weekday: 3, badYoga: "Vaidhṛti" }), // excluded
  ];
  const days = weighOccasions(skies, "wedding", []);

  it("offers no excluded date; Strong ones first, soonest first", () => {
    const list = bestDates(days);
    expect(list.map((d) => d.startMs / (24 * H))).toEqual([2, 4, 1, 5]);
    expect(list.every((d) => d.excluded.length === 0)).toBe(true);
    expect(list.slice(0, 2).every((d) => d.tone === "bright")).toBe(true);
    expect(list[2]?.tone).toBe("steady");
    expect(list[3]?.tone).toBe("steady");
    expect(bestDates(days, { weekendsOnly: true }).map((d) => d.startMs / (24 * H))).toEqual([2, 1]);
  });

  it("counts why dates are missing, per rule", () => {
    const m = missingDates(days);
    expect(m.total).toBe(7);
    expect(m.excluded).toBe(3);
    expect(m.weekdays).toBe(0);
    expect(Object.fromEntries(m.by.map((x) => [x.id, x.count]))).toEqual({ star: 1, guru: 1, shukra: 1, yoga: 1 });
    for (const x of m.by) expect(EXCLUSION_LABEL[x.id].text.length).toBeGreaterThan(0);
    expect(missingDates(days, { weekendsOnly: true }).weekdays).toBe(4);
    const withPeople = missingDates(weighOccasions(skies, "wedding", [KIND, TARA_ASIDE]));
    expect(withPeople.personAside).toBe(4);
  });
});

describe("the real sky for the reference place", () => {
  const skies = occasionSkies(AT, 200, BLR, Z, DEFAULT_PRESET);

  it("reads every civil day with the Sun's sign, the lunar month and the Moon's phase", () => {
    expect(skies).toHaveLength(200);
    expect(istDay(skies[0]?.startMs ?? 0)).toBe("2026-11-17");
    for (const s of skies) {
      expect(s.masa).toBeGreaterThanOrEqual(0);
      expect(s.masa).toBeLessThanOrEqual(11);
      expect(s.elongation).toBeGreaterThanOrEqual(0);
      expect(s.elongation).toBeLessThan(360);
      // the Moon − Sun angle agrees with the lunar day read at noon
      expect(Math.floor(s.elongation / 12) + 1).toBe(s.tithi.index);
    }
    // the Sun is in Dhanus from about 16 December to 14 January
    const dhanus = skies.filter((s) => s.sunSign === 8).map((s) => istDay(s.startMs));
    expect(dhanus[0]).toBe("2026-12-16");
    expect(dhanus[dhanus.length - 1]).toBe("2027-01-14");
    expect(occasionSkies(AT, 200, BLR, Z, DEFAULT_PRESET)).toEqual(skies);
  });

  it("the next Strong wedding dates, for anyone (a change here is a change of rules)", () => {
    const days = weighOccasions(skies, "wedding", []);
    const strong = bestDates(days)
      .filter((d) => d.tone === "bright")
      .map((d) => istDay(d.startMs));
    expect(strong).toMatchSnapshot();
    expect(strong.length).toBeGreaterThan(5);
    // none in Dhanur-māsa, no Strong Tuesday or regional day, all under a wedding star
    for (const d of bestDates(days)) {
      expect(d.sky.sunSign).not.toBe(8);
      if (d.sky.weekday === 2 || d.regional) expect(d.tone).not.toBe("bright");
      expect(WEDDING_STARS).toContain(d.sky.star.index);
      expect(d.sky.guruAsta || d.sky.shukraAsta).toBe(false);
    }
    const m = missingDates(days);
    expect(m.by.find((x) => x.id === "dhanus")?.count).toBe(30);
    expect(m.by[0]?.id).toBe("star");
    expect(m.excluded).toBeGreaterThan(100);
  });

  it("every occasion ranks the same sky differently", () => {
    const seen = new Set(
      ALL.map((o) =>
        weighOccasions(skies.slice(0, 60), o, [])
          .map((d) => d.score.toFixed(3))
          .join(),
      ),
    );
    expect(seen.size).toBe(6);
  });
});

describe("words", () => {
  it("states each occasion's rules, with the regional and customary ones marked", () => {
    for (const o of OCCASIONS) {
      const rules = occasionRules(o.id);
      expect(rules.length).toBeGreaterThanOrEqual(5);
      expect(rules.slice(0, 4).some((r) => r.head === "The Moon's star.")).toBe(true);
      for (const p of PERIODS[o.id])
        expect(rules.some((r) => r.term.includes(EXCLUSION_LABEL[p].term.split(" (")[0] as string))).toBe(true);
      expect(occasionOf(o.id)).toBe(o);
    }
    expect(occasionRules("wedding").filter((r) => r.kind === "regional")).toHaveLength(2);
    expect(occasionRules("naming")[0]).toMatchObject({ head: "The customary day.", kind: "custom" });
    expect(occasionRules("journey").some((r) => r.term === "Dik-śūla")).toBe(true);
    expect(occasionOf("nonsense").id).toBe("wedding");
    expect(nameList(["A"])).toBe("A");
    expect(nameList(["A", "B", "C"])).toBe("A, B and C");
  });

  it("uses careful words throughout", () => {
    const skies = [
      CLEAN,
      withStar(8),
      withTithi(30),
      withTithi(9),
      { ...CLEAN, weekday: 2 as const, badYoga: "Vyatīpāta", vishti: "noon" as const, eclipse: "solar" as const },
      { ...CLEAN, vishti: "part" as const, adhika: true, guruAsta: true, shukraAsta: true, sunSign: 8 as SignIdx },
      { ...withTithi(20), masa: 5, sunSign: 11 as SignIdx },
    ];
    let text = JSON.stringify([OCCASIONS, EXCLUSION_LABEL]);
    for (const o of ALL) {
      text += JSON.stringify(occasionRules(o));
      for (const s of skies) {
        const d = weighOccasion(s, o, [KIND, TARA_ASIDE, CANDRA_ASIDE]);
        text += JSON.stringify([d.for, d.against, d.people]);
      }
    }
    const low = text.toLowerCase();
    for (const w of [...BANNED_WORDS, "you will", "guarantee", "inauspicious", "unlucky", "bad day"]) expect(low, w).not.toContain(w);
  });
});

describe("Strong needs a favoured star", () => {
  it("a middling star holds an otherwise clean day at Good", () => {
    // Punarvasu (moving) for entering a home; Rohiṇī (steady) for a vehicle; Svātī for a journey
    for (const [o, n] of [
      ["house", 6],
      ["vehicle", 3],
      ["journey", 14],
    ] as const) {
      const d = weighOccasion(withStar(n), o, [KIND]);
      expect(d.excluded, o).toEqual([]);
      expect(d.score, o).toBeLessThanOrEqual(PERSON_CAP);
      expect(d.tone, o).toBe("steady");
    }
  });
});
