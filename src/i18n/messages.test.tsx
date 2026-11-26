// The message tables: every key in every language, the same placeholders, plural pairs kept, nothing
// left in English by accident, clock times that cannot be mistaken, and the names tables whole.
import { describe, expect, it } from "vitest";
import { civilDate, dayPart, fmtDate, type Key, LANGS, type Lang, monthNames, speakable, TABLES, timeWords, translate } from "./index";
import { NAMES } from "./names";
import { isTranslatedRoute } from "./routes";

const NATIVE: readonly Exclude<Lang, "en">[] = ["te", "hi", "ta"];
const en = TABLES.en as Record<Key, string>;
const KEYS = Object.keys(en) as Key[];
const SCRIPT: Record<Exclude<Lang, "en">, RegExp> = { te: /[ఀ-౿]/, hi: /[ऀ-ॿ]/, ta: /[஀-௿]/ };
const vars = (s: string): string[] => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? ""))].sort();

/** Placeholders a translation may leave out on purpose (the Western sign name beside the native one). */
const MAY_DROP: Partial<Record<Key, readonly string[]>> = { "ev.sank.n": ["western"], "ev.ingress.n": ["western"] };
/** Messages that are only punctuation, digits and placeholders, or a technical token kept in Latin on purpose. */
const NO_WORDS = (s: string) => !/[A-Za-z]{3,}/.test(s.replace(/\{\w+\}/g, ""));
const LATIN_ON_PURPOSE: readonly Key[] = ["leaf.strip.manual"];

describe("the message tables", () => {
  it("every language has every key, and no key English does not have", () => {
    for (const lang of NATIVE) {
      const table = TABLES[lang];
      expect(KEYS.filter((k) => !k.startsWith("opt.") && table[k] === undefined)).toEqual([]);
      expect(Object.keys(table).filter((k) => !(k in en))).toEqual([]);
    }
  });

  it("a translation uses exactly the placeholders English uses", () => {
    const wrong: string[] = [];
    for (const lang of NATIVE)
      for (const k of KEYS) {
        const mine = vars(TABLES[lang][k] ?? "");
        const theirs = vars(en[k]);
        const drop = MAY_DROP[k] ?? [];
        if (mine.some((v) => !theirs.includes(v)) || theirs.some((v) => !mine.includes(v) && !drop.includes(v))) wrong.push(`${lang}:${k}`);
      }
    expect(wrong).toEqual([]);
  });

  it("plural pairs stay pairs", () => {
    for (const k of KEYS.filter((x) => en[x].includes("|"))) for (const lang of NATIVE) expect(TABLES[lang][k]?.split("|")).toHaveLength(2);
    expect(translate("en", "find.count", { n: 1 })).toBe("1 result");
    expect(translate("en", "find.count", { n: 4 })).toBe("4 results");
    expect(translate("te", "fest.n.festivals", { n: 1 })).toBe("1 పండుగ");
    expect(translate("te", "fest.n.festivals", { n: 3 })).toBe("3 పండుగలు");
  });

  it("nothing is left in English, and each language is written in its own script", () => {
    const leftovers: string[] = [];
    for (const lang of NATIVE)
      for (const k of KEYS) {
        const v = TABLES[lang][k] ?? "";
        if (v === "" || NO_WORDS(v) || LATIN_ON_PURPOSE.includes(k)) continue;
        if (!SCRIPT[lang].test(v)) leftovers.push(`${lang}:${k}`);
        if (v === en[k]) leftovers.push(`${lang}:${k} (same as English)`);
      }
    expect(leftovers).toEqual([]);
  });

  it("a key a language lacks falls back to English, and an unknown placeholder is left as written", () => {
    const te = TABLES.te as Record<string, string | undefined>;
    const kept = te["c.back"];
    te["c.back"] = undefined;
    delete te["c.back"];
    try {
      expect(translate("te", "c.back")).toBe("Back");
    } finally {
      te["c.back"] = kept;
    }
    expect(translate("en", "home.hello", { greeting: "Good morning" })).toBe("Good morning, {name}");
  });

  it("the four words of the scale are four different words in every language", () => {
    for (const lang of LANGS) {
      const words = (["bright", "steady", "mixed", "testing"] as const).map((x) => translate(lang, `tone.${x}`));
      expect(new Set(words).size).toBe(4);
    }
  });
});

