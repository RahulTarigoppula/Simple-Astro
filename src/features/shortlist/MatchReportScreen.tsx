// The match report, #/match-report/:a/:b: one match as a two-page document a family can print, keep or
// hand to the other family and the family astrologer. Built in the manner of the birth report: a band
// with one print button, then a sheet of paper; in print only the sheet remains (report.css, whose
// `.report` rules this screen takes on, plus match-report.css). Everything on the sheet is milan()'s and
// bondReading()'s output for the pair, exactly as the Match screen reads it; nothing is scored here.
// Like the birth report it writes the full birth details out, because its owner hands it over.
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { usePatri, useProfiles, useSettingsLoaded } from "../../app/hooks";
import { Page } from "../../components/ui/Page";
import { chartStyleFor, nakBoth, rashiBoth } from "../../data/regional";
import { GRAHA_ENGLISH } from "../../data/tables/names";
import { AYANAMSA_LABEL } from "../../engine/ayanamsa";
import { formatClock12, formatClock24, formatOffset, safeZone } from "../../engine/time";
import { DEFAULT_SETTINGS, GRAHA_IDS, type Patri, type Profile, type Settings } from "../../engine/types";
import { isNative } from "../../platform/native";
import { IconMilan } from "../chowki/icons";
import { BAND_WORD, FLAGGED_LEAD } from "../milan/BondCard";
import { PairPicture } from "../milan/PairPicture";
import { BAND_LABEL, becauseBody, exceptionLine, fmtPts, HAS_EXCEPTION, SCHOOL_LABEL, SCHOOL_NOTE, WEIGHS } from "../milan/rules";
import { bodiesOf } from "../patri/ChartFigure";
import { GRAHA_ABBR_EN, KundliChart } from "../patri/KundliChart";
import { type Entry, firstName, HONEST_LINE, kujaFact, kujaLabel, LEVEL_WORD, readPair } from "./shortlist";
import "../milan/milan.css"; // the two-discs picture on the band
import "../report/report.css"; // the sheet, its tables and the print rules
import "./match-report.css";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Shown on the Android app in place of the print button, which does nothing there. */
export const MATCH_REPORT_NATIVE_LINE = "To print, open Vyomaphala in a browser on a computer";

