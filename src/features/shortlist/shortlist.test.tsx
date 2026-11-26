import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../data/db";
import { saveSettings, upsertProfile } from "../../data/repo";
import { computePatri, REFERENCE_PROFILE } from "../../engine/patri";
import { resolveBirthMoment } from "../../engine/time";
import { DEFAULT_PRESET, DEFAULT_SETTINGS, type Profile } from "../../engine/types";
import MilanScreen, { manglikLabel } from "../milan/MilanScreen";
import { fmtPts } from "../milan/rules";
import MatchReportScreen from "./MatchReportScreen";
import ShortlistScreen from "./ShortlistScreen";
import { orbitOf } from "./ShortlistSky";
import { ShortlistTeaser } from "./ShortlistTeaser";
import { bandSentence, type Entry, HONEST_LINE, kujaLabel, rank, readPair, SORTS } from "./shortlist";

const native = vi.hoisted(() => ({ value: false }));
vi.mock("../../platform/native", () => ({ isNative: () => native.value, reducedMotion: () => true }));

const ME = REFERENCE_PROFILE;
const person = (
  id: string,
  name: string,
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  tradition?: Profile["tradition"],
): Profile => ({
  ...REFERENCE_PROFILE,
  id,
  name,
  ...(tradition ? { tradition } : {}),
  birth: resolveBirthMoment({
    localY: y,
    localMo: mo,
    localD: d,
    localH: h,
    localMi: mi,
    place: { name: "Hyderabad", admin1: "Telangana", country: "IN", lat: 17.385, lon: 78.4867, source: "manual" },
    zoneOverride: "Asia/Kolkata",
  }),
});
const PRIYA = person("sl-priya", "Priya", 1996, 8, 22, 18, 40, "telugu");
const MEERA = person("sl-meera", "Meera", 1997, 1, 28, 22, 5);
const KAVYA = person("sl-kavya", "Kavya Reddy", 1996, 5, 9, 13, 30);
const ANANYA = person("sl-ananya", "Ananya", 1995, 11, 3, 5, 12, "tamil");
const OTHERS = [PRIYA, MEERA, KAVYA, ANANYA];

/** What the engine says, worked out apart from the screens. */
const patriOf = (p: Profile) => computePatri(p, DEFAULT_PRESET, 0);
const engine = (a: Profile, b: Profile): Entry => readPair(a, b, patriOf(a), patriOf(b), DEFAULT_SETTINGS);

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/shortlist", element: <ShortlistScreen /> },
      { path: "/shortlist/:id", element: <ShortlistScreen /> },
      { path: "/match-report/:a/:b", element: <MatchReportScreen /> },
      { path: "/milan/:a/:b", element: <MilanScreen /> },
      { path: "/", element: <ShortlistTeaser /> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}

const cardNames = () => [...document.querySelectorAll(".sl-list > li h3")].map((h) => h.textContent);
const settled = (n: number) =>
  waitFor(() => expect(screen.getAllByRole("link", { name: /^Open the full match with / })).toHaveLength(n), { timeout: 15000 });

beforeAll(() => {
  for (const m of ["showModal", "close"] as const) {
    if (!(m in HTMLDialogElement.prototype)) {
      Object.defineProperty(HTMLDialogElement.prototype, m, {
        configurable: true,
        value(this: HTMLDialogElement) {
          this.open = m === "showModal";
        },
      });
    }
  }
  if (!("animate" in Element.prototype)) {
    Object.defineProperty(Element.prototype, "animate", {
      configurable: true,
      value: () => ({ cancel() {}, finish() {}, onfinish: null }),
    });
  }
  if (!("ResizeObserver" in globalThis)) {
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    });
  }
});