describe("clock times and dates", () => {
  it("no two hours of the day read alike, in any language", () => {
    for (const lang of LANGS) {
      const all = Array.from({ length: 24 }, (_, h) => timeWords(lang, h, 25));
      expect(new Set(all).size).toBe(24);
    }
  });

  it("says the part of the day in words instead of am and pm", () => {
    expect(timeWords("en", 7, 25)).toBe("7:25 am");
    expect(timeWords("te", 7, 25)).toBe("ఉదయం 7:25");
    expect(timeWords("te", 19, 25)).toBe("రాత్రి 7:25");
    expect(timeWords("hi", 16, 5)).toBe("शाम 4:05");
    expect(timeWords("hi", 0, 30)).toBe("रात 12:30");
    expect(timeWords("ta", 13, 0)).toBe("பிற்பகல் 1:00");
    expect(timeWords("ta", 21, 10)).toBe("இரவு 9:10");
    // morning and evening can never be confused: every am hour and its pm twin name different parts of the day
    for (const lang of NATIVE) for (let h = 0; h < 12; h++) expect(dayPart(lang, h)).not.toBe(dayPart(lang, h + 12));
  });

  it("weekday and month names come from the device, digits stay Latin", () => {
    const at = Date.UTC(2026, 10, 26, 6);
    for (const lang of NATIVE) {
      const s = fmtDate(lang, at, "Asia/Kolkata", { weekday: "long", day: "numeric", month: "long" });
      expect(s).toMatch(SCRIPT[lang]);
      expect(s).toMatch(/26/);
      expect(monthNames(lang)).toHaveLength(12);
      expect(new Set(monthNames(lang)).size).toBe(12);
      expect(civilDate(lang, 1994, 3, 14, { weekday: "long", day: "numeric", month: "long", year: "numeric" })).toMatch(
        /14.*1994|1994.*14/,
      );
    }
    expect(fmtDate("en", at, "Asia/Kolkata", { weekday: "long", day: "numeric", month: "long" })).toBe("Thursday 26 November");
    expect(fmtDate("te", at, "Asia/Kolkata", { weekday: "long" })).toBe("గురువారం");
    expect(fmtDate("hi", at, "Asia/Kolkata", { weekday: "long" })).toBe("गुरुवार");
    expect(fmtDate("ta", at, "Asia/Kolkata", { weekday: "long" })).toBe("வியாழன்");
  });
});

describe("the names tables", () => {
  it("are whole: 12 signs, 27 stars, 15 lunar days, 7 weekdays, 27 yogas, 12 months, 6 seasons, 9 planets", () => {
    for (const lang of NATIVE) {
      expect(NAMES.RASHI[lang]).toHaveLength(12);
      expect(NAMES.NAKSHATRA[lang]).toHaveLength(27);
      expect(NAMES.TITHI[lang]).toHaveLength(15);
      expect(NAMES.WEEKDAY[lang]).toHaveLength(7);
      expect(NAMES.YOGA[lang]).toHaveLength(27);
      expect(NAMES.MASA[lang]).toHaveLength(12);
      expect(NAMES.RITU[lang]).toHaveLength(6);
      expect(Object.keys(NAMES.GRAHA[lang])).toHaveLength(9);
      expect(Object.keys(NAMES.HORA[lang])).toHaveLength(9);
      for (const list of [
        NAMES.RASHI[lang],
        NAMES.NAKSHATRA[lang],
        NAMES.TITHI[lang],
        NAMES.WEEKDAY[lang],
        NAMES.YOGA[lang],
        NAMES.MASA[lang],
      ]) {
        expect(new Set(list).size).toBe(list.length);
        for (const name of list) expect(name).toMatch(SCRIPT[lang]);
      }
    }
    expect(Object.keys(NAMES.KARANA)).toHaveLength(11);
    expect(Object.keys(NAMES.CHOGHADIYA)).toHaveLength(7);
  });
});

describe("helpers", () => {
  it("marks sentences for the read-aloud voice of their language, and leaves English as plain strings", () => {
    expect(speakable("en", ["One.", "", "Two."])).toEqual(["One.", "Two."]);
    expect(speakable("te", ["ఒకటి.", false, "రెండు."])).toEqual([
      { text: "ఒకటి.", lang: "te" },
      { text: "రెండు.", lang: "te" },
    ]);
  });

  it("knows which screens are translated", () => {
    for (const path of ["/", "/today", "/festivals", "/tools", "/leaf/new", "/leaf/abc/edit"]) expect(isTranslatedRoute(path)).toBe(true);
    for (const path of ["/forecast/abc", "/patri/abc", "/drawer", "/milan", "/toolsmith"]) expect(isTranslatedRoute(path)).toBe(false);
  });
});
