// A row for another screen (Home, the chart): "Life timeline", with the chapter running now and when
// it next changes. Cheap: it reads the chapters already inside the cast chart.
import { useState } from "react";
import { Link } from "react-router";
import { useActiveProfile, usePatri, useSettings } from "../../app/hooks";
import { ChevronRight } from "../../components/ui/Page";
import { lifeChapters, locate, nextChanges } from "../../engine/timeline";
import type { Patri, Profile } from "../../engine/types";
import { fmtDate, type Lang, translate, useT } from "../../i18n";
import { grahaL } from "../../i18n/names";
import { bare, monthYear } from "./words";

/** The feature's mark: a ribbon of chapters with a pin on it. */
export function TimelineMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 15h5M10.5 15h6M19 15h2" />
      <path d="M13.5 10.5V6" strokeWidth="2" />
      <circle cx="13.5" cy="5" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** "Venus chapter until Jan 2035 · next change Aug 2027", or null when today is outside the chapters. */
export function timelineSummary(patri: Patri, birthMs: number, nowMs: number, zone: string): string | null {
  const chapters = lifeChapters(patri.dasha, birthMs);
  const here = locate(chapters, nowMs);
  const ch = here ? chapters[here.chapter] : undefined;
  if (!ch) return null;
  const next = nextChanges(chapters, nowMs, 1)[0];
  const until = `${bare(ch.lord)} chapter until ${monthYear(ch.endMs, zone)}`;
  return next && next.level === "sub" ? `${until} · next change ${monthYear(next.atMs, zone)}` : until;
}

/** The same line in the reader's language: "శుక్రుడు దశ జన 2035 వరకు · తర్వాతి మార్పు ఆగ 2027". */
function summaryIn(lang: Lang, patri: Patri, birthMs: number, nowMs: number, zone: string): string | null {
  if (lang === "en") return timelineSummary(patri, birthMs, nowMs, zone);
  const chapters = lifeChapters(patri.dasha, birthMs);
  const here = locate(chapters, nowMs);
  const ch = here ? chapters[here.chapter] : undefined;
  if (!ch) return null;
  const when = (ms: number) => fmtDate(lang, ms, zone, { month: "short", year: "numeric" });
  const next = nextChanges(chapters, nowMs, 1)[0];
  const until = translate(lang, "home.t.timeline.until", { planet: grahaL(lang, ch.lord, bare(ch.lord)), date: when(ch.endMs) });
  return next && next.level === "sub" ? `${until} · ${translate(lang, "home.t.timeline.next", { date: when(next.atMs) })}` : until;
}

interface TeaserProps {
  /** The person the row is for; the active person when omitted. */
  profile?: Profile | null;
  className?: string;
}

/** `<TimelineTeaser />`: a `.v-row` link to the life timeline. Renders nothing when nobody is saved. */
export function TimelineTeaser({ profile: given, className }: TeaserProps) {
  const active = useActiveProfile();
  const profile = given === undefined ? active : given;
  const settings = useSettings();
  const { patri } = usePatri(profile, settings.preset);
  const [nowMs] = useState(Date.now);
  const { t, lang } = useT();
  if (!profile) return null;
  const ready = patri && patri.profileId === profile.id ? patri : null;
  const sub = ready ? summaryIn(lang, ready, profile.birth.utcMs, nowMs, profile.birth.zone) : null;
  return (
    <Link to={`/timeline/${profile.id}`} className={className ? `v-row ${className}` : "v-row"}>
      <span className="v-row__icon v-row__icon--gold" aria-hidden="true">
        <TimelineMark />
      </span>
      <span className="v-row__body">
        <span className="v-row__t">{t("home.t.timeline.t")}</span>
        <span className="v-row__s">{sub ?? t("home.t.timeline.s")}</span>
      </span>
      <ChevronRight />
    </Link>
  );
}
