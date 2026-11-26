// Dates and clock times in the reader's language. Weekday and month names come from Intl (te-IN,
// hi-IN, ta-IN). Digits stay Latin on purpose: times and scores must stay scannable, and the app has
// its own Devanagari-digits setting for charts. English output is exactly what the screens printed before.
import { formatClock12, safeZone } from "../engine/time";
import { type Lang, translate } from "./core";

export const LOCALE: Record<Lang, string> = {
  en: "en-GB",
  te: "te-IN-u-nu-latn",
  hi: "hi-IN-u-nu-latn",
  ta: "ta-IN-u-nu-latn",
};

const cache = new Map<string, Intl.DateTimeFormat>();
function formatter(locale: string, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(o)}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, o);
    cache.set(key, f);
  }
  return f;
}

/** A date in the reader's language, on the place's own calendar. */
export function fmtDate(lang: Lang, ms: number, zone: string, o: Intl.DateTimeFormatOptions): string {
  return formatter(LOCALE[lang], { ...o, timeZone: safeZone(zone) }).format(ms);
}

/** A civil date that belongs to no zone (a birth date as written): "సోమవారం, 14 మార్చి 1994". */
export function civilDate(lang: Lang, y: number, mo: number, d: number, o: Intl.DateTimeFormatOptions): string {
  return formatter(LOCALE[lang], { ...o, timeZone: "UTC" }).format(Date.UTC(y, mo - 1, d, 12));
}

/** The twelve month names, long, January first. */
export function monthNames(lang: Lang): string[] {
  return Array.from({ length: 12 }, (_, i) => formatter(LOCALE[lang], { month: "long", timeZone: "UTC" }).format(Date.UTC(2001, i, 15)));
}

/** Hour (0..23) and minute of an instant on a zone's clock. */
export function hmIn(ms: number, zone: string): [number, number] {
  const ps = formatter("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: safeZone(zone) }).formatToParts(ms);
  const get = (t: string): number => Number(ps.find((p) => p.type === t)?.value ?? 0);
  return [get("hour") % 24, get("minute")];
}

export type DayPart = "night" | "morning" | "afternoon" | "evening";

/**
 * Which part of the day an hour is said to be in. English keeps the engine's own bounds (its
 * read-back sentence is pinned by tests). Telugu, Hindi and Tamil say "evening" from 4 and "night"
 * from 7, as families do: సాయంత్రం 4:30, రాత్రి 8:15.
 */
export function dayPart(lang: Lang, h: number): DayPart {
  if (lang === "en") return h < 4 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night";
  return h < 4 ? "night" : h < 12 ? "morning" : h < 16 ? "afternoon" : h < 19 ? "evening" : "night";
}

/**
 * A clock time as people say it. English: "7:25 am". The other three name the part of the day in
 * words instead of am/pm ("ఉదయం 7:25", "शाम 6:40", "இரவு 9:10"), which a reader who knows no English
 * cannot mistake.
 */
export function timeWords(lang: Lang, h: number, mi: number): string {
  if (lang === "en") return formatClock12(h, mi);
  const hh = ((h % 12) + 12) % 12 || 12;
  return `${translate(lang, `day.${dayPart(lang, h)}`)} ${hh}:${String(mi).padStart(2, "0")}`;
}

/** The clock time of an instant in a zone. */
export function clock(lang: Lang, ms: number, zone: string): string {
  if (lang === "en") return formatter("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: safeZone(zone) }).format(ms);
  const [h, mi] = hmIn(ms, zone);
  return timeWords(lang, h, mi);
}

/** A clock time where there is no room for words and no doubt about the half of the day (the two ends of a daylight line): "6:21". */
export function bareClock(lang: Lang, ms: number, zone: string): string {
  if (lang === "en") return clock(lang, ms, zone);
  const [h, mi] = hmIn(ms, zone);
  return `${h % 12 || 12}:${String(mi).padStart(2, "0")}`;
}

/** Two clock times joined: "7:25 am to 8:40 am"; "ఉదయం 7:25 – 8:40" (the part of the day is said once when both share it). */
export function joinTimes(lang: Lang, a: [number, number], b: [number, number]): string {
  if (lang === "en") return `${formatClock12(a[0], a[1])} to ${formatClock12(b[0], b[1])}`;
  const first = timeWords(lang, a[0], a[1]);
  const second = timeWords(lang, b[0], b[1]);
  const same = dayPart(lang, a[0]) === dayPart(lang, b[0]);
  return `${first} – ${same ? second.slice(second.lastIndexOf(" ") + 1) : second}`;
}

/** A stretch of the clock between two instants in a zone. */
export function span(lang: Lang, a: number, b: number, zone: string): string {
  if (lang === "en") return `${clock(lang, a, zone)} to ${clock(lang, b, zone)}`;
  return joinTimes(lang, hmIn(a, zone), hmIn(b, zone));
}

/** "today", "tomorrow", "in 7 days". */
export function relDays(lang: Lang, n: number): string {
  return n <= 0 ? translate(lang, "c.rel.today") : n === 1 ? translate(lang, "c.rel.tomorrow") : translate(lang, "c.rel.days", { n });
}
