import { DateTime } from "luxon";
import { describe, expect, it } from "vitest";
import { computePatri, REFERENCE_PROFILE } from "../../engine/patri";
import { DEFAULT_PRESET, type NotifySettings } from "../../engine/types";
import { goodSpans, parseTime, planReminders, type Reminder, span12 } from "./plan";

const patri = computePatri(REFERENCE_PROFILE, DEFAULT_PRESET, 0);
const BLR = { lat: 12.9716, lon: 77.5946 };
const NYC = { lat: 40.7128, lon: -74.006 };
const ALL: NotifySettings = { morning: true, time: "07:00", festivals: true, planets: true };
const OFF: NotifySettings = { morning: false, time: "07:00", festivals: false, planets: false };

const plan = (nowMs: number, notify: NotifySettings, zone = "Asia/Kolkata", place = BLR) =>
  planReminders({ patri, place, zone, preset: DEFAULT_PRESET, notify, nowMs });
const local = (r: Reminder, zone: string) => DateTime.fromMillis(r.atMs, { zone });
const of = (rs: Reminder[], kind: Reminder["kind"]) => rs.filter((r) => r.kind === kind);

// 26 November 2026, 07:30 in India: today's 07:00 has already gone by.
const NOW_IST = Date.UTC(2026, 10, 26, 2, 0);

