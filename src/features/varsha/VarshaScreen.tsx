// Yearly chart (Varṣaphala): the chart cast for the moment the Sun comes back to where it stood at
// birth. The band shows the Sun's yearly circle with the birth point marked and the date the year
// turns; under it the chart of the year, the Munthā, the year's rising sign, and what is left out.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { useActiveProfile, useProfiles, useSettings } from "../../app/hooks";
import { SegPill } from "../../components/ui/gesture/SegPill";
import { useSwipe } from "../../components/ui/gesture/useSwipe";
import { Reveal } from "../../components/ui/Motion";
import { Page, Row } from "../../components/ui/Page";
import { chartStyleFor } from "../../data/regional";
import { GRAHA_ENGLISH, GRAHA_NAMES, NAKSHATRA_NAMES, ORDINAL, SIGN_NAMES, SIGN_WESTERN } from "../../data/tables/names";
import { GRAHA_IDS, type Profile } from "../../engine/types";
import {
  CITATIONS,
  dignityTerm,
  MUNTHA_BEST,
  MUNTHA_GOOD,
  type MunthaGroup,
  sunSiderealAt,
  type VarshaChart,
  type VarshaLine,
} from "../../engine/varsha";
import { fmt, t12 } from "../forecast/util";
import { type ChartBody, GRAHA_ABBR_EN, KundliChart } from "../patri/KundliChart";
import { YearMark } from "../year/YearTeaser";
import { useVarsha, type VarshaWhere } from "./useVarsha";
import "./varsha.css";

const DAY = 86_400_000;
const STEPS = [
  { offset: -1, label: "Last year" },
  { offset: 0, label: "This year" },
  { offset: 1, label: "Next year" },
] as const;
const GROUP_WORD: Record<MunthaGroup, string> = {
  best: "One of its best places",
  good: "A good place",
  care: "A place that asks for care",
};

const dateLong = (ms: number, zone: string) => fmt(ms, zone, { day: "numeric", month: "long", year: "numeric" });
const dateShort = (ms: number, zone: string) => fmt(ms, zone, { day: "numeric", month: "short", year: "numeric" });
/** Whole civil days from `a` to `b` in the zone. */
function daysBetween(a: number, b: number, zone: string): number {
  const civil = (ms: number) => {
    const [y, m, d] = fmt(ms, zone, { year: "numeric", month: "2-digit", day: "2-digit" }).split("/").reverse().map(Number);
    return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  };
  return Math.round((civil(b) - civil(a)) / DAY);
}
const inDays = (n: number): string => (n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);
// Everyday sign names in sentences and on the picture; the Sanskrit name stays in the small term lines.
const degOf = (lon: number): string => `${Math.floor(lon % 30)}° ${SIGN_WESTERN[Math.floor(lon / 30) % 12] ?? ""}`;
const r2 = (n: number) => Math.round(n * 100) / 100;

// ─── the band's picture ──────────────────────────────────────────────────────

const C = 160;
const R = 112;

interface CircleProps {
  v: VarshaChart;
  /** The Sun's sidereal longitude now. */
  sunNow: number;
  /** −1, 0 or +1 from the running year. */
  offset: number;
  nowMs: number;
  zone: string;
}

