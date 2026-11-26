// A row for another screen (Home, Explore, Pick a good day): "A date for an occasion". It reads
// nothing: the months are only scanned once the screen itself is open.
import { Link } from "react-router";
import { ChevronRight } from "../../components/ui/Page";
import { OCCASIONS, type OccasionId } from "../../engine/occasion";

/** The feature's mark: a calendar leaf with one day ringed. */
export function OccasionMark({ size = 22 }: { size?: number }) {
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
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
      <circle cx="14.5" cy="15" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Where the row leads, and its two lines, for a screen that draws its own rows. */
export function occasionTeaser(occasion?: OccasionId): { to: string; title: string; sub: string } {
  const o = occasion ? OCCASIONS.find((x) => x.id === occasion) : undefined;
  return {
    to: o ? `/occasion?for=${o.id}` : "/occasion",
    title: o ? `A date for ${o.phrase}` : "A date for an occasion",
    sub: o
      ? `${o.sanskrit} muhūrta, weighed for everyone involved`
      : "A wedding, a housewarming, a naming, a vehicle, an opening, a journey",
  };
}

/** `<OccasionTeaser />`: a `.v-row` link to the screen, optionally opened on one occasion. */
export function OccasionTeaser({ occasion, className }: { occasion?: OccasionId; className?: string }) {
  const t = occasionTeaser(occasion);
  return (
    <Link to={t.to} className={className ? `v-row ${className}` : "v-row"}>
      <span className="v-row__icon v-row__icon--gold" aria-hidden="true">
        <OccasionMark />
      </span>
      <span className="v-row__body">
        <span className="v-row__t">{t.title}</span>
        <span className="v-row__s">{t.sub}</span>
      </span>
      <ChevronRight />
    </Link>
  );
}
