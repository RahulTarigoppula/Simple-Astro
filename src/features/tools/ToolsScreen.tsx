// Everything Vyomaphala does, on one screen, in the order people reach for it: ask and understand,
// what is ahead, choose a day, the family, yourself, this phone. The sky above it is the sky now.
// On a phone each group is one card of full-width rows (every line readable, titles on one edge);
// on a wider screen the same rows become tiles, four across.
import { useMemo } from "react";
import { useActiveProfile, useHere, useProfiles, useSettings } from "../../app/hooks";
import { useNowMs } from "../../app/useNow";
import { Reveal } from "../../components/ui/Motion";
import { Page, Row, Section } from "../../components/ui/Page";
import { SkyScene, skyPhase } from "../../components/ui/SkyScene";
import { computePanchang } from "../../engine/panchang";
import { type Key, translate, useT } from "../../i18n";
import {
  IconAsk,
  IconBell,
  IconChart,
  IconClock,
  IconCompare,
  IconDosha,
  IconDrawer,
  IconFamily,
  IconFestival,
  IconForecast,
  IconGuide,
  IconJournal,
  IconMilan,
  IconNames,
  IconOccasion,
  IconPalm,
  IconPick,
  IconReport,
  IconReturn,
  IconSky,
  IconStory,
  IconTimeline,
  IconToday,
  IconTransfer,
} from "../chowki/icons";
import "../home/home.css";
import "./tools.css";

interface Tool {
  to: string;
  icon: React.ReactNode;
  title: string;
  sub: string;
  /** Needs a saved person; hidden until there is one. */
  person?: boolean;
  /** Needs at least this many saved people. */
  people?: number;
}

interface Group {
  title: string;
  note: string;
  /** The four groups people come for carry a colour; the housekeeping ones stay quiet. */
  tone?: "gold" | "cyan" | "rose" | "green";
  tools: Tool[];
}

/** The tools in their groups. `tr` gives the words (English when it is left out). */
export function toolGroups(id: string | null, second: string | null, tr: (key: Key) => string = (key) => translate("en", key)): Group[] {
  const p = id ?? "";
  return [
    {
      title: tr("tools.g.ask"),
      note: tr("tools.g.ask.n"),
      tone: "gold",
      tools: [
        {
          to: `/ask/${p}`,
          icon: <IconAsk />,
          title: tr("tools.ask.t"),
          sub: tr("tools.ask.s"),
          person: true,
        },
        {
          to: `/timeline/${p}`,
          icon: <IconTimeline />,
          title: tr("tools.timeline.t"),
          sub: tr("tools.timeline.s"),
          person: true,
        },
        {
          to: `/dosha/${p}`,
          icon: <IconDosha />,
          title: tr("tools.dosha.t"),
          sub: tr("tools.dosha.s"),
          person: true,
        },
        { to: `/patri/${p}`, icon: <IconChart />, title: tr("tools.chart.t"), sub: tr("tools.chart.s"), person: true },
      ],
    },
    {
      title: tr("tools.g.ahead"),
      note: tr("tools.g.ahead.n"),
      tone: "cyan",
      tools: [
        { to: `/forecast/${p}`, icon: <IconForecast />, title: tr("tools.forecast.t"), sub: tr("tools.forecast.s"), person: true },
        {
          to: `/alerts/${p}`,
          icon: <IconBell />,
          title: tr("tools.alerts.t"),
          sub: tr("tools.alerts.s"),
          person: true,
        },
        { to: `/year/${p}`, icon: <IconStory />, title: tr("tools.year.t"), sub: tr("tools.year.s"), person: true },
        {
          to: `/varsha/${p}`,
          icon: <IconReturn />,
          title: tr("tools.varsha.t"),
          sub: tr("tools.varsha.s"),
          person: true,
        },
      ],
    },
    {
      title: tr("tools.g.day"),
      note: tr("tools.g.day.n"),
      tone: "green",
      tools: [
        { to: "/today", icon: <IconToday />, title: tr("tools.almanac.t"), sub: tr("tools.almanac.s") },
        {
          to: `/pick/${p}`,
          icon: <IconPick />,
          title: tr("tools.pick.t"),
          sub: tr("tools.pick.s"),
          person: true,
        },
        {
          to: "/occasion",
          icon: <IconOccasion />,
          title: tr("tools.occasion.t"),
          sub: tr("tools.occasion.s"),
          person: true,
        },
        { to: "/festivals", icon: <IconFestival />, title: tr("tools.festivals.t"), sub: tr("tools.festivals.s") },
      ],
    },
    {
      title: tr("tools.g.family"),
      note: tr("tools.g.family.n"),
      tone: "rose",
      tools: [
        { to: "/family", icon: <IconFamily />, title: tr("tools.family.t"), sub: tr("tools.family.s"), person: true },
        {
          to: second ? `/milan/${p}/${second}` : "/milan",
          icon: <IconMilan />,
          title: tr("tools.match.t"),
          sub: tr("tools.match.s"),
          person: true,
        },
        { to: `/shortlist/${p}`, icon: <IconCompare />, title: tr("tools.shortlist.t"), sub: tr("tools.shortlist.s"), person: true },
        { to: id ? `/names/${p}` : "/names", icon: <IconNames />, title: tr("tools.names.t"), sub: tr("tools.names.s") },
      ],
    },
    {
      title: tr("tools.g.you"),
      note: tr("tools.g.you.n"),
      tools: [
        {
          to: `/journal/${p}`,
          icon: <IconJournal />,
          title: tr("tools.journal.t"),
          sub: tr("tools.journal.s"),
          person: true,
        },
        { to: `/hast/${p}`, icon: <IconPalm />, title: tr("tools.palm.t"), sub: tr("tools.palm.s"), person: true },
        {
          to: `/rectify/${p}`,
          icon: <IconClock />,
          title: tr("tools.rectify.t"),
          sub: tr("tools.rectify.s"),
          person: true,
        },
        { to: `/report/${p}`, icon: <IconReport />, title: tr("tools.report.t"), sub: tr("tools.report.s"), person: true },
      ],
    },
    {
      title: tr("tools.g.learn"),
      note: tr("tools.g.learn.n"),
      tools: [
        { to: "/explore", icon: <IconSky />, title: tr("tools.explore.t"), sub: tr("tools.explore.s") },
        { to: "/guide", icon: <IconGuide />, title: tr("tools.guide.t"), sub: tr("tools.guide.s") },
      ],
    },
    {
      title: tr("tools.g.phone"),
      note: tr("tools.g.phone.n"),
      tools: [
        { to: "/drawer#reminders", icon: <IconBell />, title: tr("tools.reminders.t"), sub: tr("tools.reminders.s") },
        { to: "/transfer", icon: <IconTransfer />, title: tr("tools.transfer.t"), sub: tr("tools.transfer.s") },
        { to: "/drawer", icon: <IconDrawer />, title: tr("tools.settings.t"), sub: tr("tools.settings.s") },
      ],
    },
  ];
}

