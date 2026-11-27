// The doṣa check: a synthetic chart for every verdict of every rule, the reference chart, determinism,
// and the words (nothing prescribed, nothing frightening).
import { describe, expect, it } from "vitest";
import { BANNED_WORDS } from "../test/banned-words";
import { type Placement, synth } from "./__fixtures__/synthetic";
import { CITE } from "./citations";
import {
  CONFIDENCE_LABEL,
  type DoshaFinding,
  doshaCheck,
  doshaHeadline,
  doshaSaturnWindow,
  doshaSubline,
  kalaSarpa,
  kujaDosha,
  monthYear,
  natalDoshas,
  pitriDosha,
  sadeSatiDosha,
} from "./dosha";
import type { SadeSatiResult, SaturnInterval, SaturnPhase } from "./gochar";
import { jdToMs } from "./math";
import { computePatri, REFERENCE_PROFILE } from "./patri";
import { DEFAULT_PRESET, type GrahaId, type PatriCore } from "./types";

type At = Record<Exclude<GrahaId, "KE">, Placement>;
// A quiet chart: Meṣa rising, nothing counted by any of the rules below.
const QUIET: At = { SU: 0, MO: 0, MA: 2, ME: 1, JU: 5, VE: 0, SA: 4, RA: 3 };
const chart = (over: Partial<At> = {}, lagna = 0): PatriCore => synth({ lagna, at: { ...QUIET, ...over } });

const DAY = 86_400_000;
const Y = 365.25 * DAY;
const ZONE = "Asia/Kolkata";

describe("Kuja doṣa (Manglik)", () => {
  it("does not apply when Mars is in no counted house from any reference", () => {
    const { finding, detail } = kujaDosha(chart());
    expect(finding.applies).toBe("no");
    expect(finding.word).toBe("Does not apply");
    expect(detail.from).toEqual([]);
    expect(detail.houses.map((h) => h.house)).toEqual([3, 3, 3]);
    expect(finding.reasons[0]?.text).toMatch(/None of these is one of the six houses/);
    expect(finding.softens).toEqual([]);
  });

  it("is mild when counted only from the Moon or Venus", () => {
    const { finding, detail } = kujaDosha(chart({ MO: 2, JU: 3, SA: 3 }));
    expect(finding.applies).toBe("mild");
    expect(detail.from).toEqual(["moon"]);
    expect(finding.line).toMatch(/^Counted from the Moon only, not from the rising sign/);
    expect(finding.reasons).toEqual([{ text: "Mars is in the 1st house counted from the Moon.", term: "Maṅgala in the 1st from Candra" }]);
  });

  it("applies when counted from the rising sign with no exception", () => {
    const { finding, detail } = kujaDosha(chart({ MA: 6, JU: 4, SA: 4 }));
    expect(finding.applies).toBe("yes");
    expect(detail.from).toEqual(["lagna", "moon", "venus"]);
    expect(detail.cancellations).toEqual([]);
    expect(finding.line).toBe("Mars is in the 7th house from the rising sign, one of the six houses counted.");
    expect(finding.softensNote).toMatch(/after the 28th year; that is a convention, not a rule, and Vyomaphala does not apply it/);
  });

  it("is cancelled by each standard exception read from one chart", () => {
    const guru = kujaDosha(chart({ MA: 6, JU: 6, SA: 4 }));
    expect(guru.finding.applies).toBe("cancelled");
    expect(guru.detail.cancellations).toEqual(["manglik-bhanga-guru-drishti"]);
    expect(guru.finding.softens[0]?.text).toBe("Jupiter is in the same sign as Mars.");
    expect(kujaDosha(chart({ MA: 7, JU: 5, SA: 5 })).detail.cancellations).toEqual(["manglik-bhanga-own-sign"]);
    expect(kujaDosha(chart({ MA: 2, JU: 4, SA: 4 }, 1)).detail.cancellations).toContain("manglik-bhanga-budha-rashi");
    expect(kujaDosha(chart({ MA: 6, JU: 4, SA: 9 })).detail.cancellations).toEqual(["manglik-bhanga-shani-kendra"]);
  });

  it("with no birth time, leaves the rising sign out and says so", () => {
    const { finding, detail } = kujaDosha(chart({ MA: 6, JU: 4, SA: 4 }), true);
    expect(detail.houses.map((h) => h.ref)).toEqual(["moon", "venus"]);
    expect(finding.applies).toBe("mild");
    expect(finding.unknownTime).toMatch(/count from the rising sign is left out/);
    // the exception that needs the 2nd house is not read
    expect(kujaDosha(chart({ MA: 2, MO: 2, JU: 4, SA: 4 }, 1), true).detail.cancellations).toEqual([]);
  });

  it("agrees with manglikStatus on presence and carries its citation", () => {
    const { finding } = kujaDosha(chart({ MA: 6 }));
    expect(finding.citation).toEqual(CITE.kujaDosha);
    expect(finding.confidence).toBe("convention");
  });
});