/** The Sun's yearly circle through the twelve signs, turned so the birth point is at the top. */
function SunCircle({ v, sunNow, offset, nowMs, zone }: CircleProps) {
  const pos = (lon: number, r: number): [number, number] => {
    const a = ((90 + lon - v.natalSun) * Math.PI) / 180;
    return [r2(C + r * Math.cos(a)), r2(C - r * Math.sin(a))];
  };
  const gone = (((sunNow - v.natalSun) % 360) + 360) % 360;
  const [tx, ty] = pos(sunNow, R);
  const [bx, by] = pos(v.natalSun, R);
  // Longitude grows anticlockwise here: sweep 0 from the birth point round to today's Sun.
  const travelled = `M${bx} ${by}A${R} ${R} 0 ${gone > 180 ? 1 : 0} 0 ${tx} ${ty}`;
  const ahead = `M${tx} ${ty}A${R} ${R} 0 ${gone > 180 ? 0 : 1} 0 ${bx} ${by}`;
  const length = Math.round((v.endMs - v.startMs) / DAY);
  const dayNo = Math.floor((nowMs - v.startMs) / DAY) + 1;
  const toGo = daysBetween(nowMs, v.startMs, zone);
  const when = v.timeUnknown ? `around ${dateLong(v.startMs, zone)}` : `on ${dateLong(v.startMs, zone)}`;
  const label =
    `The Sun's yearly circle through the twelve signs. The birth point is at ${degOf(v.natalSun)}, and the Sun ${
      v.startMs <= nowMs ? "stood" : "will stand"
    } exactly there ${when}. ` + `Today the Sun is at ${degOf(sunNow)}, ${Math.round(gone)} degrees on from the birth point.`;
  return (
    <figure className="vp-pic">
      <svg viewBox="0 0 320 320" role="img" aria-label={label}>
        <circle className="vp-pic__ring" cx={C} cy={C} r={R} />
        {SIGN_WESTERN.map((name, i) => {
          const [x0, y0] = pos(i * 30, R - 6);
          const [x1, y1] = pos(i * 30, R + 6);
          const [lx, ly] = pos(i * 30 + 15, R + 26);
          return (
            <g key={name} className="vp-pic__sign">
              <path d={`M${x0} ${y0}L${x1} ${y1}`} />
              <text x={lx} y={ly + 3.5}>
                {name.slice(0, 3)}
              </text>
            </g>
          );
        })}
        {offset === 0 ? <path className="vp-pic__gone" d={travelled} pathLength={1} /> : null}
        {offset === 1 ? <path className="vp-pic__ahead" d={ahead} /> : null}
        <g className="vp-pic__today">
          <circle cx={tx} cy={ty} r="6" />
        </g>
        <g className="vp-pic__sun">
          <circle className="vp-pic__halo" cx={bx} cy={by} r="17" />
          <circle cx={bx} cy={by} r="10.5" />
        </g>
        <path className="vp-pic__birth" d={`M${C} ${C - R + 22}v14`} />
        <text className="vp-pic__cap" x={C} y={C - R + 52}>
          birth point
        </text>
        <text className="vp-pic__cap" x={C} y={C - R + 66}>
          {degOf(v.natalSun)}
        </text>
        {offset === 0 ? (
          <>
            <text className="vp-pic__num" x={C} y={C + 22}>
              Day {dayNo}
            </text>
            <text className="vp-pic__of" x={C} y={C + 42}>
              of {length}
            </text>
          </>
        ) : offset === 1 ? (
          <>
            <text className="vp-pic__num" x={C} y={C + 22}>
              {toGo === 1 ? "1 day" : `${toGo} days`}
            </text>
            <text className="vp-pic__of" x={C} y={C + 42}>
              to go
            </text>
          </>
        ) : (
          <>
            <text className="vp-pic__num" x={C} y={C + 22}>
              Age {v.year}
            </text>
            <text className="vp-pic__of" x={C} y={C + 42}>
              a year now past
            </text>
          </>
        )}
      </svg>
      <figcaption className="vp-pic__key">
        <span>
          <i className="vp-dot vp-dot--sun" aria-hidden="true" />
          The Sun as {v.startMs <= nowMs ? "the year turned" : "the year turns"}
        </span>
        <span>
          <i className="vp-dot vp-dot--today" aria-hidden="true" />
          The Sun today, at {degOf(sunNow)}
        </span>
      </figcaption>
    </figure>
  );
}

// ─── the blocks under the band ───────────────────────────────────────────────

