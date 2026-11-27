// #/timeline and #/timeline/:id, the life timeline: a person's whole life as chapters (Viṃśottarī
// daśā) on one ribbon, the chapter under the finger read for this chart, their own life events placed
// on it and held against one stated rule, and the next changes ahead.
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { useActiveProfile, useLifeEvents, usePatri, useProfiles, useSettings } from "../../app/hooks";
import { GrahaGlyph } from "../../components/ui/GrahaGlyph";
import { Reveal } from "../../components/ui/Motion";
import { Page } from "../../components/ui/Page";
import { Screen } from "../../components/ui/Screen";
import { GRAHA_NAMES } from "../../data/tables/names";
import { CHAPTER_PLAIN, CHAPTER_SHORT } from "../../data/traits";
import {
  type Chapter,
  chapterThemes,
  LIFE_YEARS,
  lifeChapters,
  locate,
  nextChanges,
  PICTURE_YEARS,
  timeUnknownSlackYears,
  YEAR_MS,
} from "../../engine/timeline";
import { type Patri, PRESET_HASH, type Profile } from "../../engine/types";
import { useCompute } from "../../platform/compute";
import { EventsSection, placeEvents } from "./EventsSection";
import { chapterSpan, LifeRibbon } from "./LifeRibbon";
import { TimelineMark } from "./TimelineTeaser";
import { ageAt, bare, cap, houseWords, inWords, joinAnd, monthYear, planet, plural, yearOf } from "./words";
import "../cosmic/cosmic.css";
import "./timeline.css";

export { TimelineTeaser, timelineSummary } from "./TimelineTeaser";

const LABEL = "Life timeline";

function Empty() {
  return (
    <Page label={LABEL} title={LABEL} back>
      <section className="v-card v-empty" aria-labelledby="tml-empty-h">
        <span className="v-empty__art" aria-hidden="true">
          <TimelineMark size={30} />
        </span>
        <h2 id="tml-empty-h" className="v-card__title">
          Your whole life as chapters
        </h2>
        <p className="v-muted">
          Add your birth date, time and place once. Vyomaphala then lays out the chapters tradition counts from your birth, and you can
          place your own turning points on them to see for yourself whether the chart fits.
        </p>
        <Link to="/leaf/new" className="v-btn">
          Add your birth details
        </Link>
        <p className="v-small v-muted">Takes about a minute. Stays on this device.</p>
      </section>
    </Page>
  );
}

/** The band and two grey cards while the chart is being cast. */
function Waiting({ name }: { name: string }) {
  return (
    <Page
      label={LABEL}
      back
      className="tml"
      hero={
        <section className="tml-band" aria-labelledby="tml-h">
          <p className="tml-band__eyebrow">Life timeline · {name}</p>
          <h1 id="tml-h" className="tml-band__title">
            A life in chapters
          </h1>
          <div className="tml-band__wait" aria-hidden="true" />
        </section>
      }
    >
      <div className="v-sk" role="status" aria-busy="true">
        <span className="v-sk__label">Laying out the chapters…</span>
        <div className="v-sk--card" aria-hidden="true">
          <i className="v-sk--line" style={{ "--w": "45%" } as React.CSSProperties} />
          <i className="v-sk--line" />
          <i className="v-sk--line" style={{ "--w": "70%" } as React.CSSProperties} />
        </div>
        <div className="v-sk--card" aria-hidden="true">
          <i className="v-sk--line" style={{ "--w": "38%" } as React.CSSProperties} />
          <i className="v-sk--line" />
        </div>
      </div>
    </Page>
  );
}

