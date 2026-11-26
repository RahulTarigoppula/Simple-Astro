// The month leaf: a Gregorian grid (Sunday first, the place's calendar) where each date carries its
// sunrise tithi, a small Moon, and marks for Ekādaśī, Pūrṇimā, Amāvasyā and saṅkrānti. A grid in
// the ARIA sense: one tab stop, arrows move a day or a week, PageUp/PageDown turn the month.
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "../../components/ui/Page";
import { NAKSHATRA_DEV, NAKSHATRA_NAMES, SIGN_DEV, SIGN_NAMES } from "../../data/tables/names";
import { type CalendarPlace, monthCalendar } from "../../engine/calendar";
import { tithiOf } from "../../engine/panchang";
import { daysInMonth } from "../../engine/time";
import type { CalendarDay, EnginePreset, MonthCalendar } from "../../engine/types";
import { civilDate, type Lang, rich, translate, useT } from "../../i18n";
import { type AlmClock, almClock } from "../../i18n/almanac";
import { nakL, rashiL, tithiL, weekdayL, weekdayShortL } from "../../i18n/names";
import { MoonFace } from "./moon";
import type { ZoneClock } from "./zone";

export interface Ymd {
  y: number;
  m: number; // 1..12
  d: number;
}

/** "5↑", "11↓", "Full", "New": the tithi at sunrise, in plain words. */
export function tithiPlain(index: number): string {
  if (index === 15) return "Full";
  if (index === 30) return "New";
  return `${((index - 1) % 15) + 1}${index < 15 ? "↑" : "↓"}`;
}

const WEEK = [
  ["Su", "Sunday"],
  ["Mo", "Monday"],
  ["Tu", "Tuesday"],
  ["We", "Wednesday"],
  ["Th", "Thursday"],
  ["Fr", "Friday"],
  ["Sa", "Saturday"],
] as const;

