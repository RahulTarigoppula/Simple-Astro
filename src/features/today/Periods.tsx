// The good and bad slots (Choghaḍiyā) and the planet hours (Horā) as plain lists, day and night, on
// the place's clock. The running period says "now" in words; quality is a word plus a mark, never
// colour alone.
import { InfoDot } from "../../components/ui/Explain";
import { Section } from "../../components/ui/Page";
import { GRAHA_DEV, GRAHA_ENGLISH, GRAHA_NAMES } from "../../data/tables/names";
import { CHOGHADIYA_CITATION, HORA_CITATION } from "../../engine/muhurta";
import type { Choghadiya, Citation, Hora, MuhurtaQuality } from "../../engine/types";
import { type Key, useT } from "../../i18n";
import { almClock } from "../../i18n/almanac";
import { chogL, grahaL } from "../../i18n/names";
import type { ZoneClock } from "./zone";

export const QUALITY_TEXT: Record<MuhurtaQuality, string> = { good: "good", neutral: "neutral", bad: "bad" };
const QUALITY_KEY: Record<MuhurtaQuality, Key> = { good: "per.q.good", neutral: "per.q.neutral", bad: "per.q.bad" };
const QUALITY_CHIP: Record<MuhurtaQuality, string> = { good: "v-chip--good", neutral: "", bad: "v-chip--care" };

export function QualityMark({ q }: { q: MuhurtaQuality }) {
  return (
    <svg className="alm-qmark" viewBox="0 0 12 12" aria-hidden="true" data-decorative="true">
      {q === "good" ? <path d="M2.4 6.4l2.4 2.4 4.8-5.4" /> : null}
      {q === "neutral" ? <path d="M2.6 6h6.8" /> : null}
      {q === "bad" ? <path d="M2.6 2.6l6.8 6.8M9.4 2.6l-6.8 6.8" /> : null}
    </svg>
  );
}

/** The same span in two parts, so a row can keep the clock times on one line. */
function spanParts(clock: ZoneClock, b: number, dayMs: number, range: string): { range: string; next: boolean } {
  return { range, next: clock.dayNumber(b - 1) - clock.dayNumber(dayMs) > 0 };
}

interface Item {
  key: string;
  title: React.ReactNode;
  sub: React.ReactNode;
  end: React.ReactNode;
  now: boolean;
}

