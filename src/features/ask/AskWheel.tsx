// The picture on the Ask band: the person's own chart as a ring of twelve houses, every planet at
// its real place, with the houses and planets the question looks at lit. Jupiter and Saturn ride an
// outer track where they are today. Nothing here is decoration: every mark is a number from the chart.
import { motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";
import { GRAHA_IDS, type GrahaId, type Patri, type SignIdx } from "../../engine/types";

const C = 170;
const R_ORBIT = 157;
const R_OUT = 138;
const R_IN = 62;
const TRACKS = [124, 106, 89, 74];
const ABBR: Record<GrahaId, string> = { SU: "Su", MO: "Mo", MA: "Ma", ME: "Me", JU: "Ju", VE: "Ve", SA: "Sa", RA: "Ra", KE: "Ke" };
const EASE = [0.22, 0.8, 0.2, 1] as const;

const norm = (x: number) => ((x % 360) + 360) % 360;
/** House 1 begins at the left (the eastern horizon) and the houses run anticlockwise, as the sky does. */
function at(rel: number, r: number): [number, number] {
  const a = ((180 + rel) * Math.PI) / 180;
  return [C + r * Math.cos(a), C - r * Math.sin(a)];
}
const f = (n: number) => n.toFixed(1);
function wedge(house: number): string {
  const a0 = (house - 1) * 30;
  const a1 = house * 30;
  const [x0, y0] = at(a0, R_OUT);
  const [x1, y1] = at(a1, R_OUT);
  const [x2, y2] = at(a1, R_IN);
  const [x3, y3] = at(a0, R_IN);
  return `M${f(x0)} ${f(y0)}A${R_OUT} ${R_OUT} 0 0 0 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${R_IN} ${R_IN} 0 0 1 ${f(x3)} ${f(y3)}Z`;
}

export interface WheelProps {
  patri: Patri;
  /** The sign that is house 1 of the ring: the rising sign, or the Moon sign when the birth time is unknown. */
  firstSign: SignIdx;
  /** Houses to light, the main one first. */
  houses: readonly number[];
  /** Planets of the birth chart to light. */
  grahas: readonly GrahaId[];
  /** Jupiter's and Saturn's sidereal longitude today; left out while they are being worked out. */
  jupiterLon?: number | undefined;
  saturnLon?: number | undefined;
  /** What the middle says: one large word and a small line under it. */
  big: string;
  small: string;
  /** The picture in words. */
  label: string;
}

export function AskWheel({ patri, firstSign, houses, grahas, jupiterLon, saturnLon, big, small, label }: WheelProps) {
  const still = useReducedMotion();
  const lon0 = firstSign * 30;

  // Planets that share a few degrees step inwards, one track each, so no two labels sit on each other.
  const placed = useMemo(() => {
    const order = [...GRAHA_IDS].sort((a, b) => norm(patri.grahas[a].lonSidereal - lon0) - norm(patri.grahas[b].lonSidereal - lon0));
    const last: number[] = TRACKS.map(() => -999);
    return order.map((id) => {
      const rel = norm(patri.grahas[id].lonSidereal - lon0);
      let t = last.findIndex((l) => rel - l >= 13);
      if (t < 0) t = TRACKS.length - 1;
      last[t] = rel;
      const [x, y] = at(rel, TRACKS[t] ?? 124);
      return { id, x, y };
    });
  }, [patri, lon0]);

  const slow = useMemo(() => {
    if (jupiterLon == null || saturnLon == null) return [];
    let ju = norm(jupiterLon - lon0);
    let sa = norm(saturnLon - lon0);
    // side by side when they are within a few degrees of each other
    const d = ((sa - ju + 540) % 360) - 180;
    if (Math.abs(d) < 9) {
      const push = (9 - Math.abs(d)) / 2;
      ju -= Math.sign(d || 1) * push;
      sa += Math.sign(d || 1) * push;
    }
    return [
      { id: "JU" as const, at: at(ju, R_ORBIT) },
      { id: "SA" as const, at: at(sa, R_ORBIT) },
    ];
  }, [jupiterLon, saturnLon, lon0]);

  const main = houses[0];
  return (
    <svg className="ask-wheel" viewBox="0 0 340 340" role="img" aria-label={label}>
      <motion.circle
        className="ask-wheel__orbit"
        cx={C}
        cy={C}
        r={R_ORBIT}
        initial={still ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1.1, ease: EASE }}
      />
      {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
        <path key={h} className="ask-wheel__house" d={wedge(h)} data-lit={houses.includes(h) ? (h === main ? "main" : "on") : undefined} />
      ))}
      {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => {
        const [x, y] = at(h * 30 - 15, R_IN - 11);
        return (
          <text key={h} className="ask-wheel__num" x={f(x)} y={f(y)} data-lit={houses.includes(h) || undefined}>
            {h}
          </text>
        );
      })}
      {placed.map((p, i) => {
        const lit = grahas.includes(p.id);
        return (
          <motion.g
            key={p.id}
            className="ask-wheel__graha"
            data-lit={lit || undefined}
            initial={still ? false : { opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.25 + i * 0.05, ease: EASE }}
            style={{ transformOrigin: `${f(p.x)}px ${f(p.y)}px`, transformBox: "view-box" }}
          >
            <circle cx={f(p.x)} cy={f(p.y)} r={lit ? 11.5 : 9.5} />
            <text x={f(p.x)} y={f(p.y)}>
              {ABBR[p.id]}
            </text>
          </motion.g>
        );
      })}
      {slow.map((s, i) => (
        <motion.g
          key={s.id}
          className="ask-wheel__slow"
          initial={still ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.7 + i * 0.12, ease: EASE }}
        >
          <circle cx={f(s.at[0])} cy={f(s.at[1])} r="11" />
          <text x={f(s.at[0])} y={f(s.at[1])}>
            {ABBR[s.id]}
          </text>
        </motion.g>
      ))}
      <text className="ask-wheel__big" x={C} y={C - 2}>
        {big}
      </text>
      <text className="ask-wheel__small" x={C} y={C + 17}>
        {small}
      </text>
    </svg>
  );
}
