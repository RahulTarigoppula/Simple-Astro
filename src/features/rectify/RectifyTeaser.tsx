// A row for another screen (the chart, Home, Tools): "Check the birth time". It never starts the scan
// itself: once the screen has been opened for this person it says how far the rising sign holds
// (kept on this device beside the birth details it was worked out for), and until then it invites.
import { Link } from "react-router";
import { useActiveProfile, useSettings } from "../../app/hooks";
import { ChevronRight } from "../../components/ui/Page";
import { PRESET_HASH, type Profile } from "../../engine/types";
import { teaserLine } from "./words";

const holdKey = (id: string): string => `vyom-rectify-hold-${id}`;
const stamp = (p: Profile, presetHash: string): string => `${p.updatedAt}|${p.birth.utcMs}|${presetHash}`;

/** Keep how many minutes either way the rising sign holds, for the row. */
export function rememberHold(profile: Profile, presetHash: string, margin: number): void {
  try {
    localStorage.setItem(holdKey(profile.id), JSON.stringify({ for: stamp(profile, presetHash), margin }));
  } catch {
    // no storage: the row keeps inviting
  }
}

/** The kept margin, if it was worked out for these very birth details; else null. */
export function recallHold(profile: Profile, presetHash: string): number | null {
  try {
    const raw = localStorage.getItem(holdKey(profile.id));
    const v = raw ? (JSON.parse(raw) as { for?: unknown; margin?: unknown }) : null;
    return v && v.for === stamp(profile, presetHash) && typeof v.margin === "number" && v.margin >= 0 ? v.margin : null;
  } catch {
    return null;
  }
}

/** The feature's mark: a clock face with a band of doubt around the hand. */
export function RectifyMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 12V7" />
      <path d="M9.2 7.9 12 12l2.8-4.1" strokeWidth="1.4" opacity="0.6" />
    </svg>
  );
}

interface TeaserProps {
  /** The person the row is for; the active person when omitted. */
  profile?: Profile | null;
  className?: string;
}

/** `<RectifyTeaser />`: a `.v-row` link to the screen. Renders nothing when nobody is saved. */
export function RectifyTeaser({ profile: given, className }: TeaserProps) {
  const active = useActiveProfile();
  const profile = given === undefined ? active : given;
  const settings = useSettings();
  if (!profile) return null;
  const margin = profile.timeUnknown ? null : recallHold(profile, PRESET_HASH(settings.preset));
  return (
    <Link to={`/rectify/${profile.id}`} className={className ? `v-row ${className}` : "v-row"}>
      <span className="v-row__icon v-row__icon--gold" aria-hidden="true">
        <RectifyMark />
      </span>
      <span className="v-row__body">
        <span className="v-row__t">Check the birth time</span>
        <span className="v-row__s">{teaserLine(margin, profile.timeUnknown === true)}</span>
      </span>
      <ChevronRight />
    </Link>
  );
}
