// Every phrase the engine can put on a translated screen has a translation. The tables are walked
// (and "Pick a good day" is driven through every lunar day, weekday, star, tārā, Moon house and flaw),
// so adding a phrase to the engine without translating it fails here. Also: how often a forecast
// headline can be rebuilt in each language over 400 days, and that English is exactly what it was.
import { describe, expect, it } from "vitest";
import { FESTIVALS, festivalsBetween } from "../../engine/festivals";
import { forecast } from "../../engine/forecast";
import { computePatri, REFERENCE_PROFILE } from "../../engine/patri";
import { AREAS } from "../../engine/personal";
import { ACTIVITIES, type DaySky, scoreDay, starClassOf, tithiGroupOf } from "../../engine/pickday";
import { DEFAULT_PRESET, GRAHA_IDS } from "../../engine/types";
import { type Key, type Lang, translate } from "../core";
import { DAY_COLOUR, dayColour, EASY_ON, GOOD_FOR, guideItem, headlineL } from "./day";
import { FESTIVAL_NAME, FESTIVAL_NOTE, festivalNameL, festivalNoteL } from "./festivals";
import { pickReasonL } from "./pick";

const NATIVE: readonly Exclude<Lang, "en">[] = ["te", "hi", "ta"];
const SCRIPT: Record<Exclude<Lang, "en">, RegExp> = { te: /[ఀ-౿]/, hi: /[ऀ-ॿ]/, ta: /[஀-௿]/ };
const DAY = 86_400_000;
const BLR = { lat: 12.9716, lon: 77.5946 };
const IST = "Asia/Kolkata";

describe("the day guide", () => {
  it("every 'good for' and 'go easy on' item of every life area is translated", () => {
    for (const a of AREAS)
      for (const lang of NATIVE) {
        expect(GOOD_FOR[a.id][lang]).toMatch(SCRIPT[lang]);
        expect(EASY_ON[a.id][lang]).toMatch(SCRIPT[lang]);
        expect(guideItem(lang, a.good)).toBe(GOOD_FOR[a.id][lang]);
        expect(guideItem(lang, a.easy)).toBe(EASY_ON[a.id][lang]);
      }
    // English is the engine's own phrase, untouched; so is a phrase this map has never seen
    expect(guideItem("en", AREAS[0]?.good ?? "")).toBe(AREAS[0]?.good);
    expect(guideItem("te", "something new")).toBe("something new");
  });

  it("the life areas and the day's colour", () => {
    for (const a of AREAS) {
      expect(translate("en", `area.${a.id}`)).toBe(a.label);
      for (const lang of NATIVE) expect(translate(lang, `area.${a.id}`)).toMatch(SCRIPT[lang]);
    }
    for (const g of GRAHA_IDS)
      for (const lang of NATIVE) {
        expect(DAY_COLOUR[g][lang]).toMatch(SCRIPT[lang]);
        expect(dayColour(lang, g, "red")).toBe(DAY_COLOUR[g][lang]);
      }
    expect(dayColour("en", "SU", "red or orange")).toBe("red or orange");
  });
});

describe("what a person may want to do", () => {
  it("English is word for word the engine's labels and phrases", () => {
    for (const a of ACTIVITIES) {
      expect(translate("en", `act.${a.id}`)).toBe(a.label);
      expect(translate("en", `act.see.${a.id}`)).toBe(`See the best days ${a.phrase}`);
      expect(translate("en", `act.pick.${a.id}`)).toBe(`Pick a good day ${a.phrase}`);
      for (const lang of NATIVE)
        for (const key of [`act.${a.id}`, `act.see.${a.id}`, `act.pick.${a.id}`] as Key[])
          expect(translate(lang, key)).toMatch(SCRIPT[lang]);
    }
  });
});

/** A day's sky made by hand: only the things the verdict reads. */
function sky(o: {
  tithi: number;
  weekday: number;
  star: number;
  moonSign: number;
  badYoga?: boolean;
  vishti?: "noon" | "part" | null;
}): DaySky {
  const start = Date.UTC(2026, 0, 1);
  return {
    startMs: start,
    noonMs: start + DAY / 2,
    weekday: o.weekday as DaySky["weekday"],
    tithi: { index: o.tithi, name: "x", group: tithiGroupOf(o.tithi), newMoon: o.tithi === 30 },
    star: { index: o.star, name: "x", cls: starClassOf(o.star) },
    moonSign: o.moonSign as DaySky["moonSign"],
    badYoga: o.badYoga ? "Vyatīpāta" : null,
    vishti: o.vishti ?? null,
    sunriseMs: start + 6 * 3_600_000,
    sunsetMs: start + 18 * 3_600_000,
    nextSunriseMs: start + 30 * 3_600_000,
    rahuKaal: [start + 15 * 3_600_000, start + 16.5 * 3_600_000],
    abhijit: [start + 11.6 * 3_600_000, start + 12.4 * 3_600_000],
  };
}