const monthTitle = (lang: Lang, y: number, m: number): string => civilDate(lang, y, m, 1, { month: "long", year: "numeric" });
const dateLong = (lang: Lang, y: number, m: number, d: number): string =>
  civilDate(lang, y, m, d, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export function shiftMonth(y: number, m: number, delta: number): { y: number; m: number } {
  const i = y * 12 + (m - 1) + delta;
  return { y: Math.floor(i / 12), m: (((i % 12) + 12) % 12) + 1 };
}

const MARK_TEXT = { ekadashi: "Ekādaśī", purnima: "Pūrṇimā", amavasya: "Amāvasyā", sankranti: "Saṅkrānti" } as const;

function dayLabel(c: MonthCalendar, d: CalendarDay, lang: Lang, ac: AlmClock): string {
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate(lang, key, vars);
  const tithiName = (x: { index: number; name: string }) => tithiL(lang, x.index, x.name);
  const parts = [dateLong(lang, c.year, c.month, d.day), t("mon.atSunrise", { tithi: tithiName(d.tithi), time: ac.hm12(d.sunriseMs) })];
  if (d.kshaya) parts.push(t("mon.then", { list: d.kshaya.map((k) => tithiName(tithiOf((k - 0.5) * 12))).join(", ") }));
  parts.push(t("mon.moonIn", { star: nakL(lang, d.nakshatra, NAKSHATRA_NAMES[d.nakshatra] ?? "") }));
  for (const m of d.marks) if (m !== "sankranti") parts.push(lang === "en" ? MARK_TEXT[m] : t(`mon.mark.${m}`));
  if (d.sankranti)
    parts.push(
      t("mon.sunEnters", { sign: rashiL(lang, d.sankranti.sign, SIGN_NAMES[d.sankranti.sign] ?? ""), time: ac.hm12(d.sankranti.ms) }),
    );
  return parts.join("; ");
}

interface MonthGridProps {
  place: CalendarPlace;
  preset: EnginePreset;
  clock: ZoneClock;
  ym: { y: number; m: number };
  onMonth: (ym: { y: number; m: number }) => void;
  today: Ymd;
  selected: Ymd | null;
  south: boolean;
  onPick: (d: Ymd) => void;
  /** Present on the narrow layout, where the ledger is in another tab. */
  onOpenLeaf?: () => void;
}

export function MonthGrid({ place, preset, clock, ym, onMonth, today, selected, south, onPick, onOpenLeaf }: MonthGridProps) {
  const { t: tr, lang } = useT();
  const ac = almClock(lang, clock);
  const en = lang === "en";
  /** "5↑", "Full": the sunrise tithi in a cell, with the two words in the reader's language. */
  const cellTithi = (index: number) => (index === 15 ? tr("mon.full") : index === 30 ? tr("mon.new") : tithiPlain(index));
  const cal = useMemo<MonthCalendar | null>(() => {
    try {
      return monthCalendar(ym.y, ym.m, place, preset);
    } catch {
      return null;
    }
  }, [ym.y, ym.m, place, preset]);

  const n = daysInMonth(ym.y, ym.m);
  const inMonth = (p: Ymd | null): number | null => (p && p.y === ym.y && p.m === ym.m ? p.d : null);
  const [focusDay, setFocusDay] = useState<number>(() => inMonth(selected) ?? inMonth(today) ?? 1);
  const wantFocus = useRef(false);
  const tableRef = useRef<HTMLDivElement>(null);

  // A new month (from the buttons or a paged leaf) puts the roving tab stop on a sensible date.
  const ymKey = `${ym.y}-${ym.m}`;
  const lastKey = useRef(ymKey);
  useEffect(() => {
    if (lastKey.current === ymKey) return;
    lastKey.current = ymKey;
    if (!wantFocus.current) setFocusDay(inMonth(selected) ?? inMonth(today) ?? 1);
  });

  useEffect(() => {
    if (!wantFocus.current) return;
    const el = tableRef.current?.querySelector<HTMLButtonElement>(`button[data-day="${focusDay}"]`);
    if (el) {
      el.focus();
      wantFocus.current = false;
    }
  });

  const fd = Math.min(focusDay, n);

  const move = (delta: number) => {
    const t = fd + delta;
    wantFocus.current = true;
    if (t < 1) {
      const p = shiftMonth(ym.y, ym.m, -1);
      setFocusDay(daysInMonth(p.y, p.m) + t);
      onMonth(p);
    } else if (t > n) {
      const p = shiftMonth(ym.y, ym.m, 1);
      setFocusDay(t - n);
      onMonth(p);
    } else setFocusDay(t);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const wd = new Date(Date.UTC(ym.y, ym.m - 1, fd)).getUTCDay();
    const keys: Record<string, () => void> = {
      ArrowLeft: () => move(-1),
      ArrowRight: () => move(1),
      ArrowUp: () => move(-7),
      ArrowDown: () => move(7),
      Home: () => move(-wd),
      End: () => move(6 - wd),
      PageUp: () => {
        const p = shiftMonth(ym.y, ym.m, -1);
        wantFocus.current = true;
        setFocusDay(Math.min(fd, daysInMonth(p.y, p.m)));
        onMonth(p);
      },
      PageDown: () => {
        const p = shiftMonth(ym.y, ym.m, 1);
        wantFocus.current = true;
        setFocusDay(Math.min(fd, daysInMonth(p.y, p.m)));
        onMonth(p);
      },
    };
    const f = keys[e.key];
    if (f) {
      e.preventDefault();
      f();
    }
  };

  const weeks: Array<Array<CalendarDay | null>> = [];
  if (cal) {
    const cells: Array<CalendarDay | null> = [...Array.from({ length: cal.leadingBlanks }, () => null), ...cal.days];
    while (cells.length % 7) cells.push(null);
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  }
  const sel = inMonth(selected);
  const tday = inMonth(today);
  const picked = cal && sel ? cal.days[sel - 1] : undefined;
  const title = monthTitle(lang, ym.y, ym.m);

  return (
    <section className="month" aria-labelledby="month-title">
      <div className="v-card month__card">
        <div className="month__nav">
          <h2 className="month__title" id="month-title" aria-live="polite">
            {title}
          </h2>
          <button type="button" className="v-iconbtn" aria-label={tr("mon.prev")} onClick={() => onMonth(shiftMonth(ym.y, ym.m, -1))}>
            <ChevronLeft />
          </button>
          <button type="button" className="v-iconbtn" aria-label={tr("mon.next")} onClick={() => onMonth(shiftMonth(ym.y, ym.m, 1))}>
            <ChevronRight size={20} />
          </button>
        </div>
        {cal ? (
          <div ref={tableRef} className="month__grid" role="grid" aria-labelledby="month-title" aria-colcount={7} onKeyDown={onKey}>
            <div className="month__row month__row--head" role="row" tabIndex={-1}>
              {WEEK.map(([s, l], i) => (
                <span
                  key={l}
                  className="month__wd"
                  role="columnheader"
                  tabIndex={-1}
                  aria-colindex={i + 1}
                  aria-label={weekdayL(lang, i, l)}
                >
                  {weekdayShortL(lang, i, s)}
                </span>
              ))}
            </div>
            {weeks.map((w) => (
              <div key={`w${w.find((c) => c)?.day ?? 0}`} className="month__row" role="row" tabIndex={-1}>
                {w.map((c, i) =>
                  c ? (
                    <button
                      key={c.day}
                      type="button"
                      role="gridcell"
                      aria-colindex={i + 1}
                      aria-selected={sel === c.day}
                      data-day={c.day}
                      tabIndex={c.day === fd ? 0 : -1}
                      className={`mcell${c.marks.includes("purnima") ? " mcell--purnima" : ""}${c.marks.includes("amavasya") ? " mcell--amavasya" : ""}`}
                      aria-current={tday === c.day ? "date" : undefined}
                      aria-label={`${dayLabel(cal, c, lang, ac)}${tday === c.day ? tr("mon.today") : ""}`}
                      onClick={() => {
                        setFocusDay(c.day);
                        onPick({ y: ym.y, m: ym.m, d: c.day });
                      }}
                      onFocus={() => setFocusDay(c.day)}
                    >
                      <span className="mcell__d">{c.day}</span>
                      <MoonFace className="mcell__moon" k={c.moonK} waxing={c.elongation < 180} south={south} />
                      <span className="mcell__t">{cellTithi(c.tithi.index)}</span>
                      <span className="mcell__m">
                        {c.marks.includes("purnima") && c.tithi.index !== 15 ? <i className="mmark">{tr("mon.full")}</i> : null}
                        {c.marks.includes("amavasya") && c.tithi.index !== 30 ? <i className="mmark">{tr("mon.new")}</i> : null}
                        {c.marks.includes("ekadashi") ? <i className="mmark">{tr("mon.ek")}</i> : null}
                        {c.marks.includes("sankranti") ? <i className="mmark">☉</i> : null}
                      </span>
                    </button>
                  ) : (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a blank cell has no identity but its column
                    <span key={`b${i}`} className="mcell--blank" aria-hidden="true" />
                  ),
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="v-note v-note--warn" role="status">
            {tr("mon.noRead")}
          </p>
        )}
        <p className="month__legend">
          {rich(lang, "mon.legend", { ek: <i className="mmark">{tr("mon.ek")}</i>, sun: <i className="mmark">☉</i> })}
        </p>
      </div>
      {picked && cal ? (
        <div className="v-card month__pick" aria-live="polite">
          <p className="v-card__title">{dateLong(lang, cal.year, cal.month, picked.day)}</p>
          {en ? (
            <p className="v-card__sub">
              {picked.tithi.name} · Moon in {NAKSHATRA_NAMES[picked.nakshatra]} <span lang="hi">{NAKSHATRA_DEV[picked.nakshatra]}</span> ·
              sunrise {clock.hm12(picked.sunriseMs)}
              {picked.sankranti ? (
                <>
                  {" "}
                  · the Sun enters {SIGN_NAMES[picked.sankranti.sign]} <span lang="hi">{SIGN_DEV[picked.sankranti.sign]}</span> at{" "}
                  {clock.hm12(picked.sankranti.ms)}
                </>
              ) : null}
            </p>
          ) : (
            <p className="v-card__sub">
              {tr("mon.pick", {
                tithi: tithiL(lang, picked.tithi.index, picked.tithi.name),
                star: nakL(lang, picked.nakshatra, NAKSHATRA_NAMES[picked.nakshatra] ?? ""),
                time: ac.hm12(picked.sunriseMs),
              })}
              {picked.sankranti
                ? tr("mon.pick.sank", {
                    sign: rashiL(lang, picked.sankranti.sign, SIGN_NAMES[picked.sankranti.sign] ?? ""),
                    time: ac.hm12(picked.sankranti.ms),
                  })
                : ""}
            </p>
          )}
          {onOpenLeaf ? (
            <button type="button" className="v-btn v-btn--ghost v-btn--sm month__open" onClick={onOpenLeaf}>
              {tr("mon.open")}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
