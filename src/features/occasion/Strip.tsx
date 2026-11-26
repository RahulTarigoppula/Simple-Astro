// The window as a picture: one dot per civil day, weeks as columns (Monday at the top), months
// named along the top. A dot is as large and as bright as the day's score; a day a rule excludes is
// a small hollow ring; the best dates wear a gold ring. The whole strip is one control: touch a day
// to select it, or move with the arrow keys.
import { DateTime } from "luxon";
import { useMemo } from "react";
import type { OccasionDay } from "../../engine/occasion";
import { safeZone } from "../../engine/time";
import { fmt } from "../forecast/util";
import { wordOf } from "./text";

interface Cell {
  i: number;
  col: number;
  row: number;
  d: OccasionDay;
}
interface Band {
  start: number;
  cols: number;
  cells: Cell[];
  months: Array<{ col: number; text: string; lead?: boolean }>;
}

/** Weeks per band: a year is drawn as two bands so a dot stays large enough to touch. */
const MAX_COLS = 30;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function layout(days: readonly OccasionDay[], zone: string): { bands: Band[]; per: number } {
  const first = days[0];
  if (!first) return { bands: [], per: 0 };
  const z = safeZone(zone);
  const off = (first.sky.weekday + 6) % 7;
  const cols = Math.ceil((days.length + off) / 7);
  const count = cols > MAX_COLS ? 2 : 1;
  const per = Math.ceil(cols / count);
  const bands: Band[] = Array.from({ length: count }, (_, b) => ({ start: b * per, cols: per, cells: [], months: [] }));
  days.forEach((d, i) => {
    const col = Math.floor((i + off) / 7);
    const band = bands[Math.min(count - 1, Math.floor(col / per))] as Band;
    band.cells.push({ i, col: col - band.start, row: (i + off) % 7, d });
    const dt = DateTime.fromMillis(d.noonMs, { zone: z });
    const at = col - band.start;
    const last = band.months[band.months.length - 1];
    if (dt.day === 1) {
      const text = dt.toFormat(dt.month === 1 ? "yyyy" : "LLL");
      // the opening label of a band names a month already running; a month that starts within
      // three weeks of it takes its place
      if (last?.lead && at - last.col < 3) band.months[band.months.length - 1] = { col: at, text };
      else band.months.push({ col: at, text });
    } else if (!last && band.cells.length === 1) {
      band.months.push({ col: at, text: dt.toFormat("LLL"), lead: true });
    }
  });
  return { bands, per };
}

const vars = (o: Record<string, string | number>) => o as React.CSSProperties;

export function Strip({
  days,
  zone,
  marks,
  selected,
  onSelect,
  weekendsOnly,
  label,
}: {
  days: readonly OccasionDay[];
  zone: string;
  /** The best dates (their `startMs`), ringed in gold. */
  marks: ReadonlySet<number>;
  selected: number | null;
  onSelect: (startMs: number) => void;
  weekendsOnly: boolean;
  label: string;
}) {
  const { bands, per } = useMemo(() => layout(days, zone), [days, zone]);
  const at = Math.max(
    0,
    days.findIndex((d) => d.startMs === selected),
  );
  const sel = days[at];
  const move = (to: number) => {
    const d = days[Math.max(0, Math.min(days.length - 1, to))];
    if (d) onSelect(d.startMs);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step =
      e.key === "ArrowRight"
        ? 7
        : e.key === "ArrowLeft"
          ? -7
          : e.key === "ArrowDown"
            ? 1
            : e.key === "ArrowUp"
              ? -1
              : e.key === "PageDown"
                ? 28
                : e.key === "PageUp"
                  ? -28
                  : 0;
    if (step) {
      e.preventDefault();
      move(at + step);
    } else if (e.key === "Home") {
      e.preventDefault();
      move(0);
    } else if (e.key === "End") {
      e.preventDefault();
      move(days.length - 1);
    }
  };
  const onClick = (e: React.MouseEvent) => {
    const hit = (e.target as HTMLElement).closest<HTMLElement>("[data-i]");
    const d = hit ? days[Number(hit.dataset.i)] : undefined;
    if (d) onSelect(d.startMs);
  };
  if (!sel) return null;
  return (
    <div
      className="oc-strip"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={days.length - 1}
      aria-valuenow={at}
      aria-valuetext={`${fmt(sel.noonMs, zone, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(",", "")}, ${wordOf(sel)}`}
      data-weekends={weekendsOnly || undefined}
      style={vars({ "--cols": per })}
      onKeyDown={onKey}
      onClick={onClick}
    >
      {bands.map((band) => (
        <div key={band.start} className="oc-strip__band" aria-hidden="true">
          {band.months.map((m) => (
            <span key={`${m.col}${m.text}`} className="oc-strip__month" style={vars({ gridColumn: `${m.col + 2} / span 4` })}>
              {m.text}
            </span>
          ))}
          {WEEKDAYS.map((w, r) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: seven fixed weekday letters
            <span key={r} className="oc-strip__wd" data-end={r > 4 || undefined} style={vars({ gridRow: r + 2 })}>
              {w}
            </span>
          ))}
          {band.cells.map((c) => (
            <i
              key={c.d.startMs}
              data-i={c.i}
              data-t={c.d.excluded.length ? "out" : c.d.tone}
              data-best={marks.has(c.d.startMs) || undefined}
              data-sel={c.d.startMs === sel.startMs || undefined}
              data-now={c.i === 0 || undefined}
              data-end={c.row > 4 || undefined}
              style={vars({
                gridColumn: c.col + 2,
                gridRow: c.row + 2,
                "--s": c.d.excluded.length ? 0 : Number(c.d.score.toFixed(2)),
                "--d": `${Math.round((c.i / days.length) * 600)}ms`,
              })}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
