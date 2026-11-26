// A row for another screen (Home, About you): "Ask the chart". It reckons nothing, so it costs the
// screen that shows it nothing; the answers are worked out when the screen itself is opened.
import { Link } from "react-router";
import { useActiveProfile } from "../../app/hooks";
import { ChevronRight } from "../../components/ui/Page";
import type { Profile } from "../../engine/types";

/** The feature's mark: a ring of houses with one lit, and a question's dot in the middle. */
export function AskMark({ size = 22 }: { size?: number }) {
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
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 3.4A8.6 8.6 0 0 1 19.45 7.7L12 12Z" fill="currentColor" stroke="none" opacity="0.55" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

interface TeaserProps {
  /** The person the row is for; the active person when omitted. */
  profile?: Profile | null;
  /** Open on this question (an id from the engine's `QUESTIONS`). */
  question?: string;
  className?: string;
}

/** `<AskTeaser />`: a `.v-row` link to the screen. Renders nothing when nobody is saved. */
export function AskTeaser({ profile: given, question, className }: TeaserProps) {
  const active = useActiveProfile();
  const profile = given === undefined ? active : given;
  if (!profile) return null;
  return (
    <Link to={`/ask/${profile.id}${question ? `?q=${question}` : ""}`} className={className ? `v-row ${className}` : "v-row"}>
      <span className="v-row__icon v-row__icon--gold" aria-hidden="true">
        <AskMark />
      </span>
      <span className="v-row__body">
        <span className="v-row__t">Ask the chart</span>
        <span className="v-row__s">Work, marriage, travel, timing: an answer with its reasons</span>
      </span>
      <ChevronRight />
    </Link>
  );
}
