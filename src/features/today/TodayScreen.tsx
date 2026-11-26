// Today's almanac: the Hindu calendar (pañcāṅga) for where the reader is now (the place set in
// Settings, else the chosen person's birthplace, else Bengaluru), never GPS,
// computed on the device. The day in plain words first, then the five limbs, the times of day,
// the good and bad slots, the planet hours and the month.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { useActiveProfile, useHere, useSettings } from "../../app/hooks";
import { useNowMs } from "../../app/useNow";
import { InfoDot } from "../../components/ui/Explain";
import { SegPill, useKeepInView } from "../../components/ui/gesture/SegPill";
import { useArrowKeys } from "../../components/ui/gesture/useArrowKeys";
import { useSwipe } from "../../components/ui/gesture/useSwipe";
import { Reveal } from "../../components/ui/Motion";
import { ChevronLeft, ChevronRight, Page, Section } from "../../components/ui/Page";
import { ReadAloud } from "../../components/ui/ReadAloud";
import { Sheet } from "../../components/ui/Sheet";
import { skyPhase } from "../../components/ui/SkyScene";
import { glossary } from "../../data/glossary";
import { NAKSHATRA_DEV, NAKSHATRA_NAMES, ORDINAL, RITU_NAMES, VARA_DEV, VARA_NAMES } from "../../data/tables/names";
import { AYANAMSA_LABEL } from "../../engine/ayanamsa";
import type { CalendarPlace } from "../../engine/calendar";
import { ASTRONOMY_ENGINE_VERSION } from "../../engine/ephemeris";
import { brahmaMuhurta, choghadiya, godhuli, horas, MUHURTA_KALA_CITATION } from "../../engine/muhurta";
import { angasAt, computePanchang } from "../../engine/panchang";
import { type EnginePreset, type Panchang, PRESET_HASH, type SunriseMode } from "../../engine/types";
import { type Key, type Lang, speakable, type T, useT } from "../../i18n";
import { type AlmClock, almClock } from "../../i18n/almanac";
import { ayanaL, karanaL, masaL, nakL, rituL, tithiL, weekdayL, yogaL } from "../../i18n/names";
import { haptics } from "../../platform/haptics";
import { play } from "../../platform/sound";
import { useUi } from "../../state/ui";
import { SkyEvents } from "../cosmic/SkyEvents";
import { HereLine } from "../here/HereSheet";
import { ayanaDev, ayanaLatin, karanaDev, rituDev, tithiDev, yogaDev } from "./dev";
import { MonthGrid, type Ymd } from "./MonthGrid";
import { MoonPicture, StarField } from "./moon";
import { ChoghadiyaPanel, HoraPanel, QualityMark } from "./Periods";
import { type ZoneClock, zoneClock } from "./zone";
import "./today.css";

const DAY = 86_400_000;
const MAX_OFFSET = 3660;

interface DeskPlace {
  name: string;
  lat: number;
  lon: number;
  elevation?: number;
  zone: string;
}

export const SUNRISE_LABEL: Record<SunriseMode, string> = {
  "upper-limb-refracted": "upper limb on a refracted horizon (as almanacs print)",
  "disc-centre": "disc centre at altitude 0°, no refraction",
};

interface DayLeaf {
  p: Panchang;
  atMs: number;
  moonSid: number;
}

/** The leaf for `offset` days from the base instant. Offset 0 reads the present moment; any other
 *  day reads that day's governing sunrise, as a printed pañcāṅga does. */
function leafFor(baseMs: number, offset: number, place: DeskPlace, preset: EnginePreset, base: Panchang): DayLeaf {
  const geo = { lat: place.lat, lon: place.lon, ...(place.elevation !== undefined ? { elevation: place.elevation } : {}) };
  if (offset === 0) return { p: base, atMs: baseMs, moonSid: angasAt(baseMs, preset.ayanamsa).moonSid };
  const noon = (base.sunriseMs + base.sunsetMs) / 2 + offset * DAY;
  const probe = computePanchang(noon, geo, preset);
  const at = probe.sunriseMs + 1000;
  return { p: computePanchang(at, geo, preset), atMs: at, moonSid: angasAt(at, preset.ayanamsa).moonSid };
}

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const SEASON = ["Spring", "Summer", "Rains", "Autumn", "Early winter", "Late winter"] as const;

/** What a screen hands the row builders: the language, its messages and its clock faces. */
interface Words {
  lang: Lang;
  t: T["t"];
  ac: AlmClock;
}

const sunriseLabel = ({ lang, t }: Pick<Words, "lang" | "t">, mode: SunriseMode): string =>
  lang === "en" ? SUNRISE_LABEL[mode] : t(mode === "disc-centre" ? "alm.sunrise.centre" : "alm.sunrise.upper");

/** The lunar day in plain words, in the reader's language ("9th day of the growing Moon", "శుక్ల పక్షంలో 9వ రోజు"). */
function tithiWordsL({ lang, t }: Pick<Words, "lang" | "t">, tithi: Panchang["tithi"]): string {
  if (tithi.index === 15) return t("alm.full");
  if (tithi.index === 30) return t("alm.new");
  const k = ((tithi.index - 1) % 15) + 1;
  return t(tithi.paksha === "shukla" ? "alm.dayOf.growing" : "alm.dayOf.fading", { ord: lang === "en" ? ORDINAL(k) : k });
}

