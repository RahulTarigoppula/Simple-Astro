// "What is changing in the sky for you": the slow changes of the year ahead (Saturn, Jupiter and the
// nodes changing sign, retrograde turns, eclipses, life chapters, Sade Sati), each explained for this
// person before it happens. The band shows the zodiac with the Moon sign at the top and the slow
// planets on their way; under it one calm timeline by month, the rule folded under each card.
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { useActiveProfile, useProfiles } from "../../app/hooks";
import { SegPill } from "../../components/ui/gesture/SegPill";
import { CountUp, Reveal } from "../../components/ui/Motion";
import { Page, Section } from "../../components/ui/Page";
import { ALERT_TONE_WORD, type AlertTone, daysUntil, headlineAlert, type PersonalAlert } from "../../engine/alerts";
import { fmt } from "../forecast/util";
import { inDays } from "./AlertsCard";
import { AlertsPicture } from "./AlertsPicture";
import { useAlerts } from "./useAlerts";
import "./alerts.css";

type Filter = "big" | "all";

/** The reading as a shape, so the word never rests on colour alone. */
function ToneMark({ tone }: { tone: AlertTone }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="9" r="7" />
      {tone === "supportive" ? <path d="M5.6 9.3l2.3 2.3 4.5-4.8" strokeLinejoin="round" /> : null}
      {tone === "patience" ? <path d="M9 5v4.4l2.6 1.6" strokeLinejoin="round" /> : null}
      {tone === "mixed" ? <path d="M9 2a7 7 0 0 1 0 14z" fill="currentColor" stroke="none" /> : null}
    </svg>
  );
}

function AlertCard({ a, nowMs, zone, i }: { a: PersonalAlert; nowMs: number; zone: string; i: number }) {
  const hid = `al-${a.id}`;
  return (
    <Reveal i={i}>
      <article className="v-card al-card" data-tone={a.tone} data-kind={a.kind} aria-labelledby={hid}>
        <p className="al-card__when">
          <span className="al-card__day">
            <b>{fmt(a.whenMs, zone, { day: "numeric" })}</b>
            {fmt(a.whenMs, zone, { weekday: "short" })}
          </span>
          <span className="al-card__rel">
            {fmt(a.whenMs, zone, { day: "numeric", month: "long" })}
            {a.endMs === undefined ? "" : ` to ${fmt(a.endMs, zone, { day: "numeric", month: "long" })}`} · {inDays(a.whenMs, nowMs)}
          </span>
        </p>
        <h4 id={hid} className="al-card__title">
          {a.title}
        </h4>
        {a.tone === "neutral" ? null : (
          <p className="al-word">
            <ToneMark tone={a.tone} />
            {ALERT_TONE_WORD[a.tone]}
          </p>
        )}
        <p className="al-card__you">{a.forYou}</p>
        <p className="al-term" lang="sa-Latn">
          {a.term}
        </p>
        <p className="al-card__long">
          <b>How long</b>
          {a.howLong}
        </p>
        <details className="al-fold">
          <summary>
            <span>
              Why<span className="vh"> tradition reads it this way: {a.title}</span>
            </span>
          </summary>
          <div className="al-fold__body">
            <p>{a.why}</p>
            <p>{a.basis}</p>
            <p className="al-src">
              Source: {a.citation.text}, {a.citation.ref}
            </p>
          </div>
        </details>
      </article>
    </Reveal>
  );
}

function Skeleton({ label }: { label: string }) {
  return (
    <div className="v-sk" role="status" aria-busy="true">
      <span className="v-sk__label">{label}</span>
      {[0, 1, 2].map((n) => (
        <div key={n} className="v-sk--card" aria-hidden="true">
          <i className="v-sk--line" style={{ "--w": "38%" } as React.CSSProperties} />
          <i className="v-sk--line" />
          <i className="v-sk--line" style={{ "--w": "72%" } as React.CSSProperties} />
        </div>
      ))}
    </div>
  );
}

