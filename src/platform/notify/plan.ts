// What the phone should remind of in the next two weeks, and what the home-screen widget shows for the
// coming week. Pure: a chart, a place and "now" in, plain data out. Nothing here touches the phone;
// `index.ts` hands the result to the notification plugin and to the widget.
//
// The words never carry a name, a birth date, a birth time or a birthplace: a reminder can be read
// by anyone who sees the lock screen.
import { DateTime } from "luxon";
import { SIGN_WESTERN } from "../../data/tables/names";
import { type SkyEvent, skyEvents } from "../../engine/events";
import { type Festival, festivalsBetween } from "../../engine/festivals";
import { type Forecast, forecast } from "../../engine/forecast";
import { type DayGuide, dayGuide, personalReading } from "../../engine/personal";
import { safeZone } from "../../engine/time";
import type { EnginePreset, GrahaId, NotifySettings, Patri } from "../../engine/types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** How far ahead reminders are laid down. Opening the app lays down the next stretch. */
export const PLAN_DAYS = 14;
/** The days the widget is given: today, tomorrow and the rest of a week, so it stays true when the app is not opened for a few days. */
export const WIDGET_DAYS = 7;
/** The hour, on the evening before, when a festival is announced. */
export const FESTIVAL_EVE_HOUR = 18;

export type ReminderKind = "morning" | "festival" | "planet";

export interface Reminder {
  /** Stable for the kind and the civil day, so laying the plan down again replaces and never doubles. */
  id: number;
  kind: ReminderKind;
  atMs: number;
  title: string;
  body: string;
  /** Where a tap lands, as an app route. */
  route: string;
}

export interface WidgetMoment {
  /** From this instant on (until the next moment) the widget shows `line`. */
  atMs: number;
  line: string;
  state: "good" | "pause" | "idle";
}

export interface WidgetDay {
  startMs: number;
  endMs: number;
  /** "Thursday 26 November" */
  date: string;
  /** "Strong", "Good", "Mixed", "Go gently" */
  word: string;
  /** Support, 0 to 100. */
  score: number;
  /** The good hours and the pause, as instants, should the widget ever draw them. */
  good: Array<[number, number]>;
  pause: [number, number];
  moments: WidgetMoment[];
}

export interface WidgetSnapshot {
  v: 1;
  madeMs: number;
  days: WidgetDay[];
}

export interface ReminderPlan {
  reminders: Reminder[];
  widget: WidgetSnapshot;
}

export interface PlanArgs {
  patri: Patri;
  place: { lat: number; lon: number };
  zone: string;
  preset: EnginePreset;
  notify: NotifySettings;
  nowMs: number;
}

// The same scale of words as the home screen.
const TONE_WORD: Record<Forecast["tone"], string> = { bright: "Strong", steady: "Good", mixed: "Mixed", testing: "Go gently" };
const TONE_PHRASE: Record<Forecast["tone"], string> = {
  bright: "a Strong day",
  steady: "a Good day",
  mixed: "a Mixed day",
  testing: "a day to go gently",
};
const pct = (score: number): number => Math.round(((score + 1) / 2) * 100);

const PLANET: Partial<Record<GrahaId, string>> = { JU: "Jupiter", SA: "Saturn", RA: "Rahu" };
/** The slow movers whose change of sign is worth a line: Jupiter (about yearly), Saturn (about 2.5 years), the nodes (about 1.5 years). */
const INGRESS: readonly GrahaId[] = ["JU", "SA", "RA"];
const STATION: readonly GrahaId[] = ["JU", "SA"];

const ID_BASE: Record<ReminderKind, number> = { morning: 1_000_000, festival: 2_000_000, planet: 3_000_000 };

/** The civil day as a whole number (days since 1970 on the calendar, not in hours). */
const dayNumber = (d: DateTime): number => Math.round(Date.UTC(d.year, d.month - 1, d.day) / DAY);

/** The id of the one reminder of a kind on a civil day. Fits a 32-bit integer for centuries. */
export const reminderId = (kind: ReminderKind, day: DateTime): number => ID_BASE[kind] + dayNumber(day);

/** "07:00" as hour and minute; anything unreadable is seven in the morning. */
export function parseTime(time: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  const hour = m ? Number(m[1]) : 7;
  const minute = m ? Number(m[2]) : 0;
  return hour >= 0 && hour < 24 && minute >= 0 && minute < 60 ? { hour, minute } : { hour: 7, minute: 0 };
}

