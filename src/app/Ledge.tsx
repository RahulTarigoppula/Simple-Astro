import { motion, useReducedMotion } from "motion/react";
import { Link, useLocation } from "react-router";
import {
  IconAsk,
  IconChart,
  IconCircle,
  IconDrawer,
  IconFamily,
  IconFestival,
  IconForecast,
  IconGuide,
  IconJournal,
  IconMilan,
  IconMore,
  IconPick,
  IconSky,
  IconTimeline,
  IconToday,
} from "../features/chowki/icons";
import { type Key, useT } from "../i18n";
import { haptics } from "../platform/haptics";
import { useActiveProfile, useProfiles } from "./hooks";
import { useWide } from "./useWide";

interface Tab {
  to: string;
  label: string;
  name: string;
  icon: React.ReactNode;
  on: RegExp;
}

const EASE = [0.22, 0.8, 0.2, 1] as const;

/** Each tab keeps its English label as its identity; this is the word shown for it. */
const LABEL_KEY: Record<string, Key> = {
  Today: "nav.today",
  Chart: "nav.chart",
  Ask: "nav.ask",
  Forecast: "nav.forecast",
  More: "nav.more",
  Match: "nav.match",
  Timeline: "nav.timeline",
  "Pick a day": "nav.pick",
  Festivals: "nav.festivals",
  Family: "nav.family",
  Journal: "nav.journal",
  Explore: "nav.explore",
  People: "nav.people",
  "How to use": "nav.guide",
  Settings: "nav.settings",
};

/** Brings the screen on show back to its top (a tap on the tab you are already on). */
export function scrollScreenToTop(): void {
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>("main.screen, main.screen .scrollport"))) {
    if (el.scrollTop > 0 && typeof el.scrollTo === "function") el.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  }
}

/** The five tabs: Today · Chart · Ask · Forecast · More. People and Settings live behind the
 *  person chip (and at the foot of the rail on a desk). */
export function Ledge() {
  const active = useActiveProfile();
  const profiles = useProfiles();
  const { pathname } = useLocation();
  const still = useReducedMotion();
  const wide = useWide();
  const { t: tr } = useT();
  const second = profiles?.find((p) => p.id !== active?.id);
  const tabs: Tab[] = [
    { to: "/", label: "Today", name: tr("nav.today"), icon: <IconToday />, on: /^\/($|today)/ },
    {
      to: active ? `/patri/${active.id}` : "/leaf/new",
      label: "Chart",
      name: active ? tr("nav.chart.name", { name: active.name }) : tr("nav.chart.add"),
      icon: <IconChart />,
      on: /^\/(patri|hast)\//,
    },
    {
      to: active ? `/ask/${active.id}` : "/leaf/new",
      label: "Ask",
      name: active ? tr("nav.ask.name") : tr("nav.ask.add"),
      icon: <IconAsk />,
      on: /^\/ask/,
    },
    {
      to: active ? `/forecast/${active.id}` : "/forecast",
      label: "Forecast",
      name: tr("nav.forecast.name"),
      icon: <IconForecast />,
      on: /^\/forecast/,
    },
    {
      to: "/tools",
      label: "More",
      name: tr("nav.more.name"),
      icon: <IconMore />,
      on: /^\/(tools|explore|story|about|timeline|dosha|occasion|names|shortlist|match-report|varsha|rectify|transfer|year|report)/,
    },
  ];
  // Desktop only: the side rail has room for the tools that phones reach from Today and More.
  const more: Tab[] = [
    {
      to: active && second ? `/milan/${active.id}/${second.id}` : "/milan",
      label: "Match",
      name: tr("nav.match.name"),
      icon: <IconMilan />,
      on: /^\/milan/,
    },
    {
      to: active ? `/timeline/${active.id}` : "/tools",
      label: "Timeline",
      name: tr("nav.timeline.name"),
      icon: <IconTimeline />,
      on: /^\/timeline/,
    },
    { to: "/pick", label: "Pick a day", name: tr("nav.pick.name"), icon: <IconPick />, on: /^\/pick/ },
    { to: "/festivals", label: "Festivals", name: tr("nav.festivals.name"), icon: <IconFestival />, on: /^\/festivals/ },
    { to: "/family", label: "Family", name: tr("nav.family.name"), icon: <IconFamily />, on: /^\/family/ },
    { to: "/journal", label: "Journal", name: tr("nav.journal.name"), icon: <IconJournal />, on: /^\/journal/ },
    { to: "/explore", label: "Explore", name: tr("nav.explore.name"), icon: <IconSky />, on: /^\/explore/ },
  ];
  const foot: Tab[] = [
    { to: "/circle", label: "People", name: tr("nav.people.name"), icon: <IconCircle />, on: /^\/circle/ },
    { to: "/guide", label: "How to use", name: tr("nav.guide.name"), icon: <IconGuide />, on: /^\/guide/ },
    { to: "/drawer", label: "Settings", name: tr("nav.settings"), icon: <IconDrawer />, on: /^\/drawer/ },
  ];
  // One mark at a time: on a desk the rail's own entry wins over "More"; on a phone only the tabs count.
  const lit = (wide ? [...more, ...foot, ...tabs] : tabs).find((t) => t.on.test(pathname))?.label;
  const item = (t: Tab) => {
    const on = t.label === lit;
    return (
      <Link
        key={t.label}
        to={t.to}
        className={`v-nav__item${on ? " is-active" : ""}`}
        aria-label={t.name}
        aria-current={on ? "page" : undefined}
        onClick={(e) => {
          if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          if (on && t.to === pathname) {
            // Already here: the tab is a way back to the top, not a reload.
            e.preventDefault();
            scrollScreenToTop();
          } else if (!on) haptics.selection();
        }}
      >
        <span className="v-nav__icon" aria-hidden="true">
          {on ? (
            <motion.span
              layoutId="v-nav-pill"
              className="v-nav__pill"
              style={{ borderRadius: 999 }}
              transition={still ? { duration: 0 } : { type: "tween", duration: 0.22, ease: EASE }}
            />
          ) : null}
          {t.icon}
        </span>
        <span aria-hidden="true">{tr(LABEL_KEY[t.label] ?? "nav.more")}</span>
      </Link>
    );
  };
  return (
    <nav className="v-nav" aria-label={tr("nav.main")}>
      <Link to="/" className="v-nav__brand" aria-label={tr("c.brand")}>
        <span className="v-brand__mark" aria-hidden="true" />
        Vyomaphala
      </Link>
      {tabs.map(item)}
      <div className="v-nav__more">{more.map(item)}</div>
      <div className="v-nav__foot">{foot.map(item)}</div>
    </nav>
  );
}
