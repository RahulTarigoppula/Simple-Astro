import { describe, expect, it } from "vitest";
import { NAME_SOUNDS, nameSounds } from "../engine/namesounds";
import { BANNED_WORDS } from "../test/banned-words";
import { ALL_NAMES, FEW, foldName, NAMES_BY_SOUND, namesFor, nearestSounds, ORIGIN_LABEL, plainOf, searchNames, soundOf } from "./names";

const SOUNDS = new Set(NAME_SOUNDS.flat());

// ── a rough reading of a Devanagari spelling as its consonants, to catch a slip between the two spellings ──
const DEVA: Record<string, string> = {
  क: "k",
  ख: "kh",
  ग: "g",
  घ: "gh",
  ङ: "n",
  च: "c",
  छ: "C",
  ज: "j",
  झ: "jh",
  ञ: "n",
  ट: "t",
  ठ: "th",
  ड: "d",
  ढ: "dh",
  ण: "n",
  त: "t",
  थ: "th",
  द: "d",
  ध: "dh",
  न: "n",
  प: "p",
  फ: "ph",
  ब: "b",
  भ: "bh",
  म: "n",
  य: "y",
  र: "r",
  ल: "l",
  ळ: "l",
  व: "v",
  श: "sh",
  ष: "sh",
  स: "s",
  ह: "h",
  ऋ: "r",
  "ृ": "r",
  "ं": "n",
  "ँ": "n",
};
const squeeze = (s: string) => s.replace(/(.)\1+/g, "$1");
const bonesOfDeva = (s: string) => squeeze([...s.replace(/़/g, "")].map((ch) => DEVA[ch] ?? "").join(""));
const bonesOfLatin = (s: string) =>
  squeeze(
    plainOf(s)
      .toLowerCase()
      .replace(/chh/g, "C")
      .replace(/ch/g, "c")
      .replace(/zh/g, "l")
      .replace(/w/g, "v")
      .replace(/m/g, "n")
      .replace(/[aeiou]/g, ""),
  );

describe("the list of names", () => {
  it("is a real list: several hundred names, for girls, boys and either", () => {
    expect(ALL_NAMES.length).toBeGreaterThan(900);
    for (const g of ["girl", "boy", "either"] as const) expect(ALL_NAMES.some((n) => n.gender === g)).toBe(true);
    for (const o of ["sa", "ta", "te"] as const) expect(ALL_NAMES.some((n) => n.origin === o)).toBe(true);
  });

  it("files every name under a sound of the old table", () => {
    for (const sound of Object.keys(NAMES_BY_SOUND)) expect(SOUNDS.has(sound), sound).toBe(true);
    for (const n of ALL_NAMES) expect(SOUNDS.has(n.sound), n.name).toBe(true);
  });

  it("files each name under the sound it really begins with", () => {
    const wrong = ALL_NAMES.filter((n) => soundOf(n.name) !== n.sound).map(
      (n) => `${n.name} is under ${n.sound}, begins ${soundOf(n.name)}`,
    );
    expect(wrong).toEqual([]);
  });

  it("has every field, a known gender and a known origin", () => {
    for (const n of ALL_NAMES) {
      expect(n.name.length, n.name).toBeGreaterThan(1);
      expect(n.plain, n.name).toMatch(/^[A-Z][a-z]+$/);
      expect(n.deva.length, n.name).toBeGreaterThan(1);
      expect(["girl", "boy", "either"], n.name).toContain(n.gender);
      expect(Object.keys(ORIGIN_LABEL), n.name).toContain(n.origin);
      expect(n.meaning.length, n.name).toBeGreaterThan(2);
      expect(n.meaning.length, n.name).toBeLessThanOrEqual(64);
      expect(n.meaning, n.name).not.toMatch(/[.!?]$/);
      expect(n.name, n.name).toMatch(/^\p{Lu}[\p{L}\p{M}]+$/u);
    }
  });

  it("has no name twice, in either script", () => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const n of ALL_NAMES) {
      for (const key of [`n:${n.name}`, `d:${n.deva}`]) {
        const was = seen.get(key);
        if (was) twice.push(`${n.name} (${n.sound}) and ${was}`);
        seen.set(key, `${n.name} (${n.sound})`);
      }
    }
    expect(twice).toEqual([]);
  });

  it("writes Devanagari in Devanagari only", () => {
    for (const n of ALL_NAMES) expect(n.deva, n.name).toMatch(/^[ऀ-ॿ]+$/);
  });

  it("spells each name the same way in both scripts (consonant for consonant)", () => {
    const off = ALL_NAMES.filter((n) => bonesOfDeva(n.deva) !== bonesOfLatin(n.name)).map(
      (n) => `${n.name} ${n.deva}: ${bonesOfLatin(n.name)} / ${bonesOfDeva(n.deva)}`,
    );
    expect(off).toEqual([]);
  });

  it("keeps the plain spelling close to the marked one", () => {
    // a usual spelling may differ in its habits (th, ee, gy) but not in its first letter or by much in length
    for (const n of ALL_NAMES) {
      expect(n.plain.charAt(0), n.name).toBe(plainOf(n.name).charAt(0));
      expect(Math.abs(n.plain.length - plainOf(n.name).length), n.name).toBeLessThanOrEqual(2);
    }
  });

  it("says nothing the app never says", () => {
    const text = ALL_NAMES.map((n) => n.meaning).join(" ");
    for (const w of BANNED_WORDS) expect(text).not.toMatch(w);
  });
});

