// The doṣa check: the four things people are most often frightened with (Kuja doṣa, Kāla Sarpa,
// Sāḍe Sātī, Pitṛ doṣa), each read from the chart and told plainly, with how sure tradition itself is.
// Pure and deterministic: explicit instants in, plain data out. Nothing here prescribes anything.
//
// The rules, exactly:
//  · Kuja doṣa   wraps manglikStatus(): Maṅgala in the 1st, 2nd, 4th, 7th, 8th or 12th from the Lagna,
//                Candra or Śukra. "cancelled" when one of the four chart-scope exceptions holds; else
//                "yes" when counted from the Lagna, "mild" when only from Candra and/or Śukra.
//  · Kāla Sarpa  by longitude. "yes" when all seven lie strictly in one half of the Rāhu-Ketu axis and
//                none is within 1° of a node (kalaSarpaCheck). "mild" (partial) when that fails but
//                either exactly one graha is outside the fuller half or on the axis, or every graha
//                outside it shares a sign with Rāhu or Ketu. Otherwise "no". The halves are not named.
//  · Sāḍe Sātī   Śani in the 12th, 1st or 2nd sign from the natal Candra (sadeSati()): "yes" while a
//                spell runs (also while Śani has stepped back out of it by retrogression), else "no".
//  · Pitṛ doṣa   three commonly cited combinations, by whole-sign conjunction: (a) Sūrya with Rāhu, Ketu
//                or Śani; (b) Rāhu, Ketu or Śani in the 9th from the Lagna; (c) the 9th lord with Rāhu,
//                Ketu or Śani (not counted again when the lord is Sūrya; a lord that is Śani is checked
//                against the nodes only). None = "no", one = "mild", two or three = "yes". This count is
//                Vyomaphala's own way of reporting, not a classical grading.
// With an unknown birth time, everything counted from the Lagna is left out and said to be left out.
import { GRAHA_ENGLISH, ORDINAL, SIGN_NAMES } from "../data/tables/names";
import { SEVEN } from "../data/tables/rulership";
import { houseFrom, lordOfHouse } from "./chart-helpers";
import { CITE } from "./citations";
import { type SadeSatiResult, type SaturnPhase, sadeSati } from "./gochar";
import { MANGLIK_HOUSES, type ManglikRef, manglikChartCancellations, manglikStatus } from "./manglik";
import { jdToMs, MS_PER_DAY, norm360 } from "./math";
import type { Citation, GrahaId, Patri, PatriCore } from "./types";
import { kalaSarpaCheck } from "./yogas";

export type DoshaId = "kuja" | "kala-sarpa" | "sade-sati" | "pitri";
export type DoshaApplies = "no" | "mild" | "yes" | "cancelled";
export type DoshaConfidence = "classical" | "convention" | "disputed";

/** A plain sentence, with the Sanskrit way of saying it as the small second line. */
export interface DoshaReason {
  text: string;
  term: string;
}

export interface DoshaFinding {
  id: DoshaId;
  /** The name people know it by, and the Sanskrit name. */
  name: string;
  sanskrit: string;
  applies: DoshaApplies;
  /** The verdict in a word or two. */
  word: string;
  /** The verdict as one plain sentence. */
  line: string;
  reasons: DoshaReason[];
  /** The exceptions that hold in this chart. Empty when none does, or none is listed by tradition. */
  softens: DoshaReason[];
  /** What to know about softening when the list is empty, or beside it. */
  softensNote: string;
  /** How long it lasts. */
  lasts: string;
  confidence: DoshaConfidence;
  /** One line saying why it carries that label. */
  confidenceNote: string;
  says: string;
  saysNot: string;
  /** What could not be judged because the birth time is not known; null when nothing was left out. */
  unknownTime: string | null;
  citation: Citation;
}

export const CONFIDENCE_LABEL: Record<DoshaConfidence, string> = {
  classical: "Classical",
  convention: "Later convention",
  disputed: "Schools differ",
};

/** Citations this file adds (not yet in src/data/citations.json). */
export const CITATIONS = {
  pitri: { text: "Later tradition", ref: "Pitṛ doṣa" },
} as const satisfies Record<string, Citation>;

