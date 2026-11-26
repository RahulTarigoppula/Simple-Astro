// Today: the first screen answers "how is my day?" for the chosen person, then offers the doors to
// everything else. With nobody added yet it is a short welcome with one thing to do.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useActiveProfile, useHere, usePatri, useProfiles, useSettings } from "../../app/hooks";
import { useNowMs } from "../../app/useNow";
import { InfoDot } from "../../components/ui/Explain";
import { CountUp, Reveal } from "../../components/ui/Motion";
import { ChevronRight, Page, Row, Section } from "../../components/ui/Page";
import { ReadAloud } from "../../components/ui/ReadAloud";
import { SkyScene, skyPhase } from "../../components/ui/SkyScene";
import { GRAHA_LORE } from "../../data/lore";
import { nakBoth } from "../../data/regional";
import { type Forecast, forecast, periodBounds } from "../../engine/forecast";
import { horas } from "../../engine/muhurta";
import { computePanchang } from "../../engine/panchang";
import { type AreaReading, type DayGuide, dayGuide, personalReading } from "../../engine/personal";
import type { Panchang, Patri, Profile, Settings } from "../../engine/types";
import { clock, fmtDate, hmIn, type Lang, LanguageRow, relDays, span, speakable, useT } from "../../i18n";
import { dayColour, guideItem, headlineL } from "../../i18n/engine/day";
import { festivalNameByEnglish } from "../../i18n/engine/festivals";
import { horaL, nakL } from "../../i18n/names";
import { useCompute } from "../../platform/compute";
import { AlertsCard } from "../alerts/AlertsCard";
import {
  IconAsk,
  IconChart,
  IconFestival,
  IconForecast,
  IconJournal,
  IconMilan,
  IconMore,
  IconPalm,
  IconPick,
  IconSky,
  IconStory,
  IconToday,
} from "../chowki/icons";
import { SkyEvents } from "../cosmic/SkyEvents";
import { FamilyTeaser } from "../family/FamilyTeaser";
import { HereLine, townOf } from "../here/HereSheet";
import { JournalPrompt } from "../journal/JournalPrompt";
import { ShareButton } from "../share/ShareCard";
import { TimelineTeaser } from "../timeline/TimelineTeaser";
import { AskToday } from "./AskToday";
import { DayTimeline } from "./DayTimeline";
import { MoonDisc } from "./MoonDisc";
import "./home.css";

const areaTone = (s: number) => (s >= 0.35 ? "bright" : s >= 0 ? "steady" : s >= -0.35 ? "mixed" : "testing");
const pct = (score: number) => Math.round(((score + 1) / 2) * 100);

const fmt = (ms: number, zone: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...o, timeZone: zone }).format(ms);
const t12 = (ms: number, zone: string) => fmt(ms, zone, { hour: "numeric", minute: "2-digit", hour12: true });
const hourIn = (ms: number, zone: string) => Number(fmt(ms, zone, { hour: "2-digit", hour12: false })) % 24;
const english = (id: string) => GRAHA_LORE.find((g) => g.id === id)?.english ?? "";

const greetKey = (h: number) =>
  h < 5 ? "home.greet.night" : h < 12 ? "home.greet.morning" : h < 17 ? "home.greet.afternoon" : "home.greet.evening";
/** The clock time printed on the picture itself: no room for "in the morning", and sunrise needs none. */
const dialTime = (lang: Lang, ms: number, zone: string) => {
  if (lang === "en") return t12(ms, zone);
  const [h, mi] = hmIn(ms, zone);
  return `${h % 12 || 12}:${String(mi).padStart(2, "0")}`;
};

function Made() {
  return (
    <Link to="/about" className="v-card home-made">
      <span className="home-made__n">252 hours</span>
      <span className="home-made__t">of work and dedication by Rahul (RT). Every chart is worked out from real astronomy and checked.</span>
      <span className="v-link">
        How Vyomaphala was made <ChevronRight size={16} />
      </span>
    </Link>
  );
}

function Trust() {
  const { t: tr, rich } = useT();
  return (
    <>
      <Section title={tr("home.trust.h")} />
      <div className="v-card">
        <ul className="v-ticks">
          <li>{tr("home.trust.1")}</li>
          <li>{tr("home.trust.2")}</li>
          <li>
            {rich("home.trust.3", {
              settings: (
                <Link to="/drawer" className="home-inline">
                  {tr("nav.settings")}
                </Link>
              ),
            })}
          </li>
        </ul>
      </div>
      <Made />
    </>
  );
}

