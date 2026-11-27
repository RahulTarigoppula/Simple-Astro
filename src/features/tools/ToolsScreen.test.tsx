import { describe, expect, it } from "vitest";
import { translate } from "../../i18n";
import { toolGroups } from "./ToolsScreen";

describe("All tools", () => {
  const groups = toolGroups("p1", "p2");

  it("keeps every group short enough to take in at a glance", () => {
    expect(groups.map((g) => g.title)).toEqual([
      "Ask and understand",
      "What is ahead",
      "Choose a day",
      "Family",
      "You",
      "Learn",
      "This phone",
    ]);
    for (const g of groups) expect(g.tools.length).toBeLessThanOrEqual(4);
  });

  it("loses nothing: every tool is there once, each with a title and a line", () => {
    const tools = groups.flatMap((g) => g.tools);
    expect(tools).toHaveLength(25);
    expect(new Set(tools.map((t) => t.to)).size).toBe(25);
    for (const t of tools) {
      expect(t.title).not.toBe("");
      expect(t.sub).not.toBe("");
    }
    expect(tools.map((t) => t.to)).toEqual(expect.arrayContaining(["/report/p1", "/forecast/p1", "/milan/p1/p2", "/transfer"]));
  });

  it("names the new group in every language", () => {
    for (const lang of ["te", "hi", "ta"] as const) {
      expect(translate(lang, "tools.g.ahead")).not.toBe(translate("en", "tools.g.ahead"));
      expect(translate(lang, "tools.g.ahead.n")).not.toBe(translate("en", "tools.g.ahead.n"));
    }
  });
});