/** One half of the day as a fold; the half that holds the present moment opens by itself. */
function PeriodList({ title, meta, label, items, open }: { title: string; meta: string; label: string; items: Item[]; open: boolean }) {
  const { t } = useT();
  return (
    <details className="v-fold" open={open || undefined}>
      <summary>
        <span>
          {title}
          <span className="v-fold__s">{meta}</span>
        </span>
      </summary>
      <div className="v-fold__body">
        <ol className="alm-periods" aria-label={label}>
          {items.map((it) => (
            <li key={it.key} className={it.now ? "is-now" : undefined} aria-current={it.now ? "time" : undefined}>
              <span className="alm-periods__body">
                <span className="alm-periods__t">
                  {it.title}
                  {it.now ? <span className="v-chip v-chip--gold">{t("per.now")}</span> : null}
                </span>{" "}
                <span className="alm-periods__s">{it.sub}</span>
              </span>
              {it.end ? <span className="alm-periods__end">{it.end}</span> : null}
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}

function Cite({ c, children }: { c: Citation; children: React.ReactNode }) {
  return (
    <p className="v-small v-muted">
      {children}{" "}
      <cite>
        ({c.text}, {c.ref})
      </cite>
    </p>
  );
}

const inside = (nowMs: number | null, a: number, b: number): boolean => nowMs !== null && nowMs >= a && nowMs < b;

interface PanelProps {
  clock: ZoneClock;
  dayMs: number;
  /** The present instant when the day on show is today, else null. */
  nowMs: number | null;
}

export function ChoghadiyaPanel({ day, night, clock, dayMs, nowMs }: PanelProps & { day: Choghadiya[]; night: Choghadiya[] }) {
  const { t: tr, lang } = useT();
  const ac = almClock(lang, clock);
  const en = lang === "en";
  const items = (list: Choghadiya[]): Item[] =>
    list.map((c) => {
      const t = spanParts(
        clock,
        c.endMs,
        dayMs,
        en ? `${clock.hm12(c.startMs)} to ${clock.hm12(c.endMs)}` : ac.range([c.startMs, c.endMs]),
      );
      return {
        key: `${c.half}${c.part}`,
        title: t.range,
        sub: en ? (
          <>
            {c.name} <span lang="hi">{c.dev}</span>
            {t.next ? " · next day" : ""}
          </>
        ) : (
          <>
            {chogL(lang, c.name)}
            {t.next ? tr("per.nextDay") : ""}
          </>
        ),
        end: (
          <span className={`v-chip ${QUALITY_CHIP[c.quality]}`}>
            <QualityMark q={c.quality} /> {tr(QUALITY_KEY[c.quality])}
          </span>
        ),
        now: inside(nowMs, c.startMs, c.endMs),
      };
    });
  const atNight = night.some((c) => inside(nowMs, c.startMs, c.endMs));
  return (
    <section className="v-stack" aria-labelledby="chog-h">
      <Section
        id="chog-h"
        title={tr("per.chog.h")}
        note={
          <>
            {tr("per.chog.note")} <InfoDot id="choghadiya" />
          </>
        }
      />
      <div className="v-cols">
        <PeriodList title={tr("per.day")} meta={tr("per.day.meta")} label={tr("per.chog.day")} items={items(day)} open={!atNight} />
        <PeriodList title={tr("per.night")} meta={tr("per.night.meta")} label={tr("per.chog.night")} items={items(night)} open={atNight} />
      </div>
      <Cite c={CHOGHADIYA_CITATION}>{tr("per.chog.cite")}</Cite>
    </section>
  );
}

export function HoraPanel({ day, night, clock, dayMs, nowMs }: PanelProps & { day: Hora[]; night: Hora[] }) {
  const { t: tr, lang } = useT();
  const ac = almClock(lang, clock);
  const en = lang === "en";
  const items = (list: Hora[]): Item[] =>
    list.map((h) => {
      const t = spanParts(
        clock,
        h.endMs,
        dayMs,
        en ? `${clock.hm12(h.startMs)} to ${clock.hm12(h.endMs)}` : ac.range([h.startMs, h.endMs]),
      );
      return {
        key: `${h.half}${h.part}`,
        title: en ? (
          <>
            {GRAHA_ENGLISH[h.lord]}{" "}
            <span className="alm-periods__s">
              {GRAHA_NAMES[h.lord]} <span lang="hi">{GRAHA_DEV[h.lord]}</span>
            </span>
          </>
        ) : (
          grahaL(lang, h.lord, GRAHA_ENGLISH[h.lord])
        ),
        sub: (
          <span className="alm-periods__time">
            {t.range}
            {t.next ? tr("per.nextDay") : ""}
          </span>
        ),
        end: null,
        now: inside(nowMs, h.startMs, h.endMs),
      };
    });
  const atNight = night.some((h) => inside(nowMs, h.startMs, h.endMs));
  return (
    <section className="v-stack" aria-labelledby="hora-h">
      <Section
        id="hora-h"
        title={tr("per.hora.h")}
        note={
          <>
            {tr("per.hora.note")} <InfoDot id="hora" />
          </>
        }
      />
      <div className="v-cols">
        <PeriodList title={tr("per.day")} meta={tr("per.hora.day.meta")} label={tr("per.hora.day")} items={items(day)} open={!atNight} />
        <PeriodList
          title={tr("per.night")}
          meta={tr("per.hora.night.meta")}
          label={tr("per.hora.night")}
          items={items(night)}
          open={atNight}
        />
      </div>
      <Cite c={HORA_CITATION}>{tr("per.hora.cite")}</Cite>
    </section>
  );
}