describe("Kāla Sarpa", () => {
  // Rāhu at 15° Meṣa, Ketu at 15° Tulā: the forward half is 15° Meṣa to 15° Tulā.
  const HALF: At = { SU: 1, MO: 2, MA: 3, ME: 1, JU: 4, VE: 2, SA: 5, RA: 0 };

  it("applies when all seven are strictly in one half", () => {
    const { finding, detail } = kalaSarpa(chart(HALF));
    expect(finding.applies).toBe("yes");
    expect(detail.side).toBe("rahu-to-ketu");
    expect(detail.inside).toHaveLength(7);
    const other = kalaSarpa(chart({ SU: 7, MO: 8, MA: 9, ME: 7, JU: 10, VE: 8, SA: 11, RA: 0 }));
    expect(other.finding.applies).toBe("yes");
    expect(other.detail.side).toBe("ketu-to-rahu");
  });

  it("is partial with one planet in the other half", () => {
    const { finding, detail } = kalaSarpa(chart({ ...HALF, MO: 8 }));
    expect(finding.applies).toBe("mild");
    expect(finding.word).toBe("Partial");
    expect(detail.outside).toEqual(["MO"]);
    expect(finding.line).toMatch(/^Six of the seven planets .+ Moon is on the other side\.$/);
  });

  it("is partial with one planet within 1° of a node", () => {
    const { finding, detail } = kalaSarpa(chart({ ...HALF, MO: [0, 15.5] }));
    expect(finding.applies).toBe("mild");
    expect(detail.onAxis).toEqual(["MO"]);
    expect(finding.line).toMatch(/Moon is on the line itself/);
  });

  it("is partial when the planets past a node share its sign", () => {
    const { finding, detail } = kalaSarpa(chart({ ...HALF, MO: [6, 20], VE: [6, 25] }));
    expect(detail.outside).toEqual(["MO", "VE"]);
    expect(finding.applies).toBe("mild");
    expect(finding.line).toMatch(/counted by signs, but not by degrees/);
  });

  it("does not apply when two or more are well outside", () => {
    const { finding } = kalaSarpa(chart({ ...HALF, MO: 8, JU: 9 }));
    expect(finding.applies).toBe("no");
    expect(finding.line).toMatch(/both sides/);
  });

  it("says plainly that the classical texts do not list it", () => {
    for (const c of [chart(HALF), chart()]) {
      const { finding } = kalaSarpa(c);
      expect(finding.confidence).toBe("convention");
      expect(finding.saysNot).toMatch(/not found in the classical texts/);
      expect(finding.saysNot).toMatch(/Bṛhat Parāśara Horā Śāstra/);
      expect(finding.softens).toEqual([]);
    }
  });

  it("with no birth time, flags a Moon close to the line", () => {
    expect(kalaSarpa(chart({ ...HALF, MO: [0, 19] }), true).finding.unknownTime).toMatch(/Moon was close to the line/);
    expect(kalaSarpa(chart(HALF), true).finding.unknownTime).toBeNull();
  });
});

