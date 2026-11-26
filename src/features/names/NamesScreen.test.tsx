import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../../data/db";
import { saveSettings, upsertProfile } from "../../data/repo";
import { nameSounds } from "../../engine/namesounds";
import { computePatri, REFERENCE_PROFILE } from "../../engine/patri";
import { DEFAULT_PRESET } from "../../engine/types";
import NamesScreen from "./NamesScreen";
import { NamesTeaser, namesTeaserSub } from "./NamesTeaser";
import { readShortlist, shortlistKey } from "./shortlist";

const ID = REFERENCE_PROFILE.id;

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/names", element: <NamesScreen /> },
      { path: "/names/:id", element: <NamesScreen /> },
      { path: "/teaser", element: <NamesTeaser /> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}

const list = () => screen.findByRole("list", { name: /^Names that begin with/ }, { timeout: 8000 });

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
  localStorage.clear();
  await db.delete();
  await db.open();
});

describe("Names for a baby", () => {
  it("with a star chosen by hand: the sound in large letters, the star's four quarters and the names", async () => {
    renderAt("/names?star=9&q=1");
    expect(await screen.findByRole("heading", { level: 1, name: "Names for a baby" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 2, name: "Ma" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /real stars of Maghā.*Ma, Mi, Mu, Me.*Quarter 1, Ma, is lit/ })).toBeInTheDocument();
    const quarters = screen.getByRole("radiogroup", { name: /four sounds of Maghā/ });
    expect(within(quarters).getAllByRole("radio")).toHaveLength(4);
    expect(within(quarters).getByRole("radio", { name: /Quarter 1/ })).toBeChecked();
    expect(screen.getByRole("combobox", { name: "Birth star" })).toHaveValue("9");
    expect(screen.getByRole("link", { name: "Add a person" })).toHaveAttribute("href", "/leaf/new");

    const names = await list();
    expect(within(names).getAllByRole("button")).toHaveLength(24);
    expect(within(names).getByRole("button", { name: /^Mādhav/ })).toHaveTextContent("माधव");
    fireEvent.click(screen.getByRole("button", { name: /^Show all \d+ names$/ }));
    expect(within(names).getAllByRole("button").length).toBeGreaterThan(60);

    // another quarter of the same star
    fireEvent.click(within(quarters).getByRole("radio", { name: /Quarter 3/ }));
    expect(await screen.findByRole("heading", { level: 2, name: "Mu" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Names that begin with Mu/ })).toBeInTheDocument();
  });

  it("filters by girl or boy and searches names and meanings", async () => {
    renderAt("/names?star=9&q=1");
    const names = await list();
    fireEvent.click(screen.getByRole("radio", { name: "Girl" }));
    for (const b of within(names).getAllByRole("button")) expect(b.textContent).toMatch(/· girl/);
    fireEvent.click(screen.getByRole("radio", { name: "All" }));
    const box = screen.getByRole("searchbox", { name: /Search the names/ });
    fireEvent.change(box, { target: { value: "jasmine" } });
    expect(within(names).getByRole("button", { name: /^Mallikā/ })).toBeInTheDocument();
    expect(within(names).queryByRole("button", { name: /^Madan/ })).toBeNull();
    // a name that begins with another sound is shown apart, with its sound
    fireEvent.change(box, { target: { value: "aditya" } });
    expect(await screen.findByRole("status")).toHaveTextContent(/No name beginning with Ma matches/);
    const other = screen.getByRole("heading", { level: 3, name: /under other sounds/ }).closest("section") as HTMLElement;
    expect(within(other).getByRole("button", { name: /^Āditya/ })).toHaveTextContent("begins with A");
  });

  it("opens a name in a sheet and keeps a shortlist on this device", async () => {
    renderAt("/names?star=9&q=1");
    const names = await list();
    fireEvent.click(within(names).getByRole("button", { name: /^Mādhav/ }));
    const sheet = await screen.findByRole("dialog", { name: /Mādhav/ });
    expect(within(sheet).getByRole("heading", { name: "Mādhav" })).toBeInTheDocument();
    expect(sheet).toHaveTextContent("Mādhav or Madhav");
    expect(sheet).toHaveTextContent("a boy");
    expect(sheet).toHaveTextContent("Ma: the sound of Maghā, quarter 1");
    expect(sheet).toHaveTextContent(/Name number\d, counted from the spelling Madhav/);
    fireEvent.click(within(sheet).getByRole("button", { name: "Add to shortlist" }));
    expect(within(sheet).getByRole("button", { name: "On your shortlist" })).toHaveAttribute("aria-pressed", "true");
    expect(readShortlist(shortlistKey(null))).toEqual(["Mādhav"]);
    expect(localStorage.getItem("vyom-names-any")).toBe('["Mādhav"]');
    fireEvent.click(within(sheet).getByRole("button", { name: "Close" }));

    const short = screen.getByRole("heading", { name: "Your shortlist" }).closest("section") as HTMLElement;
    expect(within(short).getByRole("button", { name: /^Mādhav/ })).toBeInTheDocument();
    expect(within(short).getByRole("button", { name: "Share the list" })).toBeInTheDocument();
    fireEvent.click(within(short).getByRole("button", { name: "Take Mādhav off the shortlist" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Your shortlist" })).toBeNull());
    expect(localStorage.getItem("vyom-names-any")).toBeNull();
  });

  it("says so when no name begins with a sound, and offers the nearest by custom", async () => {
    renderAt("/names?star=5&q=3");
    expect(await screen.findByRole("heading", { level: 2, name: "Nga" })).toBeInTheDocument();
    expect(await screen.findByText(/No name in everyday use begins with “Nga”/, undefined, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByText(/That is custom, not a rule\.$/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Names with Na" }));
    expect(screen.getByRole("heading", { name: /^Names that begin with Na/ })).toHaveTextContent(
      "The nearest sound to Nga, taken by custom.",
    );
    expect(within(await list()).getByRole("button", { name: /^Nakul/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to Nga" }));
    expect(screen.getByRole("heading", { name: /^Names that begin with Nga/ })).toBeInTheDocument();
  });

  it("with nothing chosen it starts from where the Moon is now", async () => {
    renderAt("/names");
    expect(await screen.findByText(/^The Moon is in .+, quarter [1-4], right now$/)).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: /four sounds of/ })).toBeInTheDocument();
  });

  it("for a saved person: the star and quarter come from their chart, and the shortlist is theirs", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    const mo = computePatri(REFERENCE_PROFILE, DEFAULT_PRESET).grahas.MO;
    const own = nameSounds(mo.nakshatra, mo.pada).own;
    renderAt(`/names/${ID}`);
    expect(
      await screen.findByText(new RegExp(`^For ${REFERENCE_PROFILE.name} · Moon in .+, quarter ${mo.pada}$`), undefined, { timeout: 8000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: own })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /The Moon is marked where it stood at birth/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: new RegExp(`Quarter ${mo.pada}\\s*\\(the birth quarter\\)`) })).toBeChecked();
    expect(screen.queryByRole("combobox", { name: "Birth star" })).toBeNull();
    expect(screen.getByRole("link", { name: "Choose a star by hand" })).toHaveAttribute("href", `/names?star=${mo.nakshatra}&q=${mo.pada}`);
    expect(shortlistKey(ID)).toBe(`vyom-names-${ID}`);
  });

  it("folds away where the sounds come from, and that families choose freely", async () => {
    renderAt("/names?star=9&q=1");
    const fold = (await screen.findByText("Where the sounds come from")).closest("details") as HTMLElement;
    expect(fold).toHaveTextContent("108 quarters in all");
    expect(fold).toHaveTextContent("Many families choose freely");
    expect(fold).toHaveTextContent("Nothing here says what a child must be called.");
  });
});

describe("NamesTeaser", () => {
  it("leads to the screen where the star is chosen when there is no person", async () => {
    renderAt("/teaser");
    const link = await screen.findByRole("link", { name: /Names for a baby/ });
    expect(link).toHaveAttribute("href", "/names");
  });
  it("says the sound for a person", () => {
    const patri = computePatri(REFERENCE_PROFILE, DEFAULT_PRESET);
    const mo = patri.grahas.MO;
    expect(namesTeaserSub(REFERENCE_PROFILE, patri)).toMatch(
      new RegExp(
        `^By ${REFERENCE_PROFILE.name}'s birth star \\(.+, quarter ${mo.pada}\\) a name begins with ${nameSounds(mo.nakshatra, mo.pada).own}$`,
      ),
    );
  });
});
