// Compare matches: one person, and everyone else saved on the device read against them the way the
// Match screen reads a pair. Nothing is scored here: every number is milan()'s and bondReading()'s
// output; this file only orders the results and words what the engine already reports.
import { milan } from "../../engine/ashtakoota";
import { type BondId, type BondLevel, type BondReading, bondReading } from "../../engine/bond";
import { MANGLIK_CANCELLATIONS, MANGLIK_REF_LABEL } from "../../engine/manglik";
import { isPoruthamResult, type PoruthamResult } from "../../engine/porutham";
import type { ManglikStatus, MilanResult, PatriCore, Profile, Settings } from "../../engine/types";

/** The honest line, said on the list, in the compare view and at the foot of the printed report. */
export const HONEST_LINE = "A score is a starting point for a conversation between families, not a verdict on two people.";

/** The first word of a name, as the Match screen says it. */
export const firstName = (n: string): string => n.trim().split(/\s+/)[0] ?? n;

/** The words the Match screen uses for one of the five headings. */
export const LEVEL_WORD: Record<BondLevel, string> = { strong: "Strong", good: "Good", mixed: "Mixed", weak: "Needs care" };
export type Tone = "bright" | "steady" | "mixed" | "testing";
export const LEVEL_TONE: Record<BondLevel, Tone> = { strong: "bright", good: "steady", mixed: "mixed", weak: "testing" };
/** The colour family of an overall score, as on the Match screen's band. */
export const scoreTone = (score: number): Tone => (score >= 69 ? "bright" : score >= 50 ? "steady" : "mixed");

export type SortKey = "overall" | BondId;
export const SORTS: ReadonlyArray<{ id: SortKey; label: string }> = [
  { id: "overall", label: "Overall" },
  { id: "understanding", label: "Understanding" },
  { id: "companionship", label: "Companionship" },
  { id: "trust", label: "Trust" },
  { id: "closeness", label: "Closeness" },
  { id: "family", label: "Family" },
];

export interface PoruthamCount {
  pass: number;
  of: number;
  list: PoruthamResult[];
}

/** One candidate read against the person: the engine's result and its everyday reading. */
export interface Entry {
  profile: Profile;
  r: MilanResult;
  bond: BondReading;
  /** The South Indian check, only when either person's tradition is Telugu or Tamil. */
  porutham: PoruthamCount | null;
}

const southern = (p: Profile): boolean => p.tradition === "telugu" || p.tradition === "tamil";

/** Whether the South Indian (poruttham) check is shown for this pair. */
export const showsPorutham = (a: Profile, b: Profile): boolean => southern(a) || southern(b);

export function poruthamCount(r: MilanResult): PoruthamCount | null {
  const list = (r.porutham ?? []).filter(isPoruthamResult);
  return list.length ? { pass: list.filter((p) => p.pass).length, of: list.length, list } : null;
}

type MatchSettings = Pick<Settings, "bhakootCancellation" | "ashtakootaSchool">;

/** Exactly the Match screen's call: the person is the first side, the candidate the second. */
export function readPair(person: Profile, cand: Profile, pp: PatriCore, pc: PatriCore, settings: MatchSettings): Entry {
  const r = milan(person, cand, pp, pc, { bhakootCancellation: settings.bhakootCancellation, school: settings.ashtakootaSchool });
  return {
    profile: cand,
    r,
    bond: bondReading(r, firstName(person.name), firstName(cand.name)),
    porutham: showsPorutham(person, cand) ? poruthamCount(r) : null,
  };
}

/** The 0-100 number a sort key reads. */
export function scoreOf(e: Entry, key: SortKey): number {
  if (key === "overall") return e.bond.score;
  return e.bond.parts.find((p) => p.id === key)?.score ?? 0;
}

/** Highest first by the chosen heading; ties fall to the 36 points, then to the name, so the order never jumps. */
export function rank(entries: readonly Entry[], key: SortKey = "overall"): Entry[] {
  return [...entries].sort(
    (x, y) =>
      scoreOf(y, key) - scoreOf(x, key) ||
      y.r.total - x.r.total ||
      x.profile.name.localeCompare(y.profile.name) ||
      x.profile.id.localeCompare(y.profile.id),
  );
}

const MANGLIK_NAME = new Map(MANGLIK_CANCELLATIONS.map((c) => [c.id, c.name]));

/** One chart's Kuja doṣa in a few words; the same words as the Match screen's `manglikLabel`. */
export function kujaLabel(m: ManglikStatus): string {
  if (!m.present) return "not Manglik";
  const from = m.from.map((f) => MANGLIK_REF_LABEL[f]).join(", ");
  return m.cancellations.length > 0 ? `Mars doṣa from ${from}, cancelled by an exception` : `Manglik (Mars doṣa from ${from})`;
}

/** Where Maṅgala stands and what cancels it, as the Match screen's Manglik fold says it. */
export function kujaFact(m: ManglikStatus): string {
  const where = m.present
    ? `Tradition says Maṅgala stands in the 1st, 2nd, 4th, 7th, 8th or 12th counted from ${m.from.map((f) => MANGLIK_REF_LABEL[f]).join(", ")}.`
    : "Maṅgala stands in none of the 1st, 2nd, 4th, 7th, 8th or 12th from the Lagna, Candra or Śukra.";
  const cancelled = m.cancellations.length > 0 ? ` Cancelled by: ${m.cancellations.map((c) => MANGLIK_NAME.get(c) ?? c).join("; ")}.` : "";
  return `${where}${cancelled}`;
}

/** The sentence on the picture band. Entries must already be ranked overall. */
export function bandSentence(person: string, ranked: readonly Entry[]): { title: string; sub: string } {
  const [top, next] = ranked;
  const who = firstName(person);
  if (!top) return { title: `Matches for ${who}`, sub: "" };
  const n = ranked.length;
  const topName = firstName(top.profile.name);
  if (!next) {
    return {
      title: `${topName} and ${who}`,
      sub: "One person compared so far. Add more people to see them side by side.",
    };
  }
  const title =
    next.r.total === top.r.total
      ? `${topName} and ${firstName(next.profile.name)} sit equally close to ${who}`
      : `${topName} sits closest to ${who}`;
  return { title, sub: `${n} people compared by the traditional 36 points. Closer and brighter means a higher score.` };
}

/** The one line of the home-screen row. */
export function teaserLine(person: string, others: number): string {
  return `${others} people side by side for ${firstName(person)}`;
}
