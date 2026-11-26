// A one-row door to Compare matches for another screen (Home, Match). Draws nothing until three people
// are saved: with two there is only one match, and the Match screen already shows it. Reads no charts,
// so it costs the screen that shows it nothing.
import { Link } from "react-router";
import { useActiveProfile, useProfiles } from "../../app/hooks";
import { ChevronRight } from "../../components/ui/Page";
import type { Profile } from "../../engine/types";
import { teaserLine } from "./shortlist";

/** The feature's mark: one disc in the middle and three around it, at different distances. */
export function ShortlistMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="12" r="3.6" />
      <circle cx="12" cy="3.6" r="2" />
      <circle cx="20.4" cy="15.4" r="2" opacity="0.7" />
      <circle cx="3.2" cy="17.6" r="2" opacity="0.45" />
    </svg>
  );
}

export interface ShortlistTeaserProps {
  /** The person the comparison is for; the active person when omitted. */
  profile?: Profile | null;
  className?: string;
}

/** `<ShortlistTeaser />`: a `.v-row` link to the comparison. Renders nothing with fewer than three saved people. */
export function ShortlistTeaser({ profile: given, className }: ShortlistTeaserProps) {
  const profiles = useProfiles();
  const active = useActiveProfile();
  const person = given === undefined ? active : given;
  if (!profiles || profiles.length < 3 || !person) return null;
  return (
    <Link to={`/shortlist/${person.id}`} className={className ? `v-row ${className}` : "v-row"}>
      <span className="v-row__icon v-row__icon--rose" aria-hidden="true">
        <ShortlistMark />
      </span>
      <span className="v-row__body">
        <span className="v-row__t">Compare matches</span>
        <span className="v-row__s">{teaserLine(person.name, profiles.length - 1)}</span>
      </span>
      <ChevronRight />
    </Link>
  );
}
