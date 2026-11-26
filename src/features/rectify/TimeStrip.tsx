// The scanned hours as one strip you can run a finger along: each rising sign a span as long as its
// real minutes (in the colour of the planet that rules it, with its name on it), the edges at their
// real times, the Moon's star as a thin line under it, the recorded time marked in gold, and, when
// the person's events were tested, a row of bars saying how many fit at each time.
// One control (a slider), so it is one stop for the keyboard too.
import { useRef } from "react";
import { nakName } from "../../data/regional";
import { SIGN_LORD } from "../../data/tables/names";
import type { RectifyScan, ScanSample } from "../../engine/rectify";
import { formatClock12 } from "../../engine/time";
import type { Profile } from "../../engine/types";
import { clockText, shiftText, signWord } from "./words";

interface Props {
  scan: RectifyScan;
  /** The same window scanned against the events, when there are enough of them. */
  tested: RectifyScan | undefined;
  /** Index of the candidate time being read. */
  sel: number;
  onSel: (i: number) => void;
  tradition: Profile["tradition"];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function TimeStrip({ scan, tested, sel, onSel, tradition }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const { fromMin, toMin, stepMin } = scan.window;
  const span = Math.max(1, toMin - fromMin);
  const pct = (m: number) => clamp(((m - fromMin) / span) * 100, 0, 100);
  const n = scan.samples.length;
  const cur = scan.samples[sel];
  if (!cur) return null;
  const day = scan.timeUnknown;
  const judged = tested?.judged ?? 0;
  const bars = tested && judged > 0 ? tested.samples : null;

  const pickAt = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return;
    const i = clamp(Math.round(((clientX - r.left) / r.width) * (n - 1)), 0, n - 1);
    if (i !== sel) onSel(i);
  };
  // a quarter of an hour (or an hour, across a whole day) for Page Up and Page Down
  const leap = Math.max(1, Math.round((day ? 60 : 16) / stepMin));

  const edges = scan.lagnaBands.slice(1);
  const starEdges = scan.starBands.slice(1);
  // Time labels under the strip: the real edges for a few bands, the quarters of the day for many.
  const first = scan.samples[0] as ScanSample;
  const last = scan.samples[n - 1] as ScanSample;
  const ticks: Array<{ at: number; text: string; end?: "first" | "last" }> = [];
  if (day) {
    for (const s of scan.samples) {
      if (s.clock.mi !== 0 || s.clock.h % 6 !== 0) continue;
      ticks.push({
        at: s.offMin,
        text: s.clock.h === 0 ? "12 am" : s.clock.h === 12 ? "Noon" : formatClock12(s.clock.h, 0).replace(":00", ""),
        ...(s === first ? { end: "first" as const } : {}),
      });
    }
  } else {
    const room = (m: number) => edges.every((e) => Math.abs(pct(e.startMin) - pct(m)) > 21);
    if (room(fromMin)) ticks.push({ at: fromMin, text: formatClock12(first.clock.h, first.clock.mi), end: "first" });
    for (const e of edges) ticks.push({ at: e.startMin, text: formatClock12(e.start.h, e.start.mi) });
    if (room(toMin)) ticks.push({ at: toMin, text: formatClock12(last.clock.h, last.clock.mi), end: "last" });
  }

  const shift = day ? "" : shiftText(cur.offMin);
  const valueText = `${clockText(cur.clock)}${day ? "" : shift ? `, ${shift} than recorded` : ", the recorded time"}. ${signWord(cur.lagnaSign)} rising. Moon in ${nakName(cur.moonStar, tradition)}.`;

  return (
    <div className="rct-strip" data-bars={bars ? "" : undefined} data-day={day ? "" : undefined}>
      <div
        ref={track}
        className="rct-strip__track"
        role="slider"
        tabIndex={0}
        aria-label={`Birth times from ${clockText(first.clock)} to ${clockText(last.clock)}. Move along them to see what each would change.`}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={sel + 1}
        aria-valuetext={valueText}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          pickAt(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === "touch") pickAt(e.clientX);
        }}
        onKeyDown={(e) => {
          const step =
            e.key === "ArrowRight" || e.key === "ArrowUp"
              ? 1
              : e.key === "ArrowLeft" || e.key === "ArrowDown"
                ? -1
                : e.key === "PageUp"
                  ? leap
                  : e.key === "PageDown"
                    ? -leap
                    : 0;
          if (step) {
            e.preventDefault();
            onSel(clamp(sel + step, 0, n - 1));
          } else if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            onSel(e.key === "Home" ? 0 : n - 1);
          }
        }}
      >
        {bars ? (
          <span className="rct-strip__bars" aria-hidden="true">
            {bars.map((s) => (
              <i
                key={s.offMin}
                style={
                  {
                    left: `${pct(s.offMin - stepMin / 2)}%`,
                    width: `${(stepMin / span) * 100}%`,
                    "--h": (s.fits ?? 0) / judged,
                  } as React.CSSProperties
                }
              />
            ))}
          </span>
        ) : null}
        <span className="rct-strip__spans" aria-hidden="true">
          {scan.lagnaBands.map((b, i) => (
            <i
              key={b.startMin}
              data-on={cur.offMin >= b.startMin && (b.openEnd || cur.offMin < b.endMin) ? "" : undefined}
              style={
                {
                  left: `${pct(b.startMin)}%`,
                  width: `${pct(b.endMin) - pct(b.startMin)}%`,
                  "--c": `var(--g-${SIGN_LORD[b.value] ?? "SU"})`,
                  "--i": i,
                } as React.CSSProperties
              }
            >
              <b className="rct-strip__long">{signWord(b.value)}</b>
              <b className="rct-strip__short">{signWord(b.value).slice(0, 3)}</b>
            </i>
          ))}
        </span>
        <span className="rct-strip__moon" aria-hidden="true">
          {scan.starBands.map((b) => (
            <i key={b.startMin} style={{ left: `${pct(b.startMin)}%`, width: `${pct(b.endMin) - pct(b.startMin)}%` }} />
          ))}
          {starEdges.map((b) => (
            <em key={b.startMin} style={{ left: `${pct(b.startMin)}%` }} />
          ))}
        </span>
        <span
          className="rct-strip__rec"
          aria-hidden="true"
          style={{ left: `${pct(0)}%` }}
          data-side={pct(0) < 18 ? "left" : pct(0) > 82 ? "right" : undefined}
        >
          <em>{day ? "Noon, used now" : "Recorded"}</em>
        </span>
        <span className="rct-strip__thumb" aria-hidden="true" style={{ left: `${pct(cur.offMin)}%` }} />
      </div>
      <div className="rct-strip__ticks" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t.at} data-end={t.end} style={{ left: `${pct(t.at)}%` }}>
            {t.text}
          </span>
        ))}
      </div>
      <p className="rct-strip__key">
        <span>Tap or slide along the strip.</span>
        <span>
          <i className="rct-strip__k rct-strip__k--moon" aria-hidden="true" />
          {starEdges.length
            ? `The Moon's star changes at ${starEdges.map((b) => clockText(b.start)).join(", ")}`
            : `The Moon's star, ${nakName(scan.starBands[0]?.value ?? 0, tradition)} throughout`}
        </span>
        {bars ? (
          <span>
            <i className="rct-strip__k rct-strip__k--bars" aria-hidden="true" />
            Taller bar: more of your events fit
          </span>
        ) : null}
      </p>
    </div>
  );
}
