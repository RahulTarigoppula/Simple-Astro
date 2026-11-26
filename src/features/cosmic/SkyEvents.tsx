// "Coming up in the sky": Moon phases, Ekādaśī, eclipses (seen here or not), saṅkrāntis, sign changes
// and retrograde stations for the weeks ahead, each in one plain line.
import { useMemo } from "react";
import { Link } from "react-router";
import { InfoDot } from "../../components/ui/Explain";
import { GrahaGlyph } from "../../components/ui/GrahaGlyph";
import { ChevronRight } from "../../components/ui/Page";
import { GRAHA_LORE, RASHI_LORE } from "../../data/lore";
import type { SkyEvent } from "../../engine/events";
import type { EnginePreset } from "../../engine/types";
import "./cosmic.css";
import { formatClock12, safeZone } from "../../engine/time";
import { fmtDate, hmIn, type Key, type Lang, relDays, timeWords, translate, useT } from "../../i18n";
import { grahaL, rashiL } from "../../i18n/names";
import { useCompute } from "../../platform/compute";

const HOUR = 3_600_000;

/** "7:43 pm" in the zone: the 12-hour clock the rest of the app uses. */
export function clock12(ms: number, zone: string): string {
  const ps = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: safeZone(zone),
  }).formatToParts(ms);
  const get = (t: string): number => Number(ps.find((p) => p.type === t)?.value ?? 0);
  return formatClock12(get("hour"), get("minute"));
}

function when(ms: number, zone: string, nowMs: number, lang: Lang): { day: string; time: string; rel: string } {
  const d = fmtDate(lang, ms, zone, { weekday: "short", day: "numeric", month: "short" });
  const time = lang === "en" ? clock12(ms, zone) : timeWords(lang, ...hmIn(ms, zone));
  const days = Math.round((ms - nowMs) / (24 * HOUR));
  return { day: d, time, rel: relDays(lang, days) };
}