beforeEach(async () => {
  native.value = false;
  await db.delete();
  await db.open();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ordering (pure)", () => {
  it("ranks by the chosen heading, and the picture puts a higher score nearer", () => {
    const entries = OTHERS.map((p) => engine(ME, p));
    for (const s of SORTS) {
      const got = rank(entries, s.id).map((e) => (s.id === "overall" ? e.r.total : (e.bond.parts.find((p) => p.id === s.id)?.score ?? -1)));
      expect(got).toEqual([...got].sort((a, b) => b - a));
    }
    // the same people in any order give the same ranking
    expect(rank([...entries].reverse()).map((e) => e.profile.id)).toEqual(rank(entries).map((e) => e.profile.id));
    expect(orbitOf(90)).toBeLessThan(orbitOf(40));
    expect(orbitOf(100)).toBeLessThan(orbitOf(0));
    expect(bandSentence("Rahul T", []).title).toBe("Matches for Rahul");
  });

  it("words Kuja doṣa exactly as the Match screen does", () => {
    for (const p of OTHERS) {
      const e = engine(ME, p);
      expect(kujaLabel(e.r.manglik.a)).toBe(manglikLabel(e.r.manglik.a));
      expect(kujaLabel(e.r.manglik.b)).toBe(manglikLabel(e.r.manglik.b));
    }
  });
});

