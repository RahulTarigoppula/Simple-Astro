import { describe, expect, it } from "vitest";
import { ALSO_READ_AS, NAME_SOUNDS, nameSounds } from "../engine/namesounds";
import { BANNED_WORDS } from "../test/banned-words";
import {
  ALL_NAMES,
  alsoReadFor,
  B_NAMES,
  FEW,
  foldName,
  JOINED_NAMES,
  joinedFor,
  NAMES_BY_SOUND,
  namesFor,
  nearestSounds,
  ORIGIN_LABEL,
  openingOf,
  plainOf,
  searchNames,
  soundOf,
} from "./names";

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

describe("names that open with a joined sound", () => {
  it("files by the first consonant and the vowel after the cluster, and says what the cluster is", () => {
    expect(openingOf("Kṛshṇa")).toEqual({ sound: "Ki", joined: "Kr" });
    expect(openingOf("Priyā")).toEqual({ sound: "Pi", joined: "Pr" });
    expect(openingOf("Pranav")).toEqual({ sound: "Pa", joined: "Pr" });
    expect(openingOf("Swāti")).toEqual({ sound: "Sa", joined: "Sw" });
    expect(openingOf("Shyām")).toEqual({ sound: "Sha", joined: "Shy" });
    expect(openingOf("Shruti")).toEqual({ sound: "Shu", joined: "Shr" });
    expect(openingOf("Shreyā")).toEqual({ sound: "She", joined: "Shr" });
    expect(openingOf("Dhruv")).toEqual({ sound: "Dhu", joined: "Dhr" });
    expect(openingOf("Draupadī")).toEqual({ sound: "Do", joined: "Dr" });
    expect(openingOf("Kshamā")).toEqual({ sound: "Ka", joined: "Ksh" });
    expect(openingOf("Tṛshā")).toEqual({ sound: "Ti", joined: "Tr" });
    expect(openingOf("Jyoti")).toEqual({ sound: "Jo", joined: "Jy" });
  });

  it("leaves a plain opening alone: an aspirate or sh, ch, chh is one sound, not two", () => {
    for (const n of ["Shankar", "Chhāyā", "Chandra", "Dharma", "Bharat", "Khushī", "Ghanashyām", "Phālgun", "Jhalak", "Āditya", "Ṛshi"]) {
      expect(openingOf(n), n).toEqual({ sound: soundOf(n), joined: "" });
    }
    // every name of the old list has a plain opening
    for (const n of ALL_NAMES) expect(openingOf(n.name).joined, n.name).toBe("");
  });

  it("is a separate list: well-loved names, each marked as joined, none of them in the old list", () => {
    expect(JOINED_NAMES.length).toBeGreaterThan(150);
    const plain = new Set(JOINED_NAMES.map((n) => n.plain));
    for (const p of ["Krishna", "Priya", "Shruti", "Shreya", "Dhruv", "Pranav", "Trisha", "Swati", "Jyoti", "Sneha", "Shyam", "Prakash"]) {
      expect(plain.has(p), p).toBe(true);
    }
    const old = new Set(ALL_NAMES.flatMap((n) => [n.name, n.deva]));
    const seen = new Set<string>();
    for (const n of JOINED_NAMES) {
      expect(n.joined, n.name).toBeTruthy();
      expect(openingOf(n.name), n.name).toEqual({ sound: n.sound, joined: n.joined });
      expect(old.has(n.name) || old.has(n.deva), n.name).toBe(false);
      expect(seen.has(n.name) || seen.has(n.deva), n.name).toBe(false);
      seen.add(n.name).add(n.deva);
    }
    for (const n of ALL_NAMES) expect(n.joined, n.name).toBeUndefined();
  });

  it("is written with the same care as the old list", () => {
    for (const n of JOINED_NAMES) {
      expect(n.plain, n.name).toMatch(/^[A-Z][a-z]+$/);
      expect(n.plain.charAt(0), n.name).toBe(plainOf(n.name).charAt(0));
      expect(Math.abs(n.plain.length - plainOf(n.name).length), n.name).toBeLessThanOrEqual(2);
      expect(n.deva, n.name).toMatch(/^[ऀ-ॿ]+$/);
      expect(["girl", "boy", "either"], n.name).toContain(n.gender);
      expect(Object.keys(ORIGIN_LABEL), n.name).toContain(n.origin);
      expect(n.meaning.length, n.name).toBeGreaterThan(2);
      expect(n.meaning.length, n.name).toBeLessThanOrEqual(64);
      expect(n.meaning, n.name).not.toMatch(/[.!?]$/);
      expect(n.name, n.name).toMatch(/^\p{Lu}[\p{L}\p{M}]+$/u);
    }
    const off = JOINED_NAMES.filter((n) => bonesOfDeva(n.deva) !== bonesOfLatin(n.name)).map(
      (n) => `${n.name} ${n.deva}: ${bonesOfLatin(n.name)} / ${bonesOfDeva(n.deva)}`,
    );
    expect(off).toEqual([]);
    const text = JOINED_NAMES.map((n) => n.meaning).join(" ");
    for (const w of BANNED_WORDS) expect(text).not.toMatch(w);
  });

  it("offers them by table sound, and knows some fall on no sound of the table", () => {
    expect(joinedFor("Ki").map((n) => n.plain)).toEqual(expect.arrayContaining(["Krishna", "Kriti", "Kshitij"]));
    expect(joinedFor("Pa").map((n) => n.plain)).toEqual(expect.arrayContaining(["Pranav", "Prakash", "Prachi"]));
    expect(joinedFor("Sha").map((n) => n.plain)).toEqual(expect.arrayContaining(["Shraddha", "Shyam", "Shyamala"]));
    expect(joinedFor("Vo").map((n) => n.plain)).toEqual(["Vyom", "Vyomesh"]);
    expect(joinedFor("Nga")).toEqual([]);
    // Shruti, Shreya, Dhruv and Jyoti reduce to sounds the table does not have: found by search only
    for (const p of ["Shruti", "Shreya", "Dhruv", "Jyoti"]) {
      const n = JOINED_NAMES.find((x) => x.plain === p);
      expect(n && SOUNDS.has(n.sound), p).toBe(false);
    }
    expect(searchNames(JOINED_NAMES, "shruthi").map((n) => n.plain)).toContain("Shruti");
  });
});

