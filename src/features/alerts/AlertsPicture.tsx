// The band's picture: the zodiac as a ring with the person's Moon sign at the top, and Saturn,
// Jupiter, Rāhu and Ketu where they really are today, each with an arrow to the edge of the sign it
// crosses into next and the date it crosses. Everything is drawn from the engine's positions.
import { GRAHA_ENGLISH, ORDINAL, SIGN_WESTERN } from "../../data/tables/names";
import type { AlertsRead, SlowMover } from "../../engine/alerts";
import { fmt } from "../forecast/util";

const C = 172;
const RING: [number, number] = [134, 168];
const TRACK: Record<SlowMover["id"], number> = { SA: 110, JU: 86, RA: 62, KE: 62 };
const DISC = 11.5;
const ABBR: Record<SlowMover["id"], string> = { SA: "Sa", JU: "Ju", RA: "Ra", KE: "Ke" };
const DAY = 86_400_000;

const r2 = (n: number) => Math.round(n * 100) / 100;
const deg = (px: number, r: number) => (px / r) * (180 / Math.PI);

/** "3 Jun" inside the coming year, "Jun 2028" beyond it. */
export const crossingDate = (ms: number, nowMs: number, zone: string): string =>
  ms - nowMs < 330 * DAY ? fmt(ms, zone, { day: "numeric", month: "short" }) : fmt(ms, zone, { month: "short", year: "numeric" });

interface Props {
  read: AlertsRead;
  zone: string;
  nowMs: number;
  /** The planet of the headline change, drawn brighter. */
  top?: string | undefined;
}

export function AlertsPicture({ read, zone, nowMs, top }: Props) {
  const moon = read.moonSign;
  // The middle of the Moon sign sits at twelve o'clock; longitude grows anticlockwise.
  const pos = (lon: number, r: number): [number, number] => {
    const a = ((90 + lon - (moon * 30 + 15)) * Math.PI) / 180;
    return [r2(C + r * Math.cos(a)), r2(C - r * Math.sin(a))];
  };
  const seg = (i: number): string => {
    const [x0, y0] = pos(i * 30, RING[1]);
    const [x1, y1] = pos(i * 30 + 30, RING[1]);
    const [x2, y2] = pos(i * 30 + 30, RING[0]);
    const [x3, y3] = pos(i * 30, RING[0]);
    return `M${x0} ${y0}A${RING[1]} ${RING[1]} 0 0 0 ${x1} ${y1}L${x2} ${y2}A${RING[0]} ${RING[0]} 0 0 1 ${x3} ${y3}Z`;
  };

  const drawn = read.movers.map((m) => {
    const r = TRACK[m.id];
    const [x, y] = pos(m.lon, r);
    if (!m.next) return { m, x, y, arrow: null };
    // Forward into the next sign, or backward into the one before.
    const forward = m.next.sign === (m.sign + 1) % 12;
    const dir = forward ? 1 : -1;
    const edge = forward ? (m.sign + 1) * 30 : m.sign * 30;
    const start = m.lon + dir * deg(DISC + 3, r);
    const gap = dir * (edge - m.lon);
    const end = m.lon + dir * Math.max(gap + deg(7, r), deg(DISC + 17, r));
    const [sx, sy] = pos(start, r);
    const [ex, ey] = pos(end, r);
    // The head: a small triangle lying along the track.
    const [bx, by] = pos(end - dir * deg(7, r), r + 4.2);
    const [cx, cy] = pos(end - dir * deg(7, r), r - 4.2);
    const [lx, ly] = pos(end + dir * deg(20, r), r);
    return {
      m,
      x,
      y,
      arrow: {
        d: `M${sx} ${sy}A${r} ${r} 0 0 ${forward ? 0 : 1} ${ex} ${ey}`,
        head: `M${ex} ${ey}L${bx} ${by}L${cx} ${cy}Z`,
        lx,
        ly,
        label: crossingDate(m.next.ms, nowMs, zone),
      },
    };
  });

  const say = (m: SlowMover): string =>
    `${GRAHA_ENGLISH[m.id]} is in ${SIGN_WESTERN[m.sign]}, your ${ORDINAL(m.houseFromMoon)} house from the Moon${
      m.next
        ? `, and moves into ${SIGN_WESTERN[m.next.sign]} on ${fmt(m.next.ms, zone, { day: "numeric", month: "long", year: "numeric" })}`
        : ""
    }`;
  const label = `The zodiac as a ring, with your Moon sign, ${SIGN_WESTERN[moon]}, at the top. ${read.movers.map(say).join(". ")}.`;

  return (
    <figure className="al-pic">
      <svg viewBox="0 0 344 344" role="img" aria-label={label}>
        {SIGN_WESTERN.map((name, i) => {
          const [lx, ly] = pos(i * 30 + 15, (RING[0] + RING[1]) / 2);
          return (
            <g key={name} className={`al-pic__sign${i === moon ? " is-moon" : ""}`}>
              <path d={seg(i)} />
              <text x={lx} y={ly + 3.8}>
                {name.slice(0, 3)}
              </text>
            </g>
          );
        })}
        <g className="al-pic__centre">
          <circle cx={C} cy={C} r="30" />
          <text x={C} y={C - 3}>
            Your Moon
          </text>
          <text x={C} y={C + 12} className="al-pic__moonsign">
            {SIGN_WESTERN[moon]}
          </text>
        </g>
        {drawn.map(({ m, arrow }, i) =>
          arrow ? (
            <g key={`a-${m.id}`} className={`al-pic__go${m.id === top ? " is-top" : ""}`} style={{ animationDelay: `${300 + i * 120}ms` }}>
              <path d={arrow.d} className="al-pic__arc" pathLength={1} />
              <path d={arrow.head} className="al-pic__head" />
              <text x={arrow.lx} y={arrow.ly + 3.6}>
                {arrow.label}
              </text>
            </g>
          ) : null,
        )}
        {drawn.map(({ m, x, y }) => (
          <g key={m.id} className={`al-pic__planet${m.id === top ? " is-top" : ""}`}>
            <circle cx={x} cy={y} r={DISC} />
            <text x={x} y={y + 3.6}>
              {ABBR[m.id]}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="al-pic__key">
        {read.movers
          .filter((m) => m.id !== "KE")
          .map((m) => {
            const ketu = m.id === "RA" ? read.movers.find((k) => k.id === "KE") : undefined;
            return (
              <span key={m.id} className={m.id === top ? "is-top" : undefined}>
                <i className="al-pic__sw" aria-hidden="true">
                  {ABBR[m.id]}
                </i>
                <span>
                  <b>{GRAHA_ENGLISH[m.id]}</b> in {SIGN_WESTERN[m.sign]}
                  {ketu ? ` and Ketu in ${SIGN_WESTERN[ketu.sign]}` : ""}
                  {m.next
                    ? `, into ${SIGN_WESTERN[m.next.sign]}${ketu?.next ? ` and ${SIGN_WESTERN[ketu.next.sign]}` : ""} on ${fmt(m.next.ms, zone, { day: "numeric", month: "short", year: "numeric" })}`
                    : ""}
                </span>
              </span>
            );
          })}
      </figcaption>
    </figure>
  );
}