const day = (ms: number, zone: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: safeZone(zone) }).format(ms);
const coord = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(4)}° ${v >= 0 ? pos : neg}`;

/** "Bengaluru, Karnataka, IN" once, whether or not the gazetteer name already carries the region. */
function placeLine(b: Profile["birth"]): string {
  const out = b.place.name
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const extra of [b.place.admin1, b.place.country]) if (extra && !out.includes(extra)) out.push(extra);
  return out.join(", ");
}

function Skeleton() {
  return (
    <div className="v-sk" role="status" aria-busy="true">
      <span className="v-sk__label">Reading both charts…</span>
      <div className="v-sk--card" aria-hidden="true">
        <i className="v-sk--line" style={{ "--w": "42%" } as React.CSSProperties} />
        <i className="v-sk--line" />
        <i className="v-sk--line" style={{ "--w": "78%" } as React.CSSProperties} />
      </div>
      <div className="v-sk--card" aria-hidden="true">
        <i className="v-sk--line" style={{ "--w": "60%" } as React.CSSProperties} />
        <i className="v-sk--line" />
      </div>
    </div>
  );
}

export default function MatchReportScreen() {
  const { a, b } = useParams();
  const profiles = useProfiles();
  const settings = useSettingsLoaded();
  const pa = profiles?.find((p) => p.id === a) ?? null;
  const pb = profiles?.find((p) => p.id === b) ?? null;
  const pair = !!pa && !!pb && pa.id !== pb.id;
  const preset = settings?.preset;
  const A = usePatri(pair && preset ? pa : null, preset ?? DEFAULT_SETTINGS.preset);
  const B = usePatri(pair && preset ? pb : null, preset ?? DEFAULT_SETTINGS.preset);
  const patA = pair && A.patri && A.patri.profileId === pa.id ? A.patri : null;
  const patB = pair && B.patri && B.patri.profileId === pb.id ? B.patri : null;
  const native = isNative();
  const [nowMs] = useState(Date.now);

  const read = useMemo<{ e: Entry | null; err: string | null }>(() => {
    if (!pa || !pb || !patA || !patB || !settings) return { e: null, err: null };
    try {
      return { e: readPair(pa, pb, patA, patB, settings), err: null };
    } catch (x) {
      return { e: null, err: x instanceof Error ? x.message : String(x) };
    }
  }, [pa, pb, patA, patB, settings]);
  const err = read.err ?? A.error?.message ?? B.error?.message ?? null;

  // While this screen is up the tab is named for the document, so a saved PDF gets a useful file name.
  const names = pair ? `${pa.name} and ${pb.name}` : "";
  useEffect(() => {
    if (!names) return;
    const before = document.title;
    document.title = `${names} - match report`;
    return () => {
      document.title = before;
    };
  }, [names]);

  if (profiles === undefined) {
    return (
      <Page label="Match report" eyebrow="Match report" className="report mrep">
        <Skeleton />
      </Page>
    );
  }
  if (!pair) {
    return (
      <Page label="Match report" className="report mrep">
        <section className="v-card v-empty" aria-labelledby="mr-missing-h">
          <span className="v-empty__art" aria-hidden="true">
            <IconMilan />
          </span>
          <h1 id="mr-missing-h" className="v-title">
            {pa && pb ? "A match needs two different people" : "This match cannot be shown"}
          </h1>
          <p className="v-lede">
            {pa && pb
              ? "The same person was chosen twice, so there is no match report to show."
              : "One of these two people is not saved on this device, so there is no match report to show."}
          </p>
          <div className="v-actions">
            <Link to="/milan" className="v-btn">
              Choose two people
            </Link>
            <Link to="/shortlist" className="v-btn v-btn--ghost">
              Compare matches
            </Link>
          </div>
        </section>
      </Page>
    );
  }

  const e = read.e;
  const title = `${pa.name} and ${pb.name}: match report`;
  const an = firstName(pa.name);
  const bn = firstName(pb.name);

  const hero = (
    <div className="rp-band mr-band">
      <div className="rp-band__pic mr-band__pic">
        <PairPicture
          a={pa.name}
          b={pb.name}
          score={e ? e.bond.score : null}
          points={e ? e.r.total : null}
          {...(e
            ? {
                label: `${an} and ${bn} as two discs that overlap. ${BAND_WORD[e.r.band]}. Match score ${e.bond.score} out of 100, ${fmtPts(e.r.total)} of 36 points lit.`,
              }
            : {})}
        />
      </div>
      <div className="rp-band__say">
        <h1 className="rp-band__title">{title}</h1>
        <p className="rp-band__lede">The whole match on two pages, to keep or to hand to the other family and the family astrologer.</p>
        {e ? (
          native ? (
            <p className="rp-band__native">{MATCH_REPORT_NATIVE_LINE}</p>
          ) : (
            <div className="v-actions rp-band__actions">
              <button type="button" className="v-btn" onClick={() => window.print()}>
                Print or save as PDF
              </button>
            </div>
          )
        ) : null}
      </div>
    </div>
  );

  return (
    <Page label={title} wide className="report mrep" hero={hero} sky="dusk" back={`/milan/${pa.id}/${pb.id}`} backLabel="Back to match">
      {err ? (
        <p className="v-note v-note--care" role="alert">
          <span aria-hidden="true">⚑</span>
          <span>
            The match could not be worked out from these birth details ({err}). <Link to={`/leaf/${pa.id}/edit`}>Check {an}'s details</Link>{" "}
            or <Link to={`/leaf/${pb.id}/edit`}>{bn}'s</Link>.
          </span>
        </p>
      ) : null}
      {e && patA && patB && settings ? (
        <MatchDocument pa={pa} pb={pb} patA={patA} patB={patB} e={e} settings={settings} nowMs={nowMs} />
      ) : err ? null : (
        <Skeleton />
      )}
    </Page>
  );
}

interface DocProps {
  pa: Profile;
  pb: Profile;
  patA: Patri;
  patB: Patri;
  e: Entry;
  settings: Settings;
  nowMs: number;
}

/** The sheet of paper. Page one: who, the answer, both charts, the five headings. Page two: the tradition behind it. */
export function MatchDocument({ pa, pb, patA, patB, e, settings, nowMs }: DocProps) {
  const { r, bond } = e;
  const sa = chartStyleFor(pa.tradition);
  const style = sa && sa === chartStyleFor(pb.tradition) ? sa : settings.chartStyle;
  const script: "devanagari" | "latin" = style === "south" ? "latin" : settings.chartScript;
  const flagged = r.kootas.filter((k) => k.dosha);
  const exceptions = r.kootas.filter((k) => HAS_EXCEPTION.has(k.id) && k.dosha);

  return (
    <article className="rp-paper mr-paper" aria-label={`Match report of ${pa.name} and ${pb.name}`}>
      <header className="rp-sec rp-cover mr-cover">
        <p className="rp-cover__kind">Match report</p>
        <h2 className="rp-cover__name">
          {pa.name} <span className="mr-amp">and</span> {pb.name}
        </h2>
        <p className="rp-cover__sk">Guṇa milan · how two birth charts fit, read the traditional way from the two Moons</p>

        <div className="mr-answer">
          <p className="mr-answer__w">{BAND_WORD[r.band]}</p>
          <div className="mr-answer__t">
            <p className="mr-answer__n">
              <b>{bond.score} of 100</b> · {bond.headline}
            </p>
            <p className="mr-answer__n">
              <b>{fmtPts(r.total)} of 36</b> by tradition
              <span className="rp-quiet">
                {" "}
                · Guṇa milan: {r.band === "not-recommended" ? "under the traditional line of 18" : BAND_LABEL[r.band]}
              </span>
            </p>
            {r.band === "not-recommended" ? <p className="mr-answer__s">{FLAGGED_LEAD}</p> : null}
            <p className="mr-answer__s">{bond.summary}</p>
          </div>
        </div>
      </header>

      <section className="rp-sec mr-people" aria-labelledby="mr-people-h">
        <h2 id="mr-people-h" className="rp-h">
          Birth details
        </h2>
        <div className="mr-two">
          <Person who="First person" profile={pa} patri={patA} />
          <Person who="Second person" profile={pb} patri={patB} />
        </div>
      </section>

      <section className="rp-sec rp-charts" aria-labelledby="mr-charts-h">
        <h2 id="mr-charts-h" className="rp-h">
          Both birth charts <span className="rp-sk">Rāśi</span>
        </h2>
        <div className="rp-pair" data-style={style}>
          <ChartOf profile={pa} patri={patA} style={style} script={script} />
          <ChartOf profile={pb} patri={patB} style={style} script={script} />
        </div>
        <p className="rp-note">
          {style === "north"
            ? "North Indian diamond: the top centre is the first house and the houses run anticlockwise; each number is the sign there (1 is Meṣa, Aries)."
            : "South Indian square: every sign keeps its own box, running clockwise; the stroke across a corner marks the rising sign, the first house."}{" "}
          {GRAHA_IDS.map((g) => `${GRAHA_ABBR_EN[g]} ${GRAHA_ENGLISH[g]}`).join(" · ")} · ℞ retrograde. The match is read from the two
          Moons.
          {pa.timeUnknown || pb.timeUnknown
            ? " A birth time was not recorded, so that chart's rising sign and houses are uncertain, and the Moon's star may be too."
            : ""}
        </p>
      </section>

      <section className="rp-sec mr-five" aria-labelledby="mr-five-h">
        <h2 id="mr-five-h" className="rp-h">
          The five things people ask
        </h2>
        <ul className="mr-parts">
          {bond.parts.map((p) => (
            <li key={p.id}>
              <span className="mr-parts__l">
                {p.label}
                <span className="rp-sk"> from {p.from}</span>
              </span>
              <span className="mr-parts__w">
                {LEVEL_WORD[p.level]} · {p.score}
              </span>
              <span className="v-meter" role="img" aria-label={`${p.label}: ${LEVEL_WORD[p.level]}, ${p.score} out of 100`}>
                <span style={{ width: `${Math.max(4, p.score)}%` }} />
              </span>
              <span className="mr-parts__line">{p.line}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rp-sec mr-points mr-page2" aria-labelledby="mr-points-h">
        <h2 id="mr-points-h" className="rp-h">
          The 36 points <span className="rp-sk">Aṣṭakūṭa · Guṇa milan</span>
        </h2>
        <table className="rp-table mr-table">
          <thead>
            <tr>
              <th scope="col">Test</th>
              <th scope="col" className="rp-num">
                Points
              </th>
              <th scope="col">What was found, and what tradition weighs in it</th>
            </tr>
          </thead>
          <tbody>
            {r.kootas.map((k) => (
              <tr key={k.id} data-koota={k.id}>
                <th scope="row">
                  {k.name}
                  {k.dosha ? <span className="rp-now">doṣa</span> : null}
                </th>
                <td className="rp-num">
                  {fmtPts(k.score)} of {k.max}
                </td>
                <td>
                  {becauseBody(k)}
                  <span className="rp-sk">Tradition weighs {WEIGHS[k.id]}.</span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td className="rp-num">{fmtPts(r.total)} of 36</td>
              <td>
                {r.band === "not-recommended" ? "under the traditional line of 18" : `${BAND_LABEL[r.band]} by tradition`}
                {flagged.length ? `; tradition flags ${flagged.map((k) => k.name).join(" and ")}` : "; no test is flagged"}
              </td>
            </tr>
          </tfoot>
        </table>
        {exceptions.map((k) => {
          const exc = exceptionLine(k, r.kootas);
          return exc ? (
            <p key={k.id} className="rp-note">
              {k.name} exception: {exc.text}
              {exc.source ? ` (${exc.source})` : ""}
            </p>
          ) : null;
        })}
      </section>

      {e.porutham ? (
        <section className="rp-sec mr-south" aria-labelledby="mr-south-h">
          <h2 id="mr-south-h" className="rp-h">
            South Indian check <span className="rp-sk">Poruttham</span>
          </h2>
          <p className="rp-lead">
            <b className="mr-ink">
              {e.porutham.pass} of {e.porutham.of} agree.
            </b>{" "}
            Ten checks of the Tamil and Telugu tradition; Rajju and Vedha are the two it weighs heaviest.
          </p>
          <ul className="mr-south__list">
            {e.porutham.list.map((p) => (
              <li key={p.id} data-pass={p.pass ? "" : undefined}>
                <span className="mr-mark" aria-hidden="true">
                  {p.pass ? "✓" : "–"}
                </span>
                <span>
                  <b>{p.name}</b>: {p.pass ? "agrees" : "does not agree"}
                  <span className="rp-sk"> · {p.because}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rp-sec mr-kuja" aria-labelledby="mr-kuja-h">
        <h2 id="mr-kuja-h" className="rp-h">
          Kuja doṣa <span className="rp-sk">Manglik, the Mars doṣa</span>
        </h2>
        <p className="mr-kuja__line">{bond.manglik}</p>
        <dl className="mr-kuja__dl">
          {(
            [
              [pa, r.manglik.a],
              [pb, r.manglik.b],
            ] as const
          ).map(([p, m]) => (
            <div key={p.id}>
              <dt>{p.name}</dt>
              <dd>
                <b>{kujaLabel(m)}.</b> {kujaFact(m)}
              </dd>
            </div>
          ))}
        </dl>
        <p className="rp-note">
          Kuja doṣa is shown beside the score, never added to it. Source: {r.manglik.a.citation.text}, {r.manglik.a.citation.ref}.
        </p>
      </section>

      <section className="rp-sec rp-method" aria-labelledby="mr-method-h">
        <h2 id="mr-method-h" className="rp-h3">
          How this was worked out
        </h2>
        <dl className="rp-method__dl">
          <div>
            <dt>Calculated</dt>
            <dd>on this device by Vyomaphala, {day(nowMs, pa.birth.zone)}; nothing was sent anywhere</dd>
          </div>
          <div>
            <dt>Method</dt>
            <dd>
              Aṣṭakūṭa from the two Moons' nakṣatra, pada and rāśi: eight kūṭas, 36 points; the score out of 100 is the same 36 points
            </dd>
          </div>
          <div>
            <dt>School</dt>
            <dd>
              {SCHOOL_LABEL[settings.ashtakootaSchool]}, after Muhūrta Cintāmaṇi ch. 6; {SCHOOL_NOTE[settings.ashtakootaSchool]}
            </dd>
          </div>
          <div>
            <dt>Sides</dt>
            <dd>
              {pa.name} is read as the first person and {pb.name} as the second; swapping the two can change a few points
            </dd>
          </div>
          <div>
            <dt>Bhakūṭa</dt>
            <dd>
              {settings.bhakootCancellation ? "the classical exception is applied" : "the classical exception is recorded, not applied"}
            </dd>
          </div>
          <div>
            <dt>Bands</dt>
            <dd>under 18 not recommended · 18-24½ acceptable · 25-32½ very good · 33-36 excellent</dd>
          </div>
          <div>
            <dt>Ayanāṃśa</dt>
            <dd>{AYANAMSA_LABEL[settings.preset.ayanamsa]}</dd>
          </div>
        </dl>
        <p className="rp-footer">{HONEST_LINE}</p>
        <p className="mr-small">
          A traditional reading for reflection, never a prediction or advice. Respect, kindness and effort decide the rest.
        </p>
      </section>
    </article>
  );
}

function Fact({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="rp-fact">
      <dt>{k}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Person({ who, profile, patri }: { who: string; profile: Profile; patri: Patri }) {
  const b = profile.birth;
  const mo = patri.grahas.MO;
  const t = profile.tradition;
  return (
    <div className="mr-person">
      <p className="mr-person__who">{who}</p>
      <h3 className="mr-person__name">{profile.name}</h3>
      <dl className="mr-person__dl" aria-label={`Birth details of ${profile.name}`}>
        <Fact k="Date of birth">
          {b.localD} {MONTHS[b.localMo - 1]} {b.localY}
        </Fact>
        <Fact k="Time of birth">
          {profile.timeUnknown ? (
            "Not recorded: worked out for 12 noon"
          ) : (
            <>
              {formatClock12(b.localH, b.localMi)} <span className="rp-quiet">({formatClock24(b.localH, b.localMi)})</span>
            </>
          )}
        </Fact>
        <Fact k="Place of birth">
          {placeLine(b)}
          <span className="rp-fact__sub">
            {coord(b.place.lat, "N", "S")}, {coord(b.place.lon, "E", "W")} · {b.zone}, UTC{formatOffset(b.offsetMin)}
          </span>
        </Fact>
        <Fact k="Birth star (Moon)">
          {nakBoth(mo.nakshatra, t)} <span className="rp-quiet">pada {mo.pada}</span>
        </Fact>
        <Fact k="Moon sign">{rashiBoth(mo.sign, t)}</Fact>
        <Fact k="Rising sign">
          {rashiBoth(patri.lagna.sign, t)}
          {profile.timeUnknown ? <span className="rp-quiet"> (uncertain)</span> : null}
        </Fact>
      </dl>
    </div>
  );
}

function ChartOf({
  profile,
  patri,
  style,
  script,
}: {
  profile: Profile;
  patri: Patri;
  style: "north" | "south";
  script: "devanagari" | "latin";
}) {
  const bodies = useMemo(() => bodiesOf(patri), [patri]);
  const mo = patri.grahas.MO;
  return (
    <figure className="rp-fig">
      <div className="chart-wrap">
        <KundliChart
          title={`Birth chart of ${profile.name} (Rāśi, D1)`}
          style={style}
          script={script}
          lagnaSign={patri.lagna.sign}
          bodies={bodies}
          showDegrees={false}
          skipInk
        />
      </div>
      <figcaption>
        <b>{profile.name}</b>
        <span className="rp-fig__s">
          Moon in {nakBoth(mo.nakshatra, profile.tradition)} pada {mo.pada} · {rashiBoth(mo.sign, profile.tradition)}
        </span>
      </figcaption>
    </figure>
  );
}
