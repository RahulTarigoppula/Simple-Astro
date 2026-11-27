import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, LIFE_EVENT_KINDS } from "../../data/db";
import { listLifeEvents, saveLifeEvent, saveSettings, upsertProfile } from "../../data/repo";
import { computePatri, REFERENCE_PROFILE } from "../../engine/patri";
import { MATTERS, periodFit } from "../../engine/timeline";
import { DEFAULT_PRESET, type Profile } from "../../engine/types";
import TimelineScreen, { TimelineTeaser, timelineSummary } from "./TimelineScreen";
import { eventHead, inWords, KIND_LABEL, reasonWords, tallyWords, verdictWords, whenWords } from "./words";

// 26 November 2026: the reference person is 32, in the Venus chapter (Jan 2015 to Jan 2035).
const NOW = Date.UTC(2026, 10, 26, 6, 0);
const ID = REFERENCE_PROFILE.id;
const patri = computePatri(REFERENCE_PROFILE, DEFAULT_PRESET, 0);

function renderAt(path = "/timeline") {
  const router = createMemoryRouter(
    [
      { path: "/timeline", element: <TimelineScreen /> },
      { path: "/timeline/:id", element: <TimelineScreen /> },
      { path: "/teaser", element: <TimelineTeaser /> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}

async function seed(extra: Partial<Profile> = {}) {
  await upsertProfile({ ...REFERENCE_PROFILE, ...extra });
  await saveSettings({ activeProfileId: ID });
}
const band = () => screen.findByRole("heading", { level: 1, name: /^Age 32, in the Venus chapter$/ }, { timeout: 10_000 });
const events = () => screen.getByRole("region", { name: "Your events" });

describe("Life timeline", { timeout: 60_000 }, () => {
  beforeEach(async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOW);
    await db.delete();
    await db.open();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("with nobody saved: says what it is and offers one thing to do", async () => {
    renderAt();
    expect(await screen.findByRole("heading", { level: 2, name: "Your whole life as chapters" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your birth details" })).toHaveAttribute("href", "/leaf/new");
  });

  it("opens on the life as a ribbon, with the chapter running now read for this chart", async () => {
    await seed();
    renderAt();
    await band();
    const slider = screen.getByRole("slider", { name: /^The life as chapters, from birth to age 90/ });
    expect(slider).toHaveAttribute("aria-valuemax", "8");
    expect(slider).toHaveAttribute("aria-valuenow", "3");
    expect(slider).toHaveAttribute("aria-valuetext", "Venus chapter, 2015 to 2035, age 20 to 40, running now");
    const card = screen.getByRole("region", { name: /^The Venus chapter/ });
    expect(card).toHaveTextContent("2015 to 2035, age 20 to 40 · Śukra mahādaśā");
    expect(card).toHaveTextContent("Tradition calls it a chapter of comfort and love");
    const venus = patri.grahas.VE.house;
    expect(card).toHaveTextContent(new RegExp(`Venus rules the \\d+\\w+ house \\(.*and sits in the ${venus}\\w+ house \\(`));
    expect(card).toHaveTextContent(/Inside it now.*The Jupiter sub-chapter, until Nov 2027/);
    const subs = within(card).getByRole("list", { name: "Sub-chapters (antardaśā) of the Venus chapter" });
    expect(within(subs).getAllByRole("listitem")).toHaveLength(9);
    expect(within(subs).getByText("Now").closest("li")).toHaveTextContent(/^Jupiter/);
  });

  it("is one slider for the keyboard, and a tap lands on the chapter under it", async () => {
    await seed();
    renderAt();
    await band();
    const slider = screen.getByRole("slider");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider).toHaveAttribute("aria-valuetext", "Sun chapter, 2035 to 2041, age 40 to 46");
    expect(screen.getByRole("heading", { level: 2, name: "The Sun chapter" })).toBeInTheDocument();
    fireEvent.keyDown(slider, { key: "Home" });
    const first = screen.getByRole("region", { name: "The Mercury chapter" });
    expect(first).toHaveTextContent("It was already running at birth; it began 1991 by the count.");
    fireEvent.keyDown(slider, { key: "End" });
    expect(slider).toHaveAttribute("aria-valuenow", "8");
    // a tap three-quarters of the way along a 400 px ribbon is age 67: the Rahu chapter
    slider.getBoundingClientRect = () => ({
      left: 0,
      width: 400,
      top: 0,
      height: 100,
      right: 400,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => "",
    });
    fireEvent.pointerDown(slider, { clientX: 300, pointerId: 1 });
    expect(screen.getByRole("heading", { level: 2, name: "The Rahu chapter" })).toBeInTheDocument();
    // the band still answers for today
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Age 32, in the Venus chapter");
  });

  it("invites the first event with two examples, and saves one in three steps", async () => {
    await seed();
    renderAt();
    await band();
    const sec = events();
    await within(sec).findByText(/^Add a turning point you remember/);
    const group = within(sec).getByRole("group", { name: "Start with one, for example" });
    expect(
      within(group)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Started work", "Moved city", "Something else"]);
    fireEvent.click(within(group).getByRole("button", { name: "Started work" }));
    expect(within(sec).getByRole("button", { name: "Work" })).toHaveAttribute("aria-pressed", "true");
    // with the form open every kind is shown, so the heading no longer says "for example"
    expect(within(sec).getByRole("group", { name: "What kind of turning point?" })).toBeInTheDocument();
    const save = within(sec).getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    const year = within(sec).getByLabelText("Year") as HTMLSelectElement;
    expect(year).toHaveFocus();
    expect(year.options[1]?.value).toBe("2026");
    expect(year.options[year.options.length - 1]?.value).toBe("1994");
    fireEvent.change(year, { target: { value: "2016" } });
    fireEvent.click(save);
    const row = (await within(sec).findByText("Work, 2016")).closest("li") as HTMLElement;
    expect(row).toHaveTextContent("Venus chapter, Venus sub-chapter · age 22");
    expect(await listLifeEvents(ID)).toMatchObject([{ kind: "work", when: "2016" }]);
    const fit = periodFit(patri, "VE", "VE", "work");
    expect(row).toHaveTextContent(fit.fits ? "✓ Fits" : "Not singled out");
    expect(sec).toHaveTextContent(`${fit.fits ? 1 : 0} of 1 event falls in a period tradition links to it.`);
    expect(sec).toHaveTextContent(/A mirror, not proof: the rule is broad, and by chance alone about [01] of 1 would fall this way\./);
    // the form has closed and every kind is on offer for the next one
    expect(within(sec).queryByLabelText("Year")).toBeNull();
    expect(within(within(sec).getByRole("group", { name: "Add a turning point" })).getAllByRole("button")).toHaveLength(
      LIFE_EVENT_KINDS.length,
    );
  });

  it("places each event in its chapter and sub-chapter and says why it does or does not fit", async () => {
    await seed();
    await saveLifeEvent({ profileId: ID, kind: "marriage", when: "2019-11", title: "In Hyderabad" });
    await saveLifeEvent({ profileId: ID, kind: "other", when: "2009" });
    await saveLifeEvent({ profileId: ID, kind: "child", when: "1990" });
    renderAt(`/timeline/${ID}`);
    await band();
    const sec = events();
    const marriage = (await within(sec).findByText("Marriage, November 2019")).closest("li") as HTMLElement;
    expect(marriage).toHaveTextContent("· In Hyderabad");
    expect(marriage).toHaveTextContent("Venus chapter, Moon sub-chapter · age 25");
    expect(marriage).toHaveTextContent(
      "✓ Fits Venus is the natural significator of partnership and marriage; tradition would call this a fitting period.",
    );
    const other = within(sec).getByText("Something else, 2009").closest("li") as HTMLElement;
    expect(other).toHaveTextContent("Ketu chapter");
    expect(other).toHaveTextContent("Placed on the timeline, not judged");
    expect(within(sec).getByText("A child, 1990").closest("li")).toHaveTextContent("outside the life the chapters cover");
    // only the judged, placed event counts
    expect(sec).toHaveTextContent("1 of 1 event falls in a period tradition links to it.");
    // the rule is stated on the screen
    const how = within(sec).getByText("How this is judged").closest("details") as HTMLElement;
    expect(how).toHaveTextContent("is the natural significator of that matter");
    expect(how).toHaveTextContent("rules the house of that matter in this chart");
    expect(how).toHaveTextContent("casts its full aspect on that house");
    expect(within(how).getByRole("row", { name: /^Marriage/ })).toHaveTextContent("Marriage7thVenus");
    expect(within(how).getAllByRole("row")).toHaveLength(LIFE_EVENT_KINDS.filter((k) => MATTERS[k]).length + 1);
    // and the chapter card counts the events that fell in it
    expect(screen.getByRole("region", { name: /^The Venus chapter/ })).toHaveTextContent("1 of your events fell in this chapter.");
  });

  it("changes an event in place, and a removal can be undone", async () => {
    await seed();
    const saved = await saveLifeEvent({ profileId: ID, kind: "marriage", when: "2019-11-20", title: "In Hyderabad" });
    renderAt();
    await band();
    const sec = events();
    await within(sec).findByText("Marriage, 20 November 2019");
    fireEvent.click(within(sec).getByRole("button", { name: "Change Marriage, 20 November 2019" }));
    expect(within(sec).getByRole("group", { name: "Change this event" })).toBeInTheDocument();
    expect(within(sec).getByLabelText("Year")).toHaveValue("2019");
    expect(within(sec).getByLabelText("Month, if you remember")).toHaveValue("11");
    fireEvent.change(within(sec).getByLabelText("A few words, if you like"), { target: { value: "A small wedding" } });
    fireEvent.click(within(sec).getByRole("button", { name: "Save the change" }));
    await within(sec).findByText("· A small wedding");
    // the day it was saved with is kept while the month stays
    expect(await listLifeEvents(ID)).toMatchObject([{ id: saved.id, when: "2019-11-20", title: "A small wedding" }]);

    fireEvent.click(within(sec).getByRole("button", { name: "Remove Marriage, 20 November 2019" }));
    const note = await within(sec).findByRole("status");
    expect(note).toHaveTextContent("Removed “Marriage, 20 November 2019”.");
    // the way back stands in the list, where the event stood, not under the form
    expect(note.closest("ul")).toHaveAccessibleName("Your events, earliest first");
    await waitFor(() => expect(within(sec).queryByText("Marriage, 20 November 2019")).toBeNull());
    expect(await listLifeEvents(ID)).toEqual([]);
    fireEvent.click(within(note).getByRole("button", { name: "Undo" }));
    await within(sec).findByText("Marriage, 20 November 2019");
    expect(await listLifeEvents(ID)).toMatchObject([{ id: saved.id, when: "2019-11-20", kind: "marriage", title: "A small wedding" }]);
    expect(within(sec).queryByRole("status")).toBeNull();
  });

  it("looks ahead to the next three changes, in tradition's voice", async () => {
    await seed();
    renderAt();
    await band();
    const ahead = screen.getByRole("region", { name: "Looking ahead" });
    const rows = within(ahead).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent(
      "Saturn sub-chapter beginsNov 2027, in 11 months. Tradition associates it with hard work and patience, inside the Venus chapter.",
    );
    expect(ahead).toHaveTextContent("what a period brings rests on choices and circumstances");
    expect(document.body.textContent).not.toMatch(/you will|gemstone|remedy|mantra/i);
  });

  it("says what cannot be known without a birth time", async () => {
    await seed({ timeUnknown: true });
    await saveLifeEvent({ profileId: ID, kind: "work", when: "2016-07" });
    renderAt();
    expect(
      await screen.findByRole("heading", { level: 1, name: /^Age 32, likely in the Venus chapter$/ }, { timeout: 10_000 }),
    ).toBeInTheDocument();
    expect(document.querySelector(".tml-band__line")).toHaveTextContent(/Counted for noon.*from about 2015 to 2035/);
    expect(screen.getByRole("note")).toHaveTextContent(
      /birth time is not known.*may fall up to about \d+ years earlier or later.*natural\s+meanings only/,
    );
    expect(screen.getByRole("region", { name: /^The Venus chapter/ })).toHaveTextContent(
      "Which parts of life it touches depends on the rising sign, and that needs the birth time.",
    );
    const sec = events();
    const row = (await within(sec).findByText("Work, July 2016")).closest("li") as HTMLElement;
    expect(row).toHaveTextContent(
      "Neither planet is a natural significator of work and standing; without a birth time the houses cannot be checked.",
    );
    expect(sec).toHaveTextContent("Without a birth time only the planets' natural meanings could be used.");
    expect(within(sec).getByText("How this is judged").closest("details")).toHaveTextContent(
      "without a birth time only the first line is used",
    );
  });

  it("gives other screens a row with the chapter running now", async () => {
    await seed();
    renderAt("/teaser");
    const link = await screen.findByRole("link", { name: /Life timeline/ });
    expect(link).toHaveAttribute("href", `/timeline/${ID}`);
    await waitFor(() => expect(link).toHaveTextContent("Venus chapter until Jan 2035 · next change Nov 2027"));
    expect(timelineSummary(patri, REFERENCE_PROFILE.birth.utcMs, NOW, "Asia/Kolkata")).toBe(
      "Venus chapter until Jan 2035 · next change Nov 2027",
    );
    expect(timelineSummary(patri, REFERENCE_PROFILE.birth.utcMs, Date.UTC(1990, 0, 1), "Asia/Kolkata")).toBeNull();
  });
});

describe("the timeline's words", () => {
  it("labels every kind and says dates as people do", () => {
    for (const k of LIFE_EVENT_KINDS) expect(KIND_LABEL[k]).toBeTruthy();
    expect(whenWords("2019")).toBe("2019");
    expect(whenWords("2019-11")).toBe("November 2019");
    expect(whenWords("2019-11-04")).toBe("4 November 2019");
    expect(eventHead({ kind: "move", when: "2018" })).toBe("Moved, 2018");
    expect(tallyWords(4, 6)).toBe("4 of 6 events fall in periods tradition links to them");
    expect(inWords(NOW + 20 * 86_400_000, NOW)).toBe("in 20 days");
    expect(inWords(NOW + 800 * 86_400_000, NOW)).toBe("in 2 years");
  });

  it("states each kind of reason, and is gentle about a loss", () => {
    expect(reasonWords({ level: "chapter", lord: "SU", why: "rules", house: 10 }, "work")).toBe(
      "The Sun rules the 10th house of this chart, the house of work, standing and responsibility",
    );
    expect(reasonWords({ level: "sub", lord: "JU", why: "aspects", house: 7 }, "marriage")).toBe(
      "Jupiter, the sub-chapter's planet, casts its full aspect on the 7th house of this chart, the house of partnership and marriage",
    );
    expect(reasonWords({ level: "chapter", lord: "MO", why: "occupies", house: 4 }, "home")).toMatch(/^The Moon sits in the 4th house/);
    const loss = verdictWords(
      { judged: true, fits: true, housesUsed: true, reasons: [{ level: "chapter", lord: "SA", why: "significator" }] },
      "loss",
    );
    expect(loss).toBe("Saturn is the natural significator of endings and letting go; tradition does link such a period with endings.");
    expect(loss).not.toMatch(/fitting/);
    expect(verdictWords({ judged: true, fits: false, housesUsed: true, reasons: [] }, "child")).toBe(
      "Neither planet is linked to children by the rule; tradition does not single this period out.",
    );
  });
});
