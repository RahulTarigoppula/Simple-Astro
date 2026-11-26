// The band's picture: the birth star's own stretch of sky. The catalogue's real stars around the
// 13°20′ of one birth star, facing the zodiac (east on the left), the stretch cut into its four
// quarters with the sound of each written under it, the chosen quarter lit, and, for a saved person,
// the Moon at the place it truly stood at birth. Nothing here is scattered for effect.
import { useMemo } from "react";
import { type EclStar, useSkyStars } from "../explore/SkyArt";

const W = 400;
const H = 208;
const NAK = 360 / 27;
const PADA = NAK / 4;
const SPAN = 25; // degrees of longitude across the picture
const K = W / SPAN; // px per degree, the same both ways: the sky is not stretched
const TOP = 22; // room for the star's name
const FOOT = 40; // room for the quarter numbers and sounds
const MID = TOP + (H - TOP - FOOT) / 2;

const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

interface Props {
  /** 0 Aśvinī … 26 Revatī. */
  nak: number;
  /** The quarter that is lit, 1 to 4. */
  pada: 1 | 2 | 3 | 4;
  /** The four sounds, quarter 1 first. */
  sounds: readonly string[];
  /** The star's name, written over its stretch. */
  name: string;
  /** Where the Moon stood at birth: sidereal longitude and ecliptic latitude, degrees. */
  moon?: { lon: number; lat: number } | undefined;
  label: string;
}

export function NameSky({ nak, pada, sounds, name, moon, label }: Props) {
  const all = useSkyStars();
  const from = nak * NAK;
  const centre = from + NAK / 2;
  const X = (lon: number) => W / 2 - wrap(lon - centre) * K;
  const Y = (lat: number) => MID - lat * K;
  const maxLat = (H - TOP - FOOT) / 2 / K;

  const stars = useMemo(() => {
    if (!all) return [];
    const out: Array<EclStar & { x: number; y: number; inside: boolean }> = [];
    for (const s of all) {
      const dx = wrap(s.lam - centre);
      if (Math.abs(dx) > SPAN / 2 || Math.abs(s.bet) > maxLat) continue;
      out.push({ ...s, x: W / 2 - dx * K, y: MID - s.bet * K, inside: Math.abs(dx) <= NAK / 2 });
      if (out.length >= 160) break;
    }
    return out;
  }, [all, centre, maxLat]);

  const edges = [0, 1, 2, 3, 4].map((i) => X(from + i * PADA));
  const litL = X(from + pada * PADA);
  const litR = X(from + (pada - 1) * PADA);
  const moonIn = moon && Math.abs(wrap(moon.lon - centre)) < SPAN / 2 - 1 && Math.abs(moon.lat) < maxLat;

  return (
    <svg className="nm-sky" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <rect x={litL} y={TOP} width={litR - litL} height={H - TOP - 6} rx="10" className="nm-sky__lit" />
      <line x1="0" y1={MID} x2={W} y2={MID} className="nm-sky__ecl" />
      {edges.map((x, i) => (
        <line
          key={x}
          x1={x}
          y1={TOP + 4}
          x2={x}
          y2={H - FOOT + 4}
          className={i === 0 || i === 4 ? "nm-sky__edge is-outer" : "nm-sky__edge"}
        />
      ))}
      <text x={W / 2} y="13" textAnchor="middle" className="nm-sky__nak">
        {name}
      </text>
      <g className="nm-sky__stars">
        {stars.map((s) => (
          <circle
            key={s.k}
            cx={s.x.toFixed(1)}
            cy={s.y.toFixed(1)}
            r={Math.max(0.8, 4.3 - 0.6 * s.mag).toFixed(2)}
            className={s.mag < 3.6 ? "nm-sky__star is-bright" : "nm-sky__star"}
            style={{ opacity: Math.min(1, Math.max(0.5, 1.2 - s.mag / 7)) * (s.inside ? 1 : 0.55) }}
          />
        ))}
      </g>
      {moonIn && moon ? (
        <g transform={`translate(${X(moon.lon).toFixed(1)} ${Y(moon.lat).toFixed(1)})`}>
          <circle r="15" className="nm-sky__moonglow" />
          <circle r="6.5" className="nm-sky__moon" />
          <text y="-12" textAnchor="middle" className="nm-sky__moonlabel">
            Moon at birth
          </text>
        </g>
      ) : null}
      {([1, 2, 3, 4] as const).map((p) => {
        const x = X(from + (p - 0.5) * PADA);
        const on = p === pada;
        return (
          <g key={p} className={on ? "nm-sky__q is-on" : "nm-sky__q"}>
            <text x={x} y={H - FOOT + 17} textAnchor="middle" className="nm-sky__qn">
              {p}
            </text>
            <text x={x} y={H - 10} textAnchor="middle" className="nm-sky__qs">
              {sounds[p - 1]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