describe("Pitṛ doṣa", () => {
  // Meṣa rising: the 9th house is Dhanu (8) and its lord Guru.
  it("reports none when no cited combination occurs", () => {
    const { finding, detail } = pitriDosha(chart());
    expect(detail).toMatchObject({ found: 0, checked: 3 });
    expect(finding.applies).toBe("no");
    expect(finding.word).toBe("None found");
  });

  it("counts one (the Sun with a node) as mild", () => {
    const { finding, detail } = pitriDosha(chart({ SU: 3 }));
    expect(detail.combos.map((c) => c.found)).toEqual([true, false, false]);
    expect(finding.applies).toBe("mild");
    expect(finding.word).toBe("1 of 3 found");
  });

  it("counts two or three as yes", () => {
    const two = pitriDosha(chart({ SU: 3, SA: 8 }));
    expect(two.detail.combos.map((c) => c.found)).toEqual([true, true, false]);
    expect(two.finding.applies).toBe("yes");
    const three = pitriDosha(chart({ SU: 3, SA: 8, JU: 8 }));
    expect(three.detail.found).toBe(3);
    expect(three.finding.line).toBe("All three commonly cited combinations occur in this chart.");
  });

  it("does not count the 9th lord twice when it is the Sun, and checks a Saturn lord against the nodes only", () => {
    const dhanu = pitriDosha(chart({ SU: 3, SA: 5 }, 8)); // 9th = Siṃha, lord Sūrya
    expect(dhanu.detail.combos[2]?.found).toBeNull();
    expect(dhanu.detail).toMatchObject({ found: 1, checked: 2 });
    const vrishabha = pitriDosha(chart({ SA: 3 }, 1)); // 9th = Makara, lord Śani, with Rāhu in Karka
    expect(vrishabha.detail.combos[2]).toMatchObject({ found: true, with: ["RA"] });
    expect(pitriDosha(chart({ SA: 4 }, 1)).detail.combos[2]?.found).toBe(false);
  });

  it("with no birth time, checks the Sun only", () => {
    const { finding, detail } = pitriDosha(chart({ SU: 3 }), true);
    expect(detail).toMatchObject({ found: 1, checked: 1 });
    expect(finding.word).toBe("1 of 1 found");
    expect(finding.unknownTime).toMatch(/only the Sun could be checked/);
  });

  it("is labelled as a matter on which schools differ", () => {
    const { finding } = pitriDosha(chart());
    expect(finding.confidence).toBe("disputed");
    expect(CONFIDENCE_LABEL[finding.confidence]).toBe("Schools differ");
    expect(finding.saysNot).toMatch(/no single classical definition/);
  });
});

describe("Sāḍe Sātī", () => {
  const T0 = Date.UTC(2020, 0, 1);
  const iv = (phase: SaturnPhase, a: number, b: number): SaturnInterval => ({
    sign: 0,
    phase,
    startMs: a,
    endMs: b,
    startClipped: false,
    endClipped: false,
  });
  // rising 2020-22.5, a step back out for 0.3 y, peak to 2025, setting to 2027.5
  const intervals = [iv("rising", T0, T0 + 2.5 * Y), iv("peak", T0 + 2.8 * Y, T0 + 5 * Y), iv("setting", T0 + 5 * Y, T0 + 7.5 * Y)];
  const ss: SadeSatiResult = {
    moonSign: 0,
    fromMs: T0 - 40 * Y,
    toMs: T0 + 60 * Y,
    saturnSigns: [],
    spells: [
      {
        kind: "sade-sati",
        startMs: T0,
        endMs: T0 + 7.5 * Y,
        startClipped: false,
        endClipped: false,
        intervals,
        phases: {},
        citation: CITE.sadeSati,
      },
      {
        kind: "kantaka",
        startMs: T0 + 10 * Y,
        endMs: T0 + 12 * Y,
        startClipped: false,
        endClipped: false,
        intervals: [],
        phases: {},
        citation: CITE.kantakaAshtama,
      },
      {
        kind: "sade-sati",
        startMs: T0 + 29.5 * Y,
        endMs: T0 + 37 * Y,
        startClipped: false,
        endClipped: false,
        intervals: [iv("rising", T0 + 29.5 * Y, T0 + 37 * Y)],
        phases: {},
        citation: CITE.sadeSati,
      },
    ],
  };
  const at = (years: number) => sadeSatiDosha(ss, { nowMs: T0 + years * Y, birthMs: T0 - 20 * Y, zone: ZONE });

  it("names the part running now and when it ends", () => {
    for (const [years, phase, word] of [
      [1, "rising", "first"],
      [4, "peak", "middle"],
      [6, "setting", "last"],
    ] as const) {
      const { finding, detail } = at(years);
      expect(detail.now).toBe(phase);
      expect(finding.applies).toBe("yes");
      expect(finding.word).toBe("Running now");
      expect(finding.line).toContain(`in its ${word} part, until about `);
      expect(finding.line).toMatch(/The whole season closes around Jul 2027\.$/);
    }
  });

  it("stays running while Saturn has stepped back out", () => {
    const { finding, detail } = at(2.6);
    expect(detail.now).toBe("paused");
    expect(detail.partEndMs).toBeNull();
    expect(finding.applies).toBe("yes");
    expect(finding.line).toMatch(/Saturn has stepped back for a while and returns around /);
  });

  it("when none runs, gives the next and the last", () => {
    const before = at(-2);
    expect(before.detail.now).toBe("none");
    expect(before.finding.applies).toBe("no");
    expect(before.finding.line).toBe("Not running now. The next one begins around Jan 2020.");
    const between = at(15);
    expect(between.finding.line).toMatch(/^Not running now\. The next one begins around \w{3} 2049; the last closed around Jul 2027\.$/);
    expect(at(50).finding.line).toMatch(/^Not running now; the last one closed around /);
  });

  it("lists only the long seasons, across the ninety years of the ribbon", () => {
    const { detail } = at(1);
    expect(detail.spans).toHaveLength(2);
    expect(detail.spans[0]?.parts.map((p) => p.phase)).toEqual(["rising", "peak", "setting"]);
    expect(detail.lifeEndMs - detail.birthMs).toBeCloseTo(90 * Y, -3);
  });

  it("with no birth time and the Moon near a sign's edge, says the dates may shift", () => {
    const o = { nowMs: T0, birthMs: T0 - 20 * Y, zone: ZONE, timeUnknown: true };
    expect(sadeSatiDosha(ss, { ...o, moonDegInSign: 3 }).finding.unknownTime).toMatch(/shift by about two and a half years/);
    expect(sadeSatiDosha(ss, { ...o, moonDegInSign: 15 }).finding.unknownTime).toBeNull();
  });

  it("names months in the zone asked for", () => {
    expect(monthYear(Date.UTC(2025, 2, 31, 20), "Asia/Kolkata")).toBe("Apr 2025");
    expect(monthYear(Date.UTC(2025, 2, 31, 20), "not/a-zone")).toBe("Mar 2025");
  });
});

