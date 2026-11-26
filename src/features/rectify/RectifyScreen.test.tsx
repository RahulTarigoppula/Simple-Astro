import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../data/db";
import { saveLifeEvent, saveSettings, upsertProfile } from "../../data/repo";
import { REFERENCE_PROFILE } from "../../engine/patri";
import type { Band, Clock, RectifyScan } from "../../engine/rectify";
import { resolveBirthMoment } from "../../engine/time";
import { DEFAULT_PRESET, PRESET_HASH, type Profile } from "../../engine/types";
import { resetCompute } from "../../platform/compute";
import { prevKey } from "./apply";
import RectifyScreen, { RectifyTeaser } from "./RectifyScreen";
import { recallHold } from "./RectifyTeaser";
import {
  bandWhen,
  chanceText,
  clockText,
  durationText,
  fitText,
  headline,
  pairText,
  shiftText,
  slideText,
  teaserLine,
  testedBands,
  testedLine,
} from "./words";

// 26 November 2026. The reference person: 14 March 1994, 7:25 am, Bengaluru; Pisces rises from 6:34 to 8:14 am.
const NOW = Date.UTC(2026, 10, 26, 6, 0);
const ID = REFERENCE_PROFILE.id;

function renderAt(path = "/rectify") {
  const router = createMemoryRouter(
    [
      { path: "/rectify", element: <RectifyScreen /> },
      { path: "/rectify/:id", element: <RectifyScreen /> },
      { path: "/teaser", element: <RectifyTeaser /> },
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
const band = (name: RegExp | string) => screen.findByRole("heading", { level: 1, name }, { timeout: 20_000 });
const HEAD = "Pisces rising, from 6:34 to 8:14 am";

describe("Check the birth time", { timeout: 90_000 }, () => {
  beforeEach(async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOW);
    localStorage.clear();
    resetCompute();
    // jsdom's <dialog> cannot be closed; the sheet only needs the attribute
    HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    };
    await db.delete();
    await db.open();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("with nobody saved: says what it is and offers one thing to do", async () => {
    renderAt();
    expect(await screen.findByRole("heading", { level: 2, name: "How much does the exact time matter?" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your birth details" })).toHaveAttribute("href", "/leaf/new");
  });

  it("answers in plain words how far the rising sign holds, on a strip of the real hours", async () => {
    await seed();
    renderAt();
    // a skeleton first, never a blank screen
    expect(await screen.findByRole("status")).toHaveTextContent("Working through the nearby times");
    await band(HEAD);
    expect(
      screen.getByText(/^The rising sign is Pisces for any birth time between 6:34 and 8:14 am\. The recorded 7:25 am is 48 minutes/),
    ).toHaveTextContent("from the nearest edge, so the chart holds unless the time is off by more than that.");
    const slider = screen.getByRole("slider", { name: /^Birth times from 5:25 am to 9:25 am/ });
    expect(slider).toHaveAttribute("aria-valuemax", "61");
    expect(slider).toHaveAttribute("aria-valuenow", "31");
    expect(slider).toHaveAttribute("aria-valuetext", "7:25 am, the recorded time. Pisces rising. Moon in Revatī.");
    // the three rising signs of those four hours, each as long as its minutes
    const spans = [...slider.querySelectorAll<HTMLElement>(".rct-strip__spans i")];
    expect(spans.map((s) => s.querySelector(".rct-strip__long")?.textContent)).toEqual(["Aquarius", "Pisces", "Aries"]);
    expect(Number.parseFloat(spans[1]?.style.left ?? "")).toBeCloseTo((69 / 240) * 100, 3);
    expect(Number.parseFloat(spans[1]?.style.width ?? "")).toBeCloseTo((100 / 240) * 100, 3);
    expect(slider.querySelector<HTMLElement>(".rct-strip__rec")?.style.left).toBe("50%");

    const sel = screen.getByRole("region", { name: /^At 7:25 am/ });
    expect(sel).toHaveTextContent("Recorded time");
    expect(within(sel).getByLabelText("The three key signs at this time")).toHaveTextContent(
      "Moon signMīnaPiscesBirth starRevatīQuarter (pada) 1Rising signMīnaPisces",
    );
    expect(sel).toHaveTextContent("This is the time saved now.");
    expect(within(sel).queryByRole("button", { name: "Use this time" })).toBeNull();

    const chg = screen.getByRole("region", { name: "What changes with the time" });
    expect(chg).toHaveTextContent("Aquarius until 6:34 am; Pisces from 6:34 to 8:14 am; Aries from 8:14 am.");
    expect(chg).toHaveTextContent("Revatī for all 4 hours looked at");
    expect(chg).toHaveTextContent("Each 10 minutes later in the birth time moves every chapter date about 39 days earlier");
    expect(chg).toHaveTextContent("It changes about every 11 minutes");
    expect(document.body.textContent).not.toMatch(/you will|gemstone|remedy|mantra|true birth time is/i);
  });

  it("invites events when fewer than three are saved, linking to the life timeline", async () => {
    await seed();
    await saveLifeEvent({ profileId: ID, kind: "work", when: "2016-07" });
    await saveLifeEvent({ profileId: ID, kind: "other", when: "2009" });
    renderAt(`/rectify/${ID}`);
    await band(HEAD);
    const test = screen.getByRole("region", { name: "Test it against your life" });
    await within(test).findByText(/With three or more turning points saved.*You have 1 so far\./);
    expect(within(test).getByRole("link", { name: "Add events on the life timeline" })).toHaveAttribute("href", `/timeline/${ID}`);
    expect(test.querySelector(".rct-rows")).toBeNull();
    expect(document.querySelector(".rct-strip__bars")).toBeNull();
  });

  it("holds each stretch against three or more events, beside chance, and says plainly how it came out", async () => {
    await seed();
    for (const [kind, when] of [
      ["study", "2011-06"],
      ["work", "2016-07"],
      ["move", "2018"],
      ["marriage", "2021-11"],
      ["home", "2024-02-10"],
      ["travel", "2023-05"],
    ] as const)
      await saveLifeEvent({ profileId: ID, kind, when });
    renderAt();
    await band(HEAD);
    const test = screen.getByRole("region", { name: "Test it against your life" });
    const rows = await waitFor(
      () => {
        const r = within(test).getAllByRole("listitem");
        expect(r).toHaveLength(3);
        return r;
      },
      { timeout: 30_000 },
    );
    expect(rows[0]).toHaveTextContent(/^Aquarius risinguntil 6:34 am\d of 6 events fitby chance: about \d/);
    expect(rows[1]).toHaveTextContent(/^Pisces risingfrom 6:34 to 8:14 am.*of 6 events fitby chance: about \d.*Recorded time$/);
    expect(rows[2]).toHaveTextContent(/^Aries risingfrom 8:14 am/);
    expect(test.querySelector(".rct-test__say")?.textContent).toMatch(
      /Every stretch fits your events equally|as well as any here|worth a second look at the birth record, and no more than that/,
    );
    expect(within(test).getByRole("link", { name: "Add or change events on the life timeline" })).toHaveAttribute(
      "href",
      `/timeline/${ID}`,
    );
    // the strip gains a bar for each candidate time, and the selected time its own count
    expect(document.querySelectorAll(".rct-strip__bars i")).toHaveLength(61);
    expect(screen.getByRole("region", { name: /^At 7:25 am/ })).toHaveTextContent(
      /\d of 6 of your events fit at this time; chance alone would give about \d\./,
    );
    // the honest fold
    const fold = screen.getByText("How far to trust this").closest("details") as HTMLElement;
    expect(fold).toHaveTextContent("That rule is broad.");
    expect(fold).toHaveTextContent("Several stretches often tie");
    expect(fold).toHaveTextContent("Vyomaphala does not claim to find a true birth time.");
  });

  it("is one slider; a time is used only after a read-back of both, and the old one can be gone back to", async () => {
    await seed();
    renderAt();
    await band(HEAD);
    const slider = screen.getByRole("slider");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider).toHaveAttribute("aria-valuetext", "7:29 am, 4 minutes later than recorded. Pisces rising. Moon in Revatī.");
    expect(screen.getByRole("region", { name: /^At 7:29 am/ })).toHaveTextContent(
      "The Moon sign, birth star and rising sign are the same as at the recorded time. Every chapter date would fall about 15 days earlier.",
    );
    fireEvent.keyDown(slider, { key: "End" });
    expect(slider).toHaveAttribute("aria-valuenow", "61");
    fireEvent.click(screen.getByRole("button", { name: "Back to the recorded time" }));
    expect(slider).toHaveAttribute("aria-valuenow", "31");
    // a tap seven-eighths of the way along a 480 px strip is 8:55 am: Aries rising
    slider.getBoundingClientRect = () => ({
      left: 0,
      width: 480,
      top: 0,
      height: 100,
      right: 480,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => "",
    });
    fireEvent.pointerDown(slider, { clientX: 420, pointerId: 1 });
    const sel = screen.getByRole("region", { name: /^At 8:57 am/ });
    expect(sel).toHaveTextContent("1 hour 32 minutes later");
    expect(sel).toHaveTextContent("At this time the rising sign would be Aries instead of Pisces.");
    // the band still answers for the recorded time
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(HEAD);

    fireEvent.click(within(sel).getByRole("button", { name: "Use this time" }));
    const ask = await screen.findByRole("dialog", { name: "Change the birth time?" });
    const read = within(ask).getAllByTestId("birth-readback");
    expect(read[0]).toHaveTextContent("Saved now: 14 March 1994, 7:25 in the morning (07:25)");
    expect(read[1]).toHaveTextContent("Change to: 14 March 1994, 8:57 in the morning (08:57)");
    // nothing has changed yet, and it can be declined
    expect((await db.profiles.get(ID))?.birth.localMi).toBe(25);
    fireEvent.click(within(ask).getByRole("button", { name: "Keep it as it is" }));
    expect((await db.profiles.get(ID))?.birth.localH).toBe(7);
    expect(localStorage.getItem(prevKey(ID))).toBeNull();

    fireEvent.click(within(sel).getByRole("button", { name: "Use this time" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Yes, use 8:57 am" }));
    await band("Aries rising, from 8:14 to 10:02 am");
    const saved = (await db.profiles.get(ID)) as Profile;
    // exactly what the edit flow would have saved for that clock time
    const want = resolveBirthMoment({ localY: 1994, localMo: 3, localD: 14, localH: 8, localMi: 57, place: REFERENCE_PROFILE.birth.place });
    expect(saved.birth).toEqual(want);
    expect(saved.name).toBe("Rahul");
    expect(saved.timeUnknown).toBeUndefined();
    expect(JSON.parse(localStorage.getItem(prevKey(ID)) ?? "null")).toEqual({ y: 1994, mo: 3, d: 14, h: 7, mi: 25, unknown: false });
    expect(await db.patris.where("profileId").equals(ID).count()).toBe(0);

    // the way back
    fireEvent.click(await screen.findByRole("button", { name: "Go back to 7:25 am" }));
    await band(HEAD);
    expect((await db.profiles.get(ID))?.birth.utcMs).toBe(REFERENCE_PROFILE.birth.utcMs);
    expect(localStorage.getItem(prevKey(ID))).toBeNull();
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Go back to/ })).toBeNull());
  });

  it("with no birth time: lays out the whole day and promises nothing", async () => {
    const noon = resolveBirthMoment({ localY: 1994, localMo: 3, localD: 14, localH: 12, localMi: 0, place: REFERENCE_PROFILE.birth.place });
    await seed({ timeUnknown: true, birth: noon });
    renderAt();
    await band("The rising sign changed 12 times that day");
    expect(screen.getByRole("note")).toHaveTextContent("No birth time is saved for Rahul");
    expect(screen.getByRole("note")).toHaveTextContent("Nothing here can find the time");
    const slider = screen.getByRole("slider", { name: /^Birth times from 12:00 am to 11:50 pm/ });
    expect(slider).toHaveAttribute("aria-valuemax", "144");
    expect(slider).toHaveAttribute("aria-valuetext", "12:00 pm. Taurus rising. Moon in Revatī.");
    expect(slider.querySelectorAll(".rct-strip__spans i")).toHaveLength(13);
    expect(slider.querySelector(".rct-strip__rec")).toHaveTextContent("Noon, used now");
    const chg = screen.getByRole("region", { name: "What changes with the time" });
    expect(chg).toHaveTextContent("13 stretches that day, each lasting between");
    expect(chg).toHaveTextContent("Uttara Bhādrapadā until 2:23 am, then Revatī.");
    expect(within(chg).getByText("All 13 stretches, with their times").closest("details")?.querySelectorAll("li")).toHaveLength(13);

    fireEvent.keyDown(slider, { key: "Home" });
    const sel = screen.getByRole("region", { name: /^At 12:00 am/ });
    expect(sel).toHaveTextContent(
      "For a birth at 12:00 am the rising sign would be Scorpio. Nothing is saved unless you choose to use this time.",
    );
    fireEvent.click(within(sel).getByRole("button", { name: "Use this time" }));
    const ask = await screen.findByRole("dialog");
    expect(within(ask).getAllByTestId("birth-readback")[0]).toHaveTextContent(
      "Saved now: 14 March 1994, time of birth not known, noon is used",
    );
    fireEvent.click(within(ask).getByRole("button", { name: "Yes, use 12:00 am" }));
    await band(/^Scorpio rising, from /);
    expect((await db.profiles.get(ID))?.timeUnknown).toBeUndefined();
    fireEvent.click(await screen.findByRole("button", { name: "Go back to time not known" }));
    await band("The rising sign changed 12 times that day");
    const back = (await db.profiles.get(ID)) as Profile;
    expect(back.timeUnknown).toBe(true);
    expect(back.birth.utcMs).toBe(noon.utcMs);
  });

  it("gives other screens a row that invites, and says how far the sign holds once that is known", async () => {
    await seed();
    const first = renderAt("/teaser");
    const link = await screen.findByRole("link", { name: /Check the birth time/ });
    expect(link).toHaveAttribute("href", `/rectify/${ID}`);
    expect(link).toHaveTextContent("Not sure of the exact time? See how much the chart depends on it");
    first.unmount();
    // the row never works anything out; opening the screen does
    expect(localStorage.length).toBe(0);
    const scr = renderAt();
    await band(HEAD);
    const saved = (await db.profiles.get(ID)) as Profile;
    await waitFor(() => expect(recallHold(saved, PRESET_HASH(DEFAULT_PRESET))).toBe(48));
    scr.unmount();
    renderAt("/teaser");
    expect(await screen.findByRole("link", { name: /Check the birth time/ })).toHaveTextContent("Rising sign holds for ±48 minutes");
    // a change to the birth details makes the kept number stale
    expect(recallHold({ ...saved, updatedAt: saved.updatedAt + 1 }, PRESET_HASH(DEFAULT_PRESET))).toBeNull();
  });
});

describe("the words of Check the birth time", () => {
  const at = (h: number, mi: number, day = 0): Clock => ({ y: 1994, mo: 3, d: 14 + day, h, mi, day });
  const lagna = (value: number, startMin: number, endMin: number, fit: [number, number] | null, open: "start" | "end" | "" = ""): Band => ({
    kind: "lagna",
    value,
    startMin,
    endMin,
    start: at(7, 25),
    end: at(8, 23),
    openStart: open === "start",
    openEnd: open === "end",
    fitMin: fit ? fit[0] : null,
    fitMax: fit ? fit[1] : null,
    chanceMin: fit ? 3.6 : null,
    chanceMax: fit ? 4.4 : null,
  });
  const scanOf = (over: Partial<RectifyScan>): RectifyScan => ({
    timeUnknown: false,
    window: { fromMin: -120, toMin: 120, stepMin: 4 },
    recorded: at(7, 25),
    samples: [],
    lagnaBands: [],
    starBands: [],
    padaBands: [],
    hold: null,
    slideMsPer10Min: 0,
    judged: 0,
    ...over,
  });
  const holdOf = (before: number, after: number) => ({
    sign: 11 as const,
    startMin: -before,
    endMin: after + 1,
    start: at(6, 41),
    end: at(8, 23),
    before,
    after,
    openStart: false,
    openEnd: false,
  });

  it("says clock times and lengths as people do", () => {
    expect(clockText(at(7, 5))).toBe("7:05 am");
    expect(clockText(at(0, 10, 1))).toBe("12:10 am the next day");
    expect(clockText(at(23, 40, -1))).toBe("11:40 pm the day before");
    expect(pairText(at(6, 41), at(8, 23), "and")).toBe("6:41 and 8:23 am");
    expect(pairText(at(11, 40), at(13, 22), "to")).toBe("11:40 am to 1:22 pm");
    expect(durationText(1)).toBe("1 minute");
    expect(durationText(60)).toBe("1 hour");
    expect(durationText(131)).toBe("2 hours 11 minutes");
    expect(shiftText(0)).toBe("");
    expect(shiftText(-64)).toBe("1 hour 4 minutes earlier");
    expect(slideText(-39 * 86_400_000)).toBe("about 39 days");
    expect(slideText(200 * 86_400_000)).toBe("about 7 months");
    expect(slideText(913 * 86_400_000)).toBe("about 2.5 years");
    expect(bandWhen(lagna(11, 0, 9, null, "start"))).toBe("until 8:23 am");
    expect(bandWhen(lagna(11, 0, 9, null, "end"))).toBe("from 7:25 am");
    expect(bandWhen(lagna(11, 0, 9, null))).toBe("from 7:25 to 8:23 am");
  });

  it("makes the headline from the margin: a calm one, and a close one that names the neighbouring sign", () => {
    const calm = headline(scanOf({ hold: holdOf(44, 58) }), REFERENCE_PROFILE);
    expect(calm.title).toBe("Pisces rising, from 6:41 to 8:23 am");
    expect(calm.line).toBe(
      "The rising sign is Pisces for any birth time between 6:41 and 8:23 am. The recorded 7:25 am is 44 minutes from the nearest edge, so the chart holds unless the time is off by more than that.",
    );
    expect(headline(scanOf({ hold: holdOf(70, 6) }), REFERENCE_PROFILE).line).toMatch(
      /is only 6 minutes from the edge: a small error would change the rising sign to Aries\.$/,
    );
    expect(headline(scanOf({ hold: holdOf(3, 90) }), REFERENCE_PROFILE).line).toMatch(/only 3 minutes from the edge.*to Aquarius\.$/);
    expect(headline(scanOf({ hold: { ...holdOf(720, 720), openStart: true, openEnd: true } }), REFERENCE_PROFILE).title).toBe(
      "Pisces rising for hours either side",
    );
    expect(teaserLine(44, false)).toBe("Rising sign holds for ±44 minutes");
    expect(teaserLine(6, false)).toBe("Rising sign is only 6 minutes from changing");
    expect(teaserLine(null, false)).toMatch(/^Not sure of the exact time\?/);
    expect(teaserLine(null, true)).toMatch(/^No time saved/);
  });

  it("words the test neutrally: a best stretch, a tie, and no verdict", () => {
    expect(fitText(lagna(11, 0, 9, [5, 5]), 7)).toBe("5 of 7 events fit");
    expect(fitText(lagna(11, 0, 9, [2, 3]), 6)).toBe("2 to 3 of 6 events fit");
    expect(fitText(lagna(11, 0, 9, [1, 1]), 1)).toBe("1 of 1 event fits");
    expect(fitText(lagna(11, 0, 9, null), 6)).toBe("too short a stretch to test");
    expect(chanceText(lagna(11, 0, 9, [5, 5]))).toBe("by chance: about 4");
    expect(chanceText(lagna(11, 0, 9, null))).toBe("");

    const mine = lagna(11, -40, 50, [5, 5]);
    const other = lagna(0, 50, 120, [3, 4], "end");
    const best = scanOf({ lagnaBands: [lagna(10, -120, -40, [4, 4], "start"), mine, other], judged: 7 });
    const t = testedBands(best);
    expect(t).toMatchObject({ best: 5, allTie: false, recordedIsBest: true });
    expect(t?.bestBands).toEqual([mine]);
    expect(testedLine(best, t as NonNullable<typeof t>)).toBe(
      "The recorded time lies in a stretch that fits your events as well as any here.",
    );

    const elsewhere = scanOf({ lagnaBands: [lagna(10, -120, -40, [6, 6], "start"), mine, other], judged: 7 });
    const e = testedBands(elsewhere) as NonNullable<ReturnType<typeof testedBands>>;
    expect(e.recordedIsBest).toBe(false);
    expect(testedLine(elsewhere, e)).toMatch(/^Another stretch fits more of your events.*and no more than that\.$/);

    const tie = scanOf({ lagnaBands: [lagna(10, -120, -40, [5, 5], "start"), mine], judged: 7 });
    const all = testedBands(tie) as NonNullable<ReturnType<typeof testedBands>>;
    expect(all.allTie).toBe(true);
    expect(testedLine(tie, all)).toBe("Every stretch fits your events equally well, so they cannot tell these times apart.");
    expect(testedBands(scanOf({ lagnaBands: [lagna(10, -120, 120, null)] }))).toBeNull();
  });
});