// With nobody saved the sky is drawn for the middle of India: the picture is real, the place is a stand-in.
const INDIA = { lat: 20.6, lon: 78.9 };

function Welcome({ now }: { now: number }) {
  const settings = useSettings();
  const { t: tr } = useT();
  // Nobody is saved: nothing of a person's day stays behind.
  useEffect(forgetDay, []);
  const hourKey = Math.floor(now / 3_600_000);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the picture is re-read once an hour
  const p = useMemo(() => {
    try {
      return computePanchang(now, INDIA, settings.preset);
    } catch {
      return null;
    }
  }, [hourKey, settings.preset]);
  const hero = (
    <section className="sky-hero sky-hero--welcome" aria-labelledby="home-h">
      <LanguageRow />
      {p ? (
        <div className="sky-hero__dial" aria-hidden="true">
          <SkyScene nowMs={now} sunriseMs={p.sunriseMs} sunsetMs={p.sunsetMs} elongation={p.elongation} label={tr("home.w.skyNow")} />
          <div className="sky-hero__center">
            <p className="sky-hero__word sky-hero__word--name" lang="hi">
              व्योमफल
            </p>
            <p className="sky-hero__score">{tr("home.w.fruit")}</p>
          </div>
        </div>
      ) : null}
      <h1 id="home-h" className="sky-hero__title">
        {tr("home.w.title")}
      </h1>
      <p className="sky-hero__line">{tr("home.w.line")}</p>
      <div className="v-actions">
        <Link to="/leaf/new" className="v-btn">
          {tr("home.w.add")}
        </Link>
        <Link to="/leaf/new?example=1" className="v-btn v-btn--ghost">
          {tr("home.w.example")}
        </Link>
      </div>
      <p className="sky-hero__small">
        {tr("home.w.small")}{" "}
        <Link to="/guide" className="sky-hero__how">
          {tr("home.w.how")}
        </Link>
      </p>
    </section>
  );
  return (
    <Page label={tr("home.label")} hero={hero} sky={p ? skyPhase(now, p.sunriseMs, p.sunsetMs) : "night"}>
      <Section title={tr("home.w.get")} />
      <ul className="v-list">
        <li>
          <Row icon={<IconToday />} tone="gold" title={tr("home.w.day.t")} sub={tr("home.w.day.s")} />
        </li>
        <li>
          <Row icon={<IconChart />} title={tr("home.w.life.t")} sub={tr("home.w.life.s")} />
        </li>
        <li>
          <Row icon={<IconForecast />} tone="cyan" title={tr("home.w.forecast.t")} sub={tr("home.w.forecast.s")} />
        </li>
        <li>
          <Row icon={<IconMilan />} tone="rose" title={tr("home.w.match.t")} sub={tr("home.w.match.s")} />
        </li>
        <li>
          <Row icon={<IconPalm />} tone="green" title={tr("home.w.palm.t")} sub={tr("home.w.palm.s")} />
        </li>
      </ul>

      <Section title={tr("home.w.look")} />
      <ul className="v-list">
        <li>
          <Row to="/today" icon={<IconToday />} tone="gold" title={tr("home.w.almanac.t")} sub={tr("home.w.almanac.s")} />
        </li>
        <li>
          <Row to="/explore" icon={<IconSky />} tone="cyan" title={tr("home.w.explore.t")} sub={tr("home.w.explore.s")} />
        </li>
        <li>
          <Row to="/story" icon={<IconStory />} title={tr("home.w.story.t")} sub={tr("home.w.story.s")} />
        </li>
      </ul>
      <Trust />
    </Page>
  );
}

interface DayView {
  hero: React.ReactNode;
  sky: string;
  body: React.ReactNode;
}

