import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../data/db";
import { saveSettings, upsertProfile } from "../../data/repo";
import { REFERENCE_PROFILE } from "../../engine/patri";
import { DEFAULT_PRESET, type Profile } from "../../engine/types";
import { resetCompute } from "../../platform/compute";
import { BANNED_WORDS } from "../../test/banned-words";
import VarshaScreen from "./VarshaScreen";
import { VARSHA_FIND, VARSHA_TEASER_SUB, VarshaTeaser, varshaTeaserSub } from "./VarshaTeaser";

const ID = REFERENCE_PROFILE.id;
const UNTIMED: Profile = { ...REFERENCE_PROFILE, id: "no-time", name: "Asha", timeUnknown: true };
const WHEN = "\\d{1,2} [A-Z][a-z]+ \\d{4}";

function renderAt(path = "/varsha") {
  const router = createMemoryRouter(
    [
      { path: "/varsha", element: <VarshaScreen /> },
      { path: "/varsha/:id", element: <VarshaScreen /> },
      { path: "/home", element: <VarshaTeaser /> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return render(<RouterProvider router={router} />);
}

const headline = (re: RegExp) => screen.findByRole("heading", { level: 2, name: re }, { timeout: 8000 });
const cardOf = (name: RegExp) => screen.getByRole("heading", { level: 2, name }).closest("section") as HTMLElement;

beforeEach(async () => {
  resetCompute();
  await db.delete();
  await db.open();
});

describe("Yearly chart", () => {
  it("with nobody saved: says what it is and offers one thing to do", async () => {
    renderAt();
    expect(await screen.findByRole("heading", { level: 1, name: "Yearly chart" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your birth details" })).toHaveAttribute("href", "/leaf/new");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("with a person: when the year turned, the Sun's circle, the chart, the Munthā and the rising sign", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt();
    expect(await headline(/^Your year turned on 1[45] March \d{4} at \d{1,2}:\d\d [ap]m$/)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`runs until it turns again on ${WHEN}, (today|tomorrow|in \\d+ days)\\.$`))).toBeInTheDocument();

    const pic = screen.getByRole("img", { name: /^The Sun's yearly circle through the twelve signs\. The birth point is at 29° Aquarius/ });
    expect(pic.querySelectorAll(".vp-pic__sign")).toHaveLength(12);
    expect(pic.querySelector(".vp-pic__sun")).not.toBeNull();
    expect(pic.querySelector(".vp-pic__gone")).not.toBeNull();
    expect(within(pic).getByText(/^Day \d+$/)).toBeInTheDocument();

    expect(screen.getByRole("img", { name: /^Rahul's chart of the year from age \d+$/ })).toBeInTheDocument();
    const muntha = cardOf(/^The Munthā/);
    expect(muntha).toHaveAttribute("data-g", expect.stringMatching(/^(best|good|care)$/));
    expect(muntha).toHaveTextContent(/\d+(st|nd|rd|th) house of the year/);
    expect(muntha).toHaveTextContent("Tājika convention: 9, 10 and 11 best; 1, 2, 3 and 5 good; 4, 6, 7, 8 and 12 ask for care.");
    expect(muntha.querySelectorAll(".vp-strip span")).toHaveLength(12);
    expect(muntha.querySelectorAll(".vp-strip [data-on]")).toHaveLength(1);
    expect(muntha.querySelector('[lang="sa-Latn"]')).toHaveTextContent(/^Munthā /);
    const rising = cardOf(/^The year's rising sign$/);
    expect(within(rising).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText(/as tradition does\. Many practitioners today cast it for where the person lives\.$/)).toBeInTheDocument();
    // no place set as "where you are now": nothing to switch to
    expect(screen.queryByRole("group", { name: "Place the chart is cast for" })).toBeNull();

    // the lord of the year is never named
    expect(screen.getByText("Five candidates; Vyomaphala does not choose between them")).toBeInTheDocument();
    expect(screen.getByText(/so it names no lord\s+of the year/)).toBeInTheDocument();
    expect(screen.getByText("The tri-rāśi lord: not worked out here")).toBeInTheDocument();
    expect(screen.getByText(/^At birth the Sun stood at 29° Aquarius among the stars\./)).toHaveTextContent(
      "less than a thousandth of a second of arc from the birth point",
    );
    expect(screen.getByRole("link", { name: /^Your year ahead/ })).toHaveAttribute("href", `/year/${ID}`);

    const text = (document.body.textContent ?? "").toLowerCase();
    for (const w of BANNED_WORDS) expect(text).not.toContain(w);
    expect(text).not.toMatch(/you will|gemstone|mantra/);
  });

  it("steps to next year and last year", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt(`/varsha/${ID}`);
    await headline(/^Your year turned on /);
    const steps = screen.getByRole("group", { name: "Birthday year" });
    expect(within(steps).getByRole("button", { name: "This year" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(within(steps).getByRole("button", { name: "Next year" }));
    expect(await headline(new RegExp(`^Your next year turns on ${WHEN} at `))).toBeInTheDocument();
    expect(screen.getByText(/^(Today|Tomorrow|In \d+ days), the Sun comes back to where it stood when Rahul was born/)).toBeInTheDocument();
    const pic = screen.getByRole("img", { name: /^The Sun's yearly circle/ });
    expect(pic.querySelector(".vp-pic__ahead")).not.toBeNull();
    expect(within(pic).getByText(/^\d+ days?$/)).toBeInTheDocument();

    await userEvent.click(within(steps).getByRole("button", { name: "Last year" }));
    expect(await headline(new RegExp(`^Last year turned on ${WHEN} at `))).toBeInTheDocument();
  });

  it("offers the place you are now only when one is set, and recasts for it", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({
      activeProfileId: ID,
      preset: DEFAULT_PRESET,
      currentPlace: { name: "London, UK", lat: 51.5074, lon: -0.1278, zone: "Europe/London" },
    });
    renderAt();
    await headline(/^Your year turned on /);
    const group = screen.getByRole("group", { name: "Place the chart is cast for" });
    expect(within(group).getByRole("button", { name: "Birthplace" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(within(group).getByRole("button", { name: "Where you are now" }));
    expect(await screen.findByText(/^Cast for London, UK, where you are now/, {}, { timeout: 8000 })).toBeInTheDocument();
  });

  it("without a birth time: the day only, no rising sign, no Munthā", async () => {
    await upsertProfile(UNTIMED);
    await saveSettings({ activeProfileId: UNTIMED.id, preset: DEFAULT_PRESET });
    renderAt();
    expect(await headline(new RegExp(`^Your year turned around ${WHEN}$`))).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "What can be said without a birth time" })).toBeInTheDocument();
    expect(screen.getByText(/Without a birth time neither can be found/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "The chart of the year" })).toBeNull();
    expect(screen.queryByRole("heading", { name: /^The Munthā/ })).toBeNull();
    expect(screen.queryByText("The lord of the year")).toBeNull();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "House" })).toBeNull();
  });
});

describe("VarshaTeaser", () => {
  it("renders nothing with nobody saved, and the day the year turns with a person", async () => {
    const { container, unmount } = renderAt("/home");
    await new Promise((r) => setTimeout(r, 50));
    expect(container.querySelector("a")).toBeNull();
    unmount();

    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt("/home");
    const link = await screen.findByRole("link", { name: /^Yearly chart/ });
    expect(link).toHaveAttribute("href", `/varsha/${ID}`);
    expect(await within(link).findByText(/^Your year turns on 1[45] March$/, {}, { timeout: 8000 })).toBeInTheDocument();
  });

  it("has a calm line before the answer, and the words Find needs", () => {
    expect(varshaTeaserSub(undefined, "Asia/Kolkata")).toBe(VARSHA_TEASER_SUB);
    expect(varshaTeaserSub(null, "Asia/Kolkata")).toBe(VARSHA_TEASER_SUB);
    expect(VARSHA_FIND.route).toBe("/varsha");
    for (const w of ["varshaphal", "varshphal", "solar return", "annual chart", "birthday chart", "muntha", "tajika"]) {
      expect(VARSHA_FIND.synonyms).toContain(w);
    }
  });
});
