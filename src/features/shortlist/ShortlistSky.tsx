// The comparison as a picture: the person as the warm disc in the middle (the first disc of the Match
// screen's two), and each candidate as a pale disc around them. How near a disc stands, and how
// brightly it glows, is that pair's real match score: 100 would touch the centre, 0 sits on the outer ring.
import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

export interface SkyBody {
  id: string;
  name: string;
  /** The match score, 0 to 100. */
  score: number;
}

const W = 360;
const H = 330;
const CX = W / 2;
const CY = 158;
const CORE = 27;
/** Centre-to-centre distance at a score of 100 and of 0. */
const NEAR = 54;
const FAR = 124;
const EASE = [0.22, 0.8, 0.2, 1] as const;
/** More than this and the picture would be a crowd: the rest are in the list below. */
export const SKY_MAX = 12;

/** How far from the person a body of this score stands, in picture units. */
export function orbitOf(score: number): number {
  const s = Math.min(100, Math.max(0, score));
  return NEAR + (1 - s / 100) * (FAR - NEAR);
}

const initial = (name: string) => (name.trim()[0] ?? "?").toUpperCase();
const first = (name: string) => name.trim().split(/\s+/)[0] ?? "";

interface SkyProps {
  person: string;
  /** Ranked, best first. Only the first twelve are drawn. */
  bodies: readonly SkyBody[];
  /** Accessible name; the words beside the picture carry the same facts. */
  label: string;
}

export function ShortlistSky({ person, bodies, label }: SkyProps) {
  const uid = useId().replace(/:/g, "");
  const still = useReducedMotion();
  const shown = bodies.slice(0, SKY_MAX);
  const n = shown.length;
  const r = n <= 4 ? 19 : n <= 8 ? 16 : 13;
  const named = n <= 8;
  const start = n <= 2 ? -35 : -90;

  return (
    <svg className="sl-sky" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        <radialGradient id={`sl-core-${uid}`} cx="0.38" cy="0.3" r="0.9">
          <stop offset="0" stopColor="var(--star)" stopOpacity="0.98" />
          <stop offset="0.5" className="sl-sky__sun" stopOpacity="0.97" />
          <stop offset="1" className="sl-sky__sun" stopOpacity="0.86" />
        </radialGradient>
        <radialGradient id={`sl-halo-${uid}`}>
          <stop offset="0.3" className="sl-sky__sun" stopOpacity="0.3" />
          <stop offset="1" className="sl-sky__sun" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`sl-glow-${uid}`}>
          <stop offset="0.35" className="sl-sky__moon" stopOpacity="0.7" />
          <stop offset="1" className="sl-sky__moon" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* the scale: 75, 50 and 25 of 100, and the outer edge at 0 */}
      {[75, 50, 25, 0].map((s) => (
        <circle key={s} cx={CX} cy={CY} r={orbitOf(s)} className={s === 0 ? "sl-sky__ring sl-sky__ring--edge" : "sl-sky__ring"} />
      ))}

      {shown.map((b, i) => {
        const a = ((start + (i * 360) / n) * Math.PI) / 180;
        const d = orbitOf(b.score);
        const x = CX + d * Math.cos(a);
        const y = CY + d * Math.sin(a);
        const lit = Math.min(100, Math.max(0, b.score)) / 100;
        const nm = first(b.name);
        const short = nm.length > 9 ? `${nm.slice(0, 8)}…` : nm;
        // names sit under a disc, except near the bottom edge of the upper half where they would cross the centre
        const below = y >= CY - 6 || d > NEAR + 36;
        return (
          <motion.g
            key={b.id}
            initial={still ? false : { opacity: 0, x: (x - CX) * 0.45, y: (y - CY) * 0.45 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={{ duration: 0.9, delay: 0.15 + i * 0.07, ease: EASE }}
          >
            <line className="sl-sky__thread" x1={CX} y1={CY} x2={x} y2={y} style={{ strokeOpacity: 0.14 + lit * 0.4 }} />
            <circle cx={x} cy={y} r={r * (1.5 + lit)} fill={`url(#sl-glow-${uid})`} opacity={0.12 + lit * 0.75} />
            <circle className="sl-sky__body" cx={x} cy={y} r={r} style={{ fillOpacity: 0.5 + lit * 0.5 }} />
            <text className="sl-sky__initial" x={x} y={y} dy="0.36em" style={{ fontSize: r * 0.95 }}>
              {initial(b.name)}
            </text>
            {named ? (
              <text className="sl-sky__name" x={x} y={below ? y + r + 14 : y - r - 7}>
                {short} <tspan className="sl-sky__num">{b.score}</tspan>
              </text>
            ) : null}
          </motion.g>
        );
      })}

      <circle cx={CX} cy={CY} r={CORE * 1.9} fill={`url(#sl-halo-${uid})`} />
      <circle cx={CX} cy={CY} r={CORE} fill={`url(#sl-core-${uid})`} />
      <circle cx={CX} cy={CY} r={CORE - 0.75} className="sl-sky__rim" />
      <text className="sl-sky__initial sl-sky__initial--core" x={CX} y={CY} dy="0.36em">
        {initial(person)}
      </text>
    </svg>
  );
}
