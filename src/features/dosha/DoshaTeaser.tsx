// A row for another screen (Home, the chart): "Dosha check". It never starts the slow reading of
// Saturn's seasons itself; when the check has already been opened this session it says the result.
import { Link } from "react-router";
import { useActiveProfile } from "../../app/hooks";
import { ChevronRight } from "../../components/ui/Page";
import type { DoshaReport } from "../../engine/dosha";
import type { Profile } from "../../engine/types";
import { useDosha } from "./useDosha";

/** Where Find should point, and the words people type for it. */
export const DOSHA_FIND = {
  route: "/dosha",
  title: "Dosha check",
  description: "Manglik, Kaal Sarp, Sade Sati and Pitra dosh: what is really in the chart, told calmly",
  synonyms: [
    "dosha",
    "dosh",
    "manglik",
    "mangalik",
    "mangal dosh",
    "mangal dosha",
    "kuja dosha",
    "chevvai dosham",
    "kaal sarp",
    "kal sarp",
    "kala sarpa",
    "kalsarp",
    "sade sati",
    "sadesati",
    "sade saati",
    "shani",
    "saturn",
    "elarai sani",
    "pitra dosh",
    "pitru dosha",
    "pitri dosha",
    "nadi dosh",
    "bhakoot dosh",
    "rahu ketu",
  ],
} as const;

export const DOSHA_TEASER_SUB = "Manglik, Kaal Sarp, Sade Sati, Pitra dosh: told calmly";

/** One calm line for a row: how many apply, never which. */
export function doshaTeaserSub(report: DoshaReport | null | undefined): string {
  if (!report) return DOSHA_TEASER_SUB;
  const { applies: n, mild: m } = report.count;
  if (n === 0) return "None of the three applies";
  return `${n} of 3 ${n === 1 ? "applies" : "apply"}${m > 0 ? (m === n ? ", mildly" : `, ${m} mildly`) : ""}: see what that means`;
}

/** The feature's mark: the ring of the sky with the line of the nodes across it. */
export function DoshaMark({ size = 22 }: { size?: number }) {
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
      <circle cx="12" cy="12" r="8.4" />
      <path d="M6.2 17.8L17.8 6.2" />
      <circle cx="15.4" cy="14.6" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

interface TeaserProps {
  /** The person the row is for; the active person when omitted. */
  profile?: Profile | null;
  className?: string;
}

/** `<DoshaTeaser />`: a `.v-row` link to the check. Renders nothing when nobody is saved. */
export function DoshaTeaser({ profile: given, className }: TeaserProps) {
  const active = useActiveProfile();
  const profile = given === undefined ? active : given;
  const { report } = useDosha(profile, false);
  if (!profile) return null;
  return (
    <Link to={`/dosha/${profile.id}`} className={className ? `v-row ${className}` : "v-row"}>
      <span className="v-row__icon" aria-hidden="true">
        <DoshaMark />
      </span>
      <span className="v-row__body">
        <span className="v-row__t">Dosha check</span>
        <span className="v-row__s">{doshaTeaserSub(report)}</span>
      </span>
      <ChevronRight />
    </Link>
  );
}
