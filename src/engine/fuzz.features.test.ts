// The same random births as fuzz.test.ts, put through the eight feature engines (Ask, the life
// timeline, the dosha check, alerts, the annual chart, the birth-time check, occasions, the day
// picker): none may throw, and no output may carry NaN, Infinity, undefined or a broken sentence.
import { describe, it } from "vitest";
import { alertsRead } from "./alerts";
import { answer, askSky, QUESTIONS } from "./ask";
import { doshaCheck } from "./dosha";
import { EngineError } from "./errors";
import { MS_PER_DAY, mulberry32 } from "./math";
import { bestDates, missingDates, OCCASIONS, occasionPersonOf, occasionSkies, weighOccasions } from "./occasion";
import { computePatri } from "./patri";
import { ACTIVITIES, nextGoodDay, personOf, pickDays, rankDays } from "./pickday";
import { scanTimes } from "./rectify";
import { type BirthInput, daysInMonth, resolveBirthMoment } from "./time";
import { chapterThemes, eventFit, lifeChapters, locate, nextChanges, whenRange } from "./timeline";
import type { EnginePreset, Patri, Profile } from "./types";
import { guessVarshaYear, varshaChart } from "./varsha";

const int = (r: () => number, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)] as T;

const PRESETS: readonly EnginePreset[] = [
  { ayanamsa: "se-true", node: "true", dashaYearDays: 365.25, sunrise: "upper-limb-refracted", houseSystem: "whole-sign" },
  { ayanamsa: "se-mean", node: "mean", dashaYearDays: 360, sunrise: "disc-centre", houseSystem: "bhava-chalit" },
  { ayanamsa: "drik-mean", node: "true", dashaYearDays: 365.25, sunrise: "disc-centre", houseSystem: "whole-sign" },
];

const SPOTS: ReadonlyArray<readonly [number, number]> = [
  [12.9716, 77.5946],
  [27.7172, 85.324],
  [40.7128, -74.006],
  [-13.8333, -171.75],
  [69.6492, 18.9553],
  [78.2232, 15.6267],
  [-77.85, 166.67],
  [0, 180],
  [-54.8019, -68.303],
];

interface Made {
  profile: Profile;
  patri: Patri;
  preset: EnginePreset;
  label: string;
}

/** FUZZ_SEED=n in the environment walks a different set of births. */
const SEED = Number(process.env.FUZZ_SEED ?? 0);

function people(seed: number, n: number): Made[] {
  const r = mulberry32(seed + SEED * 7919);
  const out: Made[] = [];
  for (let i = 0; out.length < n; i++) {
    const [lat, lon] = i % 3 === 0 ? pick(r, SPOTS) : [-66 + r() * 132, -180 + r() * 360];
    const y = int(r, 1900, 2100);
    const mo = int(r, 1, 12);
    const timeUnknown = i % 4 === 1;
    const input: BirthInput = {
      localY: y,
      localMo: mo,
      localD: int(r, 1, daysInMonth(y, mo)),
      localH: timeUnknown ? 12 : pick(r, [0, 12, 23, int(r, 0, 23)]),
      localMi: timeUnknown ? 0 : pick(r, [0, 59, int(r, 0, 59)]),
      place: { name: "somewhere", country: "", lat, lon, source: "manual" },
    };
    if (i % 7 === 3) input.offsetOverrideMin = pick(r, [291, 353.3333, 345, -210, 765]);
    const preset = pick(r, PRESETS);
    try {
      const profile: Profile = {
        id: `f${i}`,
        name: `Person ${i}`,
        birth: resolveBirthMoment(input),
        handedness: "right",
        timeUnknown,
        createdAt: 0,
        updatedAt: 0,
      };
      out.push({
        profile,
        patri: computePatri(profile, preset, 0),
        preset,
        label: `${JSON.stringify(input)} timeUnknown ${timeUnknown} preset ${JSON.stringify(preset)}`,
      });
    } catch (e) {
      if (!(e instanceof EngineError)) throw e;
    }
  }
  return out;
}