describe("the reasons for and against a day", () => {
  const person = { nakshatra: 0, sign: 0 as const };
  const seen = new Set<string>();
  const collect = (s: DaySky) => {
    for (const a of ACTIVITIES)
      for (const who of [person, null]) {
        const d = scoreDay(s, a.id, who);
        for (const r of [...d.for, ...d.against]) seen.add(r.text);
      }
  };
  for (let tithi = 1; tithi <= 30; tithi++) for (let wd = 0; wd < 7; wd++) collect(sky({ tithi, weekday: wd, star: 3, moonSign: 0 }));
  for (let star = 0; star < 27; star++) for (let sign = 0; sign < 12; sign++) collect(sky({ tithi: 2, weekday: 1, star, moonSign: sign }));
  collect(sky({ tithi: 2, weekday: 1, star: 3, moonSign: 0, badYoga: true, vishti: "noon" }));
  collect(sky({ tithi: 2, weekday: 1, star: 3, moonSign: 0, vishti: "part" }));

  it("the engine was driven through all of its sentences", () => {
    // 2 set-aside lunar days + 4 groups × 2 fits, 7 weekdays × up to 3 verdicts, the star classes, tārā, Candra, the flaws
    expect(seen.size).toBeGreaterThanOrEqual(35);
    expect([...seen].some((s) => s.includes("new Moon"))).toBe(true);
    expect([...seen].some((s) => s.includes("12th sign"))).toBe(true);
    expect([...seen].some((s) => s.includes("Part of the daylight"))).toBe(true);
  });

  it("every one of them is translated, in all three languages", () => {
    const missing: string[] = [];
    for (const text of seen)
      for (const lang of NATIVE) {
        const said = pickReasonL(lang, text);
        if (said === null || !SCRIPT[lang].test(said) || /[A-Za-z]{4,}/.test(said)) missing.push(`${lang}: ${text}`);
      }
    expect(missing).toEqual([]);
    expect(pickReasonL("en", [...seen][0] ?? "")).toBeNull();
    expect(pickReasonL("te", "A sentence the engine never wrote.")).toBeNull();
  });
});

describe("the forecast headline", () => {
  const patri = computePatri(REFERENCE_PROFILE, DEFAULT_PRESET, 0);
  const from = Date.UTC(2026, 10, 1, 6);

  it("is rebuilt from the forecast's own structure on every one of 400 days, in all three languages", () => {
    const mapped: Record<string, number> = { te: 0, hi: 0, ta: 0 };
    const tones = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const f = forecast(patri, "day", from + i * DAY, IST, DEFAULT_PRESET, BLR);
      tones.add(f.tone);
      // the structure the translation is rebuilt from is the structure of the English sentence
      expect(f.headline.includes(" helps with ")).toBe(f.lines.some((l) => l.favourable));
      expect(f.headline.includes(" asks for care with ")).toBe(f.lines.some((l) => !l.favourable));
      for (const lang of NATIVE) {
        const said = headlineL(lang, f);
        if (said !== null && SCRIPT[lang].test(said) && !/[A-Za-z]{3,}/.test(said)) mapped[lang] = (mapped[lang] ?? 0) + 1;
      }
      expect(headlineL("en", f)).toBeNull();
    }
    // coverage, for the lead: days out of 400 whose headline is shown in the language (the rest would show English)
    expect(mapped).toEqual({ te: 400, hi: 400, ta: 400 });
    expect(tones.size).toBeGreaterThanOrEqual(3);
  }, 60_000);

  it("leaves the longer periods to English for now (none of them is on a translated screen)", () => {
    for (const period of ["week", "month", "quarter", "year"] as const) {
      const f = forecast(patri, period, from, IST, DEFAULT_PRESET, BLR);
      expect(headlineL("te", f)).toBeNull();
    }
  }, 60_000);
});

describe("festivals", () => {
  it("every festival of the table has a name and a sentence in all three languages", () => {
    for (const f of FESTIVALS)
      for (const lang of NATIVE) {
        expect(FESTIVAL_NAME[f.id]?.[lang], `${f.id} name ${lang}`).toMatch(SCRIPT[lang]);
        expect(FESTIVAL_NOTE[f.id]?.[lang], `${f.id} note ${lang}`).toMatch(SCRIPT[lang]);
      }
  });

  it("every row of a real year (festivals, fasts, the Sun's sign changes, eclipses) is named and explained", () => {
    const from = Date.UTC(2026, 10, 1);
    const rows = festivalsBetween(from, from + 400 * DAY, BLR, IST, DEFAULT_PRESET);
    expect(rows.length).toBeGreaterThan(100);
    const missing: string[] = [];
    for (const f of rows)
      for (const lang of NATIVE) {
        if (!SCRIPT[lang].test(festivalNameL(lang, f))) missing.push(`${lang} name: ${f.id} ${f.name}`);
        const note = festivalNoteL(lang, f);
        if (note === null || !SCRIPT[lang].test(note)) missing.push(`${lang} note: ${f.id} ${f.note}`);
      }
    expect([...new Set(missing)]).toEqual([]);
    const diwali = rows.find((f) => f.id === "diwali");
    expect(diwali && festivalNameL("te", diwali)).toBe("దీపావళి");
    expect(diwali && festivalNameL("en", diwali)).toBe("Diwali");
  }, 120_000);
});
