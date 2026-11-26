// Line icons for the astral skin: 24-unit grid, 1.6 stroke, currentColor. Original artwork.
interface IconProps {
  size?: number;
}

function Svg({ size = 22, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** The North-Indian diamond: the Janam Patri. */
export const IconChart = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
    <path d="M3.5 3.5l17 17M20.5 3.5l-17 17M12 3.5L20.5 12 12 20.5 3.5 12z" />
  </Svg>
);
/** The circle of leaves (people). */
export const IconCircle = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
    <circle cx="17" cy="9" r="2.4" />
    <path d="M15.8 14.2c2.3.2 4 1.8 4.7 4.8" />
  </Svg>
);
/** Today: a sun with a crescent. */
export const IconToday = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4" />
  </Svg>
);
/** The open palm. */
export const IconPalm = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 12V6.5a1.5 1.5 0 0 1 3 0V11M10 10.5V4.8a1.5 1.5 0 0 1 3 0V11M13 10.8V5.8a1.5 1.5 0 0 1 3 0v6.4M16 11.5V9a1.5 1.5 0 0 1 3 0v4.5c0 4.1-2.8 7.5-6.7 7.5-2.6 0-4.2-1.3-5.6-3.4L4.4 13a1.5 1.5 0 0 1 2.4-1.7L8 13" />
  </Svg>
);
/** Two interlinked rings: Guna Milan. */
export const IconMilan = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="9" cy="12" r="5.5" />
    <circle cx="15" cy="12" r="5.5" />
  </Svg>
);
/** A telescope-less sky: star and orbit. */
export const IconSky = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="12" cy="12" rx="9.5" ry="4.2" transform="rotate(-20 12 12)" />
    <path d="M12 7.2l1.2 2.6 2.8.3-2.1 1.9.6 2.8L12 13.4l-2.5 1.4.6-2.8L8 10.1l2.8-.3z" />
  </Svg>
);
/** Settings: the drawer. */
export const IconDrawer = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </Svg>
);
/** A new leaf: plus in a card. */
export const IconPlus = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <path d="M12 8.5v7M8.5 12h7" />
  </Svg>
);
export const IconArrow = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);
export const IconMoon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />
  </Svg>
);
/** The guide: an open book. */
export const IconGuide = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 6.5C10 5 7.5 4.5 4 4.8v13c3.5-.3 6 .2 8 1.7 2-1.5 4.5-2 8-1.7v-13c-3.5-.3-6 .2-8 1.7z" />
    <path d="M12 6.5v13" />
  </Svg>
);
/** The story: a star over an open scroll. */
export const IconStory = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 19.5h11a3 3 0 0 0 3-3V8" />
    <path d="M5 19.5a2 2 0 0 1-2-2V9h14v8.5" />
    <path d="M12 2.8l1 2.2 2.4.2-1.8 1.6.5 2.3L12 7.9l-2.1 1.2.5-2.3-1.8-1.6L11 5z" />
  </Svg>
);
/** Forecast: a crescent over a rising line. */
export const IconForecast = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 19.5l5-5 3.5 3 8-8" />
    <path d="M15.5 9.5h4.5V14" />
    <path d="M8.5 4.2a3.4 3.4 0 1 0 3.3 4.4 2.7 2.7 0 1 1-3.3-4.4z" />
  </Svg>
);
/** Numerology: a nine in a circle of dots. */
export const IconNumbers = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" strokeDasharray="1.5 3" />
    <path d="M14 10.2a2.4 2.4 0 1 1-2.4-2.4A2.4 2.4 0 0 1 14 10.2v3.3a2.8 2.8 0 0 1-4.6 2.1" />
  </Svg>
);
/** A calendar page with one day marked: pick a good day. */
export const IconPick = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4M8.8 14.6l2.2 2.2 4.4-4.6" />
  </Svg>
);
/** A lamp (dīpa): festivals and fasts. */
export const IconFestival = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3c1.8 2 2.6 3.4 2.6 4.8a2.6 2.6 0 0 1-5.2 0C9.4 6.4 10.2 5 12 3z" />
    <path d="M4 13h16c0 4-3.4 6.5-8 6.5S4 17 4 13zM9 21h6" />
  </Svg>
);
/** A small house with people in it: the family's day. */
export const IconFamily = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 11.5L12 4l8.5 7.5M5.5 10v9.5h13V10" />
    <circle cx="9.5" cy="13.5" r="1.6" />
    <circle cx="14.5" cy="13.5" r="1.6" />
    <path d="M7.5 19.5c.3-1.6 1-2.5 2-2.5s1.7.9 2 2.5M12.5 19.5c.3-1.6 1-2.5 2-2.5s1.7.9 2 2.5" />
  </Svg>
);
/** A notebook with a pencil stroke: the journal of days. */
export const IconJournal = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6zM6 3.5v17M3.5 8H6M3.5 12H6M3.5 16H6M10 9h5M10 13h3.5" />
  </Svg>
);
/** A question in a speech bubble: Ask the chart. */
export const IconAsk = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-7l-4.5 3.5v-3.5H4A1.5 1.5 0 0 1 2.5 16V7A1.5 1.5 0 0 1 4 5.5z" />
    <path d="M9.8 9.6a2.3 2.3 0 1 1 3.3 2.1c-.7.4-1.1.8-1.1 1.6M12 15.4v.1" />
  </Svg>
);
/** A line with turning points: the life timeline. */
export const IconTimeline = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 12h18" />
    <circle cx="6.5" cy="12" r="1.8" />
    <circle cx="13" cy="12" r="1.8" />
    <path d="M18.5 9.2l2.5 2.8-2.5 2.8M6.5 10.2V6M13 13.8V18" />
  </Svg>
);
/** A level balance: the dosha check, weighed calmly. */
export const IconDosha = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 4v16M7 20h10M5 7h14" />
    <path d="M5 7l-2.5 6a2.7 2.7 0 0 0 5 0L5 7zM19 7l-2.5 6a2.7 2.7 0 0 0 5 0L19 7z" />
  </Svg>
);
/** Two rings on a calendar leaf: a date for an occasion. */
export const IconOccasion = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    <circle cx="10" cy="15" r="2.4" />
    <circle cx="14" cy="15" r="2.4" />
  </Svg>
);
/** A name tag: names for a baby. */
export const IconNames = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3.5 12.5V5a1.5 1.5 0 0 1 1.5-1.5h7.5l8 8a1.5 1.5 0 0 1 0 2.1l-6.4 6.4a1.5 1.5 0 0 1-2.1 0l-8.5-8.5z" />
    <circle cx="8" cy="8" r="1.4" />
  </Svg>
);
/** Columns side by side: compare matches. */
export const IconCompare = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="4" width="7" height="16" rx="1.8" />
    <rect x="13.5" y="4" width="7" height="16" rx="1.8" />
    <path d="M6 9h2M6 12.5h2M16 9h2M16 12.5h2" />
  </Svg>
);
/** The Sun back at its birth place: the yearly chart. */
export const IconReturn = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.7M17.2 3v3.6h-3.6" />
  </Svg>
);
/** A clock being set: the birth-time check. */
export const IconClock = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);
/** Arrows between two phones: move to another phone. */
export const IconTransfer = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="4" width="7" height="12" rx="1.6" />
    <rect x="14" y="8" width="7" height="12" rx="1.6" />
    <path d="M12 5.5h4.5V7M12 18.5H7.5V17" />
  </Svg>
);
/** A bell: reminders. */
export const IconBell = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2zM10 20.5a2.2 2.2 0 0 0 4 0" />
  </Svg>
);
/** A document: the birth report. */
export const IconReport = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6.5 3.5h7.5l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z" />
    <path d="M14 3.5v4h4M8.5 12h7M8.5 15.5h7" />
  </Svg>
);
/** Four tiles: everything else. */
export const IconMore = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
  </Svg>
);