function describe(e: SkyEvent, lang: Lang): { icon: React.ReactNode; title: string; note: string; tone: string; explain?: string } {
  const t = (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const lore = e.sign !== undefined ? RASHI_LORE[e.sign] : undefined;
  // In another language the sign and the planets go by their names in that language.
  const sign = lore ? { ...lore, name: rashiL(lang, e.sign ?? 0, lore.name) } : undefined;
  const found = e.graha ? GRAHA_LORE.find((x) => x.id === e.graha) : undefined;
  const g = found ? { name: grahaL(lang, found.id, found.name), english: grahaL(lang, found.id, found.english) } : undefined;
  const rulerLore = GRAHA_LORE.find((x) => x.id === sign?.ruler);
  const ruler = rulerLore ? grahaL(lang, rulerLore.id, rulerLore.english) : undefined;
  const kind =
    lang === "en" || !/^(total|partial|penumbral|annular|hybrid)$/.test(e.eclipse ?? "") ? cap(e.eclipse) : t(`ecl.${e.eclipse}` as Key);
  switch (e.kind) {
    case "full":
      return {
        icon: <span className="ev-moon ev-moon--full" />,
        title: t("ev.full.t"),
        note: t("ev.full.n"),
        tone: "moon",
        explain: "tithi",
      };
    case "new":
      return {
        icon: <span className="ev-moon ev-moon--new" />,
        title: t("ev.new.t"),
        note: t("ev.new.n"),
        tone: "moon",
        explain: "tithi",
      };
    case "ekadashi":
      return {
        icon: <span className="ev-moon ev-moon--half" />,
        title: t(e.shukla ? "ev.ek.shukla" : "ev.ek.krishna"),
        note: t("ev.ek.n"),
        tone: "moon",
        explain: "tithi",
      };
    case "lunar-eclipse":
      return {
        icon: <GrahaGlyph id="RA" size={34} />,
        title: t("ev.lunar.t", { kind }),
        note: e.visibleHere ? t("ev.lunar.seen") : t("ev.lunar.unseen"),
        tone: e.visibleHere ? "eclipse" : "muted",
        explain: "rahu-ketu",
      };
    case "solar-eclipse":
      return {
        icon: <GrahaGlyph id="RA" size={34} />,
        title: t("ev.solar.t", { kind }),
        note: e.visibleHere ? t("ev.solar.seen") : t("ev.solar.unseen"),
        tone: e.visibleHere ? "eclipse" : "muted",
        explain: "rahu-ketu",
      };
    case "sankranti":
      return {
        icon: <GrahaGlyph id="SU" size={34} />,
        title: t("ev.sank.t", { sign: sign?.name ?? "" }),
        note: t("ev.sank.n", { sign: `${sign?.name}`, western: `${sign?.western}` }),
        tone: "gold",
        explain: "sidereal",
      };
    case "ingress":
      return {
        icon: e.graha ? <GrahaGlyph id={e.graha} size={34} /> : null,
        title: t("ev.ingress.t", { planet: `${g?.english}`, sign: `${sign?.name}` }),
        note: t("ev.ingress.n", { graha: `${g?.name}`, sign: `${sign?.name}`, western: `${sign?.western}`, ruler: `${ruler}` }),
        tone: "violet",
        explain: "gochar",
      };
    case "station":
      return {
        icon: e.graha ? <GrahaGlyph id={e.graha} size={34} /> : null,
        title: t(e.retro ? "ev.station.retro" : "ev.station.direct", { planet: `${g?.english}` }),
        note: t(e.retro ? "ev.station.retro.n" : "ev.station.direct.n", { graha: `${g?.name}` }),
        tone: "violet",
        explain: "retrograde",
      };
  }
}

const cap = (s?: string) => (s ? s[0]?.toUpperCase() + s.slice(1) : "");

interface Props {
  nowMs: number;
  place: { lat: number; lon: number; name: string };
  zone: string;
  preset: EnginePreset;
  days?: number;
  limit?: number;
}

/** The 45-day search costs about a second on a slow phone: it runs in the background, once per hour and place. */
function useSkyEvents(hourKey: number, days: number, lat: number, lon: number, preset: EnginePreset): SkyEvent[] | null {
  const key = `${hourKey}|${days}|${lat.toFixed(3)}|${lon.toFixed(3)}|${preset.ayanamsa}|${preset.node}`;
  return useCompute("skyEvents", { fromMs: hourKey * HOUR, days, place: { lat, lon }, preset }, key) ?? null;
}

export function SkyEvents({ nowMs, place, zone, preset, days = 45, limit = 8 }: Props) {
  const hourKey = Math.floor(nowMs / HOUR);
  const { lat, lon } = place;
  const { t, lang } = useT();
  const events = useSkyEvents(hourKey, days, lat, lon, preset);
  const shown = useMemo(() => (events ?? []).filter((e) => e.ms >= nowMs).slice(0, limit), [events, nowMs, limit]);

  return (
    <section className="v-card sky-events" aria-labelledby="sky-events-h">
      <header className="sky-events__head">
        <div>
          <h2 id="sky-events-h" className="v-card__title">
            {t("ev.h")}
          </h2>
          <p className="v-card__sub">{t("ev.sub", { n: days, town: place.name.split(",")[0] ?? "" })}</p>
        </div>
        <Link to="/festivals" className="v-link">
          {t("ev.festivals")} <ChevronRight size={16} />
        </Link>
      </header>
      {shown.length === 0 ? (
        <p className="v-muted">{events === null ? t("ev.looking") : t("ev.none")}</p>
      ) : (
        <ol className="ev-list">
          {shown.map((e) => {
            const d = describe(e, lang);
            const w = when(e.ms, zone, nowMs, lang);
            return (
              <li key={`${e.kind}-${e.ms}-${e.graha ?? ""}`} className={`ev ev--${d.tone}`}>
                <span className="ev__icon" aria-hidden="true">
                  {d.icon}
                </span>
                <span className="ev__body">
                  <span className="ev__title">
                    {d.title} {d.explain ? <InfoDot id={d.explain} /> : null}
                  </span>
                  <span className="ev__note">{d.note}</span>
                </span>
                <span className="ev__when">
                  <span className="ev__day">{w.day}</span>
                  <span className="ev__time">{w.time}</span>
                  <span className="ev__rel">{w.rel}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
