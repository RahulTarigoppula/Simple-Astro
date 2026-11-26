// What is changing in the sky for one chart: order and bounds, every alert well formed, the one
// transit rule, the reference chart's year, determinism, the words, and a chart without a birth time.
import { beforeAll, describe, expect, it } from "vitest";
import { BANNED_WORDS } from "../test/banned-words";
import {
  ALERT_TONE_WORD,
  type AlertsRead,
  alertsRead,
  BIG_WEIGHT,
  byImportance,
  daysUntil,
  durationWords,
  headlineAlert,
  ONE_LINE_MAX,
  type PersonalAlert,
  personalAlerts,
  soonAlerts,
} from "./alerts";
import { houseFrom } from "./chart-helpers";
import { GOCHAR_FAVOURABLE } from "./gochar";
import { computePatri, REFERENCE_PROFILE } from "./patri";
import { DEFAULT_PRESET, type Patri, type SignIdx } from "./types";

const DAY = 86_400_000;
const ZONE = "Asia/Kolkata";
const PLACE = { lat: 12.9716, lon: 77.5946 };
const FROM = Date.UTC(2026, 10, 26);
const patri = computePatri(REFERENCE_PROFILE, DEFAULT_PRESET, 0);
const read = (p: Patri, fromMs: number, days: number, timeUnknown = false): AlertsRead =>
  alertsRead(p, fromMs, days, PLACE, ZONE, DEFAULT_PRESET, { timeUnknown });
/** The same chart with the Moon moved to another sign: all the transit reading looks at. */
const withMoon = (sign: SignIdx): Patri => ({ ...patri, grahas: { ...patri.grahas, MO: { ...patri.grahas.MO, sign } } });
const words = (a: PersonalAlert): string => [a.title, a.forYou, a.term, a.basis, a.howLong, a.why, a.oneLine].join("\n");

let year: AlertsRead;
let untimed: AlertsRead;
beforeAll(() => {
  year = read(patri, FROM, 366);
  untimed = read(patri, FROM, 366, true);
}, 60_000);