export default function ToolsScreen() {
  const active = useActiveProfile();
  const profiles = useProfiles();
  const settings = useSettings();
  const now = useNowMs(60_000);
  const { lat, lon } = useHere(active);
  const { t } = useT();
  const hourKey = Math.floor(now / 3_600_000);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the picture is re-read once an hour
  const p = useMemo(() => {
    try {
      return computePanchang(now, { lat, lon }, settings.preset);
    } catch {
      return null;
    }
  }, [hourKey, lat, lon, settings.preset]);
  const second = profiles?.find((x) => x.id !== active?.id)?.id ?? null;
  const groups = toolGroups(active?.id ?? null, second, t);
  const count = profiles?.length ?? 0;

  const hero = (
    <section className="sky-hero tools-hero" aria-labelledby="tools-h">
      {p ? (
        <div className="sky-hero__dial" aria-hidden="true">
          <SkyScene nowMs={now} sunriseMs={p.sunriseMs} sunsetMs={p.sunsetMs} elongation={p.elongation} label={t("home.w.skyNow")} />
        </div>
      ) : null}
      <h1 id="tools-h" className="sky-hero__title">
        {t("tools.h")}
      </h1>
      <p className="sky-hero__line">{active ? t("tools.line.for", { name: active.name }) : t("tools.line.add")}</p>
    </section>
  );

  let i = 0;
  return (
    <Page wide label={t("tools.label")} hero={hero} sky={p ? skyPhase(now, p.sunriseMs, p.sunsetMs) : "night"}>
      {groups.map((g) => {
        const tools = g.tools.filter((t) => (!t.person || !!active) && (!t.people || count >= t.people));
        if (!tools.length) return null;
        return (
          <Reveal key={g.title} i={i++}>
            <Section title={g.title} note={g.note} />
            <ul className="v-list tools-list">
              {tools.map((t) => (
                <li key={t.title}>
                  <Row to={t.to} icon={t.icon} {...(g.tone ? { tone: g.tone } : {})} title={t.title} sub={t.sub} />
                </li>
              ))}
            </ul>
          </Reveal>
        );
      })}
      {active ? null : (
        <div className="v-card v-empty">
          <p>{t("tools.most")}</p>
          <Row to="/leaf/new" title={t("tools.add.t")} sub={t("tools.add.s")} />
        </div>
      )}
      <p className="v-foot">{t("c.foot")}</p>
    </Page>
  );
}
