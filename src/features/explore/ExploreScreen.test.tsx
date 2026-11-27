import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, Link, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../data/db";
import ExploreScreen from "./ExploreScreen";

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: "/", element: <Link to="/explore/graha/SA">Saturn, from the chart</Link> },
      { path: "/explore", element: <ExploreScreen /> },
      { path: "/explore/:kind", element: <ExploreScreen /> },
      { path: "/explore/:kind/:key", element: <ExploreScreen /> },
    ],
    { initialEntries: [path] },
  );
  return { router, ...render(<RouterProvider router={router} />) };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe("Explore: a planet's page", () => {
  it("opens with its story showing, and Back returns to where the reader came from, however many planets were stepped through", async () => {
    const { router } = renderAt("/");
    fireEvent.click(screen.getByRole("link", { name: "Saturn, from the chart" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Saturn" })).toBeInTheDocument();
    expect((screen.getByText("The story").closest("details") as HTMLDetailsElement).open).toBe(true);
    const pager = screen.getByRole("navigation", { name: "Previous, next and the whole list" });
    // stepping replaces the page: two steps on, the chart is still one Back away
    fireEvent.click(within(pager).getByRole("link", { name: /Next/ }));
    expect(router.state.historyAction).toBe("REPLACE");
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Previous, next and the whole list" })).getByRole("link", { name: /Next/ }),
    );
    expect(router.state.location.pathname).not.toBe("/explore/graha/SA");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("link", { name: "Saturn, from the chart" })).toBeInTheDocument();
  });

  it("offers the whole list from a page reached from outside it", async () => {
    renderAt("/explore/nakshatra/26");
    expect(await screen.findByRole("heading", { level: 1, name: "Revatī" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All 27 birth stars" })).toHaveAttribute("href", "/explore/nakshatra");
  });

  it("a mark such as 'Moon is here' sits under the name in a list, not beside it", async () => {
    renderAt("/explore/nakshatra");
    const mark = await screen.findByText("Moon is here");
    expect(mark.closest(".v-row__s")).not.toBeNull();
    expect(document.querySelector(".v-row__end")).toBeNull();
  });
});