/** What Today shows of a day, as plain data: worked out once, then kept so the next opening is instant. */
interface DayData {
  f: Forecast;
  areas: AreaReading[];
  g: DayGuide;
  sun: { sunriseMs: number; sunsetMs: number; nextSunriseMs: number; weekday: Panchang["vara"]["index"]; elongation: number };
}
const DAY_CACHE = "vyom-day-cache";
function readDay(key: string): DayData | null {
  if (!key) return null;
  try {
    const o = JSON.parse(localStorage.getItem(DAY_CACHE) ?? "null") as { key?: string; data?: DayData } | null;
    return o?.key === key && o.data ? o.data : null;
  } catch {
    return null;
  }
}
function keepDay(key: string, data: DayData): void {
  try {
    localStorage.setItem(DAY_CACHE, JSON.stringify({ key, data }));
  } catch {
    // storage may be full or unavailable: the day is simply worked out again next time
  }
}
/** Forget the kept day (nobody is saved any more). */
function forgetDay(): void {
  try {
    localStorage.removeItem(DAY_CACHE);
  } catch {
    // nothing to forget
  }
}

/** The day for one person: the sky hero and the blocks under it. Null until the day is known. */
function useDayView(profile: Profile | null, patri: Patri | null, settings: Settings, now: number): DayView | null {
  // Where the reader is now (the birthplace until they say otherwise): never the chart's own place.
  const { lat, lon, zone, name: placeName } = useHere(profile);
  const { t: tr, lang } = useT();
  const [dayStart] = periodBounds("day", now, zone);

  // Same person, same details, same day, same place, same method, same build: the same answer.
  const key = profile
    ? [__APP_VERSION__, profile.id, profile.updatedAt, dayStart, lat, lon, zone, JSON.stringify(settings.preset)].join("|")
    : "";
  const kept = useMemo(() => readDay(key), [key]);
  const fresh = useMemo((): DayData | null => {
    if (kept || !patri) return null;
    try {
      const f = forecast(patri, "day", dayStart + 43_200_000, zone, settings.preset, { lat, lon });
      const r = personalReading(patri, f.startMs + 43_200_000, settings.preset);
      const g = dayGuide(patri, f.startMs + 43_200_000, { lat, lon }, settings.preset, r.areas);
      // The almanac of today's civil day (read at local noon), so its sunrise and sunset match the hours
      // even between midnight and sunrise.
      const p = computePanchang(dayStart + 43_200_000, { lat, lon }, settings.preset);
      return {
        f,
        areas: r.areas,
        g,
        sun: {
          sunriseMs: p.sunriseMs,
          sunsetMs: p.sunsetMs,
          nextSunriseMs: p.nextSunriseMs,
          weekday: p.vara.index,
          elongation: p.elongation,
        },
      };
    } catch {
      return null;
    }
  }, [kept, patri, dayStart, zone, settings.preset, lat, lon]);
  useEffect(() => {
    if (fresh && key) keepDay(key, fresh);
  }, [fresh, key]);
  const day = kept ?? fresh;
  // The next good day to begin something and the next festival: weeks of almanac, so both are read in
  // the background and arrive after the day itself is on screen.
  const pick = useCompute("pickTeaser", patri ? { patri, nowMs: now, here: { lat, lon, zone }, preset: settings.preset } : null, key);
  const nextFest = useCompute("nextFestival", profile ? { nowMs: now, place: { lat, lon }, zone, preset: settings.preset } : null, key);
  // The Moon's lunar day and star: read after the day is on screen, then once an hour.
  const hourKey = Math.floor(now / 3_600_000);
  const [moon, setMoon] = useState<Panchang | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-read once an hour, not every minute
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        setMoon(computePanchang(now, { lat, lon }, settings.preset));
      } catch {
        setMoon(null);
      }
    }, 0);
    return () => clearTimeout(id);
  }, [hourKey, lat, lon, settings.preset]);

  if (!profile || (!patri && !day)) return null;

  const dateL = fmtDate(lang, now, zone, { weekday: "long", day: "numeric", month: "long" });
  const helloL = tr("home.hello", { greeting: tr(greetKey(hourIn(now, zone))), name: profile.name });

  if (!day) {
    return {
      hero: (
        <section className="sky-hero">
          <p className="sky-hero__date">{dateL}</p>
          <h1 className="sky-hero__hello">{helloL}</h1>
        </section>
      ),
      sky: "night",
      body: <div className="v-skel">{tr("home.noDay")}</div>,
    };
  }
  const { f, areas, g, sun: p } = day;
  const sorted = [...areas].sort((a, b) => b.score - a.score);
  const inAvoid = now >= g.avoid[0] && now < g.avoid[1];
  const inBest = g.bestHours.find((h) => now >= h.startMs && now < h.endMs);
  const nextBest = g.bestHours.find((h) => h.startMs > now);
  const dayHours = horas(p.sunriseMs, p.sunsetMs, p.nextSunriseMs, p.weekday).day;
  const wordL = tr(`tone.${f.tone}`);
  const nowLineL = inAvoid
    ? tr("home.now.avoid", { time: clock(lang, g.avoid[1], zone) })
    : inBest
      ? tr("home.now.good", { planet: horaL(lang, inBest.lord, english(inBest.lord)), time: clock(lang, inBest.endMs, zone) })
      : nextBest
        ? tr("home.now.next", { time: clock(lang, nextBest.startMs, zone) })
        : tr("home.now.over");
  const headline = headlineL(lang, f);
  const starName = moon ? nakL(lang, moon.nakshatra.index, nakBoth(moon.nakshatra.index, profile.tradition)) : "";
  const pickSub = !pick
    ? tr("home.t.pick.s")
    : lang === "en"
      ? pick.sub
      : tr(pick.day.tone === "bright" ? "home.t.pick.next" : "home.t.pick.kind", {
          phrase: tr("act.pick.new"),
          date: fmtDate(lang, pick.day.noonMs, zone, { weekday: "long", day: "numeric", month: "long" }),
          word: tr(`tone.${pick.day.tone}`),
        });

  const hero = (
    <section className="sky-hero" data-tone={f.tone} aria-labelledby="home-day-h">
      <p className="sky-hero__date">{dateL}</p>
      <h1 className="sky-hero__hello">{helloL}</h1>
      <div className="sky-hero__dial">
        <SkyScene
          nowMs={now}
          sunriseMs={p.sunriseMs}
          sunsetMs={p.sunsetMs}
          elongation={moon?.elongation ?? p.elongation}
          good={g.bestHours}
          avoid={g.avoid}
          riseLabel={dialTime(lang, p.sunriseMs, zone)}
          setLabel={dialTime(lang, p.sunsetMs, zone)}
          label={tr("home.dial", { word: wordL, n: pct(f.score) })}
        />
        <div className="sky-hero__center">
          <p className="sky-hero__eyebrow">{tr("home.yourDay")}</p>
          <h2 id="home-day-h" className="sky-hero__word">
            {wordL}
          </h2>
          <p className="sky-hero__score">
            <b>
              <CountUp value={pct(f.score)} />
            </b>{" "}
            {tr("home.of100")} · {tr(`home.hint.${f.tone}`)}
          </p>
        </div>
      </div>
      <p className="sky-hero__line" lang={headline === null && lang !== "en" ? "en" : undefined}>
        {headline ?? f.headline}
      </p>
      <p className="sky-hero__now" data-state={inAvoid ? "avoid" : inBest ? "good" : "idle"}>
        <i aria-hidden="true" />
        {nowLineL}
      </p>
      <div className="v-actions">
        <Link to={`/forecast/${profile.id}`} className="v-btn" aria-label={tr("home.full.aria")}>
          {tr("home.full")}
        </Link>
        <Link to={`/forecast/${profile.id}?p=week`} className="v-btn v-btn--ghost">
          {tr("home.week")}
        </Link>
        <ShareButton
          kind="day"
          iconOnly
          label={tr("home.share")}
          name={profile.name}
          zone={zone}
          nowMs={now}
          forecast={f}
          guide={g}
          sunriseMs={p.sunriseMs}
          sunsetMs={p.sunsetMs}
          elongation={moon?.elongation ?? p.elongation}
        />
        <ReadAloud
          label={tr("home.read")}
          resetKey={`${profile.id}|${lang}`}
          text={() =>
            speakable(lang, [
              `${helloL}. ${dateL}.`,
              tr("home.speak.day", { word: wordL, n: pct(f.score), hint: tr(`home.hint.${f.tone}`) }),
              headline ?? f.headline,
              tr("home.speak.goodFor", { items: g.goodFor.map((x) => guideItem(lang, x)).join("; ") }),
              tr("home.speak.easyOn", { items: g.easyOn.map((x) => guideItem(lang, x)).join("; ") }),
              nowLineL,
              g.bestHours.length
                ? tr("home.speak.best", { spans: g.bestHours.map((h) => span(lang, h.startMs, h.endMs, zone)).join("; ") })
                : "",
              tr("home.speak.pause", { span: span(lang, g.avoid[0], g.avoid[1], zone) }),
            ])
          }
        />
      </div>
    </section>
  );

  const body = (
    <>
      <div className="v-cols">
        <div className="v-stack">
          <Reveal i={0}>
            <div className="v-card home-do">
              <div>
                <h2 className="home-do__h home-do__h--good">{tr("home.goodFor")}</h2>
                <ul>
                  {g.goodFor.map((t) => (
                    <li key={t}>{guideItem(lang, t)}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="home-do__h home-do__h--easy">{tr("home.easyOn")}</h2>
                <ul>
                  {g.easyOn.map((t) => (
                    <li key={t}>{guideItem(lang, t)}</li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>

          <Reveal i={1}>
            <section className="v-card home-hours" aria-labelledby="home-hours-h">
              <h2 id="home-hours-h" className="home-hours__h">
                {tr("home.times")}
              </h2>
              <DayTimeline hours={dayHours} good={g.bestHours} avoid={g.avoid} nowMs={now} zone={zone} />
              <details className="home-alltimes">
                <summary>{tr("home.allTimes")}</summary>
                <dl className="home-hours__list">
                  <div>
                    <dt>
                      <i className="home-dot home-dot--good" aria-hidden="true" />
                      {tr("home.best")} <InfoDot id="hora" />
                    </dt>
                    <dd>
                      {g.bestHours.length ? (
                        g.bestHours.map((h) => <span key={h.startMs}>{span(lang, h.startMs, h.endMs, zone)}</span>)
                      ) : (
                        <span className="v-muted">{tr("home.noBest")}</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>
                      <i className="home-dot home-dot--care" aria-hidden="true" />
                      {tr("home.pause")} <InfoDot id="rahu-kala" label={tr("alm.k.rahu")} />
                    </dt>
                    <dd>
                      <span>{span(lang, g.avoid[0], g.avoid[1], zone)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>{tr("home.daylight")}</dt>
                    <dd>
                      <span>{tr("home.sunrise", { time: clock(lang, p.sunriseMs, zone) })}</span>
                      <span>{tr("home.sunset", { time: clock(lang, p.sunsetMs, zone) })}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>{tr("home.colour")}</dt>
                    <dd>
                      <span className="home-hours__cap">{dayColour(lang, g.lord, g.colour)}</span>
                    </dd>
                  </div>
                </dl>
              </details>
              <HereLine profile={profile} />
            </section>
          </Reveal>
          {patri ? (
            <Reveal i={2}>
              <AskToday
                patri={patri}
                profileId={profile.id}
                dayStartMs={dayStart}
                place={{ lat, lon }}
                zone={zone}
                preset={settings.preset}
              />
            </Reveal>
          ) : null}
        </div>

        <div className="v-stack">
          <Reveal i={3}>
            <Section
              title={tr("home.life")}
              note={tr("home.life.note")}
              action={
                <Link to={`/forecast/${profile.id}`} className="v-link">
                  {tr("home.why")} <ChevronRight size={16} />
                </Link>
              }
            />
            <ul className="home-areas home-areas--line">
              {sorted.map((a: AreaReading) => {
                const t = areaTone(a.score);
                return (
                  <li key={a.id} data-tone={t}>
                    <span className="home-areas__l">{tr(`area.${a.id}`)}</span>
                    <span className="home-areas__w">{tr(`tone.${t}`)}</span>
                    <span
                      className="v-meter"
                      role="img"
                      aria-label={tr("home.area.aria", { area: tr(`area.${a.id}`), word: tr(`tone.${t}`) })}
                    >
                      <span style={{ width: `${Math.max(6, pct(a.score))}%` }} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </Reveal>
          <JournalPrompt profile={profile} zone={zone} nowMs={now} tone={f.tone} score={f.score} />
        </div>
      </div>

      <Reveal i={4}>
        <Section title={tr("home.more", { name: profile.name })} />
        <ul className="home-tiles">
          <li className="home-tiles__wide home-tiles__ask">
            <Row to={`/ask/${profile.id}`} icon={<IconAsk />} tone="gold" title={tr("home.t.ask.t")} sub={tr("home.t.ask.s")} />
          </li>
          {moon ? (
            <li className="home-tiles__wide">
              <Link to="/today" className="v-row" aria-label={tr("home.t.almanac.aria")}>
                <span className="home-moon" aria-hidden="true">
                  <MoonDisc elongation={moon.elongation} size={42} />
                </span>
                <span className="v-row__body">
                  <span className="v-row__t">{tr("home.t.almanac.t")}</span>
                  <span className="v-row__s">
                    {tr("home.t.moon", {
                      phase: tr(moon.tithi.paksha === "shukla" ? "home.t.moon.growing" : "home.t.moon.fading"),
                      n: Math.round(moon.moonIllumination * 100),
                      star: starName,
                    })}
                  </span>
                </span>
                <ChevronRight />
              </Link>
            </li>
          ) : null}
          <li>
            <Row to={pick?.to ?? `/pick/${profile.id}`} icon={<IconPick />} title={tr("home.t.pick.t")} sub={pickSub} />
          </li>
          <li>
            <FamilyTeaser />
          </li>
          <li>
            <TimelineTeaser profile={profile} />
          </li>
          <li>
            <Row
              to="/festivals"
              icon={<IconFestival />}
              title={tr("home.t.fest.t")}
              sub={
                nextFest
                  ? tr("home.t.fest.next", { name: festivalNameByEnglish(lang, nextFest.name), when: relDays(lang, nextFest.inDays) })
                  : tr("home.t.fest.s")
              }
            />
          </li>
          <li>
            <Row to={`/journal/${profile.id}`} icon={<IconJournal />} title={tr("home.t.days.t")} sub={tr("home.t.days.s")} />
          </li>
          <li>
            <Row to="/tools" icon={<IconMore />} title={tr("home.t.tools.t")} sub={tr("home.t.tools.s")} />
          </li>
        </ul>
      </Reveal>

      <AlertsCard profile={profile} />
      <SkyEvents nowMs={now} place={{ lat, lon, name: townOf(placeName) }} zone={zone} preset={settings.preset} limit={2} />
    </>
  );
  return { hero, sky: skyPhase(now, p.sunriseMs, p.sunsetMs), body };
}

export default function HomeScreen() {
  const profiles = useProfiles();
  const active = useActiveProfile();
  const settings = useSettings();
  const now = useNowMs(60_000);
  const { patri, error } = usePatri(active, settings.preset);
  const { zone } = useHere(active);
  const { t: tr, lang } = useT();

  const ready = !!active && !!patri && patri.profileId === active.id;
  const view = useDayView(active ?? null, ready ? patri : null, settings, now);

  if (profiles === undefined) return <Page label={tr("home.label")}>{null}</Page>;
  if (!active) return <Welcome now={now} />;

  // The same frame while the chart is being read, so nothing jumps when it arrives.
  const waiting = (
    <section className="sky-hero">
      <p className="sky-hero__date">{fmtDate(lang, now, zone, { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1 className="sky-hero__hello">{tr("home.hello", { greeting: tr(greetKey(hourIn(now, zone))), name: active.name })}</h1>
    </section>
  );
  return (
    <Page wide label={tr("home.label")} hero={view?.hero ?? waiting} sky={view?.sky ?? "night"}>
      {view ? (
        view.body
      ) : error ? (
        <div className="v-card v-empty">
          <p>{tr("home.err", { name: active.name, message: error.message })}</p>
          <Link to={`/leaf/${active.id}/edit`} className="v-btn v-btn--sm">
            {tr("home.err.check")}
          </Link>
        </div>
      ) : (
        <div className="v-sk" role="status" aria-busy="true">
          <span className="v-sk__label">{tr("c.reading")}</span>
          {[0, 1, 2].map((k) => (
            <div key={k} className="v-sk--card" aria-hidden="true">
              <i className="v-sk--line" style={{ "--w": "42%" } as React.CSSProperties} />
              <i className="v-sk--line" />
              <i className="v-sk--line" style={{ "--w": "78%" } as React.CSSProperties} />
            </div>
          ))}
        </div>
      )}
      <Made />
      <p className="v-foot">{tr("c.foot")}</p>
    </Page>
  );
}