const clock = (ms: number, zone: string): { time: string; half: string } => {
  const parts = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone }).formatToParts(ms);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { time: `${get("hour")}:${get("minute")}`, half: get("dayPeriod").toLowerCase() };
};
/** "8:14 am" */
export const t12 = (ms: number, zone: string): string => {
  const c = clock(ms, zone);
  return `${c.time} ${c.half}`;
};
/** "8:14 to 11:06 am", or "11:14 am to 1:06 pm" when the span crosses noon. */
export const span12 = (a: number, b: number, zone: string): string => {
  const x = clock(a, zone);
  const y = clock(b, zone);
  return x.half === y.half ? `${x.time} to ${y.time} ${y.half}` : `${x.time} ${x.half} to ${y.time} ${y.half}`;
};

/** Good hours that follow one another, joined into spans. */
export function goodSpans(hours: DayGuide["bestHours"]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const h of [...hours].sort((a, b) => a.startMs - b.startMs)) {
    const last = out[out.length - 1];
    if (last && h.startMs - last[1] < 60_000) last[1] = Math.max(last[1], h.endMs);
    else out.push([h.startMs, h.endMs]);
  }
  return out;
}

interface DayRead {
  day: DateTime;
  f: Forecast;
  g: DayGuide;
  spans: Array<[number, number]>;
}

/** One civil day, read exactly as the home screen reads it (at local noon of that day). */
function readDay(a: PlanArgs, zone: string, day: DateTime): DayRead | null {
  try {
    const noon = day.toMillis() + 12 * HOUR;
    const f = forecast(a.patri, "day", noon, zone, a.preset, a.place);
    const r = personalReading(a.patri, f.startMs + 12 * HOUR, a.preset);
    const g = dayGuide(a.patri, f.startMs + 12 * HOUR, a.place, a.preset, r.areas);
    return { day, f, g, spans: goodSpans(g.bestHours) };
  } catch {
    return null; // a day that cannot be read (the far north in midsummer) is simply left out
  }
}

/** "Tuesday: a Strong day. Good hours 8:14 to 11:06 am. Pause new starts 2:57 to 4:23 pm." */
export function morningText(d: DayRead, zone: string): string {
  const weekday = d.day.setLocale("en-GB").toFormat("cccc");
  const shown = d.spans.slice(0, 2).map(([s, e]) => span12(s, e, zone));
  const good = shown.length ? `Good hours ${shown.join(" and ")}.` : "No hours stand out today.";
  return `${weekday}: ${TONE_PHRASE[d.f.tone]}. ${good} Pause new starts ${span12(d.g.avoid[0], d.g.avoid[1], zone)}.`;
}

/** What the widget says from `ms` on. */
function lineAt(ms: number, d: DayRead, zone: string): Omit<WidgetMoment, "atMs"> {
  const [p0, p1] = d.g.avoid;
  if (ms >= p0 && ms < p1) return { line: `Pause new starts until ${t12(p1, zone)}`, state: "pause" };
  const inGood = d.spans.find(([s, e]) => ms >= s && ms < e);
  if (inGood) {
    // a good stretch never runs into the pause, so its end is the true end
    return { line: `Good hour now, until ${t12(inGood[1], zone)}`, state: "good" };
  }
  const next = d.spans.find(([s]) => s > ms);
  if (next) return { line: `Next good hour ${t12(next[0], zone)}`, state: "idle" };
  return { line: d.spans.length ? "The good hours are over for today" : "No hours stand out today", state: "idle" };
}

function widgetDay(d: DayRead, zone: string): WidgetDay {
  const startMs = d.day.toMillis();
  const endMs = d.day.plus({ days: 1 }).toMillis();
  const cuts = [startMs, ...d.spans.flat(), ...d.g.avoid].filter((t) => t >= startMs && t < endMs).sort((x, y) => x - y);
  const moments: WidgetMoment[] = [];
  for (const atMs of cuts) {
    const m = lineAt(atMs, d, zone);
    if (moments[moments.length - 1]?.line !== m.line) moments.push({ atMs, ...m });
  }
  return {
    startMs,
    endMs,
    date: d.day.setLocale("en-GB").toFormat("cccc d LLLL"),
    word: TONE_WORD[d.f.tone],
    score: pct(d.f.score),
    good: d.spans,
    pause: [d.g.avoid[0], d.g.avoid[1]],
    moments,
  };
}

const listWords = (xs: readonly string[]): string =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