const YEAR_MS = 365.25 * MS_PER_DAY;
/** Years of life the Sāḍe Sātī ribbon covers. */
export const DOSHA_LIFE_YEARS = 90;
const NODE_ORB_DEG = 1;
/** The Moon moves about 6.6° in twelve hours: how far a noon chart can be off. */
const MOON_HALF_DAY_DEG = 7;

const REF_PLAIN: Record<ManglikRef, string> = { lagna: "the rising sign", moon: "the Moon", venus: "Venus" };
const REF_SK: Record<ManglikRef, string> = { lagna: "the Lagna", moon: "Candra", venus: "Śukra" };
const AFFLICTORS: readonly GrahaId[] = ["RA", "KE", "SA"];

const en = (id: GrahaId): string => GRAHA_ENGLISH[id];
const SK: Record<GrahaId, string> = {
  SU: "Sūrya",
  MO: "Candra",
  MA: "Maṅgala",
  ME: "Budha",
  JU: "Guru",
  VE: "Śukra",
  SA: "Śani",
  RA: "Rāhu",
  KE: "Ketu",
};

function list(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1] ?? ""}`;
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** "Mar 2025" in the zone (UTC when the zone is not known to the runtime). */
export function monthYear(ms: number, zone: string): string {
  let f: Intl.DateTimeFormat;
  try {
    f = new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "numeric", timeZone: zone });
  } catch {
    f = new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "numeric", timeZone: "UTC" });
  }
  const ps = f.formatToParts(ms);
  const get = (t: string): number => Number(ps.find((p) => p.type === t)?.value ?? 0);
  return `${MON[get("month") - 1] ?? ""} ${get("year")}`;
}

// ─── 1. Kuja doṣa (Manglik) ───────────────────────────────────────────────────

export interface KujaDetail {
  /** Maṅgala's house from each reference; `counted` when it is one of the six. Lagna is absent when the time is unknown. */
  houses: Array<{ ref: ManglikRef; house: number; counted: boolean }>;
  from: ManglikRef[];
  /** Ids of the chart-scope exceptions that hold (see MANGLIK_CANCELLATIONS). */
  cancellations: string[];
}

const CANCEL_PLAIN: Record<string, (v: Record<string, string>) => string> = {
  "manglik-bhanga-own-sign": (v) => `Mars is in ${v.sign ?? "a sign"}, a sign it rules or is exalted in.`,
  "manglik-bhanga-budha-rashi": (v) => `Mars is in the 2nd house in ${v.sign ?? "a sign"}, a sign of Mercury.`,
  "manglik-bhanga-guru-drishti": (v) => (v.relation === "joining" ? "Jupiter is in the same sign as Mars." : "Jupiter aspects Mars."),
  "manglik-bhanga-shani-kendra": (v) =>
    v.relation === "joining" ? "Saturn is in the same sign as Mars." : "Saturn stands in an angle (the 4th, 7th or 10th sign) from Mars.",
};

export function kujaDosha(core: PatriCore, timeUnknown = false): { finding: DoshaFinding; detail: KujaDetail } {
  const status = manglikStatus(core);
  const ma = core.grahas.MA.sign;
  const refs: ManglikRef[] = timeUnknown ? ["moon", "venus"] : ["lagna", "moon", "venus"];
  const signOfRef = (r: ManglikRef) => (r === "lagna" ? core.lagna.sign : r === "moon" ? core.grahas.MO.sign : core.grahas.VE.sign);
  const houses = refs.map((ref) => {
    const house = houseFrom(signOfRef(ref), ma);
    return { ref, house, counted: MANGLIK_HOUSES.includes(house) };
  });
  const from = status.from.filter((r) => refs.includes(r));
  const present = from.length > 0;
  // The exception that needs the 2nd house from the Lagna cannot be read without a birth time.
  const hits = present ? manglikChartCancellations(core).filter((h) => !(timeUnknown && h.id === "manglik-bhanga-budha-rashi")) : [];
  const cancellations = hits.map((h) => h.id);
  const applies: DoshaApplies = !present ? "no" : cancellations.length > 0 ? "cancelled" : from.includes("lagna") ? "yes" : "mild";

  const counted = houses.filter((h) => h.counted);
  const reasons: DoshaReason[] = present
    ? counted.map((h) => ({
        text: `Mars is in the ${ORDINAL(h.house)} house counted from ${REF_PLAIN[h.ref]}.`,
        term: `Maṅgala in the ${ORDINAL(h.house)} from ${REF_SK[h.ref]}`,
      }))
    : [
        {
          text: `Mars is in ${list(houses.map((h) => `the ${ORDINAL(h.house)} house from ${REF_PLAIN[h.ref]}`))}. None of these is one of the six houses counted (the 1st, 2nd, 4th, 7th, 8th and 12th).`,
          term: `Maṅgala in ${SIGN_NAMES[ma]}`,
        },
      ];
  const softens: DoshaReason[] = hits.map((h) => ({
    text: (CANCEL_PLAIN[h.id] ?? (() => "A standard exception holds."))(h.values),
    term: h.because[0]?.note ?? "Kuja-doṣa bhaṅga",
  }));

  const firstSoft = softens[0]?.text ?? "";
  const line =
    applies === "no"
      ? `Mars is not in any of the six houses counted${timeUnknown ? ", from the Moon or from Venus" : ""}.`
      : applies === "cancelled"
        ? `Mars is in a counted house, and the chart itself carries ${softens.length === 1 ? "a standard exception" : `${softens.length} standard exceptions`}. ${firstSoft}`
        : applies === "yes"
          ? `Mars is in the ${ORDINAL(counted.find((h) => h.ref === "lagna")?.house ?? 1)} house from the rising sign, one of the six houses counted.`
          : timeUnknown
            ? `Counted from ${list(from.map((r) => REF_PLAIN[r]))}. Whether it also counts from the rising sign cannot be told without a birth time.`
            : `Counted from ${list(from.map((r) => REF_PLAIN[r]))} only, not from the rising sign, which is the count given most weight.`;

  const finding: DoshaFinding = {
    id: "kuja",
    name: "Manglik",
    sanskrit: "Kuja doṣa (Maṅgala doṣa)",
    applies,
    word: applies === "no" ? "Does not apply" : applies === "cancelled" ? "Cancelled" : applies === "yes" ? "Applies" : "Mild",
    line,
    reasons,
    softens,
    softensNote:
      (softens.length > 0
        ? "These are among the standard exceptions the same manuals list beside the rule."
        : present
          ? "None of the four standard exceptions that can be read from one chart holds here (Mars in a sign it rules or is exalted in; Mars in the 2nd in a sign of Mercury; Jupiter joining or aspecting Mars; Saturn joining Mars or in an angle from it)."
          : "Nothing to soften.") +
      (present
        ? " In matching, the manuals also hold it cancelled when both charts carry it. A widely repeated convention of some schools says it eases after the 28th year; that is a convention, not a rule, and Vyomaphala does not apply it."
        : ""),
    lasts: "It is a feature of the birth chart, not a period: nothing begins or ends.",
    confidence: "convention",
    confidenceNote: "From later matching manuals, not from the foundational texts.",
    says: "Later matching manuals count Mars in the 1st, 2nd, 4th, 7th, 8th or 12th house from the rising sign, the Moon or Venus as something to weigh when two charts are matched, and list standard exceptions beside it. Schools differ on the list: some leave out the 1st house, others the 2nd. Vyomaphala counts all six.",
    saysNot:
      "It is one factor in matching, weighed with everything else in two charts. Tradition does not treat it as a verdict on a person, and a very large share of all charts carry it by one count or another.",
    unknownTime: timeUnknown
      ? "The birth time is not known, so the count from the rising sign is left out, and so is the exception that needs the 2nd house."
      : null,
    citation: status.citation,
  };
  return { finding, detail: { houses, from, cancellations } };
}

// ─── 2. Kāla Sarpa ────────────────────────────────────────────────────────────

export interface KalaSarpaDetail {
  /** The half that holds more of the seven, named only by its direction along the zodiac. */
  side: "rahu-to-ketu" | "ketu-to-rahu";
  inside: GrahaId[];
  /** In the other half. */
  outside: GrahaId[];
  /** Within 1° of Rāhu or Ketu. */
  onAxis: GrahaId[];
}

export function kalaSarpa(core: PatriCore, timeUnknown = false): { finding: DoshaFinding; detail: KalaSarpaDetail } {
  const g = core.grahas;
  const ra = g.RA.lonSidereal;
  const forward: GrahaId[] = [];
  const backward: GrahaId[] = [];
  const onAxis: GrahaId[] = [];
  let moonToAxis = 90;
  for (const id of SEVEN) {
    const d = norm360(g[id].lonSidereal - ra);
    const toAxis = Math.min(d, Math.abs(d - 180), 360 - d);
    if (id === "MO") moonToAxis = toAxis;
    if (toAxis < NODE_ORB_DEG) onAxis.push(id);
    else if (d < 180) forward.push(id);
    else backward.push(id);
  }
  const side: KalaSarpaDetail["side"] = forward.length >= backward.length ? "rahu-to-ketu" : "ketu-to-rahu";
  const inside = side === "rahu-to-ketu" ? forward : backward;
  const outside = side === "rahu-to-ketu" ? backward : forward;
  const out = [...outside, ...onAxis];
  const full = kalaSarpaCheck(core).hemmed;
  const withNode = (id: GrahaId): boolean => g[id].sign === g.RA.sign || g[id].sign === g.KE.sign;
  const partial = !full && (out.length === 1 || out.every(withNode));
  const applies: DoshaApplies = full ? "yes" : partial ? "mild" : "no";

  const half =
    side === "rahu-to-ketu" ? "the half of the zodiac that runs from Rāhu forward to Ketu" : "the half that runs from Ketu forward to Rāhu";
  const axis = `Rāhu is in ${SIGN_NAMES[g.RA.sign]} and Ketu opposite it in ${SIGN_NAMES[g.KE.sign]}.`;
  const reasons: DoshaReason[] = [{ text: axis, term: "The Rāhu-Ketu axis" }];
  if (full) {
    reasons.push({ text: `All seven planets are in ${half}.`, term: "All seven grahas on one side of the nodes" });
  } else {
    reasons.push({
      text: `${inside.length} of the seven planets are in ${half}.`,
      term: `${list(inside.map((id) => SK[id]))} on one side`,
    });
    if (outside.length > 0) {
      reasons.push({
        text: `${list(outside.map(en))} ${outside.length === 1 ? "is" : "are"} in the other half${partial && outside.every(withNode) && out.length > 1 ? ", in the same sign as a node" : ""}.`,
        term: `${list(outside.map((id) => SK[id]))} outside the arc`,
      });
    }
    if (onAxis.length > 0) {
      reasons.push({
        text: `${list(onAxis.map(en))} ${onAxis.length === 1 ? "is" : "are"} within ${NODE_ORB_DEG}° of a node, on the line itself, and so ${onAxis.length === 1 ? "is" : "are"} not counted as enclosed.`,
        term: `${list(onAxis.map((id) => SK[id]))} on the axis`,
      });
    }
  }

  const line = full
    ? "All seven planets are on one side of the line between Rāhu and Ketu."
    : partial
      ? out.length === 1
        ? `Six of the seven planets are on one side of the line between Rāhu and Ketu; ${en(out[0] ?? "MO")} is ${onAxis.length === 1 ? "on the line itself" : "on the other side"}.`
        : "All seven are on one side counted by signs, but not by degrees: the planets past a node share its sign."
      : `The planets are on both sides of the line between Rāhu and Ketu: ${inside.length} on one side, ${out.length} on the other${onAxis.length > 0 ? " or on the line" : ""}.`;

  const finding: DoshaFinding = {
    id: "kala-sarpa",
    name: "Kaal Sarp",
    sanskrit: "Kāla Sarpa yoga",
    applies,
    word: full ? "Applies" : partial ? "Partial" : "Does not apply",
    line,
    reasons,
    softens: [],
    softensNote:
      "The classical texts do not list this yoga, so there are no classical cancellations to cite for it. A planet outside the half, or on the line itself, is why it is called partial.",
    lasts: "It is a feature of the birth chart, not a period: nothing begins or ends.",
    confidence: "convention",
    confidenceNote: "A later, popular convention. It is not found in the classical texts.",
    says: "A later, popular convention: when all seven planets fall in one half of the zodiac, between Rāhu and Ketu, the chart is said to carry Kāla Sarpa. Some later manuals give the two halves different names (Kāla Sarpa and Kāla Amṛta); Vyomaphala only says which half.",
    saysNot:
      "This yoga is not found in the classical texts. The Bṛhat Parāśara Horā Śāstra and the other foundational works do not list it, and no classical result is attached to it.",
    unknownTime:
      timeUnknown && moonToAxis < MOON_HALF_DAY_DEG + NODE_ORB_DEG
        ? "The birth time is not known and the Moon was close to the line that day, so which side it was on cannot be told for certain."
        : null,
    citation: CITE.kalaSarpa,
  };
  return { finding, detail: { side, inside, outside, onAxis } };
}

// ─── 3. Sāḍe Sātī ─────────────────────────────────────────────────────────────

export type SadeSatiNow = "none" | "rising" | "peak" | "setting" | "paused";

export interface SadeSatiSpan {
  startMs: number;
  endMs: number;
  /** True when the span runs past the edge of the years searched. */
  startClipped: boolean;
  endClipped: boolean;
  parts: Array<{ phase: "rising" | "peak" | "setting"; startMs: number; endMs: number }>;
}

export interface SadeSatiDetail {
  now: SadeSatiNow;
  /** When the part running now ends (null when none runs, or Śani has stepped back). */
  partEndMs: number | null;
  current: SadeSatiSpan | null;
  next: SadeSatiSpan | null;
  last: SadeSatiSpan | null;
  /** Every span that touches the ribbon's years, in time order. */
  spans: SadeSatiSpan[];
  birthMs: number;
  /** The end of the ribbon: birth + DOSHA_LIFE_YEARS. */
  lifeEndMs: number;
}

// The same three words the alerts and Ask use, so one season is never named three ways.
const PART_WORD: Record<"rising" | "peak" | "setting", string> = { rising: "first", peak: "middle", setting: "last" };
const PART_HOUSE: Record<"rising" | "peak" | "setting", string> = {
  rising: "the sign before the Moon's (the 12th from it)",
  peak: "the Moon's own sign",
  setting: "the sign after the Moon's (the 2nd from it)",
};
const isSadePhase = (p: SaturnPhase): p is "rising" | "peak" | "setting" => p === "rising" || p === "peak" || p === "setting";

export interface SadeSatiOptions {
  nowMs: number;
  birthMs: number;
  zone: string;
  timeUnknown?: boolean;
  /** The natal Moon's degree in its sign, for the unknown-time note. */
  moonDegInSign?: number;
}

/** Read Śani's long seasons from the spells `sadeSati()` found. */
export function sadeSatiDosha(ss: SadeSatiResult, o: SadeSatiOptions): { finding: DoshaFinding; detail: SadeSatiDetail } {
  const { nowMs, birthMs, zone } = o;
  const lifeEndMs = birthMs + DOSHA_LIFE_YEARS * YEAR_MS;
  const all: SadeSatiSpan[] = ss.spells
    .filter((s) => s.kind === "sade-sati")
    .map((s) => ({
      startMs: s.startMs,
      endMs: s.endMs,
      startClipped: s.startClipped,
      endClipped: s.endClipped,
      parts: s.intervals.flatMap((iv) => (isSadePhase(iv.phase) ? [{ phase: iv.phase, startMs: iv.startMs, endMs: iv.endMs }] : [])),
    }));
  const on = (s: { startMs: number; endMs: number }): boolean => nowMs >= s.startMs && nowMs < s.endMs;
  const current = all.find(on) ?? null;
  const next = all.find((s) => s.startMs > nowMs) ?? null;
  const last = [...all].reverse().find((s) => s.endMs <= nowMs) ?? null;
  const part = current?.parts.find(on) ?? null;
  const now: SadeSatiNow = !current ? "none" : part ? part.phase : "paused";
  const spans = all.filter((s) => s.endMs > birthMs && s.startMs < lifeEndMs);
  const moon = SIGN_NAMES[ss.moonSign];
  const before = SIGN_NAMES[(ss.moonSign + 11) % 12];
  const after = SIGN_NAMES[(ss.moonSign + 1) % 12];

  const reasons: DoshaReason[] = [
    {
      text: `The Moon at birth is in ${moon}. The season runs while Saturn crosses ${before}, ${moon} and ${after}.`,
      term: `Śani in the 12th, 1st and 2nd from the natal Candra`,
    },
  ];
  let line: string;
  if (current) {
    const back = part ? null : (current.parts.find((p) => p.startMs > nowMs) ?? null);
    line = part
      ? `Running now, in its ${PART_WORD[part.phase]} part, until about ${monthYear(part.endMs, zone)}. The whole season closes around ${monthYear(current.endMs, zone)}.`
      : `Running now, though Saturn has stepped back for a while${back ? ` and returns around ${monthYear(back.startMs, zone)}` : ""}. The whole season closes around ${monthYear(current.endMs, zone)}.`;
    if (part) {
      reasons.push({
        text: `Saturn is now in ${PART_HOUSE[part.phase]}, which is called the ${PART_WORD[part.phase]} part.`,
        term: `Śani in the ${part.phase === "rising" ? "12th" : part.phase === "peak" ? "1st" : "2nd"} from Candra`,
      });
    } else {
      reasons.push({
        text: "Saturn has moved back out of these three signs for a while, as it does when it turns retrograde near a sign's edge, and will re-enter them.",
        term: "Śani vakrī (retrograde)",
      });
    }
    reasons.push({
      text: `This season ${current.startClipped ? "was already under way by" : "began around"} ${monthYear(current.startMs, zone)}.`,
      term: "Sāḍe Sātī",
    });
  } else {
    line = next
      ? `Not running now. The next one begins around ${monthYear(next.startMs, zone)}${last ? `; the last closed around ${monthYear(last.endMs, zone)}` : ""}.`
      : `Not running now${last ? `; the last one closed around ${monthYear(last.endMs, zone)}` : ""}.`;
    reasons.push({ text: "Saturn is not in any of those three signs now.", term: "Śani elsewhere from Candra" });
  }

  const edge = o.moonDegInSign === undefined ? false : o.moonDegInSign < MOON_HALF_DAY_DEG || o.moonDegInSign > 30 - MOON_HALF_DAY_DEG;
  const finding: DoshaFinding = {
    id: "sade-sati",
    name: "Sade Sati",
    sanskrit: "Sāḍe Sātī (Śani's seven and a half years)",
    applies: current ? "yes" : "no",
    word: current ? "Running now" : "Not running",
    line,
    reasons,
    softens: [],
    softensNote: "No cancellation is cited here. It is a passage, and it ends by itself when Saturn moves on.",
    lasts:
      "About seven and a half years each time, roughly once in every 29 to 30 years: Saturn spends about two and a half years in each of the three signs. Most people live through two or three of them.",
    confidence: "convention",
    confidenceNote: "The name and the seven-and-a-half-year season are later tradition; the transit rule under it is classical.",
    says: "The classical transit chapters count Saturn as supportive in the 3rd, 6th and 11th signs from the Moon, and not in the others (Phaladīpikā ch. 26). Naming the three signs around the Moon as one season, the Sāḍe Sātī, is later popular tradition. Tradition associates the season with patience and steady, unhurried effort.",
    saysNot:
      "Tradition does not say what will happen in these years. Everyone whose Moon is in the same sign, about one person in twelve, shares the very same dates, and choices and circumstances decide the rest.",
    unknownTime:
      o.timeUnknown && edge
        ? "The birth time is not known and the Moon was near the edge of its sign that day. If it was in the neighbouring sign, these seasons shift by about two and a half years."
        : null,
    citation: CITE.sadeSati,
  };
  return { finding, detail: { now, partEndMs: part?.endMs ?? null, current, next, last, spans, birthMs, lifeEndMs } };
}

// ─── 4. Pitṛ doṣa ─────────────────────────────────────────────────────────────

export type PitriComboId = "sun" | "ninth-house" | "ninth-lord";

export interface PitriCombo {
  id: PitriComboId;
  /** null = could not be checked (birth time unknown) or not counted separately. */
  found: boolean | null;
  with: GrahaId[];
  text: string;
  term: string;
}

export interface PitriDetail {
  combos: PitriCombo[];
  found: number;
  checked: number;
}

export function pitriDosha(core: PatriCore, timeUnknown = false): { finding: DoshaFinding; detail: PitriDetail } {
  const g = core.grahas;
  const joinedBy = (sign: number, skip?: GrahaId): GrahaId[] => AFFLICTORS.filter((id) => id !== skip && g[id].sign === sign);
  const combos: PitriCombo[] = [];

  const withSun = joinedBy(g.SU.sign);
  combos.push({
    id: "sun",
    found: withSun.length > 0,
    with: withSun,
    text:
      withSun.length > 0
        ? `The Sun is in the same sign as ${list(withSun.map(en))} (${SIGN_NAMES[g.SU.sign]}).`
        : "The Sun does not share its sign with Rāhu, Ketu or Saturn.",
    term: "Sūrya joined by Rāhu, Ketu or Śani",
  });

  if (timeUnknown) {
    combos.push(
      {
        id: "ninth-house",
        found: null,
        with: [],
        text: "The 9th house cannot be found without a birth time.",
        term: "Rāhu, Ketu or Śani in the 9th bhāva",
      },
      {
        id: "ninth-lord",
        found: null,
        with: [],
        text: "The lord of the 9th house cannot be found without a birth time.",
        term: "The 9th lord joined by Rāhu, Ketu or Śani",
      },
    );
  } else {
    const lagna = core.lagna.sign;
    const inNinth = AFFLICTORS.filter((id) => houseFrom(lagna, g[id].sign) === 9);
    combos.push({
      id: "ninth-house",
      found: inNinth.length > 0,
      with: inNinth,
      text:
        inNinth.length > 0
          ? `${list(inNinth.map(en))} ${inNinth.length === 1 ? "is" : "are"} in the 9th house.`
          : "Rāhu, Ketu and Saturn are all outside the 9th house.",
      term: "Rāhu, Ketu or Śani in the 9th bhāva",
    });
    const lord = lordOfHouse(lagna, 9);
    if (lord === "SU") {
      combos.push({
        id: "ninth-lord",
        found: null,
        with: [],
        text: "The lord of the 9th house is the Sun itself, already counted above.",
        term: "The 9th lord is Sūrya",
      });
    } else {
      const withLord = joinedBy(g[lord].sign, lord);
      combos.push({
        id: "ninth-lord",
        found: withLord.length > 0,
        with: withLord,
        text:
          withLord.length > 0
            ? `The lord of the 9th house, ${en(lord)}, is in the same sign as ${list(withLord.map(en))}.`
            : `The lord of the 9th house, ${en(lord)}, does not share its sign with ${lord === "SA" ? "Rāhu or Ketu" : "Rāhu, Ketu or Saturn"}.`,
        term: `The 9th lord (${SK[lord]}) joined by ${lord === "SA" ? "Rāhu or Ketu" : "Rāhu, Ketu or Śani"}`,
      });
    }
  }

  const checked = combos.filter((c) => c.found !== null).length;
  const found = combos.filter((c) => c.found === true).length;
  const applies: DoshaApplies = found === 0 ? "no" : found === 1 ? "mild" : "yes";
  const n =
    checked === 1 ? "the one combination that could be checked" : `the ${checked === 2 ? "two" : "three"} commonly cited combinations`;
  const finding: DoshaFinding = {
    id: "pitri",
    name: "Pitra dosh",
    sanskrit: "Pitṛ doṣa",
    applies,
    word: found === 0 ? "None found" : `${found} of ${checked} found`,
    line:
      found === 0
        ? `None of ${n} occurs in this chart.`
        : checked === 1
          ? "The one combination that could be checked occurs in this chart."
          : found === checked
            ? `${checked === 2 ? "Both combinations that could be counted" : "All three commonly cited combinations"} occur in this chart.`
            : `${found === 1 ? "One" : "Two"} of ${n} ${found === 1 ? "occurs" : "occur"} in this chart.`,
    reasons: combos.map((c) => ({ text: c.text, term: c.term })),
    softens: [],
    softensNote: "With no single classical definition, there are no classical cancellations to cite for it.",
    lasts: "It is a feature of the birth chart, not a period: nothing begins or ends.",
    confidence: "disputed",
    confidenceNote: "No single classical definition; schools differ on what counts.",
    says: "People use this name for several different combinations, read as a sign of something owed to one's forebears. Vyomaphala checks the three cited most often, by planets sharing a sign: the Sun, the 9th house, or the lord of the 9th house, joined by Rāhu, Ketu or Saturn.",
    saysNot:
      "There is no single classical definition, and schools differ on which combinations count. So this only reports whether the commonly cited ones occur, counts them plainly, and draws no conclusion from them. Roughly half of all charts hold at least one.",
    unknownTime: timeUnknown
      ? "The birth time is not known, so only the Sun could be checked: the 9th house and its lord are left out."
      : null,
    citation: CITATIONS.pitri,
  };
  return { finding, detail: { combos, found, checked } };
}

// ─── the whole check ──────────────────────────────────────────────────────────

/** The three readings that need only the birth chart: quick enough for a first paint. */
export interface NatalDoshas {
  timeUnknown: boolean;
  /** Kuja, Kāla Sarpa, Pitṛ, in that order. */
  findings: DoshaFinding[];
  kuja: KujaDetail;
  kalaSarpa: KalaSarpaDetail;
  pitri: PitriDetail;
}

export function natalDoshas(core: PatriCore, timeUnknown = false): NatalDoshas {
  const k = kujaDosha(core, timeUnknown);
  const s = kalaSarpa(core, timeUnknown);
  const p = pitriDosha(core, timeUnknown);
  return { timeUnknown, findings: [k.finding, s.finding, p.finding], kuja: k.detail, kalaSarpa: s.detail, pitri: p.detail };
}

export interface DoshaReport extends Omit<NatalDoshas, "findings"> {
  nowMs: number;
  /** Kuja, Kāla Sarpa, Sāḍe Sātī, Pitṛ: always four, always in this order. */
  findings: DoshaFinding[];
  sadeSati: SadeSatiDetail;
  /** How many apply ("yes" or "mild"), how many of those mildly, and how many are cancelled. */
  count: { applies: number; mild: number; cancelled: number };
}

export interface DoshaOptions {
  nowMs: number;
  /** IANA zone the months are named in. */
  zone: string;
  timeUnknown?: boolean;
  /** Śani's spells, when they are already known (they should cover `doshaSaturnWindow`). */
  spells?: SadeSatiResult;
}

/** The years of Śani searched for a chart: from a spell under way at birth to one that begins at the ribbon's end, so every span is whole. */
export function doshaSaturnWindow(birthMs: number): [number, number] {
  return [birthMs - 8 * YEAR_MS, birthMs + (DOSHA_LIFE_YEARS + 8) * YEAR_MS];
}

export function doshaCheck(patri: Patri, o: DoshaOptions): DoshaReport {
  const timeUnknown = o.timeUnknown ?? false;
  const natal = natalDoshas(patri, timeUnknown);
  const birthMs = Math.round(jdToMs(patri.jdUt));
  const [fromMs, toMs] = doshaSaturnWindow(birthMs);
  const ss = o.spells ?? sadeSati(patri, fromMs, toMs);
  const sade = sadeSatiDosha(ss, { nowMs: o.nowMs, birthMs, zone: o.zone, timeUnknown, moonDegInSign: patri.grahas.MO.degInSign });
  const [kuja, sarpa, pitri] = natal.findings as [DoshaFinding, DoshaFinding, DoshaFinding];
  const findings = [kuja, sarpa, sade.finding, pitri];
  const counted = [kuja, sarpa, sade.finding];
  return {
    timeUnknown,
    nowMs: o.nowMs,
    findings,
    kuja: natal.kuja,
    kalaSarpa: natal.kalaSarpa,
    pitri: natal.pitri,
    sadeSati: sade.detail,
    // Pitṛ doṣa has no agreed rule, so it is described on the screen but never counted in the headline.
    count: {
      applies: counted.filter((f) => f.applies === "yes" || f.applies === "mild").length,
      mild: counted.filter((f) => f.applies === "mild").length,
      cancelled: counted.filter((f) => f.applies === "cancelled").length,
    },
  };
}

const NUM = ["None", "One", "Two", "Three", "Four"] as const;

/** "2 of 3 apply to Rahul, one of them mildly." */
export function doshaHeadline(count: DoshaReport["count"], name: string): string {
  const { applies: n, mild: m } = count;
  if (n === 0) return `None of the three applies to ${name}.`;
  if (n === 1) return `1 of 3 applies to ${name}${m === 1 ? ", and only mildly" : ""}.`;
  const tail =
    m === 0 ? "" : m === n ? (n === 2 ? ", both mildly" : ", all mildly") : `, ${(NUM[m] ?? String(m)).toLowerCase()} of them mildly`;
  return `${n} of 3 apply to ${name}${tail}.`;
}

/** The line under the headline: what is cancelled, and that none of it is a verdict. */
export function doshaSubline(count: DoshaReport["count"]): string {
  const c = count.cancelled;
  return `${c > 0 ? `${NUM[c] ?? c} ${c === 1 ? "is" : "are"} cancelled by the chart itself. ` : ""}None of these is a verdict on a person. Pitra dosh has no agreed rule, so it is described below but not counted.`;
}