describe("personalAlerts: the reference chart's year", () => {
  it("is in order of time and stays inside the window", () => {
    expect(year.alerts.length).toBeGreaterThan(8);
    expect(year.toMs).toBe(FROM + 366 * DAY);
    for (const [i, a] of year.alerts.entries()) {
      expect(a.whenMs).toBeGreaterThanOrEqual(FROM);
      expect(a.whenMs).toBeLessThanOrEqual(year.toMs);
      if (i > 0) expect(a.whenMs).toBeGreaterThanOrEqual((year.alerts[i - 1] as PersonalAlert).whenMs);
    }
    expect(personalAlerts(patri, FROM, 9999, PLACE, ZONE).every((a) => a.whenMs <= FROM + 400 * DAY)).toBe(true);
  }, 60_000);

  it("makes every alert well formed", () => {
    expect(new Set(year.alerts.map((a) => a.id)).size).toBe(year.alerts.length);
    for (const a of year.alerts) {
      for (const text of [a.title, a.forYou, a.term, a.basis, a.howLong, a.why, a.oneLine]) expect(text.trim().length).toBeGreaterThan(8);
      for (const text of [a.forYou, a.basis, a.howLong, a.why, a.oneLine]) expect(text).toMatch(/[.]$/);
      expect(words(a)).not.toMatch(/undefined|NaN|null| {2}|\.\./);
      expect(a.title).not.toMatch(/[.]$/);
      expect(a.oneLine.length).toBeLessThan(ONE_LINE_MAX);
      expect(a.oneLine).not.toContain(REFERENCE_PROFILE.name);
      expect(a.weight).toBeGreaterThan(0);
      expect(a.weight).toBeLessThanOrEqual(100);
      expect(a.big).toBe(a.weight >= BIG_WEIGHT);
      expect(a.citation.text.length).toBeGreaterThan(2);
      expect(Object.keys(ALERT_TONE_WORD)).toContain(a.tone);
      if (a.endMs !== undefined) expect(a.endMs).toBeGreaterThan(a.whenMs);
      if (a.sign !== undefined) {
        expect(a.houseFromMoon).toBe(houseFrom(year.moonSign, a.sign));
        expect(a.houseFromLagna).toBe(houseFrom(year.lagnaSign as SignIdx, a.sign));
      }
    }
  });

  it("judges a change of sign only by the classical house-from-Moon list", () => {
    const moves = year.alerts.filter((a) => a.kind === "ingress");
    expect(moves.length).toBeGreaterThan(1);
    for (const a of moves) {
      const good = GOCHAR_FAVOURABLE[a.graha as "JU" | "SA"].includes(a.houseFromMoon as number);
      expect(a.tone).toBe(good ? "supportive" : "patience");
      expect(a.forYou).toContain(`the ${a.houseFromMoon}`);
      expect(a.why).toMatch(/^Phaladīpikā \(ch\. 26\)/);
      expect(a.citation).toEqual({ text: "Phaladīpikā", ref: "ch. 26" });
    }
    // Stations, eclipses and chapters are described, never judged.
    for (const a of year.alerts) {
      if (["retrograde", "direct", "eclipse", "chapter", "sub-chapter"].includes(a.kind)) expect(a.tone).toBe("neutral");
    }
  });

  it("gives a retrograde stretch its end, and eclipses their visibility", () => {
    const retro = year.alerts.filter((a) => a.kind === "retrograde");
    expect(retro.length).toBeGreaterThan(2);
    for (const a of retro) {
      expect(a.endMs).toBeGreaterThan(a.whenMs);
      expect(a.howLong).toMatch(/when it turns direct\.$/);
      expect(a.forYou).toMatch(/revisited rather than begun afresh\.$/);
    }
    const eclipses = year.alerts.filter((a) => a.kind === "eclipse");
    expect(eclipses.length).toBeGreaterThan(1);
    for (const a of eclipses) expect(a.forYou).toMatch(/It can(not)? be seen from where you are/);
    expect(eclipses.some((a) => a.forYou.includes("that is a custom, not a forecast"))).toBe(true);
  });

  it("matches the reference year", () => {
    expect(year.moonSign).toBe(11);
    const line = (a: PersonalAlert) =>
      `${new Date(a.whenMs + 330 * 60_000).toISOString().slice(0, 10)} · ${a.kind} · ${a.weight} · ${a.tone} · ${a.title} · ${a.howLong}`;
    expect(year.alerts.map(line)).toMatchSnapshot();
    expect(year.alerts.filter((a) => a.big).map((a) => a.oneLine)).toMatchSnapshot();
    expect(year.movers.map((m) => `${m.id} ${m.sign} h${m.houseFromMoon} -> ${m.next?.sign}`)).toMatchSnapshot();
    const top = headlineAlert(year.alerts, FROM) as PersonalAlert;
    expect(top.title).toBe("Sade Sati's last part begins: Saturn moves into Aries");
    expect(top.forYou).toBe(
      "Saturn enters the sign after your Moon sign, the last part of Sade Sati. Tradition reads this part as the season easing towards its close.",
    );
    expect(top.howLong).toMatch(/^This part: 5 months, until 20 October 2027, when Saturn moves on to Pisces\. The whole season runs to /);
  });

  it("is deterministic", () => {
    expect(read(patri, FROM, 366)).toEqual(year);
  }, 60_000);

  it("draws the four slow movers from real positions", () => {
    expect(year.movers.map((m) => m.id)).toEqual(["SA", "JU", "RA", "KE"]);
    const [, , ra, ke] = year.movers;
    expect(((ke?.lon ?? 0) - (ra?.lon ?? 0) + 360) % 360).toBeCloseTo(180, 6);
    for (const m of year.movers) {
      expect(m.lon).toBeGreaterThanOrEqual(0);
      expect(m.lon).toBeLessThan(360);
      expect(m.sign).toBe(Math.floor(m.lon / 30));
      expect(m.next?.ms).toBeGreaterThan(FROM);
      expect(m.next?.sign).not.toBe(m.sign);
    }
  });
});

describe("the words", () => {
  it("never touch a banned subject, promise an outcome, prescribe or frighten", () => {
    const all = [...year.alerts, ...untimed.alerts, ...read(withMoon(1), FROM, 366).alerts]
      .map(words)
      .join("\n")
      .toLowerCase()
      // the sign, not the illness
      .replace(/\bcancer\b/g, "karka");
    for (const w of BANNED_WORDS) expect(all, w).not.toContain(w);
    expect(all).not.toMatch(
      /you will|will bring|will be |guarantee|mantra|donat|worship|fasting|danger|evil|malefic|curse|misfortune|beware|warning|bad |harm|suffer|loss|court|disease|accident/,
    );
    expect(all).toContain("vyomaphala does not prescribe any");
  }, 60_000);

  it("says lengths of time as people do", () => {
    expect(durationWords(DAY)).toBe("1 day");
    expect(durationWords(5 * DAY)).toBe("5 days");
    expect(durationWords(21 * DAY)).toBe("3 weeks");
    expect(durationWords(150 * DAY)).toBe("5 months");
    expect(durationWords(2.5 * 365.25 * DAY)).toBe("2½ years");
    expect(durationWords(19 * 365.25 * DAY)).toBe("19 years");
  });
});