/** The chapter under the finger: its years, what it is read through in this chart, and what is inside it. */
function ChapterCard({
  ch,
  patri,
  profile,
  timeKnown,
  nowMs,
  events,
}: {
  ch: Chapter;
  patri: Patri;
  profile: Profile;
  timeKnown: boolean;
  nowMs: number;
  events: number;
}) {
  const zone = profile.birth.zone;
  const birthMs = profile.birth.utcMs;
  const isNow = nowMs >= ch.startMs && nowMs < ch.endMs;
  const past = ch.endMs <= nowMs;
  const themes = chapterThemes(patri, ch.lord, timeKnown);
  const running = ch.subs.find((s) => nowMs >= s.startMs && nowMs < s.endMs);
  const cut = ch.nominalStartMs < ch.startMs;
  return (
    <section className="v-card tml-ch" aria-labelledby="tml-ch-h">
      <div className="tml-ch__head">
        <GrahaGlyph id={ch.lord} size={44} />
        <div>
          <h2 id="tml-ch-h" className="tml-h">
            The {bare(ch.lord)} chapter {isNow ? <span className="v-chip v-chip--gold">Now</span> : null}
          </h2>
          <p className="tml-ch__when">
            {cap(chapterSpan(ch, birthMs, zone))}
            <span className="tml-ch__skt"> · {GRAHA_NAMES[ch.lord]} mahādaśā</span>
          </p>
        </div>
      </div>
      <dl className="tml-dl">
        <div>
          <dt>By nature</dt>
          <dd>Tradition calls it {CHAPTER_PLAIN[ch.lord]}</dd>
        </div>
        <div>
          <dt>In this chart</dt>
          <dd>
            {themes.sits === null
              ? "Which parts of life it touches depends on the rising sign, and that needs the birth time."
              : themes.rules.length
                ? `${cap(planet(ch.lord))} rules ${joinAnd(themes.rules.map(houseWords))}, and sits in ${houseWords(themes.sits)}. Tradition reads the chapter through those parts of life.`
                : `${cap(planet(ch.lord))} sits in ${houseWords(themes.sits)}; Rahu and Ketu rule no house of their own. Tradition reads the chapter through that part of life.`}
          </dd>
        </div>
        {running ? (
          <div>
            <dt>Inside it now</dt>
            <dd>
              The {bare(running.lord)} sub-chapter, until {monthYear(running.endMs, zone)}, bringing {CHAPTER_SHORT[running.lord]} to the
              front.
            </dd>
          </div>
        ) : null}
      </dl>
      {cut || events ? (
        <p className="tml-ch__note">
          {cut ? `It was already running at birth; it began ${yearOf(ch.nominalStartMs, zone)} by the count. ` : ""}
          {events ? `${events} of your events fell in this chapter.` : ""}
        </p>
      ) : null}
      <details className="tml-subs">
        <summary>
          {past ? "Its" : "The"} {plural(ch.subs.length, "sub-chapter")}, with dates
        </summary>
        <ol aria-label={`Sub-chapters (antardaśā) of the ${bare(ch.lord)} chapter`}>
          {ch.subs.map((s) => {
            const on = nowMs >= s.startMs && nowMs < s.endMs;
            return (
              <li key={s.startMs} data-on={on ? "" : undefined}>
                <GrahaGlyph id={s.lord} size={28} />
                <span className="tml-subs__n">
                  {bare(s.lord)}
                  {on ? <span className="v-chip v-chip--gold">Now</span> : null}
                </span>
                <span className="tml-subs__w">
                  {monthYear(s.startMs, zone)} to {monthYear(s.endMs, zone)}
                </span>
              </li>
            );
          })}
        </ol>
      </details>
    </section>
  );
}

