import { createHashRouter, Navigate } from "react-router";
import { RouteError } from "./RouteError";
import { Shell } from "./Shell";

type ScreenModule = { default: React.ComponentType };
const screens = import.meta.glob<ScreenModule>("../features/*/*Screen.tsx");

/** Lazy route module by feature/file name; every screen is its own chunk. */
const screen = (path: string) => async () => {
  const load = screens[`../features/${path}.tsx`];
  if (!load) throw new Error(`screen ${path} is missing from this build`);
  const m = await load();
  return { Component: m.default };
};

/** The main tabs, fetched and parsed ahead of the first tap on them. */
const WARM = [
  "patri/PatriScreen",
  "ask/AskScreen",
  "forecast/ForecastScreen",
  "tools/ToolsScreen",
  "today/TodayScreen",
  "milan/MilanScreen",
];

/** After the first paint, load the main tabs' chunks one at a time whenever the browser is idle. Never in tests. */
export function warmScreens(): void {
  if (import.meta.env.MODE === "test" || typeof window === "undefined") return;
  type IdleWin = { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  const idle = (run: () => void): void => {
    const w = window as unknown as IdleWin;
    if (typeof w.requestIdleCallback === "function") w.requestIdleCallback(run, { timeout: 4000 });
    else window.setTimeout(run, 300);
  };
  const step = (i: number): void => {
    const path = WARM[i];
    if (!path) return;
    idle(() => {
      const next = () => step(i + 1);
      // a chunk that cannot be fetched now is fetched when its tab is tapped
      (screens[`../features/${path}.tsx`]?.() ?? Promise.resolve()).then(next, next);
    });
  };
  // the first screen and its own background reading come first
  window.setTimeout(() => step(0), 1500);
}

/** The twelve routes of §4, hash-based so Pages deep links need no rewrite. */
export const router = createHashRouter([
  {
    element: <Shell />,
    errorElement: <RouteError />,
    // The desk paints its own teak while the first lazy screen arrives; nothing to hydrate.
    hydrateFallbackElement: <div className="desk" aria-busy="true" />,
    children: [
      { index: true, lazy: screen("home/HomeScreen") },
      { path: "today", lazy: screen("today/TodayScreen"), errorElement: <RouteError /> },
      { path: "festivals", lazy: screen("festivals/FestivalsScreen"), errorElement: <RouteError /> },
      { path: "circle", lazy: screen("circle/CircleScreen"), errorElement: <RouteError /> },
      { path: "leaf/new", lazy: screen("leaf/LeafScreen"), errorElement: <RouteError /> },
      { path: "leaf/:id/edit", lazy: screen("leaf/LeafScreen"), errorElement: <RouteError /> },
      { path: "patri/:id", lazy: screen("patri/PatriScreen"), errorElement: <RouteError /> },
      { path: "patri/:id/sky", lazy: screen("sky/SkyScreen"), errorElement: <RouteError /> },
      { path: "report/:id", lazy: screen("report/ReportScreen"), errorElement: <RouteError /> },
      { path: "hast/:id", lazy: screen("hast/HastScreen"), errorElement: <RouteError /> },
      { path: "hast/:id/capture", lazy: screen("hast/CaptureScreen"), errorElement: <RouteError /> },
      { path: "milan/:a/:b", lazy: screen("milan/MilanScreen"), errorElement: <RouteError /> },
      { path: "milan", lazy: screen("milan/MilanScreen"), errorElement: <RouteError /> },
      { path: "shortlist", lazy: screen("shortlist/ShortlistScreen"), errorElement: <RouteError /> },
      { path: "shortlist/:id", lazy: screen("shortlist/ShortlistScreen"), errorElement: <RouteError /> },
      { path: "match-report/:a/:b", lazy: screen("shortlist/MatchReportScreen"), errorElement: <RouteError /> },
      { path: "drawer", lazy: screen("drawer/DrawerScreen"), errorElement: <RouteError /> },
      { path: "guide", lazy: screen("guide/GuideScreen"), errorElement: <RouteError /> },
      { path: "about", lazy: screen("about/AboutScreen"), errorElement: <RouteError /> },
      { path: "story", lazy: screen("story/StoryScreen"), errorElement: <RouteError /> },
      { path: "journey", lazy: screen("journey/JourneyScreen"), errorElement: <RouteError /> },
      { path: "journal", lazy: screen("journal/JournalScreen"), errorElement: <RouteError /> },
      { path: "journal/:id", lazy: screen("journal/JournalScreen"), errorElement: <RouteError /> },
      { path: "year", lazy: screen("year/YearScreen"), errorElement: <RouteError /> },
      { path: "year/:id", lazy: screen("year/YearScreen"), errorElement: <RouteError /> },
      { path: "varsha", lazy: screen("varsha/VarshaScreen"), errorElement: <RouteError /> },
      { path: "varsha/:id", lazy: screen("varsha/VarshaScreen"), errorElement: <RouteError /> },
      { path: "ask", lazy: screen("ask/AskScreen"), errorElement: <RouteError /> },
      { path: "ask/:id", lazy: screen("ask/AskScreen"), errorElement: <RouteError /> },
      { path: "forecast", lazy: screen("forecast/ForecastScreen"), errorElement: <RouteError /> },
      { path: "forecast/:id", lazy: screen("forecast/ForecastScreen"), errorElement: <RouteError /> },
      { path: "pick", lazy: screen("pick/PickScreen"), errorElement: <RouteError /> },
      { path: "pick/:id", lazy: screen("pick/PickScreen"), errorElement: <RouteError /> },
      { path: "occasion", lazy: screen("occasion/OccasionScreen"), errorElement: <RouteError /> },
      { path: "dosha", lazy: screen("dosha/DoshaScreen"), errorElement: <RouteError /> },
      { path: "dosha/:id", lazy: screen("dosha/DoshaScreen"), errorElement: <RouteError /> },
      { path: "timeline", lazy: screen("timeline/TimelineScreen"), errorElement: <RouteError /> },
      { path: "timeline/:id", lazy: screen("timeline/TimelineScreen"), errorElement: <RouteError /> },
      { path: "rectify", lazy: screen("rectify/RectifyScreen"), errorElement: <RouteError /> },
      { path: "rectify/:id", lazy: screen("rectify/RectifyScreen"), errorElement: <RouteError /> },
      { path: "explore", lazy: screen("explore/ExploreScreen"), errorElement: <RouteError /> },
      { path: "explore/:kind", lazy: screen("explore/ExploreScreen"), errorElement: <RouteError /> },
      { path: "explore/:kind/:key", lazy: screen("explore/ExploreScreen"), errorElement: <RouteError /> },
      { path: "alerts", lazy: screen("alerts/AlertsScreen"), errorElement: <RouteError /> },
      { path: "alerts/:id", lazy: screen("alerts/AlertsScreen"), errorElement: <RouteError /> },
      { path: "family", lazy: screen("family/FamilyScreen"), errorElement: <RouteError /> },
      { path: "names", lazy: screen("names/NamesScreen"), errorElement: <RouteError /> },
      { path: "names/:id", lazy: screen("names/NamesScreen"), errorElement: <RouteError /> },
      { path: "tools", lazy: screen("tools/ToolsScreen"), errorElement: <RouteError /> },
      { path: "transfer", lazy: screen("transfer/TransferScreen"), errorElement: <RouteError /> },
      { path: "lost", lazy: screen("chowki/LostScreen") },
      { path: "*", element: <Navigate to="/lost" replace /> },
    ],
  },
]);