/** The lunar day as a family member would say it. */
export function tithiWords(t: Panchang["tithi"]): string {
  if (t.index === 15) return "Full Moon day";
  if (t.index === 30) return "New Moon day";
  return `${ORDINAL(((t.index - 1) % 15) + 1)} day of the ${t.paksha === "shukla" ? "growing" : "fading"} Moon`;
}

interface Foot {
  title: string;
  dev?: string;
  lines: Array<[string, string]>;
  note?: string;
  /** Glossary entry for the plain-English explanation. */
  explain?: string;
  /** Where this item's myth lives in Explore. */
  story?: string;
}

interface RowSpec {
  id: string;
  /** The traditional name: "Tithi", "Rāhu Kāla". */
  k: string;
  /** What it is, in plain words. */
  plain: string;
  /** The small line under the plain words, when it says more than the traditional name. */
  term?: string;
  /** The window's two instants, for rows that are a stretch of the clock. */
  span?: readonly [number, number];
  v: React.ReactNode;
  /** The value again as plain text, for the row's accessible name. */
  text: string;
  end?: string;
  tone?: "avoid" | "good";
  /** Glossary entry behind the ⓘ and "Tell me more". */
  info?: string;
  foot: Foot;
}

function instantLines(clock: ZoneClock, { t, ac }: Words, label: string, ms: number): Array<[string, string]> {
  return [
    [label, `${clock.hms(ms)} · ${ac.dateLong(ms)}`],
    [t("alm.zone"), `${clock.zone} · ${clock.offset(ms)}`],
    [
      "UTC",
      new Date(ms)
        .toISOString()
        .replace("T", " ")
        .replace(/\.\d+Z$/, "Z"),
    ],
  ];
}