export default function AlertsScreen() {
  const { id } = useParams();
  const profiles = useProfiles();
  const active = useActiveProfile();
  const profile = (id ? profiles?.find((p) => p.id === id) : active) ?? active;
  const { error, zone, nowMs, read } = useAlerts(profile);
  const [filter, setFilter] = useState<Filter>("big");

  const ahead = useMemo(() => (read ? read.alerts.filter((a) => a.whenMs >= nowMs) : []), [read, nowMs]);
  const big = useMemo(() => ahead.filter((a) => a.big), [ahead]);
  const top = useMemo(() => headlineAlert(ahead, nowMs), [ahead, nowMs]);
  const shown = filter === "big" && big.length > 0 ? big : ahead;
  const months = useMemo(() => {
    const out: Array<{ key: string; alerts: PersonalAlert[] }> = [];
    for (const a of shown) {
      const key = fmt(a.whenMs, zone, { month: "long", year: "numeric" });
      const last = out[out.length - 1];
      if (last && last.key === key) last.alerts.push(a);
      else out.push({ key, alerts: [a] });
    }
    return out;
  }, [shown, zone]);

  if (profiles === undefined) return <Page label="What is changing in the sky for you">{null}</Page>;

  const name = profile?.name ?? "";
  const failed = !!profile && (!!error || read === null);
  const days = top ? daysUntil(top.whenMs, nowMs) : 0;

  const hero = (
    <section className="al-hero" aria-labelledby="al-h">
      <div className="al-hero__text">
        <h1 id="al-h" className="al-hero__title">
          What is changing in the sky for you
        </h1>
        {!profile ? (
          <p className="al-hero__line">
            Saturn or Jupiter changing sign, Rahu and Ketu moving on, a planet turning back, an eclipse, a new chapter of life: the changes
            astrologers ring people about. With a birth chart, Vyomaphala explains each one for you before it happens.
          </p>
        ) : (
          <div className="al-answer" aria-live="polite">
            {read && top ? (
              <>
                <h2 className="al-hero__word">{top.title}</h2>
                <p className="al-hero__count">
                  {days === 0 ? (
                    <b>Today</b>
                  ) : (
                    <>
                      in{" "}
                      <b>
                        <CountUp value={days} />
                      </b>{" "}
                      {days === 1 ? "day" : "days"}
                    </>
                  )}
                  <span> · {fmt(top.whenMs, zone, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
                </p>
                <p className="al-hero__line">The biggest change in the year ahead for {name}.</p>
              </>
            ) : read ? (
              <p className="al-hero__line">Nothing slow changes for {name} in the year ahead.</p>
            ) : (
              <p className="al-hero__line">{failed ? "The year ahead could not be read just now." : "Reading the year ahead…"}</p>
            )}
          </div>
        )}
      </div>
      {profile ? (
        read ? (
          <AlertsPicture read={read} zone={zone} nowMs={nowMs} top={top?.graha} />
        ) : failed ? null : (
          <div className="v-sk--dial al-hero__wait" aria-hidden="true" />
        )
      ) : null}
    </section>
  );

  return (
    <Page label="What is changing in the sky for you" className="alerts" hero={hero} sky="night" back>
      {!profile ? (
        <Reveal i={0}>
          <section className="v-card v-empty" aria-labelledby="al-empty-h">
            <h2 id="al-empty-h" className="v-card__title">
              This needs a birth chart
            </h2>
            <p className="v-muted">
              Add a birth date, time and place. Each change in the sky is then counted from your own Moon sign and rising sign, with the
              rule shown.
            </p>
            <Link to="/leaf/new" className="v-btn">
              Add your birth details
            </Link>
            <p className="v-small v-muted">About a minute. Stays on this device.</p>
          </section>
        </Reveal>
      ) : (
        <>
          <Section
            title="The year ahead"
            id="al-list-h"
            note={
              read && !read.timeKnown
                ? `${name}'s birth time is not recorded, so everything is counted from the Moon sign only.`
                : "Each change, what tradition associates it with for you, and how long it lasts."
            }
          />
          {read ? (
            <>
              {big.length > 0 && big.length < ahead.length ? (
                <div className="v-seg v-seg--pill al-filter" role="group" aria-label="Which changes to show">
                  <button type="button" aria-pressed={filter === "big"} onClick={() => setFilter("big")}>
                    {filter === "big" ? <SegPill id="al-filter" /> : null}
                    Big changes only ({big.length})
                  </button>
                  <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
                    {filter === "all" ? <SegPill id="al-filter" /> : null}
                    All ({ahead.length})
                  </button>
                </div>
              ) : null}
              {months.length === 0 ? (
                <p className="v-muted al-none">Nothing slow changes in the next twelve months.</p>
              ) : (
                <div className="al-months">
                  {months.map((m, mi) => (
                    <section key={m.key} className="al-month" aria-label={m.key}>
                      <h3 className="al-month__h">{m.key}</h3>
                      {m.alerts.map((a, i) => (
                        <AlertCard key={a.id} a={a} nowMs={nowMs} zone={zone} i={Math.min(mi + i, 5)} />
                      ))}
                    </section>
                  ))}
                </div>
              )}
              {read.chapterNote ? <p className="al-note">{read.chapterNote}</p> : null}
            </>
          ) : failed ? (
            <div className="v-skel">The year ahead could not be read just now.</div>
          ) : (
            <Skeleton label="Reading the year ahead…" />
          )}
        </>
      )}
      <p className="v-foot">
        Tradition's reading of the sky, for reflection: choices and circumstances decide. Tradition lists observances for some of these;
        Vyomaphala does not prescribe any.
      </p>
    </Page>
  );
}