describe("a chart without a birth time", () => {
  it("counts from the Moon only, and says so", () => {
    expect(untimed.timeKnown).toBe(false);
    expect(untimed.lagnaSign).toBeNull();
    const dated = (r: AlertsRead) => r.alerts.filter((a) => a.kind !== "chapter" && a.kind !== "sub-chapter").map((a) => a.id);
    expect(dated(untimed)).toEqual(dated(year));
    for (const a of untimed.alerts) {
      expect(a.houseFromLagna).toBeUndefined();
      expect(`${a.forYou} ${a.term}`).not.toMatch(/rising sign|Lagna/);
      if (a.kind === "sade-sati") expect(a.basis).toBe("Counted from your Moon sign alone.");
      else expect(a.basis).toContain("Counted from your Moon sign only: your birth time is not recorded");
    }
  });

  it("leaves life chapters out, because their dates could be years off, and says so", () => {
    expect(year.alerts.some((a) => a.kind === "sub-chapter")).toBe(true);
    expect(year.chapterNote).toBeNull();
    expect(untimed.alerts.some((a) => a.kind === "chapter" || a.kind === "sub-chapter")).toBe(false);
    expect(untimed.chapterNote).toMatch(
      /^Changes of life chapter are left out: .+ could fall up to [\d½]+ (months|years) earlier or later\.$/,
    );
  });
});

describe("the changes the reference year does not hold", () => {
  it("Rāhu and Ketu change sign together, as one alert", () => {
    const nodes = read(patri, Date.UTC(2026, 9, 20), 60).alerts.filter((a) => a.kind === "nodes");
    expect(nodes.length).toBeGreaterThan(0);
    const a = nodes[nodes.length - 1] as PersonalAlert;
    expect(a.title).toBe("Rahu moves into Capricorn, Ketu into Cancer");
    expect(a.forYou).toMatch(/^Rahu enters the 11th house counted from your Moon \(.+\) and Ketu, always opposite, the 5th \(.+\)\. /);
    expect(a.tone).toBe("mixed");
    expect(a.weight).toBe(80);
    expect(a.howLong).toMatch(/when the nodes change sign again\.$/);
  }, 60_000);

  it("a new life chapter outweighs everything else", () => {
    const md = patri.dasha.find((n) => n.startMs > FROM);
    if (!md) throw new Error("the reference chart has a later chapter");
    const alerts = read(patri, md.startMs - 30 * DAY, 60).alerts;
    const a = alerts.find((x) => x.kind === "chapter") as PersonalAlert;
    expect(a.whenMs).toBe(md.startMs);
    expect(a.weight).toBe(100);
    expect(headlineAlert(alerts, md.startMs - 30 * DAY)).toBe(a);
    expect(byImportance(alerts)[0]).toBe(a);
    expect(a.title).toMatch(/^A new life chapter begins: \w+'s$/);
    expect(a.forYou).toMatch(
      /'s chapter of your life closes and \w+'s opens, for \d+ years\. Tradition reads .+; in your chart \w+ sits in the /,
    );
    expect(a.citation).toEqual({ text: "BPHS", ref: "ch. 46" });
    expect(alerts.filter((x) => x.whenMs === md.startMs && x.kind === "sub-chapter")).toEqual([]);
  }, 60_000);

  it("Sade Sati begins, pauses and ends with Saturn's own dates", () => {
    // Moon in Taurus: Saturn enters Aries, the sign before it, in June 2027 and steps back out in October.
    const taurus = read(withMoon(1), FROM, 366).alerts.filter((a) => a.kind === "sade-sati");
    expect(taurus.map((a) => a.title)).toEqual([
      "Sade Sati begins: Saturn moves into Aries",
      "Saturn steps back into Pisces: Sade Sati pauses",
    ]);
    expect(taurus[0]?.forYou).toMatch(/It is a season, not a verdict, and choices and circumstances decide how it goes\.$/);
    expect(taurus[0]?.howLong).toMatch(/^The first part: 5 months, until 20 October 2027/);
    expect(taurus[0]?.weight).toBe(95);
    expect(taurus[1]?.forYou).toMatch(/It returns on \d+ \w+ 2028, and the season carries on from there\.$/);
    // Moon in Aquarius: Saturn leaves Pisces, the sign after it, for good in early 2028.
    const aquarius = read(withMoon(10), Date.UTC(2027, 11, 15), 120).alerts.filter((a) => a.kind === "sade-sati");
    expect(aquarius.map((a) => a.title)).toEqual(["Sade Sati ends: Saturn moves into Aries"]);
    expect(aquarius[0]?.tone).toBe("supportive");
    expect(aquarius[0]?.houseFromMoon).toBe(3);
  }, 60_000);
});

describe("what the home card and the headline pick", () => {
  it("the big changes within 45 days, soonest first, and the weightiest ahead", () => {
    const june = Date.UTC(2027, 4, 1);
    const soon = soonAlerts(year.alerts, june);
    expect(soon.map((a) => a.title)).toEqual(["Sade Sati's last part begins: Saturn moves into Aries"]);
    expect(soonAlerts(year.alerts, june, 60).map((a) => a.kind)).toEqual(["sade-sati", "ingress"]);
    expect(soonAlerts(year.alerts, FROM)).toEqual([]);
    expect(headlineAlert(year.alerts, year.toMs + DAY)).toBeNull();
    expect(daysUntil(june + 10 * DAY, june)).toBe(10);
    expect(daysUntil(june - DAY, june)).toBe(0);
  });
});