function buildRows(
  leaf: DayLeaf,
  clock: ZoneClock,
  preset: EnginePreset,
  words: Words,
): { limbs: RowSpec[]; times: RowSpec[]; season: RowSpec[] } {
  const { p } = leaf;
  const { lang, t, ac } = words;
  const en = lang === "en";
  const dayMs = p.sunriseMs;
  const conv: Array<[string, string]> = [
    [t("alm.f.day"), t("alm.f.dayV", { a: clock.hms(p.sunriseMs), b: clock.hms(p.nextSunriseMs) })],
    [t("c.sunrise"), sunriseLabel(words, preset.sunrise)],
    [t("alm.f.ayanamsa"), AYANAMSA_LABEL[preset.ayanamsa]],
  ];
  const ending = (title: string, dev: string, endMs: number, what: string): Foot => ({
    title,
    dev,
    lines: [...instantLines(clock, words, t("alm.f.ends"), endMs), ...conv],
    note: t("alm.n.root", { what }),
  });
  const range = (title: string, dev: string, r: readonly [number, number], what: string): Foot => ({
    title,
    dev,
    lines: [
      [t("alm.f.from"), `${clock.hms(r[0])} · ${ac.dateLong(r[0])}`],
      [t("alm.f.until"), `${clock.hms(r[1])} · ${ac.dateLong(r[1])}`],
      [t("alm.zone"), `${clock.zone} · ${clock.offset(r[0])}`],
      ...conv,
    ],
    note: what,
  });

  // The Devanagari beside the Latin belongs to the English screen; in another language the name itself is in its script.
  const tDev = en ? tithiDev(p.tithi) : "";
  const nDev = en ? (NAKSHATRA_DEV[p.nakshatra.index] ?? "") : "";
  const nName = nakL(lang, p.nakshatra.index, NAKSHATRA_NAMES[p.nakshatra.index] ?? p.nakshatra.name);
  const tName = tithiL(lang, p.tithi.index, p.tithi.name);
  const yName = yogaL(lang, p.yoga.index, p.yoga.name);
  const kName = karanaL(lang, p.karana.name);
  const weekday = weekdayL(lang, p.vara.index, WEEKDAY[p.vara.index]);
  const yDev = en ? yogaDev(p.yoga.index) : "";
  const kDev = en ? karanaDev(p.karana.name) : "";
  const vDev = en ? VARA_DEV[p.vara.index] : "";
  const waxing = p.elongation < 180;
  const pct = Math.round(p.moonIllumination * 100);
  const lightMs = p.sunsetMs - p.sunriseMs;
  const rise = p.moonriseMs !== null ? ac.hm12(p.moonriseMs) : "-";
  const set = p.moonsetMs !== null ? ac.hm12(p.moonsetMs) : "-";
  const moonText = en ? `${rise} to ${set}` : `${rise} – ${set}`;
  const season = SEASON[RITU_NAMES.indexOf(p.ritu as (typeof RITU_NAMES)[number])] ?? "";
  const masaA = masaL(lang, p.masaAmanta);
  const masaP = masaL(lang, p.masaPurnimanta);
  const masaV = p.masaPurnimanta !== p.masaAmanta ? t("alm.v.masa.two", { a: masaA, p: masaP }) : t("alm.v.masa.one", { a: masaA });
  const ayana = ayanaL(lang, p.ayana, ayanaLatin(p.ayana));
  const rituV = en ? `${season ? `${season} · ` : ""}${p.ritu} · ${ayana}` : `${rituL(lang, p.ritu)} · ${ayana}`;
  const illumV = t(waxing ? "alm.v.illum.growing" : "alm.v.illum.fading", { n: pct });
  const notInDay = t("alm.f.notInDay");
  const timed = (r: readonly [number, number]) => {
    const label = ac.range(r);
    return { v: label, text: label, span: r };
  };

  const limbs: RowSpec[] = [
    {
      id: "tithi",
      k: t("alm.k.tithi"),
      plain: t("alm.p.tithi"),
      info: "tithi",
      v: tName,
      text: tName,
      end: ac.ends(p.tithi.endMs, dayMs),
      foot: ending(tName, tDev, p.tithi.endMs, t("alm.n.tithi", { n: p.tithi.index })),
    },
    {
      id: "vara",
      k: t("alm.k.vara"),
      plain: t("alm.p.vara"),
      info: "vara",
      ...(en ? { term: `Vāra · ${VARA_NAMES[p.vara.index]}` } : {}),
      v: weekday,
      text: en ? `${weekday}, ${VARA_NAMES[p.vara.index]}` : weekday,
      end: ac.ends(p.nextSunriseMs, dayMs),
      foot: {
        title: en ? VARA_NAMES[p.vara.index] : weekday,
        dev: vDev,
        lines: [...instantLines(clock, words, t("alm.f.until"), p.nextSunriseMs), ...conv],
        note: t("alm.n.vara"),
      },
    },
    {
      id: "nakshatra",
      k: t("alm.k.nakshatra"),
      plain: t("alm.p.nakshatra"),
      info: "nakshatra",
      term: t("alm.t.quarter", { n: p.nakshatra.pada }),
      v: nName,
      text: t("alm.v.pada", { name: nName, n: p.nakshatra.pada }),
      end: ac.ends(p.nakshatra.endMs, dayMs),
      foot: {
        ...ending(t("alm.v.pada", { name: nName, n: p.nakshatra.pada }), nDev, p.nakshatra.endMs, t("alm.n.nakshatra")),
        story: `/explore/nakshatra/${p.nakshatra.index}`,
      },
    },
    {
      id: "yoga",
      k: t("alm.k.yoga"),
      plain: t("alm.p.yoga"),
      info: "yoga-panchang",
      v: yName,
      text: yName,
      end: ac.ends(p.yoga.endMs, dayMs),
      foot: ending(yName, yDev, p.yoga.endMs, t("alm.n.yoga", { n: p.yoga.index })),
    },
    {
      id: "karana",
      k: t("alm.k.karana"),
      plain: t("alm.p.karana"),
      info: "karana",
      v: kName,
      text: kName,
      end: ac.ends(p.karana.endMs, dayMs),
      foot: ending(kName, kDev, p.karana.endMs, t("alm.n.karana", { n: p.karana.index })),
    },
  ];

  const times: RowSpec[] = [
    {
      id: "sun",
      k: t("alm.k.sun"),
      plain: t("alm.p.sun", {
        h: Math.floor(Math.round(lightMs / 60_000) / 60),
        m: String(Math.round(lightMs / 60_000) % 60).padStart(2, "0"),
      }),
      ...timed([p.sunriseMs, p.sunsetMs]),
      foot: range(
        t("alm.k.sun"),
        en ? "सूर्योदय · सूर्यास्त" : "",
        [p.sunriseMs, p.sunsetMs],
        p.polar
          ? t("alm.n.sun.polar", { kind: en ? p.polar : t(p.polar === "midnight-sun" ? "alm.polar.sun" : "alm.polar.night") })
          : t("alm.n.sun"),
      ),
    },
    {
      id: "moon",
      k: t("alm.k.moon"),
      plain: t("alm.p.moon"),
      v: moonText,
      text: moonText,
      foot: {
        title: t("alm.k.moon"),
        dev: en ? "चन्द्रोदय · चन्द्रास्त" : "",
        lines: [
          [t("alm.f.rises"), p.moonriseMs !== null ? `${clock.hms(p.moonriseMs)} · ${ac.dateLong(p.moonriseMs)}` : notInDay],
          [t("alm.f.sets"), p.moonsetMs !== null ? `${clock.hms(p.moonsetMs)} · ${ac.dateLong(p.moonsetMs)}` : notInDay],
          [t("alm.zone"), `${clock.zone} · ${clock.offset(p.sunriseMs)}`],
        ],
        note: t("alm.n.moon"),
      },
    },
    {
      id: "rahu",
      k: t("alm.k.rahu"),
      plain: t("alm.p.rahu"),
      info: "rahu-kala",
      tone: "avoid",
      ...timed(p.rahuKaal),
      foot: range(t("alm.k.rahu"), en ? "राहु काल" : "", p.rahuKaal, t("alm.n.rahu")),
    },
    {
      id: "yama",
      k: t("alm.k.yama"),
      plain: t("alm.p.also"),
      info: "rahu-kala",
      tone: "avoid",
      ...timed(p.yamaganda),
      foot: range(t("alm.k.yama"), en ? "यमगण्ड" : "", p.yamaganda, t("alm.n.eighth")),
    },
    {
      id: "gulika",
      k: t("alm.k.gulika"),
      plain: t("alm.p.also"),
      info: "rahu-kala",
      tone: "avoid",
      ...timed(p.gulika),
      foot: range(en ? "Gulika Kāla" : t("alm.k.gulika"), en ? "गुलिक काल" : "", p.gulika, t("alm.n.eighth")),
    },
    p.abhijit
      ? {
          id: "abhijit",
          k: t("alm.k.abhijit"),
          plain: t("alm.p.abhijit"),
          info: "muhurta",
          tone: "good",
          ...timed(p.abhijit),
          foot: range(en ? "Abhijit Muhūrta" : t("alm.k.abhijit"), en ? "अभिजित् मुहूर्त" : "", p.abhijit, t("alm.n.abhijit")),
        }
      : {
          id: "abhijit",
          k: t("alm.k.abhijit"),
          plain: t("alm.p.abhijit"),
          info: "muhurta",
          v: t("alm.v.noAbhijit"),
          text: t("alm.v.noAbhijit"),
          foot: {
            title: en ? "Abhijit Muhūrta" : t("alm.k.abhijit"),
            dev: en ? "अभिजित् मुहूर्त" : "",
            lines: conv,
            note: t("alm.n.noAbhijit"),
          },
        },
    {
      id: "brahma",
      k: t("alm.k.brahma"),
      plain: t("alm.p.brahma"),
      info: "muhurta",
      tone: "good",
      ...timed(brahmaMuhurta(p.sunriseMs)),
      foot: range(
        t("alm.k.brahma"),
        en ? "ब्राह्म मुहूर्त" : "",
        brahmaMuhurta(p.sunriseMs),
        t("alm.n.brahma", { source: MUHURTA_KALA_CITATION.text }),
      ),
    },
    {
      id: "godhuli",
      k: t("alm.k.godhuli"),
      plain: t("alm.p.godhuli"),
      info: "muhurta",
      tone: "good",
      ...timed(godhuli(p.sunsetMs)),
      foot: range(t("alm.k.godhuli"), en ? "गोधूलि" : "", godhuli(p.sunsetMs), t("alm.n.godhuli", { source: MUHURTA_KALA_CITATION.text })),
    },
  ];

  const seasonRows: RowSpec[] = [
    {
      id: "masa",
      k: t("alm.k.masa"),
      plain: t("alm.p.masa"),
      info: "panchang",
      v: masaV,
      text: en && p.masaPurnimanta !== p.masaAmanta ? `${p.masaAmanta} amānta, ${p.masaPurnimanta} pūrṇimānta` : masaV,
      foot: {
        title: en ? "Māsa" : t("alm.p.masa"),
        dev: en ? "मास" : "",
        lines: [
          [t("alm.f.amanta"), t("alm.n.masa.amanta", { m: masaA })],
          [t("alm.f.purnimanta"), t("alm.n.masa.purnimanta", { m: masaP })],
          [t("alm.f.ayanamsa"), AYANAMSA_LABEL[preset.ayanamsa]],
        ],
        note: t("alm.n.masa"),
      },
    },
    {
      id: "ritu",
      k: t("alm.k.ritu"),
      plain: t("alm.p.ritu"),
      info: "panchang",
      v: rituV,
      text: en ? `${season ? `${season}, ` : ""}${p.ritu}, ${ayana}` : rituV,
      foot: {
        title: en ? `${p.ritu} · ${ayana}` : rituV,
        dev: en ? `${rituDev(p.ritu)} · ${ayanaDev(p.ayana)}` : "",
        lines: [
          [t("alm.f.ritu"), t("alm.n.ritu", { r: rituL(lang, p.ritu) })],
          [t("alm.f.ayana"), t("alm.n.ayana", { a: ayana })],
        ],
      },
    },
    {
      id: "illum",
      k: t("alm.k.illum"),
      plain: t("alm.p.illum"),
      v: illumV,
      text: en ? `${pct}% lit, ${waxing ? "waxing" : "waning"}` : illumV,
      foot: {
        title: t("alm.f.moonLight"),
        dev: en ? "चन्द्र" : "",
        lines: [
          [t("alm.f.lit"), t("alm.f.litV", { n: (p.moonIllumination * 100).toFixed(1) })],
          [t("alm.f.elong"), en ? `${p.elongation.toFixed(2)}° (Moon − Sun)` : `${p.elongation.toFixed(2)}°`],
          [t("alm.f.at"), `${clock.hms(leaf.atMs)} · ${ac.dateLong(leaf.atMs)}`],
        ],
      },
    },
  ];
  return { limbs, times, season: seasonRows };
}