export default function TimelineScreen() {
  const { id } = useParams();
  const profiles = useProfiles();
  const active = useActiveProfile();
  const profile = (id ? profiles?.find((p) => p.id === id) : active) ?? active;
  const settings = useSettings();
  const { patri } = usePatri(profile, settings.preset);
  const events = useLifeEvents(profile?.id);
  // The timeline is a picture of the day it was opened on.
  const [nowMs] = useState(Date.now);
  const [picked, setPicked] = useState<{ who: string; i: number } | null>(null);

  const ready = patri && profile && patri.profileId === profile.id ? patri : null;
  const birthMs = profile?.birth.utcMs ?? 0;
  const zone = profile?.birth.zone ?? "UTC";
  const timeKnown = !profile?.timeUnknown;
  const all = useMemo(() => (ready ? lifeChapters(ready.dasha, birthMs) : []), [ready, birthMs]);
  // The picture runs to 90, or a little past today for those older than that.
  const years = Math.min(LIFE_YEARS, Math.max(PICTURE_YEARS, Math.ceil(((nowMs - birthMs) / YEAR_MS + 5) / 10) * 10));
  const endMs = birthMs + years * YEAR_MS;
  const shown = useMemo(() => all.filter((c) => c.startMs < endMs), [all, endMs]);
  const seasons = useCompute(
    "saturnSeasons",
    ready ? { patri: ready, fromMs: birthMs, toMs: endMs, preset: settings.preset } : null,
    ready && profile ? `${profile.id}|${profile.updatedAt}|${PRESET_HASH(settings.preset)}|${years}` : "",
  );
  const placed = useMemo(
    () => (ready && profile && events ? placeEvents(events, all, ready, profile.birth.offsetMin, timeKnown) : undefined),
    [ready, profile, events, all, timeKnown],
  );
  const pins = useMemo(
    () => (placed ?? []).flatMap((p) => (p.at && p.at.atMs < endMs ? [{ id: p.ev.id, atMs: p.at.atMs }] : [])),
    [placed, endMs],
  );

  if (profiles === undefined) return <Screen label={LABEL}>{null}</Screen>;
  if (!profile) return <Empty />;
  if (!ready || !shown.length) return <Waiting name={profile.name} />;

  const here = locate(shown, nowMs);
  const nowIdx = here?.chapter ?? -1;
  const sel = Math.min(shown.length - 1, picked && picked.who === profile.id ? picked.i : Math.max(0, nowIdx));
  const ch = shown[sel] as Chapter;
  const cur = nowIdx >= 0 ? shown[nowIdx] : undefined;
  const age = ageAt(nowMs, birthMs);
  const ahead = nextChanges(all, nowMs, 3);
  const slack = Math.max(1, Math.round(timeUnknownSlackYears(ready)));
  const inChapter = (placed ?? []).filter((p) => p.at?.chapter === sel).length;

  const hero = (
    <section className="tml-band" aria-labelledby="tml-h">
      <p className="tml-band__eyebrow">Life timeline · {profile.name}</p>
      <h1 id="tml-h" className="tml-band__title">
        {cur ? (
          <>
            Age {age}, {timeKnown ? "in" : "likely in"} the <span className="tml-band__lord">{bare(cur.lord)}</span> chapter
          </>
        ) : (
          "A life in chapters"
        )}
      </h1>
      <p className="tml-band__line">
        Tradition divides a life into chapters, each led by a planet.
        {cur
          ? timeKnown
            ? ` This one runs from ${yearOf(cur.startMs, zone)} to ${yearOf(cur.endMs, zone)}.`
            : ` Counted for noon, as the birth time is not known, this one runs from about ${yearOf(cur.startMs, zone)} to ${yearOf(cur.endMs, zone)}.`
          : ""}
      </p>
      <LifeRibbon
        chapters={shown}
        birthMs={birthMs}
        endMs={endMs}
        nowMs={nowMs}
        zone={zone}
        sel={sel}
        onSel={(i) => setPicked({ who: profile.id, i })}
        seasons={seasons}
        pins={pins}
      />
    </section>
  );

  return (
    <Page label={`${profile.name}'s life timeline`} back wide className="tml" hero={hero} sky="dusk">
      {timeKnown ? null : (
        <p className="v-note tml-unknown" role="note">
          The birth time is not known, so the chart is cast for noon. The chapters are counted from the Moon, which moves through the day:
          every date here may fall up to about {plural(slack, "year")} earlier or later, and events are judged by the planets' natural
          meanings only.
        </p>
      )}
      <div className="tml-cols">
        <Reveal i={0}>
          <ChapterCard ch={ch} patri={ready} profile={profile} timeKnown={timeKnown} nowMs={nowMs} events={inChapter} />
        </Reveal>
        <Reveal i={1}>
          <EventsSection profile={profile} patri={ready} chapters={all} placed={placed} timeKnown={timeKnown} nowMs={nowMs} />
        </Reveal>
      </div>

      {ahead.length ? (
        <Reveal i={2}>
          <section className="v-card tml-ahead" aria-labelledby="tml-ahead-h">
            <h2 id="tml-ahead-h" className="tml-h">
              Looking ahead
            </h2>
            <ol className="tml-aheadlist">
              {ahead.map((c) => (
                <li key={c.atMs}>
                  <GrahaGlyph id={c.ad} size={36} />
                  <span>
                    <b>{c.level === "chapter" ? `The ${bare(c.md)} chapter begins` : `${bare(c.ad)} sub-chapter begins`}</b>
                    <span className="tml-aheadlist__s">
                      {monthYear(c.atMs, zone)}, {inWords(c.atMs, nowMs)}. Tradition associates it with{" "}
                      {CHAPTER_SHORT[c.level === "chapter" ? c.md : c.ad]}
                      {c.level === "sub" ? `, inside the ${bare(c.md)} chapter` : ""}.
                    </span>
                  </span>
                </li>
              ))}
            </ol>
            <p className="v-small v-muted">The dates follow the count; what a period brings rests on choices and circumstances.</p>
          </section>
        </Reveal>
      ) : null}

      <details className="v-fold">
        <summary>
          <span>
            How the chapters are worked out
            <span className="v-fold__s">The 120-year count from the Moon's birth star</span>
          </span>
        </summary>
        <div className="v-fold__body tml-about">
          <p>
            Tradition shares 120 years between the nine planets, in a fixed order: Ketu 7, Venus 20, the Sun 6, the Moon 10, Mars 7, Rahu
            18, Jupiter 16, Saturn 19, Mercury 17. Which chapter a life opens in, and how much of it is left at birth, comes from how far
            the Moon had moved through its birth star. Each chapter is then shared out again in the same proportions, giving its nine
            sub-chapters. Sanskrit: Viṃśottarī daśā, with mahādaśā and antardaśā (BPHS ch. 46).
          </p>
          <p>
            The hatched stretches under the ribbon are Saturn's long seasons (Sāḍe Sātī): the years Saturn crosses the sign before the birth
            Moon, the Moon's own sign and the one after. It is a later tradition, shown here only so the two calendars can be seen side by
            side.
          </p>
          <p>
            Other schools count the chapters in other ways, and some use a year of 360 days. Tradition lists observances for difficult
            periods; Vyomaphala does not prescribe any.
          </p>
        </div>
      </details>
      <p className="v-foot">Worked out on this device, for reflection. Your events stay on this device.</p>
    </Page>
  );
}
