import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../../data/db";
import { getSettings } from "../../data/repo";
import { syncReminders } from "../../platform/notify";
import { RemindersSection } from "./RemindersSection";

describe("Settings → Reminders, in a browser", () => {
  beforeEach(async () => {
    await db.settings.clear();
  });

  it("says reminders belong to the Android app and that nothing is sent", () => {
    render(<RemindersSection />);
    expect(screen.getByRole("heading", { name: "Reminders" })).toBeInTheDocument();
    expect(screen.getByText(/Reminders work in the Android app/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing is sent anywhere/)).toBeInTheDocument();
  });

  it("shows three switches and a time, all switched off and not usable here", async () => {
    render(<RemindersSection />);
    const switches = screen.getAllByRole("switch");
    expect(switches.map((s) => s.getAttribute("aria-label"))).toEqual(["Morning reminder", "Festivals and fasts", "Slow planets"]);
    for (const s of switches) {
      expect(s).toBeDisabled();
      expect(s).toHaveAttribute("aria-checked", "false");
      expect(within(s).getByText("Off")).toBeInTheDocument();
    }
    const time = screen.getByLabelText(/Morning time/);
    expect(time).toHaveAttribute("type", "time");
    expect(time).toHaveValue("07:00");
    expect(time).toBeDisabled();

    await userEvent.click(switches[0] as HTMLElement);
    expect((await getSettings()).notify.morning).toBe(false);
  });

  it("offers no test reminder, and syncing only reports", async () => {
    render(<RemindersSection />);
    expect(screen.queryByRole("button", { name: /test reminder/i })).toBeNull();
    await expect(syncReminders()).resolves.toEqual({ state: "web", count: 0, message: "Reminders are available in the Android app." });
  });
});