/** A fact of the day: what it is in plain words, its traditional name small, its value, and when it ends. */
function LimbRows({ rows, onOpen, label, plain }: { rows: RowSpec[]; onOpen: (r: RowSpec) => void; label: string; plain?: boolean }) {
  const { t } = useT();
  return (
    <ul className={plain ? "alm-rows alm-rows--plain" : "v-list alm-rows"} aria-label={label}>
      {rows.map((r) => (
        <li key={r.id}>
          <button
            type="button"
            className="alm-row"
            onClick={() => onOpen(r)}
            aria-haspopup="dialog"
            aria-label={t("alm.row.aria", { k: r.k, plain: r.plain, text: r.text, end: r.end ? `, ${r.end}` : "" })}
          >
            <span className="alm-row__l">
              <span className="alm-row__k">{r.plain}</span>
              <span className="alm-row__s">{r.term ?? r.k}</span>
            </span>
            <span className="alm-row__r">
              <span className="alm-row__v">{r.v}</span>
              {r.end ? <span className="alm-row__s">{r.end}</span> : null}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const TONE_WORD = { avoid: "alm.win.avoid", good: "alm.win.good" } as const;

/** The windows tradition favours, or sets aside: a word and a mark on top, then each window with its clock times. */
function Windows({
  tone,
  rows,
  clock,
  onOpen,
}: {
  tone: "good" | "avoid";
  rows: RowSpec[];
  clock: ZoneClock;
  onOpen: (r: RowSpec) => void;
}) {
  const { t, lang } = useT();
  const ac = almClock(lang, clock);
  const label = tone === "good" ? t("alm.win.good.label") : t("alm.win.avoid.label");
  return (
    <div className="v-card v-card--flush alm-win" data-kind={tone}>
      <h3 className="alm-win__h">
        <span className="alm-win__mark">
          <QualityMark q={tone === "good" ? "good" : "bad"} />
        </span>
        {t(TONE_WORD[tone])}
      </h3>
      <ul className="alm-rows alm-rows--plain" aria-label={label}>
        {rows.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              className="alm-row alm-row--win"
              onClick={() => onOpen(r)}
              aria-haspopup="dialog"
              aria-label={t("alm.win.aria", { k: r.k, tone: r.tone ? `${t(TONE_WORD[r.tone])}. ` : "", plain: r.plain, text: r.text })}
            >
              <span className="alm-row__l">
                <span className="alm-row__k">{r.k}</span>
                <span className="alm-row__s">{r.plain}</span>
              </span>
              {r.span ? (
                <span className="alm-row__r alm-row__r--time">
                  <span className="alm-row__v">{ac.hm12(r.span[0])}</span>{" "}
                  <span className="alm-row__s">{t("alm.to", { time: ac.hm12(r.span[1]) })}</span>
                </span>
              ) : (
                <span className="alm-row__r">
                  <span className="alm-row__s">{r.v}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Tab = "day" | "chog" | "hora" | "month";
/** `label` is the tab's name; on a narrow phone only `short` is shown, and it is always part of the name. */
const TABS: ReadonlyArray<{ id: Tab; label: Key; lead?: Key; short: Key }> = [
  { id: "day", label: "alm.tab.day", short: "alm.tab.day" },
  { id: "chog", label: "alm.tab.chog", lead: "alm.tab.chog.lead", short: "alm.tab.chog.short" },
  { id: "hora", label: "alm.tab.hora", lead: "alm.tab.hora.lead", short: "alm.tab.hora.short" },
  { id: "month", label: "alm.tab.month", short: "alm.tab.month" },
];

/** The civil date of an instant on the place's calendar. */
function ymdOf(clock: ZoneClock, ms: number): Ymd {
  const d = new Date(clock.dayNumber(ms) * DAY);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}
const dayNumberOf = (v: Ymd): number => Math.round(Date.UTC(v.y, v.m - 1, v.d) / DAY);

function Tabs({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { t: tr } = useT();
  useKeepInView(ref, tab);
  const onKey = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const j =
      e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null;
    if (j === null) return;
    e.preventDefault();
    const next = TABS[(j + TABS.length) % TABS.length];
    if (!next) return;
    onTab(next.id);
    ref.current?.querySelector<HTMLButtonElement>(`#tab-${next.id}`)?.focus();
  };
  return (
    <div ref={ref} className="v-seg v-seg--pill alm-seg" role="tablist" aria-label={tr("alm.views")} data-noswipe="" onKeyDown={onKey}>
      {TABS.map((t) => (
        <button
          key={t.id}
          id={`tab-${t.id}`}
          type="button"
          role="tab"
          aria-label={tr(t.label)}
          aria-selected={tab === t.id}
          aria-controls={tab === t.id ? `panel-${t.id}` : undefined}
          tabIndex={tab === t.id ? 0 : -1}
          onClick={() => onTab(t.id)}
        >
          {tab === t.id ? <SegPill id="alm-view" /> : null}
          <span>
            {t.lead && tr(t.lead) ? <span className="alm-seg__lead">{tr(t.lead)}</span> : null}
            <span className="alm-seg__short">{tr(t.short)}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/** Whole days from today to the `d=YYYY-MM-DD` in the address, 0 when absent or not a date. Kept within ten years. */
export function offsetFromQuery(hash: string, now: Date = new Date()): number {
  const m = /[?&]d=(\d{4})-(\d{2})-(\d{2})(?:&|$)/.exec(hash);
  if (!m) return 0;
  const target = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const n = Math.round((target - today) / 86_400_000);
  return Number.isFinite(n) && Math.abs(n) <= 3660 ? n : 0;
}

export default function TodayScreen() {
  const active = useActiveProfile();
  const settings = useSettings();
  // The settings row is re-merged on every read; hold the preset by value so memos stay put.
  const presetRef = useRef(settings.preset);
  if (PRESET_HASH(presetRef.current) !== PRESET_HASH(settings.preset)) presetRef.current = settings.preset;
  const preset = presetRef.current;
  // The base instant is the moment the almanac was opened; a 30 s tick moves "now" (the slot and
  // planet-hour highlight) and, once it passes the next sunrise, re-bases on the new day.
  const [baseMs, setBaseMs] = useState(() => Date.now());
  const tickMs = useNowMs(30_000);
  // `?d=YYYY-MM-DD` opens the almanac on that day (the festival list links here).
  const [offset, setOffset] = useState(() => offsetFromQuery(window.location.hash));
  const [foot, setFoot] = useState<Foot | null>(null);
  const setExplain = useUi((s) => s.setExplain);
  const [tab, setTab] = useState<Tab>("day");
  const { t, lang } = useT();

  // Where the reader is now: the place set in Settings, else the person's birthplace, else Bengaluru.
  const { name: hereName, lat: hereLat, lon: hereLon, zone: hereZone, birthplace } = useHere(active);
  const loading = active === undefined;
  // The birthplace's own height above the sea is kept while the birthplace stands in.
  const elevation = birthplace ? active?.birth.place.elevation : undefined;
  const place = useMemo<DeskPlace | null>(
    () =>
      loading ? null : { name: hereName, lat: hereLat, lon: hereLon, zone: hereZone, ...(elevation !== undefined ? { elevation } : {}) },
    [loading, hereName, hereLat, hereLon, hereZone, elevation],
  );
  const clock = zoneClock(hereZone);
  const ac = almClock(lang, clock);
  const words: Words = { lang, t, ac };
  const calPlace = useMemo<CalendarPlace | null>(
    () =>
      place
        ? { lat: place.lat, lon: place.lon, zone: place.zone, ...(place.elevation !== undefined ? { elevation: place.elevation } : {}) }
        : null,
    [place],
  );

  const base = useMemo(() => {
    if (!place) return null;
    try {
      const geo = { lat: place.lat, lon: place.lon, ...(place.elevation !== undefined ? { elevation: place.elevation } : {}) };
      return computePanchang(baseMs, geo, preset);
    } catch {
      return null;
    }
  }, [place, baseMs, preset]);

  const leaf = useMemo<DayLeaf | null>(() => {
    if (!place || !base) return null;
    try {
      return leafFor(baseMs, offset, place, preset, base);
    } catch {
      return null;
    }
  }, [place, base, baseMs, offset, preset]);

  const nextSunriseMs = base?.nextSunriseMs ?? null;
  useEffect(() => {
    if (offset === 0 && nextSunriseMs !== null && tickMs >= nextSunriseMs) setBaseMs(tickMs);
  }, [offset, nextSunriseMs, tickMs]);

  // A different person, place or preset starts again from today.
  const placeKey = place ? `${place.lat}|${place.lon}|${place.zone}` : "";
  const lastPlaceKey = useRef("");
  useEffect(() => {
    if (!placeKey || placeKey === lastPlaceKey.current) return;
    // The place blinks out while the profiles reload; only a different place is a new start.
    if (lastPlaceKey.current) setOffset(0);
    lastPlaceKey.current = placeKey;
  }, [placeKey]);

  const step = (delta: number) => {
    if (delta === 0) return;
    setOffset((o) => Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, o + delta)));
    for (let i = 0; i < Math.min(3, Math.abs(delta)); i++) play("tick");
    haptics.selection();
  };

  // The same step from a swipe on the band or an arrow key as from the two arrow buttons.
  const [dir, setDir] = useState<"next" | "prev" | null>(null);
  const turn = (delta: 1 | -1) => {
    setDir(delta === 1 ? "next" : "prev");
    step(delta);
  };
  const swipe = useSwipe({ onLeft: () => turn(1), onRight: () => turn(-1) });
  useArrowKeys(
    () => turn(-1),
    () => turn(1),
  );

  const rows = leaf ? buildRows(leaf, clock, preset, words) : null;

  const p = leaf?.p;
  const periods = useMemo(
    () =>
      p
        ? {
            chog: choghadiya(p.sunriseMs, p.sunsetMs, p.nextSunriseMs, p.vara.index),
            hora: horas(p.sunriseMs, p.sunsetMs, p.nextSunriseMs, p.vara.index),
          }
        : null,
    [p],
  );
  const nowMs = offset === 0 && leaf ? Math.max(leaf.atMs, tickMs) : null;

  // The month on show follows the day; the month's own buttons may wander from it.
  const leafYmd = p ? ymdOf(clock, p.sunriseMs) : null;
  const todayYmd = ymdOf(clock, baseMs);
  const [ym, setYm] = useState<{ y: number; m: number } | null>(null);
  const leafMonthKey = leafYmd ? `${leafYmd.y}-${leafYmd.m}` : "";
  useEffect(() => {
    if (!leafMonthKey) return;
    const [y = 0, m = 1] = leafMonthKey.split("-").map(Number);
    setYm({ y, m });
  }, [leafMonthKey]);
  const shownYm = ym ?? (leafYmd ? { y: leafYmd.y, m: leafYmd.m } : null);

  const pick = (v: Ymd) => {
    if (!base) return;
    const target = dayNumberOf(v) - clock.dayNumber(base.sunriseMs);
    setDir(null);
    step(target - offset);
    setTab("day"); // the grid is its own view: picking a day shows that day
  };

  const rel = offset === 0 ? t("c.today") : offset === 1 ? t("c.tomorrow") : offset === -1 ? t("c.yesterday") : null;
  const south = (place?.lat ?? 0) < 0;
  const waxing = p ? p.elongation < 180 : true;
  const lit = p ? Math.round(p.moonIllumination * 100) : 0;
  const city = place ? (place.name.split(",")[0] ?? place.name) : "";

  const openFoot = (r: RowSpec) => setFoot(r.info ? { ...r.foot, explain: r.info } : r.foot);

  // In the order of the clock: before dawn, midday, dusk.
  const good = rows ? ["brahma", "abhijit", "godhuli"].flatMap((id) => rows.times.filter((r) => r.id === id)) : [];
  const avoid = rows ? rows.times.filter((r) => r.tone === "avoid") : [];
  const more = rows ? [...rows.times.filter((r) => r.id === "moon"), ...rows.season] : [];

  // The sky behind the Moon is the sky of the moment on show: now for today, sunrise for any other day.
  const sky = p ? skyPhase(offset === 0 ? tickMs : (leaf?.atMs ?? tickMs), p.sunriseMs, p.sunsetMs) : "night";
  const starK = sky === "night" ? 1 : sky === "dusk" || sky === "dawn" ? 0.45 : 0;
  const ready = !!place && !!p && !!periods && !!rows;

  const hero =
    ready && p ? (
      <section
        className="alm-band v-swipe"
        data-compact={tab === "day" ? undefined : ""}
        data-dir={dir ?? undefined}
        {...swipe}
        aria-label={`${rel ? `${rel}, ` : ""}${ac.dateLong(p.sunriseMs)}`}
      >
        <StarField strength={starK} />
        <div className="alm-band__text">
          <p className="alm-band__eyebrow">
            {t("alm.eyebrow")}
            {rel ? ` · ${rel}` : ""} <InfoDot id="panchang" />
          </p>
          <div className="alm-band__nav">
            <button type="button" className="v-iconbtn" aria-label={t("alm.prev")} onClick={() => turn(-1)}>
              <ChevronLeft />
            </button>
            <p className="alm-band__date" aria-live="polite">
              {ac.dateLong(p.sunriseMs)}
            </p>
            <button type="button" className="v-iconbtn" aria-label={t("alm.next")} onClick={() => turn(1)}>
              <ChevronRight size={20} />
            </button>
          </div>
          <h1 className="alm-band__title">{tithiWordsL(words, p.tithi)}</h1>
          <p className="alm-band__small">
            {t("alm.small", { tithi: tithiL(lang, p.tithi.index, p.tithi.name), n: lit })} <InfoDot id="tithi" />
            <ReadAloud
              label={t("alm.read")}
              resetKey={p.sunriseMs}
              text={() =>
                speakable(lang, [
                  t("alm.sp.for", { rel: rel ? `${rel.toLowerCase()}, ` : "", date: ac.dateLong(p.sunriseMs), city }),
                  t(waxing ? "alm.sp.tithi.growing" : "alm.sp.tithi.fading", {
                    words: tithiWordsL(words, p.tithi),
                    tithi: tithiL(lang, p.tithi.index, p.tithi.name),
                    n: lit,
                  }),
                  t("alm.sp.sun", { rise: ac.hm12(p.sunriseMs), set: ac.hm12(p.sunsetMs) }),
                  t("alm.sp.five"),
                  ...(rows?.limbs ?? []).map(
                    (r) => `${lang === "en" && r.id === "yoga" ? "Yoga" : r.plain}: ${r.text}${r.end ? `, ${r.end}` : ""}.`,
                  ),
                  good.length ? t("alm.sp.good") : "",
                  ...good.map((r) => `${r.k}, ${r.plain.toLowerCase()}: ${r.text}.`),
                  avoid.length ? t("alm.sp.avoid") : "",
                  ...avoid.map((r) => `${r.k}: ${r.text}.`),
                ])
              }
            />
          </p>
          <p className="alm-band__chips">
            <span>
              <span>{t("c.sunrise")}</span> <b>{ac.hm12(p.sunriseMs)}</b>
            </span>
            <span>
              <span>{t("c.sunset")}</span> <b>{ac.hm12(p.sunsetMs)}</b>
            </span>
            <span>
              <span>{t("alm.chip.star")}</span>{" "}
              <b>{nakL(lang, p.nakshatra.index, NAKSHATRA_NAMES[p.nakshatra.index] ?? p.nakshatra.name)}</b>
            </span>
          </p>
          {offset !== 0 ? (
            <button
              type="button"
              className="v-btn v-btn--ghost v-btn--sm alm-band__back"
              onClick={() => {
                setDir(offset > 0 ? "prev" : "next");
                step(-offset);
              }}
            >
              {t("alm.backToday")}
            </button>
          ) : null}
        </div>
        <div className="alm-band__moon v-slide" key={p.sunriseMs}>
          <MoonPicture
            elongation={p.elongation}
            south={south}
            dark={sky === "night" || sky === "dusk"}
            label={t(waxing ? "alm.moon.growing" : "alm.moon.fading", { n: lit })}
          />
        </div>
        <Tabs tab={tab} onTab={setTab} />
      </section>
    ) : (
      <section className="alm-band">
        <div className="alm-band__text">
          <p className="alm-band__eyebrow">{t("alm.eyebrow")}</p>
          <h1 className="alm-band__title">{t("alm.label")}</h1>
        </div>
      </section>
    );

  return (
    <Page label={t("alm.label")} back="/" wide className="alm" hero={hero} sky={sky}>
      {!place ? (
        <div className="v-sk" role="status" aria-busy="true">
          <span className="v-sk__label">{t("c.reading")}</span>
          <div className="v-sk--card" aria-hidden="true">
            <i className="v-sk--line" style={{ "--w": "48%" } as React.CSSProperties} />
            <i className="v-sk--line" />
            <i className="v-sk--line" style={{ "--w": "72%" } as React.CSSProperties} />
            <i className="v-sk--line" style={{ "--w": "86%" } as React.CSSProperties} />
          </div>
          <div className="v-sk--card" aria-hidden="true">
            <i className="v-sk--line" style={{ "--w": "36%" } as React.CSSProperties} />
            <i className="v-sk--line" style={{ "--w": "80%" } as React.CSSProperties} />
          </div>
        </div>
      ) : !p || !periods || !rows ? (
        <div className="v-note v-note--warn" role="status">
          {t("alm.noRead")}
        </div>
      ) : (
        <>
          <div className="alm-where">
            <HereLine profile={active} />
            {!active || offset !== 0 ? (
              <p className="v-small v-muted">
                {!active ? (
                  <>
                    {t("alm.noOne")} <Link to="/leaf/new">{t("alm.addPerson")}</Link>{" "}
                  </>
                ) : null}
                {offset !== 0 ? t("alm.atSunrise", { time: ac.hm12(p.sunriseMs) }) : null}
              </p>
            ) : null}
          </div>

          <div className="alm-panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === "day" ? (
              <>
                {p.polar ? (
                  <div className="v-note v-note--warn">
                    {t("alm.polar", { kind: t(p.polar === "midnight-sun" ? "alm.polar.sun" : "alm.polar.night") })}
                  </div>
                ) : null}
                <div className="v-cols">
                  <Reveal i={0} className="v-stack">
                    <Section title={t("alm.five")} note={t("alm.five.note")} />
                    <LimbRows rows={rows.limbs} onOpen={openFoot} label={t("alm.five")} />
                  </Reveal>
                  <Reveal i={1} className="v-stack">
                    <Section title={t("alm.timesOfDay")} note={t("alm.timesOfDay.note")} />
                    <Windows tone="good" rows={good} clock={clock} onOpen={openFoot} />
                    <Windows tone="avoid" rows={avoid} clock={clock} onOpen={openFoot} />
                  </Reveal>
                </div>
                <Reveal i={2}>
                  <details className="v-fold">
                    <summary>
                      <span>
                        {t("alm.moreDay")}
                        <span className="v-fold__s">{t("alm.moreDay.s")}</span>
                      </span>
                    </summary>
                    <div className="v-fold__body">
                      <LimbRows rows={more} onOpen={openFoot} label={t("alm.moreDay")} plain />
                    </div>
                  </details>
                </Reveal>
                <SkyEvents
                  nowMs={tickMs}
                  place={{ lat: place.lat, lon: place.lon, name: city }}
                  zone={place.zone}
                  preset={preset}
                  days={40}
                  limit={3}
                />
              </>
            ) : tab === "chog" ? (
              <ChoghadiyaPanel day={periods.chog.day} night={periods.chog.night} clock={clock} dayMs={p.sunriseMs} nowMs={nowMs} />
            ) : tab === "hora" ? (
              <HoraPanel day={periods.hora.day} night={periods.hora.night} clock={clock} dayMs={p.sunriseMs} nowMs={nowMs} />
            ) : calPlace && shownYm ? (
              <MonthGrid
                place={calPlace}
                preset={preset}
                clock={clock}
                ym={shownYm}
                onMonth={setYm}
                today={todayYmd}
                selected={leafYmd}
                south={south}
                onPick={pick}
                onOpenLeaf={() => setTab("day")}
              />
            ) : null}
          </div>

          <details className="v-fold">
            <summary>
              <span>
                {t("alm.how")}
                <span className="v-fold__s">{t("alm.how.s")}</span>
              </span>
            </summary>
            <div className="v-fold__body">
              <dl className="alm-dl">
                <div>
                  <dt>{t("alm.place")}</dt>
                  <dd>
                    {place.name} · {place.lat.toFixed(4)}°, {place.lon.toFixed(4)}°
                  </dd>
                </div>
                <div>
                  <dt>{t("alm.zone")}</dt>
                  <dd>
                    {clock.zone} · {clock.offset(p.sunriseMs)} ({birthplace && active ? t("alm.zone.birth") : t("alm.zone.here")},{" "}
                    {t("alm.zone.not")})
                  </dd>
                </div>
                <div>
                  <dt>{t("c.sunrise")}</dt>
                  <dd>{sunriseLabel(words, preset.sunrise)}</dd>
                </div>
                <div>
                  <dt>{t("alm.f.ayanamsa")}</dt>
                  <dd>{AYANAMSA_LABEL[preset.ayanamsa]}</dd>
                </div>
                <div>
                  <dt>{t("alm.engine")}</dt>
                  <dd>
                    astronomy-engine {ASTRONOMY_ENGINE_VERSION} · {t("alm.engine.v")}
                  </dd>
                </div>
              </dl>
            </div>
          </details>
          <p className="v-foot">
            {t("alm.disclaimer")} {t("alm.onDevice")}
          </p>
        </>
      )}

      <Sheet
        open={foot !== null}
        onClose={() => setFoot(null)}
        label={foot ? t("alm.details.of", { title: foot.title }) : t("alm.details")}
      >
        {foot ? (
          <div className="alm-foot">
            <h2>
              {foot.title}
              {foot.dev ? (
                <span lang="hi" className="alm-dev">
                  {" "}
                  {foot.dev}
                </span>
              ) : null}
            </h2>
            {foot.explain && glossary(foot.explain) ? (
              <div className="v-note alm-foot__plain">
                <p>
                  <strong>{t("alm.simply")}</strong>
                  {lang === "en" ? glossary(foot.explain)?.short : <span lang="en">{glossary(foot.explain)?.short}</span>}
                </p>
                <button
                  type="button"
                  className="v-link"
                  onClick={() => {
                    const ex = foot.explain ?? null;
                    setFoot(null);
                    setExplain(ex);
                  }}
                >
                  {t("alm.tellMore")}
                </button>
              </div>
            ) : null}
            <dl className="alm-dl">
              {foot.lines.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd className={/\d{2}:\d{2}/.test(v) ? "alm-dl__num" : undefined}>{v}</dd>
                </div>
              ))}
            </dl>
            {foot.note ? <p className="v-small v-muted">{foot.note}</p> : null}
            <div className="v-actions">
              {foot.story ? (
                <Link to={foot.story} className="v-btn v-btn--ghost v-btn--sm" onClick={() => setFoot(null)}>
                  {t("alm.story", { name: foot.title.split(",")[0] ?? "" })}
                </Link>
              ) : null}
              <button type="button" className="v-btn v-btn--sm" onClick={() => setFoot(null)}>
                {t("c.close")}
              </button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </Page>
  );
}
