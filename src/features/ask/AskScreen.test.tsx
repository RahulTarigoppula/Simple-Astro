import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../data/db";
import { saveSettings, upsertProfile } from "../../data/repo";
import { QUESTIONS } from "../../engine/ask";
import { REFERENCE_PROFILE } from "../../engine/patri";
import { resolveBirthMoment } from "../../engine/time";
import { DEFAULT_PRESET, PRESET_HASH, type Profile } from "../../engine/types";
import { resetCompute } from "../../platform/compute";
import AskScreen, { AskTeaser } from "./AskScreen";
import { keptSky, skyDay } from "./sky";

const ID = REFERENCE_PROFILE.id;
const WORD = /^(Strong|Good|Mixed|Go gently)$/;
const WAIT = { timeout: 12000 };

function renderAt(path = "/ask") {
  const router = createMemoryRouter(
    [
      { path: "/", element: <p>home</p> },
      { path: "/ask", element: <AskScreen /> },
      { path: "/ask/:id", element: <AskScreen /> },
      { path: "/teaser", element: <AskTeaser /> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}

const noonLeaf = (): Profile => ({
  ...REFERENCE_PROFILE,
  id: "no-time",
  name: "Asha",
  timeUnknown: true,
  birth: resolveBirthMoment({
    localY: 1990,
    localMo: 5,
    localD: 9,
    localH: 12,
    localMi: 0,
    place: REFERENCE_PROFILE.birth.place,
    zoneOverride: "Asia/Kolkata",
  }),
});

beforeEach(async () => {
  resetCompute();
  await db.delete();
  await db.open();
});

describe("Ask the chart", () => {
  it("with nobody saved: a friendly way in", async () => {
    renderAt();
    expect(await screen.findByRole("heading", { name: "Ask what you would ask an astrologer" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your birth details" })).toHaveAttribute("href", "/leaf/new");
  });

  it("opens on a question already answered: a word, the chart as a picture, the reasons, what would change it", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt();
    expect(await screen.findByRole("heading", { level: 1, name: "Ask the chart" })).toBeInTheDocument();
    // the chooser is there before the answer is
    expect(screen.getByRole("tab", { name: "Self and direction" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("radio", { name: "What is my chart strong at?" })).toBeChecked();

    const why = await screen.findByRole("heading", { name: "Why" }, WAIT);
    const card = why.closest("section") as HTMLElement;
    expect(within(card).getAllByRole("listitem").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(WORD).length).toBeGreaterThanOrEqual(2); // on the band and in the answer
    expect(screen.getByRole("heading", { level: 2, name: /^Your chart is strongest in / })).toBeInTheDocument();
    const wheel = screen.getByRole("img", { name: /Rahul's chart as a ring of twelve houses/ });
    expect(wheel).toHaveAccessibleName(/Lit for this question: the \d+(st|nd|rd|th) house/);
    expect(wheel).toHaveAccessibleName(/Today Jupiter is in the \d+(st|nd|rd|th) house and Saturn in the \d+(st|nd|rd|th)\./);
    expect(screen.getByRole("heading", { name: "What would change this" })).toBeInTheDocument();
    expect(document.querySelector(".ask-change")).toHaveTextContent(/On \d{1,2} \w+ \d{4}, /);
    expect(screen.getByRole("heading", { name: "What tradition cannot say" })).toBeInTheDocument();
    expect(screen.getByText(/What you practise and choose decides\./)).toBeInTheDocument();
  }, 20000);

  it("takes the question from the address, and puts a new choice back into it", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    const { router } = renderAt(`/ask/${ID}?q=marriage-when`);
    expect(await screen.findByRole("tab", { name: "Love and marriage" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("radio", { name: "When does tradition see marriage favoured for me?" })).toBeChecked();
    const windows = await screen.findByRole("list", { name: /window/ }, WAIT);
    const items = within(windows).getAllByRole("listitem");
    expect(items.length).toBeGreaterThanOrEqual(1);
    expect(items.length).toBeLessThanOrEqual(3);
    for (const li of items)
      expect(li).toHaveTextContent(/(\w+ \d{4} to \w+ \d{4})|(Now to \w+ \d{4})|(From \w+ \d{4} onwards)|(Now, and on)/);
    expect(screen.queryByText(WORD)).toBeNull(); // a timing question is answered with windows, not a word
    // a worried reader is told the rest of the time is not marked against it
    expect(screen.getByText(/^The time outside (this window|these windows) is not marked against marriage/)).toBeInTheDocument();

    // another question in the same group
    fireEvent.click(screen.getByRole("radio", { name: "What does my chart say about marriage and partnership?" }));
    await waitFor(() => expect(router.state.location.search).toBe("?q=partner-chart"));
    expect(await screen.findByRole("heading", { level: 2, name: /^Marriage and partnership is / })).toBeInTheDocument();
    expect(screen.getAllByText(WORD).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/^Mercury rules your 7th house/)).toBeInTheDocument();

    // another group: the tab shows its questions, the answer stays until one is picked
    fireEvent.click(screen.getByRole("tab", { name: "Timing" }));
    expect(screen.getByRole("radio", { name: "Am I in Saturn's seven and a half years?" })).not.toBeChecked();
    expect(router.state.location.search).toBe("?q=partner-chart");

    // the address changes under the open screen (a link, Find, the back button): the screen follows
    await router.navigate(`/ask/${ID}?q=sade-sati`);
    expect(await screen.findByRole("heading", { level: 2, name: /Saturn's seven-and-a-half-year passage/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Timing" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("radio", { name: "Am I in Saturn's seven and a half years?" })).toBeChecked();
  }, 30000);

  it("keeps the day's sky on the device, so the next opening answers without the background worker", async () => {
    localStorage.removeItem("vyom-ask-sky");
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    const first = renderAt();
    await screen.findByRole("heading", { name: "Why" }, WAIT);
    await waitFor(() => expect(localStorage.getItem("vyom-ask-sky")).toBeTruthy());
    const kept = JSON.parse(localStorage.getItem("vyom-ask-sky") ?? "{}") as { sky: { nowMs: number; jupiter: unknown[] } };
    expect(kept.sky.nowMs % 86_400_000).toBe(0);
    expect(kept.sky.jupiter.length).toBeGreaterThan(5);
    expect(keptSky(skyDay(Date.now()), PRESET_HASH(DEFAULT_PRESET))).toBeTruthy();
    // a sky kept for another day or another preset is not used
    expect(keptSky(skyDay(Date.now()) + 86_400_000, PRESET_HASH(DEFAULT_PRESET))).toBeUndefined();
    expect(keptSky(skyDay(Date.now()), "other")).toBeUndefined();
    first.unmount();

    // nothing kept in memory, and the worker path would have to start again: the kept sky answers
    resetCompute();
    renderAt("/ask?q=job-change");
    expect(await screen.findByRole("heading", { level: 2, name: /change of work/ }, WAIT)).toBeInTheDocument();
    // a broken record is ignored, never thrown on
    localStorage.setItem("vyom-ask-sky", "{not json");
    expect(keptSky(skyDay(Date.now()), PRESET_HASH(DEFAULT_PRESET))).toBeUndefined();
  }, 30000);

  it("moves through the questions with the arrow keys", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    const { router } = renderAt("/ask?q=job-change");
    const first = await screen.findByRole("radio", { name: "Is this a good time to change jobs?" });
    fireEvent.keyDown(first, { key: "ArrowDown" });
    await waitFor(() => expect(router.state.location.search).toBe("?q=own-venture"));
    fireEvent.keyDown(screen.getByRole("tab", { name: "Work and study" }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Love and marriage" })).toHaveAttribute("aria-selected", "true");
  }, 20000);

  it("offers every question the engine has, each as a large target with a name", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt();
    await screen.findByRole("tablist");
    const seen = new Set<string>();
    for (const tab of screen.getAllByRole("tab")) {
      fireEvent.click(tab);
      for (const r of screen.getAllByRole("radio")) seen.add(r.textContent ?? "");
    }
    expect([...seen].sort()).toEqual(QUESTIONS.map((x) => x.text).sort());
  }, 20000);

  it("for a person without a birth time: says so, leaves the houses out and answers from the Moon", async () => {
    const leaf = noonLeaf();
    await upsertProfile(leaf);
    await saveSettings({ activeProfileId: leaf.id, preset: DEFAULT_PRESET });
    const { router } = renderAt("/ask?q=job-change");
    expect(await screen.findByText(/Birth time unknown, so the chart is cast for local noon/, {}, WAIT)).toBeInTheDocument();
    const why = await screen.findByRole("heading", { name: "Why" }, WAIT);
    expect(screen.getByText(/This answer reads only the Moon sign/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /ring of twelve signs counted from the Moon sign/ })).toBeInTheDocument();
    for (const li of within(why.closest("section") as HTMLElement).getAllByRole("listitem")) {
      expect(li).not.toHaveTextContent(/\bhouse\b|bhāva|chapter/);
    }
    // questions that rest on houses or chapter dates are not offered
    fireEvent.click(screen.getByRole("tab", { name: "Timing" }));
    expect(screen.queryByRole("radio", { name: "What is this period of my life about?" })).toBeNull();
    expect(screen.getByRole("radio", { name: "Am I in Saturn's seven and a half years?" })).toBeInTheDocument();
    // and a link straight to one says why it cannot be answered
    await router.navigate("/ask?q=chapter-now");
    expect(await screen.findByRole("heading", { level: 2, name: /This question needs a birth time/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Why" })).toBeNull();
  }, 30000);

  it("AskTeaser is a row that opens the screen for the active person, or nothing when nobody is saved", async () => {
    const empty = renderAt("/teaser");
    await waitFor(() => expect(empty.container).toBeEmptyDOMElement());
    empty.unmount();
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt("/teaser");
    const link = await screen.findByRole("link", { name: /Ask the chart/ });
    expect(link).toHaveAttribute("href", `/ask/${ID}`);
    expect(link).toHaveClass("v-row");
  });
});
