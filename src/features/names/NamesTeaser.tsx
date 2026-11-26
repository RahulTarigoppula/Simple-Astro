// A row for another screen (Home, Explore, a person's chart): "Names for a baby". With a person it
// says the sound their birth star gives and leads to their names; without one it leads to the screen
// where the star is chosen by hand. The list of names itself is not loaded here.
import { Link } from "react-router";
import { usePatri, useSettings } from "../../app/hooks";
import { ChevronRight } from "../../components/ui/Page";
import { nakName } from "../../data/regional";
import { nameSounds } from "../../engine/namesounds";
import type { Patri, Profile } from "../../engine/types";

/** The feature's mark: a star with the first letter beside it. */
export function NamesMark({ size = 22 }: { size?: number }) {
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
      <path d="M4 20l4.2-11L12.4 20M5.6 16h5.2" />
      <path d="M17.5 3.5l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** "By Asha's birth star (Rohiṇī, quarter 2) a name begins with Va". */
export function namesTeaserSub(profile: Profile, patri: Patri): string {
  const mo = patri.grahas.MO;
  return `By ${profile.name}'s birth star (${nakName(mo.nakshatra, profile.tradition)}, quarter ${mo.pada}) a name begins with ${nameSounds(mo.nakshatra, mo.pada).own}`;
}

interface TeaserProps {
  /** The person the row is for (a newborn saved as a person). Omit or pass null for the screen where the star is chosen by hand. */
  profile?: Profile | null;
  className?: string;
}

/** `<NamesTeaser profile={baby} />`: a `.v-row` link to the names. */
export function NamesTeaser({ profile = null, className }: TeaserProps) {
  const settings = useSettings();
  const { patri } = usePatri(profile, settings.preset);
  const ready = profile && patri && patri.profileId === profile.id ? patri : null;
  return (
    <Link to={profile ? `/names/${profile.id}` : "/names"} className={className ? `v-row ${className}` : "v-row"}>
      <span className="v-row__icon v-row__icon--gold" aria-hidden="true">
        <NamesMark />
      </span>
      <span className="v-row__body">
        <span className="v-row__t">Names for a baby</span>
        <span className="v-row__s">
          {profile && ready ? namesTeaserSub(profile, ready) : "Names that begin with the sound tradition gives the birth star"}
        </span>
      </span>
      <ChevronRight />
    </Link>
  );
}