function sound(v: unknown, path: string, bad: string[], depth = 0): void {
  if (bad.length > 5 || depth > 14) return;
  if (v === undefined) bad.push(`${path} is undefined`);
  else if (typeof v === "number") {
    if (!Number.isFinite(v)) bad.push(`${path} is ${v}`);
  } else if (typeof v === "string") {
    if (/\b(NaN|undefined|Infinity|Invalid)\b|\[object/.test(v)) bad.push(`${path} reads "${v.slice(0, 160)}"`);
  } else if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) sound(v[i], `${path}[${i}]`, bad, depth + 1);
  } else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) sound(x, `${path}.${k}`, bad, depth + 1);
}

/** Runs every probe, gathers every failure, and fails once at the end with all of them. */
function gather(): {
  run: <T>(what: string, label: string, f: () => T) => T | null;
  must: (ok: boolean, what: string, label: string) => void;
  done: () => void;
} {
  const failures: string[] = [];
  const seen = new Set<string>();
  const note = (key: string, text: string) => {
    if (seen.has(key) || failures.length >= 12) return;
    seen.add(key);
    failures.push(text);
  };
  return {
    run(what, label, f) {
      try {
        const out = f();
        const bad: string[] = [];
        sound(out, what, bad);
        if (bad.length) note(`${what}|${bad[0]?.replace(/\[\d+\]/g, "[]").slice(0, 60)}`, `${bad.join("; ")}\n  input ${label}`);
        return out;
      } catch (e) {
        const err = e as Error;
        note(
          `${what}|${err?.message?.slice(0, 40)}`,
          `${what} threw ${err?.name}: ${err?.message}\n  input ${label}\n  ${err?.stack?.split("\n").slice(1, 4).join("\n  ")}`,
        );
        return null;
      }
    },
    must(ok, what, label) {
      if (!ok) note(what, `${what}\n  input ${label}`);
    },
    done() {
      if (failures.length) throw new Error(`${failures.length} failure(s):\n\n${failures.join("\n\n")}`);
    },
  };
}

const nowFor = (r: () => number, m: Made): number => {
  // mostly within the person's life, sometimes before birth or long after it
  const age = pick(r, [-5, 0, 0.001, int(r, 1, 80), int(r, 1, 80), int(r, 1, 80), 119, 130]);
  return Math.round(m.profile.birth.utcMs + age * 365.25 * MS_PER_DAY + r() * MS_PER_DAY);
};

