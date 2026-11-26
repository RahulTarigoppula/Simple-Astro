// The life timeline's words: labels for the kinds of event, dates as people say them, and the
// sentences that state why the rule did or did not link a period to an event. No React here.
import type { LifeEventKind, LifeEventRow } from "../../data/db";
import { GRAHA_ENGLISH, ORDINAL } from "../../data/tables/names";
import { type Chapter, type FitReason, HOUSE_PLAIN, MATTERS, type PeriodFit, type Placement, YEAR_MS } from "../../engine/timeline";
import type { GrahaId } from "../../engine/types";
import { fmt } from "../forecast/util";

export const KIND_LABEL: Readonly<Record<LifeEventKind, string>> = {
  study: "Study",
  work: "Work",
  move: "Moved",
  partner: "Met a partner",
  marriage: "Marriage",
  child: "A child",
  home: "A home",
  travel: "A journey",
  loss: "A loss",
  other: "Something else",
};

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** A planet's name alone, as in "the Sun chapter". */
export const bare = (id: GrahaId): string => GRAHA_ENGLISH[id];
/** A planet's name inside a sentence: "the Sun", "the Moon", "Venus". */
export const planet = (id: GrahaId): string => (id === "SU" || id === "MO" ? `the ${GRAHA_ENGLISH[id]}` : GRAHA_ENGLISH[id]);
export const cap = (s: string): string => (s ? (s[0] ?? "").toUpperCase() + s.slice(1) : s);

export const monthYear = (ms: number, zone: string): string => fmt(ms, zone, { month: "short", year: "numeric" });
export const dayMonthYear = (ms: number, zone: string): string => fmt(ms, zone, { day: "numeric", month: "short", year: "numeric" });
export const yearOf = (ms: number, zone: string): number => Number(fmt(ms, zone, { year: "numeric" }));
/** Whole years of age at an instant. */
export const ageAt = (ms: number, birthMs: number): number => Math.max(0, Math.floor((ms - birthMs) / YEAR_MS + 1e-9));

/** "2019", "November 2019", "14 November 2019". */
export function whenWords(when: string): string {
  const [y, m, d] = when.split("-");
  const month = m ? MONTHS[Number(m) - 1] : undefined;
  if (!month) return y ?? when;
  return d ? `${Number(d)} ${month} ${y}` : `${month} ${y}`;
}

/** "Marriage, November 2019". */
export const eventHead = (ev: Pick<LifeEventRow, "kind" | "when">): string => `${KIND_LABEL[ev.kind]}, ${whenWords(ev.when)}`;

/** "Venus chapter, Jupiter sub-chapter". */
export function periodWords(chapters: readonly Chapter[], at: Placement): string {
  const ch = chapters[at.chapter];
  const sub = ch?.subs[at.sub];
  return ch && sub ? `${bare(ch.lord)} chapter, ${bare(sub.lord)} sub-chapter` : "";
}

const who = (r: FitReason): string => (r.level === "sub" ? `${cap(planet(r.lord))}, the sub-chapter's planet,` : cap(planet(r.lord)));

/** One reason of the rule as a clause: "Venus is the natural significator of partnership". */
export function reasonWords(r: FitReason, kind: LifeEventKind): string {
  const matter = MATTERS[kind]?.matter ?? "";
  if (r.why === "significator" || r.house === undefined) return `${who(r)} is the natural significator of ${matter}`;
  const house = `the ${ORDINAL(r.house)} house of this chart, the house of ${HOUSE_PLAIN[r.house - 1] ?? ""}`;
  if (r.why === "rules") return `${who(r)} rules ${house}`;
  if (r.why === "occupies") return `${who(r)} sits in ${house}`;
  return `${who(r)} casts its full aspect on ${house}`;
}

/** The verdict under an event, in tradition's voice and never as proof. */
export function verdictWords(fit: PeriodFit, kind: LifeEventKind): string {
  const matter = MATTERS[kind]?.matter ?? "";
  if (!fit.judged) return "Placed on the timeline, not judged: tradition's rule has no single matter for this.";
  const first = fit.reasons[0];
  if (fit.fits && first) {
    const tail = kind === "loss" ? "tradition does link such a period with endings" : "tradition would call this a fitting period";
    return `${reasonWords(first, kind)}; ${tail}.`;
  }
  return fit.housesUsed
    ? `Neither planet is linked to ${matter} by the rule; tradition does not single this period out.`
    : `Neither planet is a natural significator of ${matter}; without a birth time the houses cannot be checked.`;
}

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** "4 of 6 events fall in periods tradition links to them". */
export function tallyWords(fits: number, judged: number): string {
  return judged === 1
    ? `${fits} of 1 event falls in a period tradition links to it`
    : `${fits} of ${judged} events fall in periods tradition links to them`;
}

/** How long until an instant, roughly: "in 9 months", "in 3 years". */
export function inWords(ms: number, nowMs: number): string {
  const days = Math.round((ms - nowMs) / 86_400_000);
  if (days <= 1) return "tomorrow";
  if (days < 60) return `in ${days} days`;
  const months = Math.round(days / 30.44);
  if (months < 24) return `in ${months} months`;
  return `in ${Math.round(days / 365.25)} years`;
}

/** The houses a chapter is read through, as a list: "the 2nd house (family, speech and what you gather)". */
export const houseWords = (h: number): string => `the ${ORDINAL(h)} house (${HOUSE_PLAIN[h - 1] ?? ""})`;
export function joinAnd(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1] ?? ""}`;
}
