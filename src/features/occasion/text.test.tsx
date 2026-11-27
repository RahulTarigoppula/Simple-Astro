import { describe, expect, it } from "vitest";
import type { OccasionDay } from "../../engine/occasion";
import { holdWords, shareText } from "./text";

const Z = "Asia/Kolkata";
const at = (iso: string) => Date.parse(`${iso}+05:30`);
const day = (hold: [string, string] | null): OccasionDay =>
  ({
    startMs: at("2027-01-19T00:00"),
    noonMs: at("2027-01-19T12:00"),
    occasion: "wedding",
    score: 0.6,
    tone: "steady",
    for: [],
    against: [],
    excluded: [],
    personAside: false,
    regional: false,
    people: [],
    window: null,
    hold: hold ? { startMs: at(hold[0]), endMs: at(hold[1]) } : null,
    sky: {
      sunriseMs: at("2027-01-19T07:14"),
      nextSunriseMs: at("2027-01-20T07:14"),
      star: { index: 3, name: "Rohiṇī", cls: "fixed" },
      tithi: { index: 12, name: "Śukla Dvādaśī", group: "bhadra", newMoon: false },
    },
  }) as unknown as OccasionDay;

describe("when a wedding date's star and lunar day hold", () => {
  it("says the stretch in plain words, and marks one that runs past midnight", () => {
    expect(holdWords(day(null), Z)).toBe("");
    expect(holdWords(day(["2027-01-19T07:14", "2027-01-20T07:14"]), Z)).toBe("all day and night");
    expect(holdWords(day(["2027-01-19T07:14", "2027-01-19T16:05"]), Z)).toMatch(/^sunrise to 4:05\spm$/i);
    expect(holdWords(day(["2027-01-19T16:05", "2027-01-20T03:10"]), Z)).toMatch(/^4:05\spm to 3:10\sam next morning$/i);
    expect(holdWords(day(["2027-01-19T16:05", "2027-01-20T07:14"]), Z)).toMatch(/^4:05\spm to the next sunrise$/i);
    expect(holdWords(day(["2027-01-20T01:20", "2027-01-20T05:00"]), Z)).toMatch(/^after midnight, 1:20\sam to 5:00\sam next morning$/i);
  });

  it("goes into the text sent to the family", () => {
    const text = shareText(day(["2027-01-19T16:05", "2027-01-20T03:10"]), Z, "Delhi");
    expect(text).toMatch(/^The star and lunar day hold: 4:05\spm to 3:10\sam next morning, Delhi time \(Rohiṇī, Śukla Dvādaśī\)$/im);
    expect(shareText(day(null), Z, "Delhi")).not.toContain("hold:");
  });
});
