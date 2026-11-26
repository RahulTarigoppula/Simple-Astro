// The band's picture: the birth sky as a ring of twelve signs with the rising sign at the left, the
// line from Rāhu to Ketu drawn across it, the fuller half lightly shaded, the seven planets at their
// real longitudes, and Mars and its sign marked. One look shows Kāla Sarpa and Manglik.
import { GRAHA_ENGLISH, ORDINAL, SIGN_NAMES, SIGN_WESTERN } from "../../data/tables/names";
import { SEVEN } from "../../data/tables/rulership";
import type { NatalDoshas } from "../../engine/dosha";
import type { GrahaId, Patri } from "../../engine/types";

const C = 160;
const RING: [number, number] = [121, 154];
const R_NODE = 121;
const TRACKS = [93, 69, 45, 21] as const;
const ABBR: Record<GrahaId, string> = { SU: "Su", MO: "Mo", MA: "Ma", ME: "Me", JU: "Ju", VE: "Ve", SA: "Sa", RA: "Ra", KE: "Ke" };

const r2 = (n: number) => Math.round(n * 100) / 100;

interface Props {
  patri: Patri;
  natal: NatalDoshas;
}

export function DoshaPicture({ patri, natal }: Props) {
  const g = patri.grahas;
  const unknown = natal.timeUnknown;
  // The middle of the rising sign sits at nine o'clock; with no birth time, the zodiac starts there.
  const base = unknown ? 0 : patri.lagna.sign * 30 + 15;
  const pos = (lon: number, r: number): [number, number] => {
    const a = ((180 + lon - base) * Math.PI) / 180;
    return [r2(C + r * Math.cos(a)), r2(C - r * Math.sin(a))];
  };
  const seg = (i: number): string => {
    const [x0, y0] = pos(i * 30, RING[1]);
    const [x1, y1] = pos(i * 30 + 30, RING[1]);
    const [x2, y2] = pos(i * 30 + 30, RING[0]);
    const [x3, y3] = pos(i * 30, RING[0]);
    return `M${x0} ${y0}A${RING[1]} ${RING[1]} 0 0 0 ${x1} ${y1}L${x2} ${y2}A${RING[0]} ${RING[0]} 0 0 1 ${x3} ${y3}Z`;
  };

  const ra = g.RA.lonSidereal;
  const ke = g.KE.lonSidereal;
  const [rx, ry] = pos(ra, R_NODE);
  const [kx, ky] = pos(ke, R_NODE);
  const k = natal.kalaSarpa;
  // The fuller half: longitudes rise anticlockwise here, which is sweep 0 from Rāhu to Ketu.
  const half = `M${rx} ${ry}A${R_NODE} ${R_NODE} 0 0 ${k.side === "rahu-to-ketu" ? 0 : 1} ${kx} ${ky}Z`;

  // Planets that sit within 15° of the one before step inwards, so every one can be read.
  const order = [...SEVEN].sort((a, b) => g[a].lonSidereal - g[b].lonSidereal);
  let last = -999;
  let track = 0;
  const placed = order.map((id) => {
    const lon = g[id].lonSidereal;
    track = lon - last < 15 ? (track + 1) % TRACKS.length : 0;
    last = lon;
    const [x, y] = pos(lon, TRACKS[track] ?? TRACKS[0]);
    return { id, x, y };
  });

  const marsSign = g.MA.sign;
  const marsHouse = natal.kuja.houses.find((h) => h.ref === "lagna");
  const sides =
    k.inside.length === 7
      ? "all seven planets on one side of it"
      : `${k.inside.length} of the seven planets on one side of it${k.onAxis.length > 0 ? `, ${k.onAxis.length} on the line itself` : ""}`;
  const marsWords = marsHouse
    ? `Mars is in ${SIGN_NAMES[marsSign]}, the ${ORDINAL(marsHouse.house)} house from the rising sign`
    : `Mars is in ${SIGN_NAMES[marsSign]}`;
  const label = `The sky at birth as a ring of twelve signs${unknown ? "" : ", the rising sign at the left"}. The line from Rāhu to Ketu crosses it, with ${sides}. ${marsWords}.`;

  return (
    <figure className="ds-pic">
      <svg viewBox="0 0 320 320" role="img" aria-label={label}>
        {SIGN_WESTERN.map((name, i) => {
          const [lx, ly] = pos(i * 30 + 15, (RING[0] + RING[1]) / 2);
          const rising = !unknown && i === patri.lagna.sign;
          return (
            <g key={name} className={`ds-pic__sign${i === marsSign ? " is-mars" : ""}${rising ? " is-rising" : ""}`}>
              <path d={seg(i)} />
              <text x={lx} y={ly + 3.6}>
                {name.slice(0, 3)}
              </text>
            </g>
          );
        })}
        <path d={half} className="ds-pic__half" />
        <line x1={rx} y1={ry} x2={kx} y2={ky} className="ds-pic__axis" pathLength={1} />
        {(["RA", "KE"] as const).map((id) => {
          const [x, y] = id === "RA" ? [rx, ry] : [kx, ky];
          return (
            <g key={id} className="ds-pic__node">
              <circle cx={x} cy={y} r="12" />
              <text x={x} y={y + 3.6}>
                {ABBR[id]}
              </text>
            </g>
          );
        })}
        {placed.map(({ id, x, y }, i) => (
          <g key={id} className={`ds-pic__planet${id === "MA" ? " is-mars" : ""}`} style={{ animationDelay: `${420 + i * 70}ms` }}>
            {id === "MA" ? <circle cx={x} cy={y} r="15.5" className="ds-pic__halo" /> : null}
            <circle cx={x} cy={y} r="11.5" />
            <text x={x} y={y + 3.6}>
              {ABBR[id]}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="ds-pic__key">
        <span>
          <i className="ds-pic__sw ds-pic__sw--axis" aria-hidden="true" />
          The line from Rāhu to Ketu: {k.inside.length} of 7 planets on the shaded side
        </span>
        <span>
          <i className="ds-pic__sw ds-pic__sw--mars" aria-hidden="true" />
          {GRAHA_ENGLISH.MA}
          {marsHouse ? `, in the ${ORDINAL(marsHouse.house)} house` : ""} ({SIGN_NAMES[marsSign]})
        </span>
        {unknown ? null : (
          <span>
            <i className="ds-pic__sw ds-pic__sw--rising" aria-hidden="true" />
            Rising sign at the left ({SIGN_NAMES[patri.lagna.sign]})
          </span>
        )}
      </figcaption>
    </figure>
  );
}
