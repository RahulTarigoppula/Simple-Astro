import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../data/db";
import { GLOSSARY, glossary } from "../../data/glossary";
import { saveSettings, upsertProfile } from "../../data/repo";
import { REFERENCE_PROFILE } from "../../engine/patri";
import { toolGroups } from "../tools/ToolsScreen";
import GuideScreen from "./GuideScreen";

function renderGuide() {
  const router = createMemoryRouter(
    [
      { path: "/guide", element: <GuideScreen /> },
      { path: "*", element: <p>elsewhere</p> },
    ],
    { initialEntries: ["/guide"] },
  );
  return render(<RouterProvider router={router} />);
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe("the guide", () => {
  it("opens on three first steps, then the same groups as the More screen, folded", async () => {
    await upsertProfile(REFERENCE_PROFILE);
    await saveSettings({ activeProfileId: REFERENCE_PROFILE.id });
    renderGuide();
    const first = screen.getByRole("list", { name: /Start here/ });
    expect(within(first).getAllByRole("listitem")).toHaveLength(3);
    expect(within(first).getAllByRole("link")[0]).toHaveTextContent("Add a person");
    // once the person has loaded, step two opens their chart and every group of the More screen is here
    await waitFor(() =>
      expect(within(first).getByRole("link", { name: /Read the birth chart/ })).toHaveAttribute("href", `/patri/${REFERENCE_PROFILE.id}`),
    );
    const groups = toolGroups(REFERENCE_PROFILE.id, null);
    expect(groups.length).toBeGreaterThanOrEqual(6);
    for (const g of groups) {
      const fold = (await screen.findByText(g.title)).closest("details") as HTMLDetailsElement;
      expect(fold.open, g.title).toBe(false);
      expect(within(fold).getAllByRole("link", { hidden: true })).toHaveLength(g.tools.length);
    }
    // nothing but the three steps is a numbered wall any more
    expect(document.querySelectorAll(".guide-steps > li")).toHaveLength(3);
  });

  it("with nobody saved it still shows the steps and only the groups that work without a person", async () => {
    renderGuide();
    expect(screen.getByRole("link", { name: /Read the birth chart/ })).toHaveAttribute("href", "/circle");
    expect(screen.queryByText("Ask and understand")).toBeNull();
    expect(screen.getByText("Choose a day")).toBeInTheDocument();
    expect(screen.getByText("This phone")).toBeInTheDocument();
  });

  it("explains the words 5.0 brought in, in plain English and without remedies", () => {
    const ids = [
      "muntha",
      "varshaphala",
      "manglik",
      "kala-sarpa",
      "sade-sati",
      "muhurta",
      "combustion",
      "tara-bala",
      "chandra-bala",
      "dasha",
      "porutham",
      "rectification",
    ];
    for (const id of ids) expect(glossary(id), id).toBeDefined();
    for (const g of GLOSSARY) {
      expect(`${g.short} ${g.long} ${g.how ?? ""}`, g.id).not.toMatch(
        /\b(remedy|remedies|gemstone|wear a|chant|puja|pūjā|donate|you will)\b/i,
      );
    }
    renderGuide();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "muntha" } });
    expect(screen.getByText("the year's moving point")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "manglik" } });
    expect(screen.getByText("Mars in certain houses")).toBeInTheDocument();
  });
});
