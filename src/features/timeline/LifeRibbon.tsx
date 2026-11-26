// The life itself as one ribbon you can run a finger along: each chapter a span as long as its real
// years in its planet's colour, Saturn's long seasons hatched under it, the person's own events as
// pins above it, and a gold mark where they are now. One control (a slider), so one stop for the keyboard.
import { useRef } from "react";
import type { Chapter } from "../../engine/timeline";
import { YEAR_MS } from "../../engine/timeline";
import { ageAt, bare, yearOf } from "./words";

export interface Pin {
  id: string;
  atMs: number;
}

interface Props {
  /** The chapters the picture shows, in order from birth. */
  chapters: readonly Chapter[];
  birthMs: number;
  /** Where the picture ends. */
  endMs: number;
  nowMs: number;
  zone: string;
  /** Index of the chapter being read. */
  sel: number;
  onSel: (i: number) => void;
  /** Saturn's long seasons; undefined while they are being worked out. */
  seasons: ReadonlyArray<readonly [number, number]> | undefined;
  pins: readonly Pin[];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function chapterSpan(c: Chapter, birthMs: number, zone: string): string {
  return `${yearOf(c.startMs, zone)} to ${yearOf(c.endMs, zone)}, age ${ageAt(c.startMs, birthMs)} to ${ageAt(c.endMs, birthMs)}`;
}

export function LifeRibbon({ chapters, birthMs, endMs, nowMs, zone, sel, onSel, seasons, pins }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const span = Math.max(1, endMs - birthMs);
  const pct = (ms: number) => clamp(((ms - birthMs) / span) * 100, 0, 100);
  const years = Math.round(span / YEAR_MS);
  const cur = chapters[sel];
  const nowIn = nowMs >= birthMs && nowMs < endMs;
  const nowIdx = chapters.findIndex((c) => nowMs >= c.startMs && nowMs < c.endMs);
  if (!cur) return null;

  const pickAt = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return;
    const ms = birthMs + clamp((clientX - r.left) / r.width, 0, 0.999999) * span;
    const i = chapters.findIndex((c) => ms >= c.startMs && ms < c.endMs);
    if (i >= 0 && i !== sel) onSel(i);
  };

  const ticks: number[] = [];
  for (let a = 0; a <= years; a += 10) ticks.push(a);
  const labelled = (a: number) => a % 30 === 0 || a === years;
  const shown = (seasons ?? []).filter(([a, b]) => b > birthMs && a < endMs);

  return (
    <div className="tml-rib">
      <div
        ref={track}
        className="tml-rib__track"
        role="slider"
        tabIndex={0}
        aria-label={`The life as chapters, from birth to age ${years}. Move along it to read each chapter.`}
        aria-valuemin={1}
        aria-valuemax={chapters.length}
        aria-valuenow={sel + 1}
        aria-valuetext={`${bare(cur.lord)} chapter, ${chapterSpan(cur, birthMs, zone)}${sel === nowIdx ? ", running now" : ""}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          pickAt(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === "touch") pickAt(e.clientX);
        }}
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
          if (step) {
            e.preventDefault();
            onSel(clamp(sel + step, 0, chapters.length - 1));
          } else if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            onSel(e.key === "Home" ? 0 : chapters.length - 1);
          }
        }}
      >
        <span className="tml-rib__pins" aria-hidden="true">
          {pins.map((p) => (
            <i key={p.id} style={{ left: `${pct(p.atMs)}%` }} />
          ))}
        </span>
        <span className="tml-rib__spans" aria-hidden="true">
          {chapters.map((c, i) => (
            <i
              key={c.startMs}
              data-on={i === sel ? "" : undefined}
              style={
                {
                  left: `${pct(c.startMs)}%`,
                  width: `${pct(Math.min(c.endMs, endMs)) - pct(c.startMs)}%`,
                  "--c": `var(--g-${c.lord})`,
                  "--i": i,
                } as React.CSSProperties
              }
            >
              <b className="tml-rib__long">{bare(c.lord)}</b>
              <b className="tml-rib__short">{bare(c.lord).slice(0, 2)}</b>
            </i>
          ))}
        </span>
        <span className="tml-rib__seasons" aria-hidden="true">
          {shown.map(([a, b]) => (
            <i key={a} style={{ left: `${pct(a)}%`, width: `${pct(b) - pct(a)}%` }} />
          ))}
        </span>
        {nowIn ? (
          <span className="tml-rib__now" aria-hidden="true" style={{ left: `${pct(nowMs)}%` }}>
            <em>Now</em>
          </span>
        ) : null}
      </div>
      <div className="tml-rib__ages" aria-hidden="true">
        {ticks.map((a) => (
          <span key={a} data-end={a === 0 ? "first" : a === years ? "last" : undefined} style={{ left: `${(a / years) * 100}%` }}>
            {labelled(a) ? (a === 0 ? `Born ${yearOf(birthMs, zone)}` : a === years ? `Age ${a}` : a) : ""}
          </span>
        ))}
      </div>
      <p className="tml-rib__key">
        <span>Tap or slide along the ribbon.</span>
        {shown.length ? (
          <span>
            <i className="tml-rib__k tml-rib__k--season" aria-hidden="true" /> Saturn's long season (Sāḍe Sātī)
          </span>
        ) : null}
        {pins.length ? (
          <span>
            <i className="tml-rib__k tml-rib__k--pin" aria-hidden="true" /> Your events
          </span>
        ) : null}
      </p>
    </div>
  );
}
