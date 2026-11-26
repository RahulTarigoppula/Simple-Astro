// A row for another screen (Home, the chart): "Yearly chart", with the day the person's year next turns
// once it is known. The search runs in the background worker and is shared with the screen itself.
import { Link } from "react-router";
import { useActiveProfile } from "../../app/hooks";
import { ChevronRight } from "../../components/ui/Page";
import type { Profile } from "../../engine/types";
import type { VarshaChart } from "../../engine/varsha";
import { fmt } from "../forecast/util";
import { useVarsha } from "./useVarsha";

/** Where Find should point, and the words people type for it. */
export const VARSHA_FIND = {
  route: "/varsha",
  title: "Yearly chart",
  description: "The chart of your birthday year (Varshaphal): when your year turns, the Muntha and the year's rising sign",
  synonyms: [
    "varshaphal",
    "varshphal",
    "varshaphala",
    "varsha phal",
    "varsh kundali",
    "varsha kundali",
    "solar return",
    "annual chart",
    "annual horoscope",
    "yearly chart",
    "yearly horoscope",
    "birthday chart",
    "birthday year",
    "muntha",
    "tajika",
    "tajik",
    "year lord",
    "varshesh",
  ],
} as const;

export const VARSHA_TEASER_SUB = "The chart of your birthday year (Varshaphal)";

/** One line for a row: the day the year next turns. `running` is the chart of the year now running. */
export function varshaTeaserSub(running: VarshaChart | null | undefined, zone: string): string {
  if (!running) return VARSHA_TEASER_SUB;
  const day = fmt(running.endMs, zone, { day: "numeric", month: "long" });
  return running.timeUnknown ? `Your year turns around ${day}` : `Your year turns on ${day}`;
}

/** The feature's mark: the Sun's circle with the birth point at the top. */
export function VarshaMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="13" r="7.6" />
      <circle cx="12" cy="5.4" r="2.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

interface TeaserProps {
  /** The person the row is for; the active person when omitted. */
  profile?: Profile | null;
  className?: string;
}

/** `<VarshaTeaser />`: a `.v-row` link to the yearly chart. Renders nothing when nobody is saved. */
export function VarshaTeaser({ profile: given, className }: TeaserProps) {
  const active = useActiveProfile();
  const profile = given === undefined ? active : given;
  const { data, zone } = useVarsha(profile);
  if (!profile) return null;
  return (
    <Link to={`/varsha/${profile.id}`} className={className ? `v-row ${className}` : "v-row"}>
      <span className="v-row__icon v-row__icon--gold" aria-hidden="true">
        <VarshaMark />
      </span>
      <span className="v-row__body">
        <span className="v-row__t">Yearly chart</span>
        <span className="v-row__s">{varshaTeaserSub(data, zone)}</span>
      </span>
      <ChevronRight />
    </Link>
  );
}
