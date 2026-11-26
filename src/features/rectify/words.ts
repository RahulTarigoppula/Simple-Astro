// "Check the birth time" in words: clock times as people say them, the headline worked out from the
// scan, and the sentences under it. No React here. The voice is a mirror's: what the chart depends
// on, never a claim to know the true time.
import { nakName } from "../../data/regional";
import { GRAHA_ENGLISH, SIGN_WESTERN } from "../../data/tables/names";
import { type Band, bandAt, type Clock, holdMargin, type RectifyScan, type ScanSample } from "../../engine/rectify";
import { formatClock12 } from "../../engine/time";
import type { Profile } from "../../engine/types";

/** A margin at or under this many minutes is called close to the edge. */
export const NEAR_EDGE_MIN = 10;
/** Events the rule can judge before the test is shown. */
export const MIN_EVENTS = 3;

export const signWord = (s: number): string => SIGN_WESTERN[((s % 12) + 12) % 12] ?? "";
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

const dayNote = (c: Clock): string => (c.day < 0 ? " the day before" : c.day > 0 ? " the next day" : "");

/** "7:25 am", "12:10 am the next day". */
export const clockText = (c: Clock): string => `${formatClock12(c.h, c.mi)}${dayNote(c)}`;

/** "6:34 and 8:14 am", "11:40 am and 1:22 pm": two times joined, the am/pm said once when shared. */
export function pairText(a: Clock, b: Clock, join: string): string {
  const same = a.day === b.day && a.h < 12 === b.h < 12;
  const first = same ? formatClock12(a.h, a.mi).replace(/ (am|pm)$/, "") : clockText(a);
  return `${first} ${join} ${clockText(b)}`;
}

