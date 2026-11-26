// Today and the tab bar in Telugu, Hindi and Tamil; Find in the three scripts; the "in English for
// now" line on a screen that is not translated. (English itself is pinned by each screen's own tests.)
import { render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { Ledge } from "../app/Ledge";
import { Page } from "../components/ui/Page";
import { db } from "../data/db";
import { saveSettings, upsertProfile } from "../data/repo";
import { REFERENCE_PROFILE } from "../engine/patri";
import { DEFAULT_PRESET } from "../engine/types";
import { buildIndex, search } from "../features/find/index";
import HomeScreen from "../features/home/HomeScreen";
import { type Lang, rememberLang, translate } from "./core";
import { localiseIndex } from "./find";

const NATIVE: readonly Exclude<Lang, "en">[] = ["te", "hi", "ta"];
const ID = REFERENCE_PROFILE.id;

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: (
          <>
            <HomeScreen />
            <Ledge />
          </>
        ),
      },
      { path: "/forecast/:id", element: <Page label="forecast">forecast page</Page> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return render(<RouterProvider router={router} />);
}

beforeEach(async () => {
  await db.delete();
  await db.open();
  rememberLang("en");
});

describe.each(NATIVE)("Today in %s", (lang) => {
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate(lang, key, vars);

  it("answers the day in the reader's language, and the tab bar follows", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET, language: lang });
    renderAt("/");

    const hero = (await screen.findByText(t("home.yourDay"), {}, { timeout: 15000 })).closest("section") as HTMLElement;
    const words = (["bright", "steady", "mixed", "testing"] as const).map((x) => t(`tone.${x}`));
    expect(words).toContain(within(hero).getByRole("heading", { level: 2 }).textContent);
    expect(within(hero).getByRole("link", { name: t("home.full.aria") })).toHaveAttribute("href", `/forecast/${ID}`);
    expect(screen.getByRole("heading", { name: t("home.goodFor") })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: t("home.easyOn") })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: t("home.times") })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: t("ask.h") })).toBeInTheDocument();
    // none of the English it replaced is left on the screen
    for (const english of ["Good for", "Go easy on", "Good times today", "Your day", "Is today good for…?", "Full day", "Week ahead"])
      expect(screen.queryByText(english)).toBeNull();
    // Rahul's own line is never translated
    expect(screen.getByText(/252 hours/)).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: t("nav.main") });
    expect(within(nav).getByRole("link", { name: t("nav.more.name") })).toHaveAttribute("href", "/tools");
    expect(within(nav).getByRole("link", { name: t("nav.today") })).toHaveAttribute("aria-current", "page");
    expect(within(nav).queryByText("Forecast")).toBeNull();
    await waitFor(() => expect(document.documentElement.lang).toBe(lang));
  }, 30000);

  it("a screen that is not translated yet says so once, in the reader's language", async () => {
    await saveSettings({ language: lang });
    renderAt(`/forecast/${ID}`);
    const note = await screen.findByText(t("c.inEnglish"));
    expect(note).toHaveAttribute("lang", lang);
    expect(screen.getByText("forecast page").closest("[lang]")).toHaveAttribute("lang", "en");
  });
});

describe("in English", () => {
  it("no screen carries the note", async () => {
    renderAt(`/forecast/${ID}`);
    expect(await screen.findByText("forecast page")).toBeInTheDocument();
    for (const lang of NATIVE) expect(screen.queryByText(translate(lang, "c.inEnglish"))).toBeNull();
    expect(screen.queryByText("This page is in English for now")).toBeNull();
  });
});

describe("Find in the family's scripts", () => {
  const base = buildIndex({ activeId: "p1", people: [{ id: "p1", name: "Rahul", sub: "14 Mar 1994 · 7:25 am · Bengaluru" }] });
  const top = (lang: Lang, q: string) => search(localiseIndex(base, lang), q)[0]?.hits[0]?.item.id;

  it("native words find the screens, whatever language the app is in", () => {
    for (const lang of ["en", ...NATIVE] as Lang[]) {
      expect(top(lang, "జాతకం")).toBe("screen:chart");
      expect(top(lang, "कुंडली")).toBe("screen:chart");
      expect(top(lang, "ஜாதகம்")).toBe("screen:chart");
      expect(top(lang, "రాశి")).toBe("screen:explore-signs");
      expect(top(lang, "राशि")).toBe("screen:explore-signs");
      expect(top(lang, "ராசி")).toBe("screen:explore-signs");
      expect(top(lang, "పంచాంగం")).toBe("screen:almanac");
      expect(top(lang, "దీపావళి")).toBe("festival:diwali");
      expect(top(lang, "शनि")).toBe("sky:graha-SA");
      // the English keys still match
      expect(top(lang, "kundli")).toBe("screen:chart");
      expect(top(lang, "diwali")).toBe("festival:diwali");
    }
  });

  it("shows titles in the reader's language, and its own examples find something", () => {
    for (const lang of NATIVE) {
      const index = localiseIndex(base, lang);
      expect(index.find((i) => i.id === "screen:chart")?.title).toBe(translate(lang, "nav.chart"));
      expect(index.find((i) => i.id === "festival:diwali")?.title).toContain(translate(lang, "find.ex.2"));
      for (const key of ["find.ex.1", "find.ex.2", "find.ex.3", "find.ex.4", "find.try.1", "find.try.2", "find.try.3"] as const)
        expect(search(index, translate(lang, key)).length, `${lang} ${key}`).toBeGreaterThan(0);
    }
    // in English nothing shown changes
    const english = localiseIndex(base, "en");
    expect(english.map((i) => [i.title, i.sub])).toEqual(base.map((i) => [i.title, i.sub]));
  });
});