function Lines({ lines }: { lines: VarshaLine[] }) {
  return (
    <ul className="vp-lines">
      {lines.map((l) => (
        <li key={l.id}>
          {l.text}
          <span className="vp-term" lang="sa-Latn">
            {l.term}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The twelve houses of the year in a row, the Munthā's house marked; shape and words carry the grouping. */
function MunthaStrip({ house }: { house: number }) {
  return (
    <div className="vp-strip" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
        <span
          key={h}
          data-g={MUNTHA_BEST.includes(h) ? "best" : MUNTHA_GOOD.includes(h) ? "good" : "care"}
          data-on={h === house || undefined}
        >
          {h}
        </span>
      ))}
    </div>
  );
}

function Skeleton({ label, n = 2 }: { label: string; n?: number }) {
  return (
    <div className="v-sk" role="status" aria-busy="true">
      <span className="v-sk__label">{label}</span>
      {Array.from({ length: n }, (_, i) => i).map((i) => (
        <div key={i} className="v-sk--card" aria-hidden="true">
          <i className="v-sk--line" style={{ "--w": "42%" } as React.CSSProperties} />
          <i className="v-sk--line" />
          <i className="v-sk--line" style={{ "--w": "70%" } as React.CSSProperties} />
        </div>
      ))}
    </div>
  );
}

function PlanetTable({ v }: { v: VarshaChart }) {
  return (
    <table className="vp-table">
      <thead>
        <tr>
          <th scope="col">Planet</th>
          <th scope="col">Sign</th>
          {v.lagna ? <th scope="col">House</th> : null}
          <th scope="col">Star</th>
        </tr>
      </thead>
      <tbody>
        {v.grahas.map((g) => {
          const dig = dignityTerm(g.dignity);
          const unsure = v.moonUnsure && g.id === "MO";
          return (
            <tr key={g.id}>
              <th scope="row">
                {GRAHA_ENGLISH[g.id]}
                <span className="vp-term" lang="sa-Latn">
                  {GRAHA_NAMES[g.id]}
                  {g.retrograde && g.id !== "RA" && g.id !== "KE" ? " · retrograde" : ""}
                </span>
              </th>
              <td>
                {v.timeUnknown ? "" : `${Math.floor(g.degInSign)}° `}
                {SIGN_WESTERN[g.sign]}
                {unsure ? " (or the next sign)" : ""}
                {dig ? (
                  <span className="vp-term" lang="sa-Latn">
                    {dig}
                  </span>
                ) : null}
              </td>
              {v.lagna ? <td>{ORDINAL(g.house)}</td> : null}
              <td>{v.timeUnknown && g.id === "MO" ? "not sure" : NAKSHATRA_NAMES[g.nakshatra]}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Officers({ v }: { v: VarshaChart }) {
  return (
    <>
      <p>
        Tājika tradition names one planet the lord of the year. It is chosen from five office-holders by a five-part reckoning of strength
        (Pañcavargīya bala) and by which of them looks on the year's rising sign. Vyomaphala does not do that reckoning, so it names no lord
        of the year. These are the office-holders it can work out; the screen leans on the first two.
      </p>
      <ol className="vp-officers">
        {v.officers.map((o) => (
          <li key={o.role}>
            <b>
              {o.title}: {o.graha ? GRAHA_ENGLISH[o.graha] : "not worked out here"}
            </b>
            <span className="vp-term" lang="sa-Latn">
              {o.sanskrit}
              {o.graha ? ` ${GRAHA_NAMES[o.graha]}` : ""}
            </span>
            <span className="vp-officers__why">
              {o.why}
              {o.graha && o.house
                ? ` In the year's chart it is in the ${ORDINAL(o.house)} house, ${
                    o.sees
                      ? "from where it looks on the rising sign by the Tājika rule of aspects."
                      : "from where it does not look on the rising sign by the Tājika rule of aspects."
                  }`
                : ""}
            </span>
          </li>
        ))}
      </ol>
      <p className="vp-src">
        Source: {CITATIONS.officers.text}, {CITATIONS.officers.ref}; {CITATIONS.aspects.ref} (every house but the 2nd, 6th, 8th and 12th
        from a sign looks on it).
      </p>
    </>
  );
}

function HowFold({ v, zone }: { v: VarshaChart; zone: string }) {
  const arc = v.residualArcsec < 0.001 ? "less than a thousandth of a second of arc" : `${v.residualArcsec.toFixed(3)} seconds of arc`;
  return (
    <details className="v-fold">
      <summary>
        <span>
          How this is worked out, and what is left out
          <span className="v-fold__s">The Sun's return, the place, and what Vyomaphala does not reckon</span>
        </span>
      </summary>
      <div className="v-fold__body vp-how">
        <h3>The moment</h3>
        <p>
          At birth the Sun stood at {degOf(v.natalSun)} among the stars. Vyomaphala searches each year for the instant the Sun is back at
          exactly that place, to the nearest second of time. By its own reckoning the Sun is then {arc} from the birth point.
        </p>
        {v.timeUnknown ? (
          <p>
            The birth time is not recorded, so the chart was cast for noon. The Sun's place at birth could be up to half a degree either
            way, which moves the turn of the year by up to half a day either way.
          </p>
        ) : (
          <p>
            Other software can differ by a few minutes, mostly from how each one treats the small wobble of the Earth's axis in its
            ayanāṃśa. The year's rising sign moves about one degree every four minutes, so close to the edge of a sign a few minutes can
            change it. Many printed almanacs add a fixed length of year to the time of birth instead; Vyomaphala follows the Sun itself.
          </p>
        )}
        <h3>The place</h3>
        <p>
          Tradition casts the chart for the birthplace. Many practitioners today cast it for where the person lives. The moment is the same
          everywhere; only the rising sign and the houses change. Houses here are whole signs, as in the birth chart. Times are written for{" "}
          {zone.replaceAll("_", " ")}.
        </p>
        {v.timeUnknown ? null : (
          <>
            <h3>The Munthā</h3>
            <p>
              The Munthā starts on the rising sign at birth and moves on one sign with every completed year. Its place in the year's chart
              is read by the grouping of houses shown on its card, which is Tājika convention; teachers differ a little on the 4th and 7th.
            </p>
          </>
        )}
        <h3>What is left out</h3>
        <p>
          The choice of one lord of the year, the tri-rāśi lord, the sensitive points called sahams, the periods inside the year (Muddā
          daśā), the sixteen Tājika yogas and the monthly charts are not worked out. No events are foretold. Tradition lists observances for
          a year it reads as hard; Vyomaphala does not prescribe any.
        </p>
        <p className="vp-src">
          Source: {CITATIONS.varshaPravesha.text}, {CITATIONS.varshaPravesha.ref} and {CITATIONS.muntha.ref}.
        </p>
      </div>
    </details>
  );
}

// ─── the screen ──────────────────────────────────────────────────────────────

function headline(v: VarshaChart, offset: number, nowMs: number, zone: string, whose: string): string {
  const past = v.startMs <= nowMs;
  const at = v.timeUnknown ? `around ${dateLong(v.startMs, zone)}` : `on ${dateLong(v.startMs, zone)} at ${t12(v.startMs, zone)}`;
  if (offset < 0) return `Last year turned ${at}`;
  return `${whose} ${offset > 0 ? "next year" : "year"} ${past ? "turned" : "turns"} ${at}`;
}

function subline(v: VarshaChart, offset: number, nowMs: number, zone: string, name: string): string {
  const born = `the Sun ${v.startMs <= nowMs ? "came" : "comes"} back to where it stood when ${name} was born`;
  if (v.year === 0 && v.startMs <= nowMs) return `The first year began at birth. It ran until ${dateLong(v.endMs, zone)}.`;
  if (offset < 0) return `At that moment ${born}. That year, from age ${v.year}, ran until ${dateLong(v.endMs, zone)}.`;
  if (offset > 0) return `${cap(inDays(daysBetween(nowMs, v.startMs, zone)))}, ${born}, and the year from age ${v.year} begins.`;
  const next = v.timeUnknown ? `around ${dateLong(v.endMs, zone)}` : `on ${dateLong(v.endMs, zone)}`;
  return `At that moment ${born}. The year from age ${v.year} runs until it turns again ${next}, ${inDays(daysBetween(nowMs, v.endMs, zone))}.`;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function bodiesOf(v: VarshaChart): ChartBody[] {
  return v.grahas.map((g) => ({
    id: g.id,
    sign: g.sign,
    degInSign: g.degInSign,
    retro: g.retrograde && g.id !== "RA" && g.id !== "KE",
    nakshatra: g.nakshatra,
    pada: g.pada,
  }));
}

function Body({ v, profile, zone, where, setWhere, hasHere, stepped }: BodyProps) {
  const settings = useSettings();
  const style = chartStyleFor(profile.tradition) ?? settings.chartStyle;
  const script: "devanagari" | "latin" = profile.tradition === "telugu" || profile.tradition === "tamil" ? "latin" : settings.chartScript;
  const name = profile.name;

  if (!v.lagna || !v.muntha) {
    return (
      <>
        <Reveal i={0}>
          <section className="v-card vp-card" aria-labelledby="vp-nt-h">
            <h2 id="vp-nt-h" className="v-card__title">
              What can be said without a birth time
            </h2>
            <Lines lines={v.lines} />
            <p className="v-small v-muted">
              {name}'s birth time is not recorded, so the turn of the year is good to about half a day either way.
              {v.moonUnsure ? " Inside that half day the Moon changes sign, so its sign is not sure." : ""}
            </p>
          </section>
        </Reveal>
        <Reveal i={1}>
          <section className="v-card vp-card" aria-labelledby="vp-pl-h">
            <h2 id="vp-pl-h" className="v-card__title">
              The planets as the year turns
            </h2>
            <PlanetTable v={v} />
          </section>
        </Reveal>
        <Reveal i={2}>
          <HowFold v={v} zone={zone} />
        </Reveal>
      </>
    );
  }

  const lagnaName = SIGN_WESTERN[v.lagna.sign];
  const munthaLines = v.lines.filter((l) => l.id === "muntha" || l.id === "muntha-lord");
  const lagnaLines = v.lines.filter((l) => l.id !== "muntha" && l.id !== "muntha-lord");
  return (
    <>
      <div className="vp-cols">
        <Reveal i={0}>
          <section className="v-card vp-card" aria-labelledby="vp-chart-h">
            <h2 id="vp-chart-h" className="v-card__title">
              The chart of the year
            </h2>
            <p className="v-card__sub">
              The sky at the moment the year turns, with {lagnaName} rising.
              <span className="vp-term" lang="sa-Latn">
                Varṣa-kuṇḍalī · Varṣa-lagna {SIGN_NAMES[v.lagna.sign]}
              </span>
            </p>
            <div className="vp-chart">
              <KundliChart
                title={`${name}'s chart of the year from age ${v.year}`}
                style={style}
                script={script}
                lagnaSign={v.lagna.sign}
                bodies={bodiesOf(v)}
                inkKey={`${v.year}-${v.place.lat}-${v.place.lon}`}
                skipInk={stepped}
              />
            </div>
            <p className="vp-key">
              {GRAHA_IDS.map((id) => `${GRAHA_ABBR_EN[id]} ${GRAHA_ENGLISH[id]}`).join(" · ")}
              {style === "north" ? ". The numbers are signs, 1 for Aries; the rising sign is the top diamond." : "."}
            </p>
            {hasHere ? (
              <div className="v-seg v-seg--pill vp-where" role="group" aria-label="Place the chart is cast for">
                {(["birth", "here"] as const).map((w) => (
                  <button key={w} type="button" aria-pressed={where === w} onClick={() => setWhere(w)}>
                    {where === w ? <SegPill id="vp-where" /> : null}
                    {w === "birth" ? "Birthplace" : "Where you are now"}
                  </button>
                ))}
              </div>
            ) : null}
            <p className="v-small v-muted">
              Cast for {v.place.name}
              {where === "birth" || !hasHere
                ? ", the birthplace, as tradition does. Many practitioners today cast it for where the person lives."
                : ", where you are now, as many practitioners do today. Tradition casts it for the birthplace."}
            </p>
          </section>
        </Reveal>
        <div className="vp-stack">
          <Reveal i={1}>
            <section className="v-card vp-card" aria-labelledby="vp-mu-h" data-g={v.muntha.group}>
              <h2 id="vp-mu-h" className="v-card__title">
                The Munthā, the year's moving point
              </h2>
              <p className="vp-big">
                {ORDINAL(v.muntha.house)} house of the year
                <span className="vp-chip">{GROUP_WORD[v.muntha.group]}</span>
              </p>
              <MunthaStrip house={v.muntha.house} />
              <p className="v-small v-muted">Tājika convention: 9, 10 and 11 best; 1, 2, 3 and 5 good; 4, 6, 7, 8 and 12 ask for care.</p>
              <Lines lines={munthaLines} />
              <p className="v-small v-muted">
                The Munthā starts on the rising sign at birth and moves on one sign each birthday. A place that asks for care lasts one
                year, and choices and circumstances decide what a year becomes.
              </p>
            </section>
          </Reveal>

          <Reveal i={2}>
            <section className="v-card vp-card" aria-labelledby="vp-la-h">
              <h2 id="vp-la-h" className="v-card__title">
                The year's rising sign
              </h2>
              <p className="vp-big">{lagnaName} rising</p>
              <Lines lines={lagnaLines} />
            </section>
          </Reveal>
        </div>
      </div>

      <Reveal i={3}>
        <details className="v-fold">
          <summary>
            <span>
              All nine planets in the year's chart
              <span className="v-fold__s">Sign, house and star of each</span>
            </span>
          </summary>
          <div className="v-fold__body">
            <PlanetTable v={v} />
          </div>
        </details>
      </Reveal>
      <Reveal i={4}>
        <details className="v-fold">
          <summary>
            <span>
              The lord of the year
              <span className="v-fold__s">Five candidates; Vyomaphala does not choose between them</span>
            </span>
          </summary>
          <div className="v-fold__body vp-how">
            <Officers v={v} />
          </div>
        </details>
      </Reveal>
      <Reveal i={5}>
        <HowFold v={v} zone={zone} />
      </Reveal>
    </>
  );
}

interface BodyProps {
  v: VarshaChart;
  profile: Profile;
  zone: string;
  where: VarshaWhere;
  setWhere: (w: VarshaWhere) => void;
  hasHere: boolean;
  /** The reader has moved to another year or place: the chart is shown at once instead of drawing itself again. */
  stepped: boolean;
}

export default function VarshaScreen() {
  const { id } = useParams();
  const profiles = useProfiles();
  const active = useActiveProfile();
  const settings = useSettings();
  const profile = (id ? profiles?.find((p) => p.id === id) : active) ?? active;
  const [offset, setOffset] = useState(0);
  const [where, setWhere] = useState<VarshaWhere>("birth");
  const [stepped, setStepped] = useState(false);
  const pid = profile?.id;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new person starts again on this year
  useEffect(() => {
    setOffset(0);
    setStepped(false);
    setWhere("birth");
  }, [pid]);
  const { error, zone, nowMs, herePlace, current, data } = useVarsha(profile, offset, where);
  const min = current === 0 ? 0 : -1;
  const step = (to: number) => {
    setStepped(true);
    setOffset(Math.min(1, Math.max(min, to)));
  };
  const go = (d: number) => step(offset + d);
  const swipe = useSwipe({ onLeft: () => go(1), onRight: () => go(-1), disabled: !profile });
  // One evaluation of the Sun, well under a millisecond; held for the minute the clock holds.
  const ayanamsa = settings.preset.ayanamsa;
  const sunNow = useMemo(() => sunSiderealAt(nowMs, ayanamsa), [nowMs, ayanamsa]);
  // While the next year is being worked out the last one stays on screen, so stepping never flashes.
  const kept = useRef<{ v: VarshaChart; offset: number; pid: string } | null>(null);
  if (data && pid) kept.current = { v: data, offset, pid };
  const view = data ? { v: data, offset } : data === undefined && kept.current?.pid === pid ? kept.current : null;

  if (profiles === undefined) return <Page label="Yearly chart">{null}</Page>;

  const name = profile?.name ?? "";
  const whose = profile && active && profile.id !== active.id ? `${name}'s` : "Your";
  const failed = !!profile && (!!error || data === null);

  const hero = (
    <section className="vp-hero v-swipe" aria-labelledby="vp-h" {...swipe}>
      <h1 id="vp-h" className="vp-hero__title">
        Yearly chart
      </h1>
      {!profile ? (
        <p className="vp-hero__line">
          Once a year the Sun comes back to the exact place it held when you were born. Tradition casts a chart for that moment and reads
          the birthday year from it.
        </p>
      ) : (
        <>
          <div className="vp-answer" aria-live="polite">
            {view ? (
              <>
                <h2 className="vp-hero__word">{headline(view.v, view.offset, nowMs, zone, whose)}</h2>
                <p className="vp-hero__line">{subline(view.v, view.offset, nowMs, zone, name)}</p>
              </>
            ) : (
              <p className="vp-hero__line">{failed ? "This year's chart could not be read just now." : "Finding the Sun's return…"}</p>
            )}
          </div>
          {view ? (
            <SunCircle v={view.v} sunNow={sunNow} offset={view.offset} nowMs={nowMs} zone={zone} />
          ) : failed ? null : (
            <div className="vp-hero__wait" aria-hidden="true" />
          )}
          <div className="v-seg v-seg--pill vp-step" role="group" aria-label="Birthday year">
            {STEPS.map((s) => (
              <button
                key={s.offset}
                type="button"
                aria-pressed={offset === s.offset}
                disabled={s.offset < min}
                onClick={() => step(s.offset)}
              >
                {offset === s.offset ? <SegPill id="vp-step" /> : null}
                {s.label}
              </button>
            ))}
          </div>
          {view ? (
            <p className="vp-hero__span">
              Age {view.v.year}: {dateShort(view.v.startMs, zone)} to {dateShort(view.v.endMs, zone)}
            </p>
          ) : null}
        </>
      )}
    </section>
  );

  return (
    <Page label="Yearly chart" className="varsha" hero={hero} sky="night" back>
      {!profile ? (
        <Reveal i={0}>
          <section className="v-card v-empty" aria-labelledby="vp-empty-h">
            <h2 id="vp-empty-h" className="v-card__title">
              A yearly chart needs a birth chart
            </h2>
            <p className="v-muted">
              Add a birth date, time and place. Vyomaphala then finds the moment your year turns, casts the chart for it, and says plainly
              what tradition reads from it and what it leaves out.
            </p>
            <Link to="/leaf/new" className="v-btn">
              Add your birth details
            </Link>
            <p className="v-small v-muted">About a minute. Stays on this device.</p>
          </section>
        </Reveal>
      ) : view ? (
        <Body
          v={view.v}
          profile={profile}
          zone={zone}
          where={where}
          setWhere={(w) => {
            setStepped(true);
            setWhere(w);
          }}
          hasHere={!!herePlace && !view.v.timeUnknown}
          stepped={stepped}
        />
      ) : failed ? (
        <div className="v-skel">This year's chart could not be read just now.</div>
      ) : (
        <Skeleton label="Casting the chart of the year…" n={3} />
      )}

      {profile ? (
        <Reveal i={6}>
          <ul className="v-list">
            <li>
              <Row
                to={`/year/${profile.id}`}
                icon={<YearMark />}
                tone="gold"
                title="Your year ahead"
                sub="The next twelve months, month by month, as a short story"
              />
            </li>
          </ul>
        </Reveal>
      ) : null}

      <p className="v-foot">Tradition's reading of a chart, for reflection. Never a prediction or advice.</p>
    </Page>
  );
}
