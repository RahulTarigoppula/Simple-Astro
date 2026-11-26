import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../data/db";
import { saveSettings, upsertProfile } from "../../data/repo";
import { REFERENCE_PROFILE } from "../../engine/patri";
import { DEFAULT_PRESET, type Profile } from "../../engine/types";
import { resetCompute } from "../../platform/compute";
import { BANNED_WORDS } from "../../test/banned-words";
import { ALERTS_FIND, AlertsCard, inDays } from "./AlertsCard";
import AlertsScreen from "./AlertsScreen";

const ID = REFERENCE_PROFILE.id;
const UNTIMED: Profile = { ...REFERENCE_PROFILE, id: "no-time", name: "Asha", timeUnknown: true };
const TITLE = "What is changing in the sky for you";

function renderAt(path = "/alerts") {
  const router = createMemoryRouter(
    [
      { path: "/alerts", element: <AlertsScreen /> },
      { path: "/alerts/:id", element: <AlertsScreen /> },
      { path: "/today", element: <AlertsCard /> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: [path] },
  );
  return render(<RouterProvider router={router} />);
}

const at = (iso: string) => vi.setSystemTime(new Date(iso));
const headline = () => screen.findByRole("heading", { level: 2, name: /Saturn|Jupiter|Rahu|chapter|eclipse/ }, { timeout: 15_000 });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2026-11-26T06:00:00Z");
  resetCompute();
  await db.delete();
  await db.open();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("What is changing in the sky for you", () => {
  it("with nobody saved: says what it is and offers one thing to do", async () => {
    renderAt();
    expect(await screen.findByRole("heading", { level: 1, name: TITLE })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your birth details" })).toHaveAttribute("href", "/leaf/new");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("with a person: the biggest change, the ring, and the year by month", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    const { container } = renderAt(`/alerts/${ID}`);
    expect(await headline()).toHaveTextContent("Sade Sati's last part begins: Saturn moves into Aries");
    expect(screen.getByText(/Thursday,? 3 June 2027/)).toBeInTheDocument();
    expect(screen.getByText("The biggest change in the year ahead for Rahul.")).toBeInTheDocument();

    const pic = screen.getByRole("img", { name: /^The zodiac as a ring, with your Moon sign, Pisces, at the top\./ });
    expect(pic).toHaveAccessibleName(/Saturn is in Pisces, your 1st house from the Moon, and moves into Aries on 3 June 2027/);
    expect(pic.querySelectorAll(".al-pic__sign")).toHaveLength(12);
    expect(pic.querySelectorAll(".al-pic__sign.is-moon")).toHaveLength(1);
    expect(pic.querySelectorAll(".al-pic__planet")).toHaveLength(4);
    expect(pic.querySelectorAll(".al-pic__arc")).toHaveLength(4);
    expect(pic.querySelectorAll(".al-pic__planet.is-top")).toHaveLength(1);

    // Big changes only, to begin with; grouped by month.
    const big = screen.getByRole("button", { name: /^Big changes only \(\d+\)$/ });
    expect(big).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { level: 3, name: "June 2027" })).toBeInTheDocument();
    const cards = () => screen.getAllByRole("article");
    const few = cards().length;
    expect(few).toBeGreaterThan(2);
    expect(screen.queryByRole("heading", { level: 4, name: "Mercury turns retrograde" })).toBeNull();

    const first = cards()[0] as HTMLElement;
    expect(within(first).getByRole("heading", { level: 4 })).toHaveTextContent("Sade Sati's last part begins");
    expect(within(first).getByText("A time for patience")).toBeInTheDocument();
    expect(within(first).getByText("How long")).toBeInTheDocument();
    expect(first.querySelector('[lang="sa-Latn"]')).toHaveTextContent(/^Sāḍe-sātī/);
    expect(first.querySelector("details")).toHaveTextContent("Vyomaphala does not prescribe any");
    expect(first.querySelector("details")).toHaveTextContent("Source: Later tradition, Sāḍe-sātī");

    await userEvent.setup().click(screen.getByRole("button", { name: /^All \(\d+\)$/ }));
    expect(cards().length).toBeGreaterThan(few);
    expect(screen.getAllByRole("heading", { level: 4, name: "Mercury turns retrograde" }).length).toBeGreaterThan(0);

    // the sign Cancer, not the illness
    const text = (container.textContent ?? "").toLowerCase().replace(/cancer/g, "karka");
    for (const w of BANNED_WORDS) expect(text, w).not.toContain(w);
    expect(text).not.toMatch(/you will|danger|malefic|beware/);
  }, 30_000);

  it("without a birth time: Moon only, said so, and no chapter dates", async () => {
    await upsertProfile(UNTIMED);
    await saveSettings({ activeProfileId: UNTIMED.id, preset: DEFAULT_PRESET });
    const { container } = renderAt();
    await headline();
    expect(screen.getByText("Asha's birth time is not recorded, so everything is counted from the Moon sign only.")).toBeInTheDocument();
    expect(screen.getByText(/^Changes of life chapter are left out: /)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 4, name: /sub-chapter|life chapter/ })).toBeNull();
    for (const el of container.querySelectorAll(".al-card__you, .al-term")) expect(el.textContent).not.toMatch(/rising sign|Lagna/);
  }, 30_000);
});

describe("AlertsCard", () => {
  it("renders nothing when no big change is near", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    const { container } = renderAt("/today");
    // Long enough for the year to have been read: still nothing, since June's change is 188 days away.
    await new Promise((r) => setTimeout(r, 4000));
    expect(container.querySelector(".al-teaser")).toBeNull();
    expect(container.textContent).toBe("");
  }, 30_000);

  it("shows the next big changes within 45 days, each a link to the screen", async () => {
    at("2027-05-20T06:00:00Z");
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: ID, preset: DEFAULT_PRESET });
    renderAt("/today");
    expect(await screen.findByRole("heading", { level: 2, name: "Changing for you soon" }, { timeout: 15_000 })).toBeInTheDocument();
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Sade Sati's last part begins: Saturn moves into Aries");
    expect(rows[0]).toHaveTextContent("In 14 days · A time for patience");
    expect(rows[1]).toHaveTextContent("Jupiter moves into Leo");
    for (const a of screen.getAllByRole("link")) expect(a).toHaveAttribute("href", `/alerts/${ID}`);
  }, 30_000);

  it("renders nothing with nobody saved", async () => {
    const { container } = renderAt("/today");
    await new Promise((r) => setTimeout(r, 300));
    expect(container.textContent).toBe("");
  });
});

describe("Find and small words", () => {
  it("lists the words people type", () => {
    expect(ALERTS_FIND.route).toBe("/alerts");
    for (const w of [
      "transit",
      "gochar",
      "shani peyarchi",
      "guru peyarchi",
      "retrograde",
      "vakri",
      "eclipse",
      "grahan",
      "what is changing",
    ])
      expect(ALERTS_FIND.synonyms).toContain(w);
  });
  it("says how far off a day is", () => {
    const now = Date.UTC(2027, 0, 1);
    expect(inDays(now + 3_600_000, now)).toBe("today");
    expect(inDays(now + 86_400_000, now)).toBe("tomorrow");
    expect(inDays(now + 12 * 86_400_000, now)).toBe("in 12 days");
  });
});