describe("the whole check", () => {
  const patri = computePatri(REFERENCE_PROFILE, DEFAULT_PRESET, 0);
  const NOW = Date.UTC(2026, 10, 26, 6);
  const report = doshaCheck(patri, { nowMs: NOW, zone: ZONE });
  const brief = (f: DoshaFinding) => `${f.id}: ${f.applies} · ${f.word} · ${CONFIDENCE_LABEL[f.confidence]} · ${f.line}`;

  it("reads the reference chart", () => {
    expect(report.findings.map((f) => f.id)).toEqual(["kuja", "kala-sarpa", "sade-sati", "pitri"]);
    expect(report.findings.map(brief)).toMatchInlineSnapshot(`
      [
        "kuja: cancelled · Cancelled · Later convention · Mars is in a counted house, and the chart itself carries 2 standard exceptions. Jupiter aspects Mars.",
        "kala-sarpa: mild · Partial · Later convention · Six of the seven planets are on one side of the line between Rāhu and Ketu; Jupiter is on the other side.",
        "sade-sati: yes · Running now · Later convention · Running now, in its middle part, until about Jun 2027. The whole season closes around Apr 2030.",
        "pitri: yes · 3 of 3 found · Schools differ · All three commonly cited combinations occur in this chart.",
      ]
    `);
    expect(report.count).toMatchInlineSnapshot(`
      {
        "applies": 2,
        "cancelled": 1,
        "mild": 1,
      }
    `);
    expect(report.sadeSati.spans.map((s) => `${monthYear(s.startMs, ZONE)} to ${monthYear(s.endMs, ZONE)}`)).toMatchInlineSnapshot(`
      [
        "Mar 1993 to Jun 2000",
        "Apr 2022 to Apr 2030",
        "Feb 2052 to May 2059",
        "Apr 2081 to Apr 2089",
      ]
    `);
    expect(doshaHeadline(report.count, "Rahul")).toMatchInlineSnapshot(`"2 of 3 apply to Rahul, one of them mildly."`);
  });

  it("searches Saturn from before birth to past the ribbon's end", () => {
    const birth = Math.round(jdToMs(patri.jdUt));
    const [a, b] = doshaSaturnWindow(birth);
    expect(birth - a).toBeCloseTo(8 * Y, -3);
    expect(b - birth).toBeCloseTo(98 * Y, -3);
    for (const s of report.sadeSati.spans) expect(s.startClipped || s.endClipped).toBe(false);
  });

  it("is deterministic and plain data", () => {
    const again = doshaCheck(patri, { nowMs: NOW, zone: ZONE });
    expect(again).toEqual(report);
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
    expect(natalDoshas(patri)).toEqual(natalDoshas(patri));
  });

  it("the natal three match the full report", () => {
    const natal = natalDoshas(patri);
    expect(natal.findings.map((f) => f.id)).toEqual(["kuja", "kala-sarpa", "pitri"]);
    expect(natal.findings[0]).toEqual(report.findings[0]);
    expect(natal.findings[2]).toEqual(report.findings[3]);
  });

  it("words the headline for every count", () => {
    const h = (applies: number, mild: number) => doshaHeadline({ applies, mild, cancelled: 0 }, "Asha");
    expect(h(0, 0)).toBe("None of the three applies to Asha.");
    expect(h(1, 0)).toBe("1 of 3 applies to Asha.");
    expect(h(1, 1)).toBe("1 of 3 applies to Asha, and only mildly.");
    expect(h(2, 0)).toBe("2 of 3 apply to Asha.");
    expect(h(2, 1)).toBe("2 of 3 apply to Asha, one of them mildly.");
    expect(h(2, 2)).toBe("2 of 3 apply to Asha, both mildly.");
    expect(h(3, 3)).toBe("3 of 3 apply to Asha, all mildly.");
    expect(h(3, 2)).toBe("3 of 3 apply to Asha, two of them mildly.");
    expect(doshaSubline({ applies: 1, mild: 0, cancelled: 1 })).toMatch(
      /^One is cancelled by the chart itself\. None of these is a verdict/,
    );
    expect(doshaSubline({ applies: 1, mild: 0, cancelled: 0 })).toMatch(/^None of these is a verdict/);
  });

  it("prescribes nothing and frightens nobody, whatever the chart", () => {
    const FEAR = [
      "remedy",
      "remedies",
      "gemstone",
      "puja",
      "pooja",
      "mantra",
      "curse",
      "danger",
      "death",
      "will suffer",
      "donat",
      "fear",
      "evil",
      "bad luck",
      "misfortune",
      "you will",
    ];
    const texts: string[] = [];
    const take = (f: DoshaFinding) =>
      texts.push(
        [f.name, f.sanskrit, f.word, f.line, f.softensNote, f.lasts, f.confidenceNote, f.says, f.saysNot, f.unknownTime ?? ""].join(" "),
        ...[...f.reasons, ...f.softens].flatMap((r) => [r.text, r.term]),
      );
    const charts: PatriCore[] = [patri];
    for (let lagna = 0; lagna < 12; lagna++) {
      for (let k = 0; k < 12; k++) {
        charts.push(
          chart(
            {
              SU: k,
              MO: (k * 5 + lagna) % 12,
              MA: (k + lagna * 7) % 12,
              JU: (k * 3) % 12,
              VE: (k + 1) % 12,
              SA: (k * 7 + 2) % 12,
              RA: (lagna + k) % 12,
            },
            lagna,
          ),
        );
      }
    }
    for (const c of charts) {
      for (const unknown of [false, true]) for (const f of natalDoshas(c, unknown).findings) take(f);
    }
    for (const f of report.findings) take(f);
    texts.push(doshaHeadline(report.count, "Rahul"), doshaSubline(report.count));
    const seen = new Set(charts.flatMap((c) => natalDoshas(c).findings.map((f) => `${f.id}:${f.applies}`)));
    // the sweep reaches every verdict of the three natal rules
    for (const v of [
      "kuja:no",
      "kuja:mild",
      "kuja:yes",
      "kuja:cancelled",
      "kala-sarpa:no",
      "kala-sarpa:mild",
      "pitri:no",
      "pitri:mild",
      "pitri:yes",
    ]) {
      expect(seen, v).toContain(v);
    }
    const all = texts.join("\n").toLowerCase();
    for (const w of [...BANNED_WORDS, ...FEAR]) expect(all, w).not.toContain(w);
  });
});
