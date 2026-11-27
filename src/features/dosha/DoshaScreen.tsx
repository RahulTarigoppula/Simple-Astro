// Dosha check: the four things people are most often frightened with (Manglik, Kāla Sarpa, Sāḍe Sātī,
// Pitṛ doṣa) on one calm screen. The band shows the birth sky with the Rāhu-Ketu line and Mars marked;
// under it one card for each, with the verdict in a word, how sure tradition itself is, and the reasons,
// the exceptions and the dates folded away. Nothing is prescribed and nothing is sold.
import { Link, useParams } from "react-router";
import { useActiveProfile, useProfiles } from "../../app/hooks";
import { Reveal } from "../../components/ui/Motion";
import { Page, Row, Section } from "../../components/ui/Page";
import {
  CONFIDENCE_LABEL,
  type DoshaApplies,
  type DoshaFinding,
  type DoshaReason,
  doshaHeadline,
  doshaSubline,
  monthYear,
  type SadeSatiDetail,
  type SadeSatiSpan,
} from "../../engine/dosha";
import { DoshaPicture } from "./DoshaPicture";
import { useDosha } from "./useDosha";
import "./dosha.css";

const PART_WORD = { rising: "First part", peak: "Middle part", setting: "Last part" } as const;
const pctOf = (ms: number, a: number, b: number) => Math.min(100, Math.max(0, ((ms - a) / (b - a)) * 100));
const yearOf = (ms: number, zone: string) => monthYear(ms, zone).slice(-4);
const yearsOf = (s: SadeSatiSpan, zone: string) => `${yearOf(s.startMs, zone)} to ${yearOf(s.endMs, zone)}`;

/** The verdict as a shape, so the word never rests on colour alone. */
function Mark({ applies }: { applies: DoshaApplies }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="9" r="7" />
      {applies === "no" ? <path d="M5.6 9.3l2.3 2.3 4.5-4.8" strokeLinejoin="round" /> : null}
      {applies === "mild" ? <path d="M9 2a7 7 0 0 1 0 14z" fill="currentColor" stroke="none" /> : null}
      {applies === "yes" ? <circle cx="9" cy="9" r="3.6" fill="currentColor" stroke="none" /> : null}
      {applies === "cancelled" ? <path d="M4.4 13.6l9.2-9.2" /> : null}
    </svg>
  );
}