describe("names that begin with B, under the Va sounds many almanacs read as Ba", () => {
  it("files each under the Va sound of the same vowel and says how it really begins", () => {
    expect(B_NAMES.length).toBeGreaterThan(40);
    const taken = new Set([...ALL_NAMES, ...JOINED_NAMES].flatMap((n) => [n.name, n.deva]));
    const seen = new Set<string>();
    for (const n of B_NAMES) {
      expect(n.readAs, n.name).toBe(soundOf(n.name));
      expect(ALSO_READ_AS[n.sound], n.name).toBe(n.readAs);
      expect(openingOf(n.name).joined, n.name).toBe("");
      expect(n.joined, n.name).toBeUndefined();
      expect(taken.has(n.name) || taken.has(n.deva) || seen.has(n.name) || seen.has(n.deva), n.name).toBe(false);
      seen.add(n.name).add(n.deva);
      expect(n.plain, n.name).toMatch(/^B[a-z]+$/);
      expect(n.deva, n.name).toMatch(/^ब[ऀ-ॿ]+$/);
      expect(n.meaning.length, n.name).toBeGreaterThan(2);
      expect(n.meaning.length, n.name).toBeLessThanOrEqual(64);
      expect(n.meaning, n.name).not.toMatch(/[.!?]$/);
      expect(Object.keys(ORIGIN_LABEL), n.name).toContain(n.origin);
      expect(bonesOfDeva(n.deva), n.name).toBe(bonesOfLatin(n.name));
    }
    for (const w of BANNED_WORDS) expect(B_NAMES.map((n) => n.meaning).join(" ")).not.toMatch(w);
    for (const n of ALL_NAMES) expect(n.readAs, n.name).toBeUndefined();
  });

  it("offers them by the table's sound, and only for the five Va sounds", () => {
    expect(alsoReadFor("Va").map((n) => n.plain)).toEqual(expect.arrayContaining(["Balaji", "Balaram", "Bala"]));
    expect(alsoReadFor("Vi").map((n) => n.plain)).toEqual(expect.arrayContaining(["Bindu", "Bimal"]));
    expect(alsoReadFor("Vu").map((n) => n.plain)).toEqual(expect.arrayContaining(["Buddha", "Bulbul"]));
    expect(alsoReadFor("Ve").map((n) => n.plain)).toContain("Bela");
    expect(alsoReadFor("Vo").map((n) => n.plain)).toContain("Bodhi");
    expect(alsoReadFor("Ka")).toEqual([]);
    expect(searchNames(B_NAMES, "balaji").map((n) => n.plain)).toEqual(["Balaji"]);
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
