// The daylight of today as twelve planetary hours you can run a finger along: which are good, which
// to pause in, where "now" is. One control (a slider), so it is one stop for the keyboard too.
import { useMemo, useRef, useState } from "react";
import { ACTIVITIES, HORA_FOR } from "../../engine/pickday";
import type { GrahaId, Hora } from "../../engine/types";
import { bareClock, type Key, type Lang, span as spanL, translate, useT } from "../../i18n";
import { horaL } from "../../i18n/names";
import { english } from "../forecast/util";
import "./day.css";

type Kind = "good" | "pause" | "plain";

interface Props {
  /** The twelve hours of daylight, sunrise to sunset. */
  hours: readonly Hora[];
  /** The hours the day guide calls good. */
  good: ReadonlyArray<{ startMs: number }>;
  /** Rāhu Kāla. */
  avoid: readonly [number, number];
  nowMs: number;
  zone: string;
}

/** What tradition gives an hour's planet to, in the words of "Pick a good day". */
function suits(lord: GrahaId, lang: Lang): string {
  const names = ACTIVITIES.filter((a) => HORA_FOR[a.id].includes(lord)).map((a) =>
    lang === "en" ? a.label.toLowerCase() : translate(lang, `act.${a.id}` as Key),
  );
  return names.length ? translate(lang, "tl.suits", { list: names.slice(0, 3).join(", ") }) : "";
}

export function hourKind(h: Hora, good: ReadonlyArray<{ startMs: number }>, avoid: readonly [number, number]): Kind {
  if (h.startMs < avoid[1] && h.endMs > avoid[0]) return "pause";
  return good.some((g) => g.startMs === h.startMs) ? "good" : "plain";
}

const KIND_KEY: Record<Kind, Key> = { good: "tl.kind.good", pause: "tl.kind.pause", plain: "tl.kind.plain" };

export function DayTimeline({ hours, good, avoid, nowMs, zone }: Props) {
  const first = hours[0];
  const last = hours[hours.length - 1];
  const nowIdx = hours.findIndex((h) => nowMs >= h.startMs && nowMs < h.endMs);
  // Until a finger chooses an hour the timeline follows the clock (or shows the first good hour at night).
  const [picked, setPicked] = useState<number | null>(null);
  const firstGood = useMemo(() => hours.findIndex((h) => hourKind(h, good, avoid) === "good"), [hours, good, avoid]);
  const track = useRef<HTMLDivElement>(null);
  const { t, lang } = useT();
  if (!first || !last) return null;
  const sel = Math.min(hours.length - 1, picked ?? (nowIdx >= 0 ? nowIdx : Math.max(0, firstGood)));
  const h = hours[sel] as Hora;
  const kind = hourKind(h, good, avoid);
  const span = last.endMs - first.startMs;
  const at = (ms: number) => `${Math.max(0, Math.min(100, ((ms - first.startMs) / span) * 100))}%`;
  const isNow = sel === nowIdx;
  const head = `${isNow ? t("tl.now") : ""}${spanL(lang, h.startMs, h.endMs, zone)}`;
  const planet = horaL(lang, h.lord, english(h.lord));
  const detail =
    kind === "pause" ? t("tl.rahu", { span: spanL(lang, avoid[0], avoid[1], zone) }) : kind === "good" ? suits(h.lord, lang) : t("tl.fine");

  const pickAt = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return;
    const i = Math.floor(((clientX - r.left) / r.width) * hours.length);
    setPicked(Math.max(0, Math.min(hours.length - 1, i)));
  };

  return (
    <div className="tl">
      <div
        ref={track}
        className="tl__track"
        role="slider"
        tabIndex={0}
        aria-label={t("tl.aria")}
        aria-valuemin={1}
        aria-valuemax={hours.length}
        aria-valuenow={sel + 1}
        aria-valuetext={t("tl.value", { span: spanL(lang, h.startMs, h.endMs, zone), planet, kind: t(KIND_KEY[kind]) })}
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
            setPicked(Math.max(0, Math.min(hours.length - 1, sel + step)));
          } else if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            setPicked(e.key === "Home" ? 0 : hours.length - 1);
          }
        }}
      >
        <span className="tl__segs" aria-hidden="true">
          {hours.map((x, i) => (
            <i key={x.startMs} data-kind={hourKind(x, good, avoid)} data-on={i === sel ? "" : undefined} />
          ))}
        </span>
        <span className="tl__rahu" aria-hidden="true" style={{ left: at(avoid[0]), right: `calc(100% - ${at(avoid[1])})` }} />
        {nowIdx >= 0 ? <span className="tl__now" aria-hidden="true" style={{ left: at(nowMs) }} /> : null}
      </div>
      <div className="tl__ends" aria-hidden="true">
        <span>{bareClock(lang, first.startMs, zone)}</span>
        <span>{t("tl.tap")}</span>
        <span>{bareClock(lang, last.endMs, zone)}</span>
      </div>
      <p className="tl__detail" data-kind={kind} aria-live="polite">
        <b>{head}</b>
        <span className="tl__what">
          <i aria-hidden="true" />
          {t("tl.what", { kind: t(KIND_KEY[kind]), planet })}
        </span>
        {detail ? <span className="tl__why">{detail}</span> : null}
      </p>
      {picked !== null && nowIdx >= 0 && picked !== nowIdx ? (
        <button type="button" className="tl__back" onClick={() => setPicked(null)}>
          {t("tl.back")}
        </button>
      ) : null}
    </div>
  );
}