/** The evening before each festival or fast in the window: one reminder per day, however many fall on it. */
function festivalReminders(a: PlanArgs, zone: string, today: DateTime): Reminder[] {
  let list: Festival[];
  try {
    const from = today.plus({ days: 1 }).toMillis() + 12 * HOUR;
    list = festivalsBetween(from, from + (PLAN_DAYS - 1) * DAY, a.place, zone, a.preset);
  } catch {
    return [];
  }
  const byDay = new Map<number, Festival[]>();
  for (const f of list) {
    if (f.kind !== "festival" && f.kind !== "fast") continue;
    byDay.set(f.dateMs, [...(byDay.get(f.dateMs) ?? []), f]);
  }
  const out: Reminder[] = [];
  for (const [dateMs, fs] of byDay) {
    // festivals before fasts, then as the calendar lists them
    const sorted = [...fs].sort((x, y) => Number(x.kind === "fast") - Number(y.kind === "fast"));
    const day = DateTime.fromMillis(dateMs + 12 * HOUR, { zone }).startOf("day");
    const eve = day.minus({ days: 1 }).set({ hour: FESTIVAL_EVE_HOUR });
    const first = sorted[0] as Festival;
    out.push({
      id: reminderId("festival", day),
      kind: "festival",
      atMs: eve.toMillis(),
      title: `Tomorrow: ${listWords(sorted.slice(0, 3).map((f) => f.name))}`,
      body: sorted.length === 1 ? first.note : `${first.name}: ${first.note}`,
      route: "/festivals",
    });
  }
  return out;
}

function planetLine(e: SkyEvent): { title: string; body: string } | null {
  const name = e.graha ? PLANET[e.graha] : undefined;
  if (!e.graha || !name) return null;
  if (e.kind === "ingress" && INGRESS.includes(e.graha) && e.sign !== undefined) {
    const sign = SIGN_WESTERN[e.sign] ?? "a new sign";
    return {
      title: e.graha === "RA" ? `Rahu moves into ${sign} today, and Ketu into the sign opposite` : `${name} moves into ${sign} today`,
      body: "A slow change: tradition reads it over months, not days. Open Vyomaphala to see which part of life it touches.",
    };
  }
  if (e.kind === "station" && STATION.includes(e.graha)) {
    return e.retro
      ? {
          title: `${name} turns retrograde today`,
          body: "Seen from Earth it appears to move backward for some months. Nothing sudden: it is a slow turn.",
        }
      : { title: `${name} turns direct today`, body: "Seen from Earth it moves forward again after some months of moving backward." };
  }
  return null;
}

/** The morning a slow planet changes sign or turns: one reminder per day. */
function planetReminders(a: PlanArgs, zone: string, today: DateTime): Reminder[] {
  let events: SkyEvent[];
  try {
    events = skyEvents(today.toMillis(), PLAN_DAYS, a.place, a.preset);
  } catch {
    return [];
  }
  const { hour, minute } = parseTime(a.notify.time);
  const out = new Map<number, Reminder>();
  for (const e of events) {
    const words = planetLine(e);
    if (!words) continue;
    const day = DateTime.fromMillis(e.ms, { zone }).startOf("day");
    const id = reminderId("planet", day);
    const had = out.get(id);
    if (had) had.body = `${had.body} Also: ${words.title.replace(/ today/, "")}.`;
    else out.set(id, { id, kind: "planet", atMs: day.set({ hour, minute }).toMillis(), ...words, route: "/" });
  }
  return [...out.values()];
}

/**
 * The reminders to lay down for the next 14 days (only the kinds switched on, only instants still
 * ahead of `nowMs`), soonest first, and the widget's week (always, whatever is switched on).
 */
export function planReminders(a: PlanArgs): ReminderPlan {
  const zone = safeZone(a.zone);
  const today = DateTime.fromMillis(a.nowMs, { zone }).startOf("day");
  const { hour, minute } = parseTime(a.notify.time);
  const reminders: Reminder[] = [];
  const widgetDays: WidgetDay[] = [];

  const span = a.notify.morning ? PLAN_DAYS : WIDGET_DAYS;
  for (let i = 0; i < span; i++) {
    const day = today.plus({ days: i });
    const d = readDay(a, zone, day);
    if (!d) continue;
    if (i < WIDGET_DAYS) widgetDays.push(widgetDay(d, zone));
    if (a.notify.morning) {
      reminders.push({
        id: reminderId("morning", day),
        kind: "morning",
        atMs: day.set({ hour, minute }).toMillis(),
        title: "Your day",
        body: morningText(d, zone),
        route: "/",
      });
    }
  }
  if (a.notify.festivals) reminders.push(...festivalReminders(a, zone, today));
  if (a.notify.planets) reminders.push(...planetReminders(a, zone, today));

  return {
    reminders: reminders.filter((r) => r.atMs > a.nowMs).sort((x, y) => x.atMs - y.atMs || x.id - y.id),
    widget: { v: 1, madeMs: a.nowMs, days: widgetDays },
  };
}
