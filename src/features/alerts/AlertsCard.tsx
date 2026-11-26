// For the Today screen: the next one or two big changes within 45 days, compact, each a link to the
// full screen. It renders nothing while the year is still being read and nothing when no big change
// is near, so it never costs a first paint and never shows an empty box.
import { Link } from "react-router";
import { useActiveProfile } from "../../app/hooks";
import { ChevronRight } from "../../components/ui/Page";
import { ALERT_TONE_WORD, daysUntil, type PersonalAlert, soonAlerts } from "../../engine/alerts";
import type { Profile } from "../../engine/types";
import { fmt } from "../forecast/util";
import { useAlerts } from "./useAlerts";
import "./alerts.css";

/** Where Find should point, and the words people type for it. */
export const ALERTS_FIND = {
  route: "/alerts",
  title: "What is changing in the sky for you",
  description:
    "Saturn, Jupiter, Rahu and Ketu changing sign, retrogrades, eclipses and new life chapters, explained for you before they happen",
  synonyms: [
    "what is changing",
    "transit",
    "transits",
    "gochar",
    "gochara",
    "saturn transit",
    "shani transit",
    "shani peyarchi",
    "sani peyarchi",
    "guru peyarchi",
    "jupiter transit",
    "rahu ketu transit",
    "rahu ketu peyarchi",
    "retrograde",
    "vakri",
    "eclipse",
    "grahan",
    "grahanam",
    "sade sati",
    "dasha change",
    "alerts",
  ],
} as const;

/** "today", "tomorrow", "in 12 days". */
export const inDays = (ms: number, nowMs: number): string => {
  const n = daysUntil(ms, nowMs);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
};

/** The feature's mark: a ring with a planet stepping across a boundary. */
export function AlertsMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 3.4v4" />
      <circle cx="8.2" cy="12.6" r="1.7" fill="currentColor" stroke="none" />
      <path d="M11.4 12.6h5M14.4 10.4l2.2 2.2-2.2 2.2" />
    </svg>
  );
}

interface CardProps {
  /** The person the card is for; the active person when omitted. */
  profile?: Profile | null;
  /** How near a change must be to show. */
  withinDays?: number;
  className?: string;
}

/** `<AlertsCard />`: nothing at all unless a big change falls within the next 45 days. */
export function AlertsCard({ profile: given, withinDays = 45, className }: CardProps) {
  const active = useActiveProfile();
  const profile = given === undefined ? active : given;
  const { read, nowMs, zone } = useAlerts(profile);
  if (!profile || !read) return null;
  const soon = soonAlerts(read.alerts, nowMs, withinDays, 2);
  if (soon.length === 0) return null;
  const to = `/alerts/${profile.id}`;
  return (
    <section className={`v-card al-teaser${className ? ` ${className}` : ""}`} aria-labelledby="al-teaser-h">
      <header className="al-teaser__head">
        <h2 id="al-teaser-h" className="v-card__title">
          Changing for you soon
        </h2>
        <Link to={to} className="v-link">
          The year ahead <ChevronRight size={16} />
        </Link>
      </header>
      <ul className="al-teaser__list">
        {soon.map((a: PersonalAlert) => (
          <li key={a.id}>
            <Link to={to} className="al-teaser__row">
              <span className="al-teaser__when">
                <b>{fmt(a.whenMs, zone, { day: "numeric" })}</b>
                {fmt(a.whenMs, zone, { month: "short" })}
              </span>
              <span className="al-teaser__body">
                <span className="al-teaser__t">{a.title}</span>
                <span className="al-teaser__s">
                  {cap(inDays(a.whenMs, nowMs))}
                  {a.tone === "neutral" ? "" : ` · ${ALERT_TONE_WORD[a.tone]}`}
                </span>
              </span>
              <ChevronRight />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
