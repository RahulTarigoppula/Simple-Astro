// Words and small helpers for "A date for an occasion": the word said about a day, dates in the
// reader's zone, and a date as plain text for a message.
import { DateTime } from "luxon";
import { nameList, type OccasionDay, occasionOf } from "../../engine/occasion";
import { safeZone } from "../../engine/time";
import { fmt, span12, TONE_WORD, t12 } from "../forecast/util";

export const WINDOWS = [
  { m: 1, label: "1 month", words: "the next month" },
  { m: 3, label: "3 months", words: "the next 3 months" },
  { m: 6, label: "6 months", words: "the next 6 months" },
  { m: 12, label: "12 months", words: "the next 12 months" },
] as const;
export type WindowMonths = (typeof WINDOWS)[number]["m"];
export const DEFAULT_WINDOW: WindowMonths = 3;
export const windowOf = (m: string | null | undefined) =>
  WINDOWS.find((w) => String(w.m) === m) ?? (WINDOWS[1] as (typeof WINDOWS)[number]);

/** How many civil days the next `months` calendar months hold, counted from the day that starts at `dayStartMs`. */
export function daysInWindow(dayStartMs: number, months: number, zone: string): number {
  const from = DateTime.fromMillis(dayStartMs, { zone: safeZone(zone) });
  const to = from.plus({ months });
  const n = Math.round(to.diff(from, "days").days);
  return Number.isFinite(n) && n > 0 ? n : months * 30;
}

/** The one word for a day: "Strong", "Good", "Mixed", "Go gently"; a day a rule excludes is "Set aside". */
export const wordOf = (d: OccasionDay): string => (d.excluded.length ? "Set aside" : TONE_WORD[d.tone]);

/** The one line said about a day: what speaks for it, or, where it is held back, what holds it back. */
export function oneLine(d: OccasionDay): string {
  const held = d.against.find((r) => r.kind === "exclude") ?? d.against.find((r) => r.kind === "person");
  if (held) return held.text;
  const lead = d.tone === "bright" || d.tone === "steady" ? (d.for[0] ?? d.against[0]) : (d.against[0] ?? d.for[0]);
  return lead?.text ?? "";
}

/**
 * When the star and lunar day of a wedding or housewarming date hold: "all day and night",
 * "4:10 pm to 3:05 am next morning", "after midnight, 1:20 am to 6:40 am". Empty where the day is read at noon.
 */
export function holdWords(d: OccasionDay, zone: string): string {
  const h = d.hold;
  if (!h) return "";
  if (h.startMs <= d.sky.sunriseMs + 60_000 && h.endMs >= d.sky.nextSunriseMs - 60_000) return "all day and night";
  const z = safeZone(zone);
  const day = (ms: number) => DateTime.fromMillis(ms, { zone: z }).toISODate();
  const own = day(d.noonMs);
  // a stretch that ends exactly at the next sunrise is said as "until sunrise"
  const toSunrise = h.endMs >= d.sky.nextSunriseMs - 60_000;
  const end = toSunrise ? "the next sunrise" : `${t12(h.endMs, zone)}${day(h.endMs) !== own ? " next morning" : ""}`;
  if (h.startMs <= d.sky.sunriseMs + 60_000) return `sunrise to ${end}`;
  return `${day(h.startMs) !== own ? "after midnight, " : ""}${t12(h.startMs, zone)} to ${end}`;
}

export const isoDay = (ms: number, zone: string): string => DateTime.fromMillis(ms, { zone: safeZone(zone) }).toISODate() ?? "";
/** "Friday 20 November", with the year when it is not this one. */
export function dateName(ms: number, zone: string, nowMs: number): string {
  const sameYear = fmt(ms, zone, { year: "numeric" }) === fmt(nowMs, zone, { year: "numeric" });
  return fmt(ms, zone, { weekday: "long", day: "numeric", month: "long", ...(sameYear ? {} : { year: "numeric" }) }).replace(",", "");
}
export const whenWord = (i: number): string => (i <= 0 ? "Today" : i === 1 ? "Tomorrow" : `In ${i} days`);
export const forWhom = (names: readonly string[]): string => (names.length ? `For ${nameList(names)}` : "For anyone");

/** A date as a few plain lines, to send to the family. */
export function shareText(d: OccasionDay, zone: string, place: string): string {
  const occ = occasionOf(d.occasion);
  const lines = [
    `A date for ${occ.phrase}: ${fmt(d.noonMs, zone, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(",", "")}`,
    d.excluded.length
      ? "Tradition sets this day aside for the occasion."
      : `${TONE_WORD[d.tone]}, by tradition's way of choosing a day (${occ.sanskrit} muhūrta).`,
  ];
  if (d.people.length)
    lines.push(
      ...d.people.map(
        (p) => `${p.name}: ${p.stand === "aside" ? "set aside" : p.stand === "favoured" ? "favoured" : "fair"} (${p.text.toLowerCase()})`,
      ),
    );
  if (d.hold && !d.excluded.length)
    lines.push(
      `The star and lunar day hold: ${holdWords(d, zone)}${place ? `, ${place} time` : ""} (${d.sky.star.name}, ${d.sky.tithi.name})`,
    );
  if (d.window) lines.push(`Best time: ${span12(d.window.startMs, d.window.endMs, zone)}${place ? `, ${place} time` : ""}`);
  if (d.for.length)
    lines.push(
      `In favour: ${d.for
        .slice(0, 3)
        .map((r) => r.term)
        .join("; ")}`,
    );
  if (d.against.length)
    lines.push(
      `Against: ${d.against
        .slice(0, 3)
        .map((r) => r.term)
        .join("; ")}`,
    );
  lines.push(
    "Families and regions differ; a family priest's almanac may choose differently.",
    "From Vyomaphala, worked out on the device.",
  );
  return lines.join("\n");
}

export type TextShared = "shared" | "copied" | "cancelled" | "failed";

/** Hand plain text to the system share sheet; where there is none, copy it. Nothing is uploaded. */
export async function sendText(title: string, text: string): Promise<TextShared> {
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  if (nav && typeof nav.share === "function") {
    try {
      await nav.share({ title, text });
      return "shared";
    } catch (e) {
      if ((e as { name?: string } | null)?.name === "AbortError") return "cancelled";
      // refused for another reason: fall through and copy
    }
  }
  try {
    if (nav?.clipboard && typeof nav.clipboard.writeText === "function") {
      await nav.clipboard.writeText(text);
      return "copied";
    }
  } catch {
    // no clipboard permission
  }
  return "failed";
}