describe("sounds", () => {
  it("reads the opening sound of a name the way the table writes it", () => {
    expect(soundOf("Āditya")).toBe("A");
    expect(soundOf("Īshā")).toBe("I");
    expect(soundOf("Kailāsh")).toBe("Ke");
    expect(soundOf("Kaushal")).toBe("Ko");
    expect(soundOf("Kayal")).toBe("Ka");
    expect(soundOf("Chhāyā")).toBe("Chha");
    expect(soundOf("Chandra")).toBe("Cha");
    expect(soundOf("Ṛshi")).toBe("Ri");
    expect(soundOf("Shrī")).toBe("Shri");
    expect(plainOf("Āṇḍāḷ")).toBe("Andal");
  });

  it("resolves all 108 quarters to names or to an honest note", () => {
    let withNames = 0;
    for (let nak = 0; nak < 27; nak++) {
      for (const pada of [1, 2, 3, 4] as const) {
        const sound = nameSounds(nak, pada).own;
        const r = namesFor(sound);
        expect(r.sound).toBe(sound);
        if (r.names.length >= FEW) {
          expect(r.thin, sound).toBeUndefined();
          withNames++;
        } else {
          expect(r.thin, sound).toBe(r.names.length === 0 ? "none" : "few");
          // every nearest sound offered is a sound of the table and has names
          for (const s of r.nearest) {
            expect(SOUNDS.has(s), `${sound} → ${s}`).toBe(true);
            expect(namesFor(s).thin, `${sound} → ${s}`).toBeUndefined();
          }
        }
        for (const n of r.names) expect(n.sound).toBe(sound);
      }
    }
    expect(withNames).toBeGreaterThanOrEqual(70);
  });

  it("says plainly which sounds begin no name, and offers the nearest", () => {
    for (const s of ["Nga", "Tha", "Yi", "Vu"]) expect(namesFor(s).thin, s).toBe("none");
    expect(namesFor("Jha").thin).toBe("few");
    expect(nearestSounds("Gha")).toContain("Ga");
    expect(nearestSounds("Jha")[0]).toBe("Ja");
    expect(nearestSounds("Tha")[0]).toBe("Ta");
    expect(nearestSounds("Nga")).toEqual(expect.arrayContaining(["Na", "Ga"]));
    expect(nearestSounds("Vu")).toEqual(["Va", "Vi", "Ve"]);
    expect(namesFor("Ma").nearest).toEqual([]);
  });
});

describe("search", () => {
  const ka = NAMES_BY_SOUND.Ka ?? [];
  it("finds a name by either spelling, by Devanagari and by meaning", () => {
    expect(searchNames(ka, "kavya").map((n) => n.plain)).toContain("Kavya");
    expect(searchNames(ka, "Kāvyā").map((n) => n.plain)).toContain("Kavya");
    expect(searchNames(ka, "काव्या").map((n) => n.plain)).toEqual(["Kavya"]);
    expect(searchNames(ka, "lotus").map((n) => n.plain)).toEqual(expect.arrayContaining(["Kamal", "Kamala"]));
    expect(searchNames(ka, "kathir").map((n) => n.plain)).toContain("Kathir");
    expect(searchNames(ka, "  ")).toHaveLength(ka.length);
    expect(searchNames(ka, "qxq")).toEqual([]);
  });
  it("evens out spelling habits", () => {
    expect(foldName("Geeta")).toBe(foldName("Gītā"));
    expect(foldName("Poornima")).toBe(foldName("Pūrṇimā"));
    expect(foldName("Lakshmi")).toBe(foldName("Lakshmī"));
  });
});