/** "48 minutes", "1 hour", "1 hour 20 minutes". */
export function durationText(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return plural(m, "minute");
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${plural(h, "hour")} ${plural(rest, "minute")}` : plural(h, "hour");
}

/** "12 minutes later", "1 hour earlier"; empty at the recorded time itself. */
export const shiftText = (offMin: number): string =>
  offMin === 0 ? "" : `${durationText(Math.abs(offMin))} ${offMin < 0 ? "earlier" : "later"}`;

/** "Aquarius until 6:34 am", "Pisces from 6:34 to 8:14 am", "Aries from 8:14 am". */
export function bandWhen(b: Band): string {
  if (b.openStart && b.openEnd) return "throughout";
  if (b.openStart) return `until ${clockText(b.end)}`;
  if (b.openEnd) return `from ${clockText(b.start)}`;
  return `from ${pairText(b.start, b.end, "to")}`;
}

export interface Headline {
  /** The big line on the picture. */
  title: string;
  /** The sentence under it. */
  line: string;
}

/** The answer in plain words, worked out from the scan. */
export function headline(scan: RectifyScan, profile: Profile): Headline {
  const hold = scan.hold;
  if (!hold) {
    const changes = scan.lagnaBands.length - 1;
    const first = scan.starBands[0];
    const second = scan.starBands[1];
    const star = (b: Band | undefined): string => (b ? nakName(b.value, profile.tradition) : "");
    const moon =
      !second || !first
        ? `The Moon stayed in ${star(first)} all day, so the Moon sign and the birth star hold whatever the time was.`
        : `The Moon passed from ${star(first)} into ${star(second)} at ${clockText(second.start)}, so even the birth star depends on the time.`;
    return {
      title: `The rising sign changed ${plural(changes, "time")} that day`,
      line: `No birth time is saved, so no rising sign can be given. ${moon}`,
    };
  }
  const sign = signWord(hold.sign);
  const recorded = clockText(scan.recorded);
  if (hold.openStart || hold.openEnd) {
    return {
      title: `${sign} rising for hours either side`,
      line: `At this latitude the rising sign stays ${sign} for a long stretch around the recorded ${recorded}, so it does not hang on the exact time.`,
    };
  }
  const margin = holdMargin(hold);
  const title = `${sign} rising, from ${pairText(hold.start, hold.end, "to")}`;
  const between = `The rising sign is ${sign} for any birth time between ${pairText(hold.start, hold.end, "and")}.`;
  if (margin <= NEAR_EDGE_MIN) {
    const other = signWord(hold.before <= hold.after ? hold.sign + 11 : hold.sign + 1);
    return {
      title,
      line: `${between} The recorded ${recorded} is only ${durationText(margin)} from the edge: a small error would change the rising sign to ${other}.`,
    };
  }
  return {
    title,
    line: `${between} The recorded ${recorded} is ${durationText(margin)} from the nearest edge, so the chart holds unless the time is off by more than that.`,
  };
}

/** One line for a row on another screen; null when there is nothing honest to say yet. */
export function teaserLine(margin: number | null, timeUnknown: boolean): string {
  if (timeUnknown) return "No time saved: see what each hour of the day would change";
  if (margin === null) return "Not sure of the exact time? See how much the chart depends on it";
  return margin <= NEAR_EDGE_MIN
    ? `Rising sign is only ${durationText(margin)} from changing`
    : `Rising sign holds for ±${durationText(margin)}`;
}

/** What the Moon's star does across the window. */
export function starLine(scan: RectifyScan, profile: Profile): string {
  const span = scan.timeUnknown ? "all day" : `for all ${durationText(scan.window.toMin - scan.window.fromMin)} looked at`;
  const [a, b] = scan.starBands;
  if (!a) return "";
  if (!b) {
    const quarters = scan.padaBands.length;
    const q =
      quarters > 1
        ? ` Its quarter (pada) changes at ${scan.padaBands
            .slice(1)
            .map((p) => clockText(p.start))
            .join(", ")}.`
        : " Its quarter (pada) stays the same too.";
    return `${nakName(a.value, profile.tradition)} ${span}: the Moon moves slowly, so the birth star rarely depends on the time.${q}`;
  }
  return `${nakName(a.value, profile.tradition)} until ${clockText(b.start)}, then ${nakName(b.value, profile.tradition)}. The birth star, and every chapter counted from it, depends on which side of that the birth fell.`;
}

const DAY_MS = 86_400_000;

/** "about 39 days", "about 3 months", "about 2 years". */
export function slideText(ms: number): string {
  const days = Math.abs(ms) / DAY_MS;
  if (days < 1) return "less than a day";
  if (days < 75) return `about ${plural(Math.round(days), "day")}`;
  if (days < 700) return `about ${plural(Math.round(days / 30.44), "month")}`;
  const years = days / 365.25;
  return `about ${years < 10 ? String(Math.round(years * 2) / 2).replace(/\.0$/, "") : Math.round(years)} years`;
}

/** The stretches over which the sub-chapter running today stays the same. */
export function periodRuns(samples: readonly ScanSample[]): Array<{ md: string; ad: string; from: ScanSample }> {
  const out: Array<{ md: string; ad: string; from: ScanSample }> = [];
  for (const s of samples) {
    if (!s.md || !s.ad) continue;
    const last = out[out.length - 1];
    if (last && last.md === GRAHA_ENGLISH[s.md] && last.ad === GRAHA_ENGLISH[s.ad]) continue;
    out.push({ md: GRAHA_ENGLISH[s.md], ad: GRAHA_ENGLISH[s.ad], from: s });
  }
  return out;
}

/** How the life chapters move with the time. */
export function chapterLine(scan: RectifyScan): string {
  const slide = scan.slideMsPer10Min;
  const way = slide < 0 ? "earlier" : "later";
  const per = slide
    ? `Each 10 minutes later in the birth time moves every chapter date ${slideText(slide)} ${way}`
    : "The chapter dates move with the birth time";
  const total = slide && scan.starBands.length === 1 ? Math.abs(slide) * ((scan.window.toMin - scan.window.fromMin) / 10) : 0;
  const across = total ? `; from one end of the times shown to the other that is ${slideText(total)}` : "";
  const runs = periodRuns(scan.samples);
  const first = runs[0];
  let today = "";
  if (first && runs.length === 1)
    today = ` Today falls in the ${first.md} chapter, ${first.ad} sub-chapter, whichever of these times is right.`;
  else if (first && runs.length === 2) {
    const next = runs[1] as (typeof runs)[number];
    today = ` Today would fall in the ${first.md} chapter, ${first.ad} sub-chapter, for a birth before ${clockText(next.from.clock)}, and in the ${next.md} chapter, ${next.ad} sub-chapter, from then on.`;
  } else if (first) {
    const chapters = [...new Set(runs.map((r) => r.md))];
    today = ` Over these times today could fall in ${plural(runs.length, "different sub-chapter")}${chapters.length === 1 ? ` of the ${chapters[0]} chapter` : ""}.`;
  }
  return `${per}${across}.${today}`;
}

/** "5 of 7 events fit", "2 to 3 of 6 events fit". */
export function fitText(b: Band, judged: number): string {
  if (b.fitMin === null || b.fitMax === null) return "too short a stretch to test";
  const n = b.fitMin === b.fitMax ? String(b.fitMax) : `${b.fitMin} to ${b.fitMax}`;
  return `${n} of ${judged} ${judged === 1 ? "event fits" : "events fit"}`;
}

/** "by chance: about 4". */
export function chanceText(b: Band): string {
  if (b.chanceMin === null || b.chanceMax === null) return "";
  const lo = Math.round(b.chanceMin);
  const hi = Math.round(b.chanceMax);
  return `by chance: about ${lo === hi ? lo : `${lo} to ${hi}`}`;
}

export interface Tested {
  /** Most events any stretch fits. */
  best: number;
  /** The stretches that reach it. */
  bestBands: Band[];
  /** Every stretch reaches it: the events cannot tell them apart. */
  allTie: boolean;
  /** The recorded time's own stretch is among the best. */
  recordedIsBest: boolean;
}

export function testedBands(scan: RectifyScan): Tested | null {
  const withFit = scan.lagnaBands.filter((b) => b.fitMax !== null);
  if (!withFit.length) return null;
  const best = Math.max(...withFit.map((b) => b.fitMax ?? 0));
  const bestBands = withFit.filter((b) => b.fitMax === best);
  const mine = scan.timeUnknown ? undefined : bandAt(scan.lagnaBands, 0);
  return { best, bestBands, allTie: bestBands.length === withFit.length, recordedIsBest: !!mine && bestBands.includes(mine) };
}

/** The sentence under the test, said plainly whichever way it came out. */
export function testedLine(scan: RectifyScan, t: Tested): string {
  if (t.allTie) return "Every stretch fits your events equally well, so they cannot tell these times apart.";
  const names = t.bestBands.map((b) => signWord(b.value));
  const tie =
    t.bestBands.length > 1
      ? `${plural(t.bestBands.length, "stretch", "stretches")} tie for the most (${[...new Set(names)].join(", ")}). `
      : "";
  if (scan.timeUnknown) return `${tie}This narrows nothing down by itself: the rule is broad, and a tie or a near-tie is the usual result.`;
  return t.recordedIsBest
    ? `${tie}The recorded time lies in a stretch that fits your events as well as any here.`
    : `${tie}Another stretch fits more of your events than the recorded one does. That is worth a second look at the birth record, and no more than that.`;
}
