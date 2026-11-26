import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../data/db";
import { saveSettings, upsertProfile } from "../../data/repo";
import { weighOccasion } from "../../engine/occasion";
import { REFERENCE_PROFILE } from "../../engine/patri";
import { DEFAULT_PRESET, type Profile } from "../../engine/types";
import { BANNED_WORDS } from "../../test/banned-words";
import OccasionScreen from "./OccasionScreen";
import { OccasionTeaser, occasionTeaser } from "./OccasionTeaser";
import { daysInWindow, sendText, shareText, windowOf } from "./text";

vi.mock("../../data/places", async (original) => ({
  ...(await original<typeof import("../../data/places")>()),
  loadGazetteer: () => Promise.resolve({}),
  searchPlaces: () => [],
}));

const ID = REFERENCE_PROFILE.id;
const SECOND: Profile = {
  ...REFERENCE_PROFILE,
  id: "second-person",
  name: "Priya",
  birth: { ...REFERENCE_PROFILE.birth, utcMs: REFERENCE_PROFILE.birth.utcMs + 200 * 86_400_000 },
};
const DATE = /^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day \d{1,2} [A-Z][a-z]+( \d{4})?$/;

function renderAt(path = "/occasion") {
  const router = createMemoryRouter(
    [
      { path: "/occasion", element: <OccasionScreen /> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}
const answer = async () => {
  const h = await screen.findByRole("heading", { level: 2, name: DATE }, { timeout: 15000 });
  return h.closest("section") as HTMLElement;
};
const cards = () => within(screen.getByRole("list", { name: /^The best dates/ })).getAllByRole("article");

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
});

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe("A date for an occasion", () => {
  it("with nobody saved: a skeleton first, then dates for anyone and a way to add a person", async () => {
    renderAt("/occasion?m=1");
    expect(await screen.findByRole("heading", { level: 1, name: "A date for an occasion" })).toBeInTheDocument();
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
    const hero = await answer();
    expect(hero).toHaveTextContent(/(Next strong|Best open) date for a wedding/);
    expect(hero).toHaveTextContent(/(Strong|Good|Mixed|Go gently) · (Today|Tomorrow|In \d+ days) · For anyone/);
    expect(hero).toHaveTextContent(/The Moon that day: .+, in /);
    expect(hero.querySelector(".moon-disc")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Add birth details" })).toHaveAttribute("href", "/leaf/new");
    const strip = within(hero).getByRole("slider");
    expect(strip).toHaveAccessibleName(
      /^The days of the next month, each sized by how it stands for a wedding\. \d+ strong, \d+ set aside by a rule\.$/,
    );
    expect(strip.querySelectorAll("[data-i]").length).toBeGreaterThanOrEqual(28);
    expect(strip.querySelectorAll("[data-best]").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByLabelText("How the day stands for each person")).toBeNull();
    expect(screen.getByText(/A family priest's almanac may choose differently/)).toBeInTheDocument();
    expect(screen.getByText(/for reflection/)).toBeInTheDocument();
  });

  it("a wedding for two: each date carries a row per partner, reasons, the almanac link and Share", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await upsertProfile(SECOND);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt(`/occasion?for=wedding&who=${ID},${SECOND.id}&m=3`);
    const hero = await answer();
    expect(hero).toHaveTextContent(/For Rahul and Priya/);
    const who = screen.getByRole("group", { name: "Who is it for?" });
    expect(within(who).getByRole("checkbox", { name: "Rahul" })).toBeChecked();
    expect(within(who).getByRole("checkbox", { name: "Priya" })).toBeChecked();
    expect(screen.getByText(/weighed for both partners/)).toBeInTheDocument();

    const list = cards();
    expect(list.length).toBeGreaterThanOrEqual(1);
    expect(list.length).toBeLessThanOrEqual(4);
    const first = list[0] as HTMLElement;
    expect(first.querySelector(".oc-word")).toHaveTextContent(/^(Strong|Good|Mixed|Go gently)$/);
    // the first card is the date in the band
    expect(within(hero).getByRole("heading", { level: 2 }).textContent).toContain(` ${first.querySelector(".oc-date b")?.textContent} `);
    const rows = within(within(first).getByRole("list", { name: "How the day stands for each person" })).getAllByRole("listitem");
    expect(rows.map((r) => r.querySelector("b")?.textContent)).toEqual(["Rahul", "Priya"]);
    for (const r of rows) {
      expect(r).toHaveTextContent(/(Favoured|Fair|Set aside)$/);
      expect(r.querySelector('[lang="sa-Latn"]')).toHaveTextContent(/tārā · Moon \d+(st|nd|rd|th) from birth sign/);
    }
    expect(within(first).getByRole("heading", { name: "In favour" })).toBeInTheDocument();
    expect(within(first).getByRole("link", { name: "Almanac for this day" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/today\?d=\d{4}-\d\d-\d\d$/),
    );
    expect(within(first).getByRole("button", { name: "Share" })).toBeInTheDocument();
    // no offered date is one a rule excludes
    for (const c of list) expect(c).not.toHaveAttribute("data-out");
  });

  it("the choices live in the address and the screen follows it", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await upsertProfile(SECOND);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    const { router } = renderAt("/occasion?m=1");
    const hero = await answer();
    expect(hero).toHaveTextContent(/For Rahul$|For Rahul[^a]/);
    const what = screen.getByRole("radiogroup", { name: "What is the occasion?" });
    expect(within(what).getAllByRole("radio")).toHaveLength(6);
    expect(within(what).getByRole("radio", { name: "Wedding" })).toBeChecked();
    fireEvent.click(within(what).getByRole("radio", { name: "A journey" }));
    expect(router.state.location.search).toBe("?for=journey&m=1");
    await waitFor(() =>
      expect(screen.getByRole("region", { name: "A date for an occasion" })).toHaveTextContent(/for setting out on a journey/),
    );
    expect(screen.getByText(/The rules used for setting out on a journey/)).toBeInTheDocument();
    expect(screen.getByText(/Dik-śūla/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Priya" }));
    expect(router.state.location.search).toBe(`?for=journey&who=${ID}%2C${SECOND.id}&m=1`);
    await waitFor(() => expect(screen.getByRole("region", { name: "A date for an occasion" })).toHaveTextContent(/For Rahul and Priya/));

    fireEvent.click(screen.getByRole("switch", { name: "Weekends only" }));
    expect(router.state.location.search).toContain("we=1");
    expect(screen.getByRole("switch", { name: "Weekends only" })).toBeChecked();
    for (const c of screen.queryAllByRole("article")) expect(c.querySelector(".oc-date span")?.textContent).toMatch(/^(Sat|Sun)$/);

    // a link from elsewhere changes the address under the open screen
    await router.navigate("/occasion?for=naming&who=&m=1");
    await waitFor(() => expect(within(what).getByRole("radio", { name: "Naming ceremony" })).toBeChecked());
    await waitFor(() => expect(screen.getByRole("region", { name: "A date for an occasion" })).toHaveTextContent(/For anyone/));
    expect(screen.getByText(/10th, 11th or 12th day after birth/)).toBeInTheDocument();
    const far = screen.getByRole("radiogroup", { name: "How far ahead?" });
    expect(within(far).getByRole("radio", { name: "1 month" })).toBeChecked();
  });

  it("touching a day in the picture shows that day, excluded or not; the missing dates are counted", async () => {
    renderAt("/occasion?for=wedding&m=1");
    const hero = await answer();
    const strip = within(hero).getByRole("slider");
    const out = strip.querySelector<HTMLElement>('[data-t="out"]');
    expect(out).not.toBeNull();
    fireEvent.click(out as HTMLElement);
    const touched = (await screen.findByRole("heading", { name: "The day you touched" })).closest(".oc-touched") as HTMLElement;
    const card = within(touched).getByRole("article");
    expect(card).toHaveAttribute("data-out");
    expect(card.querySelector(".oc-word")).toHaveTextContent("Set aside");
    expect(card).not.toHaveTextContent(/Strong|Best time/);
    expect(strip).toHaveAttribute("aria-valuetext", expect.stringMatching(/, Set aside$/));
    expect(within(hero).getByRole("button", { name: "See this day" })).toBeInTheDocument();
    // arrow keys move the choice
    const before = strip.getAttribute("aria-valuenow");
    fireEvent.keyDown(strip, { key: "End" });
    expect(strip.getAttribute("aria-valuenow")).not.toBe(before);
    fireEvent.click(within(touched).getByRole("button", { name: "Clear" }));
    expect(screen.queryByRole("heading", { name: "The day you touched" })).toBeNull();

    const fold = screen.getByText("Why some dates are missing").closest("details") as HTMLDetailsElement;
    expect(fold).toHaveTextContent(/\d+ of (2[89]|3[01]) days are set aside by a rule/);
    expect(fold).toHaveTextContent(/The Moon's star is not one accepted for the occasion.*\d+ days/);
    expect(fold).toHaveTextContent(/never offered and never called Strong/);
  });

  it("uses careful words throughout", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    const { container } = renderAt("/occasion?for=house&m=1");
    await screen.findByRole("slider", {}, { timeout: 15000 });
    for (const d of container.querySelectorAll("details")) d.open = true;
    const text = (container.textContent ?? "").toLowerCase();
    for (const w of [...BANNED_WORDS, "you will", "guarantee"]) expect(text, w).not.toContain(w);
  });
});

describe("helpers", () => {
  it("the teaser is a row that leads to the screen", () => {
    const router = createMemoryRouter([{ path: "/", element: <OccasionTeaser /> }]);
    render(<RouterProvider router={router} />);
    expect(screen.getByRole("link", { name: /A date for an occasion/ })).toHaveAttribute("href", "/occasion");
    expect(occasionTeaser("house")).toMatchObject({ to: "/occasion?for=house", title: "A date for entering a new home" });
  });

  it("counts the window in calendar months and reads the window from the address", () => {
    const from = Date.UTC(2026, 10, 25, 18, 30); // 26 Nov 2026, 00:00 IST
    expect(daysInWindow(from, 1, "Asia/Kolkata")).toBe(30);
    expect(daysInWindow(from, 3, "Asia/Kolkata")).toBe(92);
    expect(daysInWindow(from, 12, "Asia/Kolkata")).toBe(365);
    expect(windowOf("6").m).toBe(6);
    expect(windowOf("7").m).toBe(3);
    expect(windowOf(null).m).toBe(3);
  });

  it("writes a date as plain text and shares or copies it", async () => {
    const H = 3_600_000;
    const day = weighOccasion(
      {
        startMs: 0,
        noonMs: 12 * H,
        weekday: 4,
        tithi: { index: 5, name: "Śukla Pañcamī", group: "purna", newMoon: false },
        star: { index: 16, name: "Anurādhā", cls: "soft" },
        moonSign: 7,
        badYoga: null,
        vishti: null,
        sunriseMs: 6 * H,
        sunsetMs: 18 * H,
        nextSunriseMs: 30 * H,
        rahuKaal: [13.5 * H, 15 * H],
        abhijit: [11.6 * H, 12.4 * H],
        sunSign: 9,
        masa: 10,
        adhika: false,
        elongation: 54,
        guruAsta: false,
        shukraAsta: false,
        eclipse: null,
      },
      "wedding",
      [{ id: "a", name: "Asha", nakshatra: 15, sign: 5 }],
    );
    const text = shareText(day, "UTC", "Bengaluru");
    expect(text.split("\n")[0]).toBe("A date for a wedding: Thursday 1 January 1970");
    expect(text).toMatch(/^Strong, by tradition's way of choosing a day \(Vivāha muhūrta\)\.$/m);
    expect(text).toMatch(/^Asha: favoured \(star kind, moon supportive\)$/m);
    expect(text).toMatch(/^Best time: .+, Bengaluru time$/m);
    expect(text).toMatch(/a family priest's almanac may choose differently/);
    for (const w of BANNED_WORDS) expect(text.toLowerCase(), w).not.toContain(w);

    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { configurable: true, value: share });
    expect(await sendText("t", text)).toBe("shared");
    expect(share).toHaveBeenCalledWith({ title: "t", text });
    share.mockRejectedValueOnce(Object.assign(new Error("x"), { name: "AbortError" }));
    expect(await sendText("t", text)).toBe("cancelled");
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    expect(await sendText("t", text)).toBe("copied");
    expect(writeText).toHaveBeenCalledWith(text);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
    expect(await sendText("t", text)).toBe("failed");
  });
});