describe("reminder plan", () => {
  const p = plan(NOW_IST, ALL);

  it("lays down one morning reminder for each day still ahead, at the chosen local time", () => {
    const mornings = of(p.reminders, "morning");
    expect(mornings).toHaveLength(13);
    for (const r of mornings) {
      const t = local(r, "Asia/Kolkata");
      expect([t.hour, t.minute]).toEqual([7, 0]);
      expect(r.atMs).toBeGreaterThan(NOW_IST);
      expect(r.route).toBe("/");
    }
    expect(local(mornings[0] as Reminder, "Asia/Kolkata").toISODate()).toBe("2026-11-27");
    // before seven, today's is still to come
    expect(of(plan(Date.UTC(2026, 10, 26, 0, 0), ALL).reminders, "morning")).toHaveLength(14);
  });

  it("keeps the same whole-number id for the same kind and day, and never the same id twice", () => {
    const later = plan(NOW_IST + 9 * 3_600_000, ALL);
    const ids = new Map(p.reminders.map((r) => [`${r.kind}@${local(r, "Asia/Kolkata").toISODate()}`, r.id]));
    for (const r of later.reminders) {
      const before = ids.get(`${r.kind}@${local(r, "Asia/Kolkata").toISODate()}`);
      if (before !== undefined) expect(r.id).toBe(before);
    }
    const all = p.reminders.map((r) => r.id);
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) {
      expect(Number.isInteger(id)).toBe(true);
      expect(id).toBeGreaterThan(0);
      expect(id).toBeLessThan(2 ** 31);
    }
    // the next day's plan reuses the ids of the days both cover
    const tomorrow = plan(NOW_IST + 86_400_000, ALL);
    const shared = tomorrow.reminders.filter((r) => all.includes(r.id));
    expect(shared.length).toBeGreaterThan(10);
    for (const r of shared) expect(p.reminders.find((x) => x.id === r.id)?.atMs).toBe(r.atMs);
  });

  it("words the morning as the day's word, the good hours and the pause", () => {
    for (const r of of(p.reminders, "morning")) {
      expect(r.body).toMatch(
        /^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day: (a (Strong|Good|Mixed) day|a day to go gently)\. (Good hours .+|No hours stand out today)\. Pause new starts .+ (am|pm)\.$/,
      );
      expect(r.body.startsWith(local(r, "Asia/Kolkata").setLocale("en-GB").toFormat("cccc"))).toBe(true);
      expect(r.body.length).toBeLessThan(160);
    }
  });

  it("announces a festival or fast at six the evening before", () => {
    const fests = of(p.reminders, "festival");
    expect(fests.length).toBeGreaterThan(0);
    for (const r of fests) {
      const t = local(r, "Asia/Kolkata");
      expect([t.hour, t.minute]).toEqual([18, 0]);
      expect(r.title).toMatch(/^Tomorrow: \S/);
      expect(r.route).toBe("/festivals");
    }
    expect(fests.map((r) => r.title)).toContain("Tomorrow: Ekadashi fast");
  });

  it("says when Saturn or Jupiter turns, and when a slow planet changes sign", () => {
    const turns = of(plan(Date.UTC(2026, 11, 5, 2, 0), ALL).reminders, "planet");
    expect(turns.map((r) => [local(r, "Asia/Kolkata").toISODate(), r.title])).toEqual([
      ["2026-12-11", "Saturn turns direct today"],
      ["2026-12-13", "Jupiter turns retrograde today"],
    ]);
    for (const r of turns) expect(local(r, "Asia/Kolkata").hour).toBe(7);
    const ingress = of(plan(Date.UTC(2027, 4, 28, 2, 0), ALL).reminders, "planet");
    expect(ingress.map((r) => r.title)).toEqual(["Saturn moves into Aries today"]);
    expect(local(ingress[0] as Reminder, "Asia/Kolkata").toISODate()).toBe("2027-06-03");
  });

  it("speaks calmly: no promise, no fear, no name and no birth detail", () => {
    const everything = [
      ...p.reminders,
      ...plan(Date.UTC(2026, 11, 5, 2, 0), ALL).reminders,
      ...plan(Date.UTC(2027, 4, 28, 2, 0), ALL).reminders,
      ...plan(Date.UTC(2026, 2, 1, 6, 0), ALL, "America/New_York", NYC).reminders,
    ];
    for (const r of everything) {
      const text = `${r.title} ${r.body}`;
      expect(text).not.toMatch(
        /\b(you will|will be|must|guarantee|certain|danger|beware|bad luck|unlucky|inauspicious|death|disease|fear|curse|remedy)\b/i,
      );
      expect(text).not.toMatch(/!/);
      expect(text).not.toMatch(/Rahul|1994|Bengaluru|Karnataka|7:25 am, 14|14 March/i);
    }
    const widgetText = JSON.stringify(p.widget);
    expect(widgetText).not.toMatch(/Rahul|1994|Bengaluru/);
  });

  it("keeps local times true across a clock change (New York, 8 March 2026)", () => {
    const now = Date.UTC(2026, 2, 1, 6, 0); // 01:00 on 1 March in New York
    const ny = plan(now, { ...ALL, time: "06:45" }, "America/New_York", NYC);
    const mornings = of(ny.reminders, "morning");
    expect(mornings).toHaveLength(14);
    for (const r of mornings) {
      const t = local(r, "America/New_York");
      expect([t.hour, t.minute]).toEqual([6, 45]);
    }
    const utcHours = mornings.map((r) => new Date(r.atMs).getUTCHours());
    expect(utcHours.slice(0, 7)).toEqual(Array(7).fill(11)); // 1–7 March: UTC−5
    expect(utcHours.slice(7)).toEqual(Array(7).fill(10)); // 8–14 March: UTC−4
    for (const r of of(ny.reminders, "festival")) expect(local(r, "America/New_York").hour).toBe(18);
    // India has no clock change: every morning is 01:30 UTC
    for (const r of of(p.reminders, "morning")) expect(new Date(r.atMs).toISOString().slice(11, 16)).toBe("01:30");
  });

  it("schedules nothing when every switch is off, and only what is switched on", () => {
    expect(plan(NOW_IST, OFF).reminders).toEqual([]);
    const onlyFest = plan(NOW_IST, { ...OFF, festivals: true }).reminders;
    expect(onlyFest.length).toBeGreaterThan(0);
    expect(onlyFest.every((r) => r.kind === "festival")).toBe(true);
    expect(plan(NOW_IST, { ...OFF, morning: true }).reminders.every((r) => r.kind === "morning")).toBe(true);
  });

  it("always gives the widget today and the week after, with a line for every moment of the day", () => {
    const w = plan(NOW_IST, OFF).widget;
    expect(w.v).toBe(1);
    expect(w.days).toHaveLength(7);
    expect(w.days.slice(0, 2).map((d) => d.date)).toEqual(["Thursday 26 November", "Friday 27 November"]);
    for (const d of w.days) {
      expect(["Strong", "Good", "Mixed", "Go gently"]).toContain(d.word);
      expect(d.score).toBeGreaterThanOrEqual(0);
      expect(d.score).toBeLessThanOrEqual(100);
      expect(d.moments[0]?.atMs).toBe(d.startMs);
      for (let i = 1; i < d.moments.length; i++) {
        expect((d.moments[i]?.atMs ?? 0) > (d.moments[i - 1]?.atMs ?? 0)).toBe(true);
        expect(d.moments[i]?.line).not.toBe(d.moments[i - 1]?.line);
      }
      const pause = d.moments.find((m) => m.state === "pause");
      expect(pause?.atMs).toBe(d.pause[0]);
      expect(pause?.line).toMatch(/^Pause new starts until \d{1,2}:\d{2} (am|pm)$/);
    }
    expect(w.days[0]?.endMs).toBe(w.days[1]?.startMs);
    expect(w).toEqual(plan(NOW_IST, ALL).widget);
  });
});

describe("plan helpers", () => {
  it("reads a time, and falls back to seven", () => {
    expect(parseTime("06:45")).toEqual({ hour: 6, minute: 45 });
    expect(parseTime("21:05")).toEqual({ hour: 21, minute: 5 });
    expect(parseTime("")).toEqual({ hour: 7, minute: 0 });
    expect(parseTime("25:99")).toEqual({ hour: 7, minute: 0 });
  });
  it("joins hours that follow one another and writes a span once", () => {
    const h = 3_600_000;
    const t = Date.UTC(2026, 10, 26, 3, 0); // 08:30 IST
    expect(
      goodSpans([
        { lord: "JU", startMs: t + 4 * h, endMs: t + 5 * h },
        { lord: "VE", startMs: t, endMs: t + h },
        { lord: "ME", startMs: t + h, endMs: t + 2 * h },
      ]),
    ).toEqual([
      [t, t + 2 * h],
      [t + 4 * h, t + 5 * h],
    ]);
    expect(span12(t, t + 2 * h, "Asia/Kolkata")).toBe("8:30 to 10:30 am");
    expect(span12(t + 3 * h, t + 5 * h, "Asia/Kolkata")).toBe("11:30 am to 1:30 pm");
  });
});