describe("fuzz: the feature engines", () => {
  it("Ask answers every question for random charts", () => {
    const g = gather();
    const r = mulberry32(1);
    for (const m of people(0xa5c, 40)) {
      const nowMs = nowFor(r, m);
      const label = `${m.label} now ${new Date(nowMs).toISOString()}`;
      const sky = g.run("askSky", label, () => askSky(nowMs, m.preset));
      for (const q of QUESTIONS) {
        const a = g.run(`answer(${q.id})`, label, () =>
          answer(m.patri, q.id, nowMs, m.preset, { timeUnknown: !!m.profile.timeUnknown, ...(sky ? { sky } : {}) }),
        );
        if (a) g.must(a.questionId === q.id && typeof a.available === "boolean", `answer(${q.id}) is not about its question`, label);
      }
    }
    g.done();
  }, 600_000);

  it("the life timeline is gap-free and places events", () => {
    const g = gather();
    const r = mulberry32(2);
    for (const m of people(0x71e, 150)) {
      const birthMs = m.profile.birth.utcMs;
      const nowMs = nowFor(r, m);
      const label = `${m.label} now ${new Date(nowMs).toISOString()}`;
      const timeKnown = !m.profile.timeUnknown;
      for (const years of [120, 90]) {
        const ch = g.run("lifeChapters", label, () => lifeChapters(m.patri.dasha, birthMs, years));
        if (!ch) continue;
        g.must(ch.length > 0 && Math.abs((ch[0]?.startMs ?? 0) - birthMs) < 2, "the first chapter does not start at birth", label);
        g.must(
          Math.abs((ch[ch.length - 1]?.endMs ?? 0) - (birthMs + years * 365.25 * MS_PER_DAY)) < 2,
          "the last chapter does not end at the horizon",
          label,
        );
        for (let i = 0; i < ch.length; i++) {
          const c = ch[i];
          if (!c) continue;
          g.must(c.endMs > c.startMs, "an empty chapter", label);
          if (i) g.must(c.startMs === ch[i - 1]?.endMs, "a gap between chapters", label);
          g.must(
            c.subs.length > 0 && c.subs[0]?.startMs === c.startMs && c.subs[c.subs.length - 1]?.endMs === c.endMs,
            "sub-chapters do not span their chapter",
            label,
          );
          for (let k = 1; k < c.subs.length; k++) g.must(c.subs[k]?.startMs === c.subs[k - 1]?.endMs, "a gap between sub-chapters", label);
        }
        g.run("locate", label, () => locate(ch, nowMs) ?? 0);
        g.run("nextChanges", label, () => nextChanges(ch, nowMs, 3));
      }
      for (const lord of ["SU", "MO", "MA", "ME", "JU", "VE", "SA", "RA", "KE"] as const) {
        g.run("chapterThemes", label, () => chapterThemes(m.patri, lord, timeKnown));
      }
      const y = new Date(birthMs).getUTCFullYear();
      for (const when of [`${y}`, `${y + 20}-02`, `${y + 30}-02-28`, `${y - 3}`, `${y + 125}`, `${y + 40}-13`, "garbage", ""]) {
        const range = g.run("whenRange", label, () => whenRange(when, m.profile.birth.offsetMin) ?? 0);
        for (const kind of ["marriage", "work", "loss", "other", "child"] as const) {
          g.run(`eventFit(${when}, ${kind})`, label, () => (range ? eventFit(m.patri, range, kind, { timeKnown }) : 0) ?? 0);
        }
      }
    }
    g.done();
  }, 600_000);

  it("the dosha check, alerts and the annual chart", () => {
    const g = gather();
    const r = mulberry32(3);
    people(0xd05, 36).forEach((m, i) => {
      const nowMs = nowFor(r, m);
      const { lat, lon } = m.profile.birth.place;
      const zone = pick(r, [m.profile.birth.zone, "UTC", "Mars/Olympus"]);
      const timeUnknown = !!m.profile.timeUnknown;
      const label = `${m.label} now ${new Date(nowMs).toISOString()} zone ${zone}`;
      const d = g.run("doshaCheck", label, () => doshaCheck(m.patri, { nowMs, zone, timeUnknown }));
      if (d) g.must(d.findings.length === 4 && d.count.applies >= 0 && d.count.applies <= 3, "dosha count out of range", label);
      const a = g.run("alertsRead", label, () =>
        alertsRead(m.patri, nowMs, pick(r, [1, 30, 90, 400, 5000, 0, -3]), { lat, lon }, zone, m.preset, { timeUnknown }),
      );
      if (a) {
        for (let k = 1; k < a.alerts.length; k++)
          g.must((a.alerts[k]?.whenMs ?? 0) >= (a.alerts[k - 1]?.whenMs ?? 0), "alerts out of order", label);
        for (const x of a.alerts) g.must(x.whenMs >= a.fromMs && x.whenMs <= a.toMs, "an alert outside its window", label);
      }
      const guess = guessVarshaYear(m.profile.birth.utcMs, nowMs);
      for (const year of i % 3 === 0 ? [0, 1, guess, 119, 120] : [guess]) {
        if (year < 0 || year > 120) continue;
        const v = g.run(`varshaChart(year ${year})`, label, () =>
          varshaChart({ patri: m.patri, year, place: { name: "x", lat, lon }, preset: m.preset, timeUnknown }),
        );
        if (v) {
          g.must(
            v.endMs > v.startMs && Math.abs((v.endMs - v.startMs) / MS_PER_DAY - 365.256) < 0.1,
            "a year of life is not a sidereal year long",
            label,
          );
          g.must(
            Math.abs(v.startMs - (m.profile.birth.utcMs + year * 365.256363 * MS_PER_DAY)) < 2 * MS_PER_DAY,
            "the return is days from the birthday",
            label,
          );
        }
      }
    });
    g.done();
  }, 600_000);

  it("the birth-time check scans a window", () => {
    const g = gather();
    const r = mulberry32(4);
    people(0x4ec, 24).forEach((m, i) => {
      const nowMs = nowFor(r, m);
      const label = `${m.label} now ${new Date(nowMs).toISOString()}`;
      const y = new Date(m.profile.birth.utcMs).getUTCFullYear();
      const events =
        i % 2
          ? []
          : [
              { kind: "marriage" as const, when: `${y + 27}-05` },
              { kind: "work" as const, when: `${y + 22}` },
              { kind: "other" as const, when: "nonsense" },
            ];
      const windows = [
        null,
        { fromMin: -30, toMin: 30, stepMin: 10 },
        { fromMin: 0, toMin: 0, stepMin: 1 },
        { fromMin: -720, toMin: 720, stepMin: 4 },
      ];
      const s = g.run("scanTimes", label, () => scanTimes(m.profile, m.preset, windows[i % windows.length] ?? null, events, nowMs));
      // a window that is backwards, has no step or asks for too many times is refused, in words
      for (const bad of [
        { fromMin: 60, toMin: -60, stepMin: 5 },
        { fromMin: 0, toMin: 60, stepMin: 0 },
        { fromMin: -100000, toMin: 100000, stepMin: 1 },
      ]) {
        let refused = false;
        try {
          scanTimes(m.profile, m.preset, bad, events, nowMs);
        } catch (e) {
          refused = e instanceof EngineError;
        }
        g.must(refused, `scanTimes did not refuse the window ${JSON.stringify(bad)}`, label);
      }
      if (s) {
        g.must(s.samples.length > 0 && s.samples.length <= 400, `${s.samples.length} samples`, label);
        g.must(s.lagnaBands.length > 0 && s.starBands.length > 0 && s.padaBands.length > 0, "a scan with no bands", label);
      }
    });
    g.done();
  }, 600_000);

  it("occasions and the day picker, at any place", () => {
    const g = gather();
    const r = mulberry32(5);
    const made = people(0x0cc, 18);
    made.forEach((m, i) => {
      const nowMs = nowFor(r, m);
      const [lat, lon] = i % 2 ? pick(r, SPOTS) : [m.profile.birth.place.lat, m.profile.birth.place.lon];
      const zone = pick(r, [m.profile.birth.zone, "UTC", "Mars/Olympus", "Pacific/Apia"]);
      const label = `${m.label} now ${new Date(nowMs).toISOString()} at ${lat}, ${lon} zone ${zone}`;
      const other = made[(i + 5) % made.length] as Made;
      const days = pick(r, [1, 14, 45]);
      const skies = g.run("occasionSkies", label, () => occasionSkies(nowMs, days, { lat, lon }, zone, m.preset));
      for (const o of OCCASIONS) {
        const persons =
          [[], [occasionPersonOf("a", "A", m.patri)], [occasionPersonOf("a", "A", m.patri), occasionPersonOf("b", "B", other.patri)]][
            i % 3
          ] ?? [];
        const weighed = skies && g.run(`weighOccasions(${o.id})`, label, () => weighOccasions(skies, o.id, persons));
        if (weighed) {
          for (const d of weighed) g.must(d.score >= 0 && d.score <= 1, `occasion score ${d.score}`, label);
          g.run("bestDates", label, () => bestDates(weighed, { weekendsOnly: i % 2 === 0 }));
          g.run("missingDates", label, () => missingDates(weighed));
        }
      }
      for (const act of ACTIVITIES) {
        const person = i % 3 ? personOf(m.patri) : null;
        const opts = { activity: act.id, fromMs: nowMs, days, place: { lat, lon }, zone, preset: m.preset, person };
        const pd = g.run(`pickDays(${act.id})`, label, () => pickDays(opts));
        if (pd) {
          g.must(pd.length === days, `${pd.length} days read of ${days}`, label);
          for (const d of pd) g.must(d.score >= -1 && d.score <= 1, `pick score ${d.score}`, label);
          g.run("rankDays", label, () => rankDays(pd));
        }
        if (act.id === "new") g.run("nextGoodDay", label, () => nextGoodDay(opts) ?? 0);
      }
    });
    g.done();
  }, 600_000);
});
