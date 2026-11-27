// #/ask and #/ask/:id, "Ask the chart": pick one of about thirty everyday questions and read the
// answer tradition gives for this person's own chart, with the reasons shown. The band is the chart
// itself as a ring of houses, with what the question looks at lit; the chosen question lives in the
// address (?q=) so an answer can be linked, and the screen follows the address when it changes.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useActiveProfile, useHere, usePatri, useProfiles, useSettings } from "../../app/hooks";
import { SegPill, useKeepInView } from "../../components/ui/gesture/SegPill";
import { Reveal } from "../../components/ui/Motion";
import { Page, Section } from "../../components/ui/Page";
import {
  type Answer,
  ASK_GROUPS,
  type AskGroupId,
  type AskReason,
  type AskWindow,
  answer,
  HOUSE_PLAIN,
  ord,
  type Question,
  questionOf,
  questionsFor,
} from "../../engine/ask";
import { safeZone } from "../../engine/time";
import type { GrahaId, Patri, Profile, SignIdx } from "../../engine/types";
import { english, fmt } from "../forecast/util";
import { TimeUnknownNote } from "../patri/TimeUnknownNote";
import { AskMark } from "./AskTeaser";
import { AskWheel } from "./AskWheel";
import { useAskSky } from "./sky";
import "./ask.css";

export { AskMark, AskTeaser } from "./AskTeaser";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const TAB: Record<AskGroupId, string> = {
  work: "Work",
  love: "Love",
  home: "Home",
  travel: "Travel",
  money: "Money",
  self: "Self",
  timing: "Timing",
};

const BOOK: Record<string, string> = {
  BPHS: "Bṛhat Parāśara Horā Śāstra",
};

const planet = (g: GrahaId): string => (g === "SU" || g === "MO" ? `the ${english(g)}` : english(g));
const words = (xs: readonly string[]): string =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1] ?? ""}`;
const houseOf = (firstSign: SignIdx, lon: number): number => ((Math.floor(lon / 30) - firstSign + 12) % 12) + 1;

const month = (ms: number, zone: string) => fmt(ms, zone, { month: "long", year: "numeric" });
const monthShort = (ms: number, zone: string) => fmt(ms, zone, { month: "short", year: "numeric" });
const dayLong = (ms: number, zone: string) => fmt(ms, zone, { day: "numeric", month: "long", year: "numeric" });

/** "June 2031 to March 2033", "Now to March 2027", "From February 2036 onwards". */
function spanWords(w: AskWindow, nowMs: number, zone: string, m: (ms: number, zone: string) => string = month): string {
  if (w.open) return w.startMs <= nowMs + DAY ? "Now, and on past these ten years" : `From ${m(w.startMs, zone)} onwards`;
  if (w.startMs <= nowMs + DAY && w.startMs >= nowMs - DAY) return `Now to ${m(w.endMs, zone)}`;
  return `${m(w.startMs, zone)} to ${m(w.endMs, zone)}`;
}

/** Arrow keys move the choice inside a radiogroup or a tablist, as they do between native radios. */
function onArrows<T extends string>(
  e: React.KeyboardEvent<HTMLElement>,
  ids: readonly T[],
  current: T,
  choose: (id: T) => void,
  role: "radio" | "tab",
) {
  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (!step || ids.length === 0) return;
  e.preventDefault();
  const from = Math.max(0, ids.indexOf(current));
  const to = (from + step + ids.length) % ids.length;
  const next = ids[to];
  if (next === undefined) return;
  choose(next);
  e.currentTarget.querySelectorAll<HTMLElement>(`[role="${role}"]`)[to]?.focus();
}

function Empty() {
  return (
    <Page label="Ask the chart" title="Ask the chart" back>
      <section className="v-card v-empty" aria-labelledby="ask-empty-h">
        <span className="v-empty__art" aria-hidden="true">
          <AskMark size={30} />
        </span>
        <h2 id="ask-empty-h" className="v-card__title">
          Ask what you would ask an astrologer
        </h2>
        <p className="v-muted">
          Add your birth date, time and place once. Then pick a question about work, marriage, home, travel or timing, and read the answer
          tradition gives for your own chart, with every reason shown.
        </p>
        <Link to="/leaf/new" className="v-btn">
          Add your birth details
        </Link>
        <p className="v-small v-muted">Takes about a minute. Stays on this device.</p>
      </section>
    </Page>
  );
}

function Reasons({ title, kind, list, zone }: { title: string; kind: AskReason["side"]; list: AskReason[]; zone: string }) {
  if (list.length === 0) return null;
  return (
    <div className="ask-why" data-kind={kind}>
      <h3>{title}</h3>
      <ul>
        {list.map((r) => (
          <li key={r.id}>
            {r.text}
            <span className="ask-why__term">
              <span lang="sa-Latn">{r.term}</span>
              {r.untilMs != null ? ` · until ${month(r.untilMs, zone)}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the band's picture shows, in words (it is the picture's accessible name). */