describe("Compare matches", () => {
  it("ranks every other saved person by the engine's own score, each card carrying the engine's numbers", async () => {
    await upsertProfile(ME);
    for (const p of OTHERS) await upsertProfile(p);
    await saveSettings({ activeProfileId: ME.id });
    const want = rank(OTHERS.map((p) => engine(ME, p)));
    renderAt("/shortlist");
    await settled(4);

    expect(cardNames()).toEqual(want.map((e) => e.profile.name));
    const cards = [...document.querySelectorAll<HTMLElement>(".sl-list > li")];
    want.forEach((e, i) => {
      const card = within(cards[i] as HTMLElement);
      expect(card.getByText(`${fmtPts(e.r.total)} of 36`)).toBeInTheDocument();
      expect(card.getByText(String(e.bond.score), { selector: ".sl-verdict__n b" })).toBeInTheDocument();
      for (const p of e.bond.parts) {
        expect(card.getByRole("img", { name: new RegExp(`^${p.label}: .*, ${p.score} out of 100$`) })).toBeInTheDocument();
      }
      expect(card.getByText(new RegExp(e.bond.manglik.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))).toBeInTheDocument();
      expect(card.getByRole("link", { name: `Open the full match with ${e.profile.name}` })).toHaveAttribute(
        "href",
        `/milan/${ME.id}/${e.profile.id}`,
      );
      // the South Indian count only where either person follows the Telugu or Tamil tradition
      const south = e.profile.tradition === "telugu" || e.profile.tradition === "tamil";
      expect(!!card.queryByText(/South Indian check/)).toBe(south);
      if (south) expect(e.porutham).not.toBeNull();
    });

    // the picture names the same order and scores; the band says who sits closest
    const top = want[0] as Entry;
    expect(screen.getByRole("img", { name: new RegExp(`${top.profile.name}: .*, ${top.bond.score} of 100`) })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(top.profile.name.split(" ")[0]);
    expect(screen.getAllByText(HONEST_LINE).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Add a person" })).toHaveAttribute("href", "/leaf/new");
    expect(screen.getByText(/Only a name, the birth date, the birth time and the birth place are needed/)).toBeInTheDocument();
  }, 30000);

  it("sorts by any one of the five headings", async () => {
    await upsertProfile(ME);
    for (const p of OTHERS) await upsertProfile(p);
    const entries = OTHERS.map((p) => engine(ME, p));
    renderAt(`/shortlist/${ME.id}`);
    await settled(4);
    const sorts = within(screen.getByRole("group", { name: "Sort by" }));
    for (const s of SORTS) {
      fireEvent.click(sorts.getByRole("button", { name: s.label }));
      expect(sorts.getByRole("button", { name: s.label })).toHaveAttribute("aria-pressed", "true");
      expect(cardNames()).toEqual(rank(entries, s.id).map((e) => e.profile.name));
    }
  }, 30000);

  it("compare mode: two or three ticked people stand side by side, never more than three", async () => {
    await upsertProfile(ME);
    for (const p of OTHERS) await upsertProfile(p);
    const want = rank(OTHERS.map((p) => engine(ME, p)));
    renderAt(`/shortlist/${ME.id}`);
    await settled(4);

    expect(screen.queryByRole("button", { name: /side by side$/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Compare Priya" }));
    expect(screen.queryByRole("button", { name: /side by side$/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Compare Meera" }));
    expect(screen.getByRole("button", { name: "Compare 2 side by side" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Compare Ananya" }));
    expect(screen.getByRole("button", { name: "Compare Kavya Reddy" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Compare Priya" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Compare 3 side by side" }));
    const region = screen.getByRole("region", { name: /Side by side/ });
    const cols = within(region).getAllByRole("article");
    const chosen = want.filter((e) => e.profile.id !== KAVYA.id);
    expect(cols.map((c) => c.getAttribute("aria-label"))).toEqual(chosen.map((e) => e.profile.name));
    chosen.forEach((e, i) => {
      const col = within(cols[i] as HTMLElement);
      expect(col.getByText(`${fmtPts(e.r.total)} of 36`)).toBeInTheDocument();
      expect(col.getByText(e.bond.headline)).toBeInTheDocument();
      expect(col.getByRole("link", { name: "Report to print" })).toHaveAttribute("href", `/match-report/${ME.id}/${e.profile.id}`);
    });
    // on a phone one card shows at a time: the arrows (and a swipe) move through them
    expect(cols[0]).toHaveClass("is-on");
    fireEvent.click(within(region).getByRole("button", { name: "Next person" }));
    expect(cols[1]).toHaveClass("is-on");
    expect(cols[0]).not.toHaveClass("is-on");
    fireEvent.click(within(region).getByRole("button", { name: "Previous person" }));
    expect(cols[0]).toHaveClass("is-on");

    fireEvent.click(within(region).getByRole("button", { name: "Back to the list" }));
    expect(cardNames()).toHaveLength(4);
    expect(screen.getByRole("button", { name: "Compare Priya" })).toHaveAttribute("aria-pressed", "true");
  }, 30000);

  it("empty states: nobody saved, and only the person saved", async () => {
    renderAt("/shortlist");
    expect(await screen.findByRole("heading", { level: 1, name: "Several matches, side by side" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add the first person" })).toHaveAttribute("href", "/leaf/new");
    cleanup();

    await upsertProfile(ME);
    renderAt("/shortlist");
    expect(await screen.findByRole("heading", { level: 1, name: /^Add the people .* family is considering$/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a person" })).toHaveAttribute("href", "/leaf/new");
    expect(screen.getByText(/Only a name, the birth date, the birth time and the birth place are needed/)).toBeInTheDocument();
    expect(screen.getByText("What this screen shows")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Sort by" })).toBeNull();
    expect(screen.getByText(HONEST_LINE)).toBeInTheDocument();
  }, 30000);

  it("the teaser draws nothing until three people are saved", async () => {
    await upsertProfile(ME);
    await upsertProfile(PRIYA);
    await saveSettings({ activeProfileId: ME.id });
    const first = renderAt("/");
    await waitFor(() => expect(first.container).toBeEmptyDOMElement());
    await new Promise((r) => setTimeout(r, 150));
    expect(screen.queryByRole("link")).toBeNull();
    cleanup();

    await upsertProfile(MEERA);
    renderAt("/");
    const link = await screen.findByRole("link", { name: /Compare matches/ });
    expect(link).toHaveAttribute("href", `/shortlist/${ME.id}`);
    expect(link.textContent).toContain("2 people side by side");
  }, 30000);
});

describe("the match report", () => {
  it("prints the same numbers as the Match screen for the same pair", async () => {
    await upsertProfile(ME);
    await upsertProfile(PRIYA);
    const e = engine(ME, PRIYA);

    // what the Match screen shows
    renderAt(`/milan/${ME.id}/${PRIYA.id}`);
    const pic = await screen.findByRole("img", { name: /Match score \d+ out of 100/ }, { timeout: 15000 });
    const label = pic.getAttribute("aria-label") ?? "";
    const shownScore = Number(/Match score (\d+) out of 100/.exec(label)?.[1]);
    const shownPoints = /, ([\d.]+) of 36 points lit/.exec(label)?.[1];
    const shownParts = screen.getAllByRole("img", { name: /^[A-Z][a-z]+: .*, \d+ out of 100$/ }).map((m) => m.getAttribute("aria-label"));
    const shownKuja = screen.getByText(e.bond.manglik).textContent;
    expect(shownScore).toBe(e.bond.score);
    expect(shownParts).toHaveLength(5);
    expect(screen.getByRole("link", { name: "Print this match" })).toHaveAttribute("href", `/match-report/${ME.id}/${PRIYA.id}`);
    expect(screen.getByRole("link", { name: "Compare with others" })).toHaveAttribute("href", `/shortlist/${ME.id}`);
    cleanup();

    // and what the report prints
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    renderAt(`/match-report/${ME.id}/${PRIYA.id}`);
    const paper = within(await screen.findByRole("article", { name: `Match report of ${ME.name} and Priya` }, { timeout: 15000 }));
    expect(paper.getByText(`${shownScore} of 100`)).toBeInTheDocument();
    expect(paper.getAllByText(`${shownPoints} of 36`).length).toBeGreaterThan(0);
    expect(paper.getAllByRole("img", { name: /^[A-Z][a-z]+: .*, \d+ out of 100$/ }).map((m) => m.getAttribute("aria-label"))).toEqual(
      shownParts,
    );
    expect(shownKuja).toContain(paper.getByText(e.bond.manglik).textContent);
    for (const p of e.bond.parts) expect(paper.getByText(p.line)).toBeInTheDocument();

    // the 36-point table: every kūṭa's points as the engine gave them, and their total
    const rows = within(document.querySelector(".mr-table") as HTMLElement)
      .getAllByRole("row")
      .slice(1);
    expect(rows).toHaveLength(9);
    e.r.kootas.forEach((k, i) => {
      const row = within(rows[i] as HTMLElement);
      expect(row.getByRole("rowheader").textContent).toContain(k.name);
      expect(row.getByText(`${fmtPts(k.score)} of ${k.max}`)).toBeInTheDocument();
    });
    expect(within(rows[8] as HTMLElement).getByText(`${fmtPts(e.r.total)} of 36`)).toBeInTheDocument();
    expect(e.r.kootas.reduce((t, k) => t + k.score, 0)).toBe(Number(shownPoints));

    // Kuja doṣa for both, the South Indian check (Priya follows the Telugu tradition), both sets of birth details
    expect(paper.getByText(`${kujaLabel(e.r.manglik.a)}.`)).toBeInTheDocument();
    expect(paper.getAllByText(`${kujaLabel(e.r.manglik.b)}.`).length).toBeGreaterThan(0);
    expect(paper.getByText(`${e.porutham?.pass} of ${e.porutham?.of} agree.`)).toBeInTheDocument();
    expect(paper.getByLabelText(`Birth details of ${ME.name}`)).toBeInTheDocument();
    expect(within(paper.getByLabelText("Birth details of Priya")).getByText("22 August 1996")).toBeInTheDocument();
    expect(paper.getAllByRole("img", { name: /^Birth chart of / })).toHaveLength(2);
    expect(paper.getByText(HONEST_LINE)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Print or save as PDF" }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(document.title).toContain("match report");
  }, 40000);

  it("leaves the South Indian check out when neither follows that tradition, and says so when a person is missing", async () => {
    await upsertProfile(ME);
    await upsertProfile(MEERA);
    renderAt(`/match-report/${ME.id}/${MEERA.id}`);
    const paper = within(await screen.findByRole("article", { name: /^Match report of / }, { timeout: 15000 }));
    expect(paper.queryByText(/South Indian check/)).toBeNull();
    expect(paper.getByRole("heading", { name: /^Kuja doṣa/ })).toBeInTheDocument();
    cleanup();

    native.value = true;
    renderAt(`/match-report/${ME.id}/nobody`);
    expect(await screen.findByRole("heading", { level: 1, name: "This match cannot be shown" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Print or save as PDF" })).toBeNull();
  }, 30000);
});