function Reasons({ list }: { list: DoshaReason[] }) {
  return (
    <ul className="ds-why">
      {list.map((r) => (
        <li key={r.text}>
          {r.text}
          <span className="ds-term" lang="sa-Latn">
            {r.term}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Saturn's long seasons across ninety years of a life, with today marked. */
function Ribbon({ d, nowMs, zone }: { d: SadeSatiDetail; nowMs: number; zone: string }) {
  const { birthMs: a, lifeEndMs: b } = d;
  const label = d.spans.length
    ? `Saturn's long seasons across ninety years from birth: ${d.spans.map((s) => `${yearsOf(s, zone)}${s === d.current ? " (now)" : ""}`).join("; ")}.`
    : "No long season of Saturn falls inside the ninety years shown.";
  const nowAt = nowMs >= a && nowMs <= b ? pctOf(nowMs, a, b) : null;
  return (
    <div className="ds-rib" role="img" aria-label={label}>
      <div className="ds-rib__track" aria-hidden="true">
        {d.spans.flatMap((s) =>
          s.parts.map((p) => {
            const l = pctOf(p.startMs, a, b);
            return (
              <i
                key={p.startMs}
                className="ds-rib__part"
                data-p={p.phase}
                style={{ left: `${l}%`, width: `${Math.max(0.6, pctOf(p.endMs, a, b) - l)}%` }}
              />
            );
          }),
        )}
        {nowAt === null ? null : (
          <span className="ds-rib__now" style={{ left: `${nowAt}%` }} data-edge={nowAt < 8 ? "start" : nowAt > 92 ? "end" : undefined}>
            <b>now</b>
          </span>
        )}
      </div>
      <div className="ds-rib__axis" aria-hidden="true">
        {d.spans.map((s) => {
          const mid = pctOf((Math.max(s.startMs, a) + Math.min(s.endMs, b)) / 2, a, b);
          return (
            <span key={s.startMs} style={{ left: `${mid}%` }} data-edge={mid < 10 ? "start" : mid > 90 ? "end" : undefined}>
              {yearOf(s.startMs, zone)}–{yearOf(s.endMs, zone).slice(2)}
            </span>
          );
        })}
      </div>
      <div className="ds-rib__ends" aria-hidden="true">
        <span>born {yearOf(a, zone)}</span>
        <span>age 90</span>
      </div>
    </div>
  );
}

function Spans({ d, nowMs, zone }: { d: SadeSatiDetail; nowMs: number; zone: string }) {
  if (d.spans.length === 0) return <p className="v-muted">No long season falls inside the ninety years shown.</p>;
  return (
    <ol className="ds-spans">
      {d.spans.map((s) => (
        <li key={s.startMs} data-now={s === d.current || undefined}>
          <b>
            {s.startClipped ? "before " : ""}
            {monthYear(s.startMs, zone)} to {monthYear(s.endMs, zone)}
            {s === d.current ? " · running now" : s.endMs <= nowMs ? " · past" : ""}
          </b>
          <span className="ds-term">
            {s.parts
              .map(
                (p, i) =>
                  `${PART_WORD[p.phase]}${s.parts.findIndex((q) => q.phase === p.phase) < i ? " again" : ""} from ${monthYear(p.startMs, zone)}`,
              )
              .join(" · ")}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Card({ f, i, children, extra }: { f: DoshaFinding; i: number; children?: React.ReactNode; extra?: React.ReactNode }) {
  const hid = `ds-${f.id}-h`;
  return (
    <Reveal i={i}>
      <section className="v-card ds-card" data-a={f.applies} aria-labelledby={hid}>
        <div className="ds-card__top">
          <h3 id={hid} className="ds-card__name">
            {f.name}
            <span className="ds-term" lang="sa-Latn">
              {f.sanskrit}
            </span>
          </h3>
          <p className="ds-word">
            <Mark applies={f.applies} />
            {f.word}
          </p>
        </div>
        <p className="ds-line">{f.line}</p>
        {children}
        <p className="ds-conf">
          <span className="ds-conf__tag" data-c={f.confidence}>
            {CONFIDENCE_LABEL[f.confidence]}
          </span>
          {f.confidenceNote}
        </p>
        {f.unknownTime ? <p className="ds-note">{f.unknownTime}</p> : null}
        <details className="ds-fold">
          <summary>
            <span>
              The reasons, and what softens it
              <span className="vh"> for {f.name}</span>
            </span>
          </summary>
          <div className="ds-fold__body">
            <h4>Why</h4>
            <Reasons list={f.reasons} />
            <h4>What softens or cancels it</h4>
            {f.softens.length ? <Reasons list={f.softens} /> : null}
            <p>{f.softensNote}</p>
            <h4>How long it lasts</h4>
            <p>{f.lasts}</p>
            {extra}
            <h4>What tradition says and what it does not</h4>
            <p>{f.says}</p>
            <p>{f.saysNot}</p>
            <p className="ds-src">
              Source: {f.citation.text}, {f.citation.ref}
            </p>
          </div>
        </details>
      </section>
    </Reveal>
  );
}

function MatchIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="9" cy="12" r="5.5" />
      <circle cx="15" cy="12" r="5.5" />
    </svg>
  );
}

export default function DoshaScreen() {
  const { id } = useParams();
  const profiles = useProfiles();
  const active = useActiveProfile();
  const profile = (id ? profiles?.find((p) => p.id === id) : active) ?? active;
  const { patri, error, zone, natal, report } = useDosha(profile);

  if (profiles === undefined) return <Page label="Dosha check">{null}</Page>;

  const name = profile?.name ?? "";
  const [kuja, sarpa, pitri] = natal?.findings ?? [];
  const sade = report?.findings.find((f) => f.id === "sade-sati");
  const failed = !!profile && (!!error || report === null);

  const hero = (
    <section className="ds-hero" aria-labelledby="ds-h">
      <h1 id="ds-h" className="ds-hero__title">
        Dosha check
      </h1>
      {!profile ? (
        <p className="ds-hero__line">
          Manglik, Kāla Sarpa, Sade Sati and Pitra dosh are the four things people are most often worried by. With a birth chart, Vyomaphala
          checks each one and tells you plainly what is there.
        </p>
      ) : (
        <>
          <div className="ds-answer" aria-live="polite">
            {report ? (
              <>
                <h2 className="ds-hero__word">{doshaHeadline(report.count, name)}</h2>
                <p className="ds-hero__line">{doshaSubline(report.count)}</p>
              </>
            ) : (
              <p className="ds-hero__line">
                {failed ? "This chart could not be read just now." : "Reading the chart and Saturn's seasons…"}
              </p>
            )}
          </div>
          {patri && natal ? (
            <DoshaPicture patri={patri} natal={natal} />
          ) : failed ? null : (
            <div className="v-sk--dial ds-hero__wait" aria-hidden="true" />
          )}
        </>
      )}
    </section>
  );

  return (
    <Page label="Dosha check" className="dosha" hero={hero} sky="night" back>
      {!profile ? (
        <Reveal i={0}>
          <section className="v-card v-empty" aria-labelledby="ds-empty-h">
            <h2 id="ds-empty-h" className="v-card__title">
              A check needs a birth chart
            </h2>
            <p className="v-muted">
              Add a birth date, time and place. Each of the four is then read from the chart, with the reasons shown and an honest word on
              how sure tradition itself is.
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
            title="The four, one by one"
            id="ds-list-h"
            note={
              natal?.timeUnknown
                ? `${name}'s birth time is not recorded, so anything counted from the rising sign is left out, and each card says so.`
                : "The verdict in a word, then how sure tradition itself is."
            }
          />
          {kuja && sarpa && pitri ? (
            <div className="ds-cards">
              <Card f={kuja} i={0} />
              <Card f={sarpa} i={1} />
              {sade && report ? (
                <Card
                  f={sade}
                  i={2}
                  extra={
                    <>
                      <h4>Every long season in ninety years</h4>
                      <Spans d={report.sadeSati} nowMs={report.nowMs} zone={zone} />
                    </>
                  }
                >
                  <Ribbon d={report.sadeSati} nowMs={report.nowMs} zone={zone} />
                </Card>
              ) : report === null ? (
                <section className="v-card ds-card">
                  <h3 className="ds-card__name">Sade Sati</h3>
                  <p className="ds-line v-muted">Saturn's seasons could not be read just now.</p>
                </section>
              ) : (
                <div className="v-sk" role="status" aria-busy="true">
                  <span className="v-sk__label">Reading Saturn's seasons…</span>
                  <div className="v-sk--card" aria-hidden="true">
                    <i className="v-sk--line" style={{ "--w": "38%" } as React.CSSProperties} />
                    <i className="v-sk--line" />
                    <i className="v-sk--line" style={{ "--w": "72%" } as React.CSSProperties} />
                  </div>
                </div>
              )}
              <Card f={pitri} i={3} />
            </div>
          ) : failed ? (
            <div className="v-skel">This chart could not be read just now.</div>
          ) : (
            <div className="v-sk" role="status" aria-busy="true">
              <span className="v-sk__label">Reading the chart…</span>
              {[0, 1, 2].map((n) => (
                <div key={n} className="v-sk--card" aria-hidden="true">
                  <i className="v-sk--line" style={{ "--w": "38%" } as React.CSSProperties} />
                  <i className="v-sk--line" />
                  <i className="v-sk--line" style={{ "--w": "72%" } as React.CSSProperties} />
                </div>
              ))}
            </div>
          )}

          <Reveal i={4}>
            <ul className="v-list ds-match">
              <li>
                <Row
                  to="/milan"
                  icon={<MatchIcon />}
                  tone="rose"
                  title="Nadi and Bhakoot dosh"
                  sub="These two belong to matching: they are read between two charts, with their exceptions, on the Match screen"
                />
              </li>
            </ul>
          </Reveal>
        </>
      )}

      <Reveal i={5}>
        <section className="v-card ds-none" aria-labelledby="ds-none-h">
          <h2 id="ds-none-h" className="v-card__title">
            Why Vyomaphala offers no remedies
          </h2>
          <p>
            Tradition lists observances for each of these; Vyomaphala does not prescribe any, and it has nothing to sell. A chart is a way
            to reflect on a life, and the choices in it stay yours.
          </p>
        </section>
      </Reveal>

      <p className="v-foot">Tradition's reading of a chart, for reflection. Never a prediction or advice.</p>
    </Page>
  );
}