function wheelLabel(first: string, patri: Patri, a: Answer | null, firstSign: SignIdx, fromMoon: boolean): string {
  const base = fromMoon
    ? `${first}'s chart as a ring of twelve signs counted from the Moon sign, with the nine planets where they were at birth.`
    : `${first}'s chart as a ring of twelve houses, with the nine planets where they were at birth.`;
  if (!a) return base;
  const lit: string[] = [];
  if (a.focus.houses.length) lit.push(`the ${words(a.focus.houses.map((h) => `${ord(h)} house (${HOUSE_PLAIN[h]})`))}`);
  if (a.focus.grahas.length) {
    lit.push(
      words(
        a.focus.grahas.map((g) =>
          fromMoon ? planet(g) : `${planet(g)} in the ${ord(houseOf(firstSign, patri.grahas[g].lonSidereal))} house`,
        ),
      ),
    );
  }
  const unit = fromMoon ? "sign from the Moon" : "house";
  const slow = `Today Jupiter is in the ${ord(houseOf(firstSign, a.focus.jupiterLon))} ${unit} and Saturn in the ${ord(houseOf(firstSign, a.focus.saturnLon))}.`;
  return `${base}${lit.length ? ` Lit for this question: ${lit.join("; ")}.` : ""} ${slow}`;
}

