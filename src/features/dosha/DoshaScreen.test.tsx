import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../data/db";
import { saveSettings, upsertProfile } from "../../data/repo";
import { REFERENCE_PROFILE } from "../../engine/patri";
import { DEFAULT_PRESET, type Profile } from "../../engine/types";
import { resetCompute } from "../../platform/compute";
import { BANNED_WORDS } from "../../test/banned-words";
import DoshaScreen from "./DoshaScreen";
import { DOSHA_FIND, DOSHA_TEASER_SUB, DoshaTeaser, doshaTeaserSub } from "./DoshaTeaser";

const ID = REFERENCE_PROFILE.id;
const UNTIMED: Profile = { ...REFERENCE_PROFILE, id: "no-time", name: "Asha", timeUnknown: true };
const HEADLINE = /^(None of the three applies|\d of 3 appl(y|ies)) to /;

function renderAt(path = "/dosha") {
  const router = createMemoryRouter(
    [
      { path: "/dosha", element: <DoshaScreen /> },
      { path: "/dosha/:id", element: <DoshaScreen /> },
      { path: "/home", element: <DoshaTeaser /> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return render(<RouterProvider router={router} />);
}

const headline = () => screen.findByRole("heading", { level: 2, name: HEADLINE }, { timeout: 8000 });
const card = (name: string) => screen.getByRole("heading", { level: 3, name: new RegExp(`^${name}`) }).closest("section") as HTMLElement;

beforeEach(async () => {
  resetCompute();
  await db.delete();
  await db.open();
});

describe("Dosha check", () => {
  it("with nobody saved: says what it is and offers one thing to do", async () => {
    renderAt();
    expect(await screen.findByRole("heading", { level: 1, name: "Dosha check" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your birth details" })).toHaveAttribute("href", "/leaf/new");
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByRole("heading", { name: "Why Vyomaphala offers no remedies" })).toBeInTheDocument();
  });

  it("with a person: a true headline, the birth sky, and a card for each of the four", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt();
    expect(await headline()).toHaveTextContent("2 of 3 apply to Rahul, one of them mildly.");
    expect(screen.getByText(/^One is cancelled by the chart itself\. None of these is a verdict on a person/)).toBeInTheDocument();

    const pic = screen.getByRole("img", { name: /^The sky at birth as a ring of twelve signs, the rising sign at the left/ });
    expect(pic).toHaveAccessibleName(
      /6 of the seven planets on one side of it\. Mars is in Kumbha, the 12th house from the rising sign\.$/,
    );
    expect(pic.querySelectorAll(".ds-pic__sign")).toHaveLength(12);
    expect(pic.querySelectorAll(".ds-pic__planet")).toHaveLength(7);
    expect(pic.querySelectorAll(".ds-pic__node")).toHaveLength(2);
    expect(pic.querySelectorAll(".ds-pic__sign.is-mars, .ds-pic__planet.is-mars")).toHaveLength(2);

    const manglik = card("Manglik");
    expect(manglik).toHaveAttribute("data-a", "cancelled");
    expect(within(manglik).getByText("Cancelled")).toBeInTheDocument();
    expect(within(manglik).getByText("Later convention")).toBeInTheDocument();
    expect(within(manglik).getByRole("heading", { level: 4, name: "What softens or cancels it" })).toBeInTheDocument();
    expect(manglik).toHaveTextContent("Jupiter aspects Mars.");
    expect(manglik.querySelector('[lang="sa-Latn"]')).not.toBeNull();

    const sarp = card("Kaal Sarp");
    expect(within(sarp).getByText("Partial")).toBeInTheDocument();
    expect(sarp).toHaveTextContent("This yoga is not found in the classical texts.");

    const sade = card("Sade Sati");
    expect(within(sade).getByText("Running now")).toBeInTheDocument();
    expect(within(sade).getByRole("img")).toHaveAccessibleName(
      /^Saturn's long seasons across ninety years from birth: 1993 to 2000; 2022 to 2030 \(now\); /,
    );
    expect(within(sade).getByRole("heading", { level: 4, name: "Every long season in ninety years" })).toBeInTheDocument();

    const pitra = card("Pitra dosh");
    expect(within(pitra).getByText("3 of 3 found")).toBeInTheDocument();
    expect(within(pitra).getByText("Schools differ")).toBeInTheDocument();

    for (const s of [manglik, sarp, sade, pitra]) {
      expect(within(s).getByRole("heading", { level: 4, name: "What tradition says and what it does not" })).toBeInTheDocument();
      expect(within(s).getByRole("heading", { level: 4, name: "How long it lasts" })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: /Nadi and Bhakoot dosh/ })).toHaveAttribute("href", "/milan");
    expect(screen.getByText(/for reflection/)).toBeInTheDocument();
  });

  it("with no birth time: leaves the houses out and says so", async () => {
    await upsertProfile(UNTIMED);
    await saveSettings({ activeProfileId: UNTIMED.id, preset: DEFAULT_PRESET });
    renderAt(`/dosha/${UNTIMED.id}`);
    await headline();
    expect(screen.getByText(/Asha's birth time is not recorded/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^The sky at birth as a ring of twelve signs\. / })).toHaveAccessibleName(
      /Mars is in Kumbha\.$/,
    );
    expect(card("Manglik")).toHaveTextContent("the count from the rising sign is left out");
    expect(card("Pitra dosh")).toHaveTextContent("only the Sun could be checked");
  });

  it("uses careful words throughout", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    const { container } = renderAt();
    await headline();
    // The last card says, by name, what the app does not offer; everything else is held to the list.
    container.querySelector(".ds-none")?.remove();
    const text = (container.textContent ?? "").toLowerCase();
    for (const w of [...BANNED_WORDS, "gemstone", "mantra", "curse", "danger", "will suffer"]) expect(text, w).not.toContain(w);
  });
});

describe("DoshaTeaser", () => {
  it("is a row to the person's check and never starts the slow reading itself", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt("/home");
    const row = await screen.findByRole("link", { name: /Dosha check/ });
    expect(row).toHaveAttribute("href", `/dosha/${ID}`);
    expect(row).toHaveTextContent(DOSHA_TEASER_SUB);
  });

  it("says how many apply once the check is known, and gives Find its words", () => {
    const count = (applies: number, mild: number) => ({ count: { applies, mild, cancelled: 0 } }) as Parameters<typeof doshaTeaserSub>[0];
    expect(doshaTeaserSub(undefined)).toBe(DOSHA_TEASER_SUB);
    expect(doshaTeaserSub(count(0, 0))).toBe("None of the three applies");
    expect(doshaTeaserSub(count(1, 0))).toBe("1 of 3 applies: see what that means");
    expect(doshaTeaserSub(count(3, 1))).toBe("3 of 3 apply, 1 mildly: see what that means");
    expect(DOSHA_FIND.route).toBe("/dosha");
    for (const w of ["manglik", "mangal dosh", "kaal sarp", "kal sarp", "sade sati", "shani", "pitra dosh"])
      expect(DOSHA_FIND.synonyms).toContain(w);
  });
});
