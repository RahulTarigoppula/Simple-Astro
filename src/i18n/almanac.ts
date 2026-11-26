// The almanac's clock faces in the reader's language. English hands straight back what the place's
// ZoneClock (features/today/zone.ts) already prints; the other three say the part of the day in words.
import { endsLabel, rangeLabel, type ZoneClock } from "../features/today/zone";
import { type Lang, translate } from "./core";
import { fmtDate, hmIn, joinTimes, timeWords } from "./format";

export interface AlmClock {
  /** "5:04 pm" · "సాయంత్రం 5:04" */
  hm12(ms: number): string;
  /** "Tuesday, 6 October 2026" in the reader's language. */
  dateLong(ms: number): string;
  /** "until 5:04 pm", "until 9:17 am tomorrow". */
  ends(endMs: number, dayMs: number): string;
  /** "3:22 pm to 4:54 pm" (and "into tomorrow" when it crosses midnight). */
  range(r: readonly [number, number]): string;
}

export function almClock(lang: Lang, clock: ZoneClock): AlmClock {
  if (lang === "en")
    return {
      hm12: (ms) => clock.hm12(ms),
      dateLong: (ms) => clock.dateLong(ms),
      ends: (endMs, dayMs) => endsLabel(clock, endMs, dayMs),
      range: (r) => rangeLabel(clock, r),
    };
  const hm12 = (ms: number) => timeWords(lang, ...hmIn(ms, clock.zone));
  return {
    hm12,
    dateLong: (ms) => fmtDate(lang, ms, clock.zone, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    ends: (endMs, dayMs) => {
      const dd = clock.dayNumber(endMs) - clock.dayNumber(dayMs);
      return translate(lang, dd === 1 ? "alm.until.tomorrow" : dd > 1 ? "alm.until.days" : "alm.until", { time: hm12(endMs), n: dd });
    },
    range: ([a, b]) => {
      const dd = clock.dayNumber(b) - clock.dayNumber(a);
      const range = joinTimes(lang, hmIn(a, clock.zone), hmIn(b, clock.zone));
      return dd === 1
        ? translate(lang, "alm.range.tomorrow", { range })
        : dd > 1
          ? translate(lang, "alm.range.days", { range, n: dd })
          : range;
    },
  };
}