export default function AskScreen() {
  const { id } = useParams();
  const [search, setSearch] = useSearchParams();
  const profiles = useProfiles();
  const active = useActiveProfile();
  const profile: Profile | null | undefined = (id ? profiles?.find((p) => p.id === id) : active) ?? active;
  const settings = useSettings();
  const { patri, error } = usePatri(profile, settings.preset);
  const { zone: hereZone } = useHere(profile);
  const zone = safeZone(hereZone);
  // An answer is a picture of the hour the screen was opened in; it does not re-read itself every minute.
  const [nowMs] = useState(() => Math.floor(Date.now() / HOUR) * HOUR);

  // The question is whatever the address says, so a link, Find or the back button all move the screen.
  const question = questionOf(search.get("q"));
  const timeUnknown = !!profile?.timeUnknown;
  const offered = useMemo(() => questionsFor(timeUnknown), [timeUnknown]);
  const [group, setGroup] = useState<AskGroupId>(question.group);
  useEffect(() => {
    setGroup(question.group);
  }, [question.group]);
  // A tapped question keeps the reader where they are, with the answer brought into view under the
  // list. (The shared screen surface starts every new address at its top, which is right for a link
  // from elsewhere but would throw a tap in the list back up to the band.)
  const tabs = useRef<HTMLDivElement>(null);
  const out = useRef<HTMLElement>(null);
  const tapped = useRef<{ qid: string; top: number } | null>(null);
  const choose = (qid: string) => {
    if (qid === question.id) return;
    const scroller = tabs.current?.closest("main");
    tapped.current = scroller ? { qid, top: scroller.scrollTop } : null;
    setSearch({ q: qid }, { replace: true });
  };
  useEffect(() => {
    const t = tapped.current;
    if (!t || t.qid !== question.id) return;
    tapped.current = null;
    const frame = requestAnimationFrame(() => {
      const scroller = tabs.current?.closest("main");
      if (!scroller || typeof scroller.scrollTo !== "function") return;
      scroller.scrollTo(0, t.top);
      const card = out.current;
      if (!card) return;
      // bring the answer's first lines into view when they sit under the fold
      const over = card.getBoundingClientRect().top - (scroller.getBoundingClientRect().top + scroller.clientHeight * 0.55);
      if (over > 0) {
        const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
        scroller.scrollTo({ top: t.top + over, behavior: calm ? "auto" : "smooth" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [question.id]);

  // Jupiter and Saturn over ten years are the same for everyone: read once a day, off the main thread, and kept.
  const sky = useAskSky(nowMs, settings.preset);
  const ready = patri && profile && patri.profileId === profile.id ? patri : null;
  const ans = useMemo(
    () => (ready && sky ? answer(ready, question.id, nowMs, settings.preset, { sky, timeUnknown }) : null),
    [ready, sky, question.id, nowMs, settings.preset, timeUnknown],
  );

  useKeepInView(tabs, group);

  if (profiles === undefined) return <Page label="Ask the chart">{null}</Page>;
  if (!profile) return <Empty />;

  const first = profile.name.split(/\s+/)[0] ?? profile.name;
  const firstSign: SignIdx | null = ready ? (timeUnknown ? ready.grahas.MO.sign : ready.lagna.sign) : null;
  const failed = sky === null || (!!error && !ready);
  const firstWindow = ans?.windows[0];
  // the middle of the ring names a house only when the question is about one
  const main = question.topic ? ans?.focus.houses[0] : undefined;

  // The one large line on the band: a word from the scale, or the first window.
  const big = !ans
    ? ""
    : !ans.available
      ? "Needs a birth time"
      : (ans.word ?? (firstWindow ? spanWords(firstWindow, nowMs, zone, monthShort) : ""));
  const bigNote = !ans
    ? ""
    : !ans.available
      ? ""
      : ans.word
        ? timeUnknown
          ? "Read from the Moon sign only"
          : `For ${first}, from the birth chart`
        : ans.windows.length > 1
          ? `The first of ${ans.windows.length} windows tradition marks`
          : "The window tradition marks";

  const caption = !ans
    ? "Your chart as a ring of twelve houses, each planet where it was at birth."
    : timeUnknown
      ? "The ring is counted from your Moon sign, as the birth time is unknown. Outer track: Jupiter (Ju) and Saturn (Sa) today."
      : `${
          ans.focus.houses.length
            ? `Lit: your ${words(ans.focus.houses.slice(0, 3).map(ord))} ${ans.focus.houses.length > 1 ? "houses" : "house"}${ans.focus.grahas.length ? ` and ${words(ans.focus.grahas.slice(0, 4).map(planet))}` : ""}. `
            : ans.focus.grahas.length
              ? `Lit: ${words(ans.focus.grahas.slice(0, 4).map(planet))}. `
              : ""
        }Outer track: Jupiter (Ju) and Saturn (Sa) today.`;

  const hero = (
    <section className="ask-hero" aria-labelledby="ask-h">
      <div className="ask-hero__say">
        <h1 id="ask-h" className="ask-hero__title">
          Ask the chart
        </h1>
        <div className="ask-hero__ans" aria-live="polite" aria-busy={!ans && !failed}>
          <p className="ask-hero__q">{question.text}</p>
          {ans ? (
            <>
              <p className="ask-hero__word" data-long={ans.word ? undefined : ""}>
                {big}
              </p>
              {bigNote ? <p className="ask-hero__note">{bigNote}</p> : null}
            </>
          ) : (
            <p className="ask-hero__note">{failed ? "The chart could not be read just now." : "Reading the chart…"}</p>
          )}
        </div>
      </div>
      <div className="ask-hero__pic">
        {ready && firstSign != null ? (
          <AskWheel
            patri={ready}
            firstSign={firstSign}
            houses={ans?.focus.houses ?? []}
            grahas={ans?.focus.grahas ?? []}
            jupiterLon={sky?.jupiterLon}
            saturnLon={sky?.saturnLon}
            big={timeUnknown ? "Moon" : main ? ord(main) : first}
            small={timeUnknown ? "sign first" : main ? "house" : "chart"}
            label={wheelLabel(first, ready, ans, firstSign, timeUnknown)}
          />
        ) : (
          <span className="ask-hero__ring" aria-hidden="true" />
        )}
      </div>
      <p className="ask-hero__cap">{caption}</p>
    </section>
  );

  const inGroup = offered.filter((x) => x.group === group);
  const groupLabel = ASK_GROUPS.find((g) => g.id === group)?.label ?? "";
  const sides = {
    for: ans?.reasons.filter((r) => r.side === "for") ?? [],
    against: ans?.reasons.filter((r) => r.side === "against") ?? [],
    neutral: ans?.reasons.filter((r) => r.side === "neutral") ?? [],
  };
  const change = ans?.changes[0];
  const later = ans?.changes.slice(1) ?? [];
  const standing = question.kind === "natal" || question.kind === "areas";

  return (
    <Page label="Ask the chart" className="ask" back wide hero={hero} sky="night">
      {timeUnknown && ready ? <TimeUnknownNote profile={profile} patri={ready} /> : null}

      <Reveal i={0}>
        <Section title="What would you like to ask?" id="ask-what-h" />
        <div
          ref={tabs}
          className="v-seg v-seg--pill ask-tabs"
          role="tablist"
          aria-labelledby="ask-what-h"
          onKeyDown={(e) =>
            onArrows(
              e,
              ASK_GROUPS.map((g) => g.id),
              group,
              setGroup,
              "tab",
            )
          }
        >
          {ASK_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              id={`ask-tab-${g.id}`}
              aria-selected={g.id === group}
              aria-controls="ask-qs"
              aria-label={g.label}
              tabIndex={g.id === group ? 0 : -1}
              onClick={() => setGroup(g.id)}
            >
              {g.id === group ? <SegPill id="ask-groups" /> : null}
              <span>{TAB[g.id]}</span>
            </button>
          ))}
        </div>
        <div id="ask-qs" className="ask-qs" role="tabpanel" aria-labelledby={`ask-tab-${group}`}>
          <p className="ask-qs__h" id="ask-qs-h">
            {groupLabel}
            {group === "money" ? <span> · a life area, never advice</span> : null}
          </p>
          <div
            className="ask-qs__list"
            role="radiogroup"
            aria-labelledby="ask-qs-h"
            onKeyDown={(e) =>
              onArrows(
                e,
                inGroup.map((x) => x.id),
                question.id,
                choose,
                "radio",
              )
            }
          >
            {inGroup.map((x: Question, i) => {
              const on = x.id === question.id;
              const reachable = on || (!inGroup.some((y) => y.id === question.id) && i === 0);
              return (
                <button
                  key={x.id}
                  type="button"
                  role="radio"
                  className="ask-q"
                  aria-checked={on}
                  tabIndex={reachable ? 0 : -1}
                  onClick={() => choose(x.id)}
                >
                  <i aria-hidden="true" />
                  <span>{x.text}</span>
                </button>
              );
            })}
          </div>
        </div>
      </Reveal>

      {ans ? (
        <Reveal key={`${profile.id}-${ans.questionId}`} i={1} className="ask-out">
          <section ref={out} className="v-card ask-ans" aria-labelledby="ask-ans-h" data-v={ans.verdict ?? undefined}>
            <p className="ask-ans__q">{question.text}</p>
            {ans.word ? (
              <p className="ask-ans__word">
                <i aria-hidden="true" />
                {ans.word}
              </p>
            ) : null}
            <h2 id="ask-ans-h" className="ask-ans__line">
              {ans.headline}
            </h2>
            {ans.windows.length ? (
              <ol className="ask-wins" aria-label={ans.windows.length > 1 ? "The windows, in order" : "The window"}>
                {ans.windows.map((w) => (
                  <li key={w.startMs} className="ask-win" data-s={w.strength}>
                    <b>{spanWords(w, nowMs, zone)}</b>
                    {w.strength === "strong" ? <span className="ask-win__tag">Stronger</span> : null}
                    <span className="ask-win__why">{w.why}</span>
                  </li>
                ))}
              </ol>
            ) : null}
            {question.kind === "windows" && ans.windows.length ? (
              <p className="ask-ans__limits">
                The time outside {ans.windows.length > 1 ? "these windows" : "this window"} is not marked against {question.matter}: these
                are only the stretches the old rules single out.
              </p>
            ) : null}
            {ans.limits && ans.available ? <p className="ask-ans__limits">{ans.limits}</p> : null}
          </section>

          {ans.reasons.length ? (
            <section className="v-card ask-card" aria-labelledby="ask-why-h">
              <h2 id="ask-why-h" className="ask-card__h">
                Why
              </h2>
              <Reasons title="In favour" kind="for" list={sides.for} zone={zone} />
              <Reasons title="Against" kind="against" list={sides.against} zone={zone} />
              {sides.neutral.length && (sides.for.length || sides.against.length) ? (
                <details className="ask-also">
                  <summary>
                    Also in the picture <span>({sides.neutral.length})</span>
                  </summary>
                  <Reasons title="Leaning neither way" kind="neutral" list={sides.neutral} zone={zone} />
                </details>
              ) : (
                <Reasons title="In the picture" kind="neutral" list={sides.neutral} zone={zone} />
              )}
            </section>
          ) : null}

          <section className="v-card ask-card" aria-labelledby="ask-change-h">
            <h2 id="ask-change-h" className="ask-card__h">
              What would change this
            </h2>
            {change ? (
              <>
                <p className="ask-change">
                  {standing ? "The birth chart itself does not change; the season around it does. " : ""}
                  On <b>{dayLong(change.atMs, zone)}</b>, {change.text}.
                  <span className="ask-why__term" lang="sa-Latn">
                    {change.term}
                  </span>
                </p>
                {later.length ? (
                  <ul className="ask-later" aria-label="After that">
                    {later.map((c) => (
                      <li key={`${c.atMs}-${c.term}`}>
                        <b>{month(c.atMs, zone)}</b>: {c.text}.
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <p className="ask-change">Nothing in the next ten years shifts this picture.</p>
            )}
            <h3 className="ask-card__h3">What tradition cannot say</h3>
            <p className="ask-honest">{ans.honest}</p>
          </section>

          {ans.sources.length ? (
            <details className="v-fold">
              <summary>
                <span>
                  Where these rules come from
                  <span className="v-fold__s">The classical texts behind each reason</span>
                </span>
              </summary>
              <div className="v-fold__body">
                <ul className="ask-src">
                  {ans.sources.map((s) => (
                    <li key={`${s.text}-${s.ref}`}>
                      <span lang="sa-Latn">{BOOK[s.text] ?? s.text}</span>, {s.ref}
                    </li>
                  ))}
                </ul>
                <p className="v-small v-muted">
                  Each reason uses a rule that is widely taught: what a house stands for and where its lord sits, a planet's strength in its
                  sign, the natural significators, the running life chapter, and Jupiter's and Saturn's passage counted from the Moon. Where
                  a rule is a later or common convention, the small line says so. Schools weigh these differently. Tradition lists
                  observances for harder periods; Vyomaphala does not prescribe any.
                </p>
              </div>
            </details>
          ) : null}
        </Reveal>
      ) : failed ? (
        <p className="v-note" role="status">
          The chart could not be read just now. Go back and open this screen again.
        </p>
      ) : (
        <div className="v-sk" role="status" aria-busy="true">
          <span className="v-sk__label">Reading the chart…</span>
          {[0, 1].map((k) => (
            <div key={k} className="v-sk--card" aria-hidden="true">
              <i className="v-sk--line" style={{ "--w": "42%" } as React.CSSProperties} />
              <i className="v-sk--line" />
              <i className="v-sk--line" style={{ "--w": "78%" } as React.CSSProperties} />
            </div>
          ))}
        </div>
      )}

      <p className="v-foot">A traditional reading for reflection, never a prediction or advice. Your choices write the rest.</p>
    </Page>
  );
}
