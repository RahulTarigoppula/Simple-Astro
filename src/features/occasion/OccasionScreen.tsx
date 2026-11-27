// A date for an occasion (muhūrta for an event): choose the occasion and the people it concerns, and
// see the dates the muhūrta manuals leave open in the months ahead, the strong ones first, with the
// reasons, how each date stands for each person, and the best stretch of the day. The band is the
// whole window drawn from the real scores; the months are read in the background worker.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useActiveProfile, useHere, useProfiles, useSettings } from "../../app/hooks";
import { useNowMs } from "../../app/useNow";
import { Reveal } from "../../components/ui/Motion";
import { Page, Section } from "../../components/ui/Page";
import { castPatri } from "../../data/repo";
import { periodBounds } from "../../engine/forecast";
import {
  bestDates,
  CITATIONS,
  EXCLUSION_LABEL,
  missingDates,
  OCCASIONS,
  type OccasionDay,
  type OccasionId,
  type OccasionPerson,
  type OccasionReason,
  type OccasionSky,
  occasionOf,
  occasionPersonOf,
  occasionRules,
  type RuleLine,
  weighOccasions,
} from "../../engine/occasion";
import { safeZone } from "../../engine/time";
import { type EnginePreset, PRESET_HASH, type Profile } from "../../engine/types";
import { useCompute } from "../../platform/compute";
import { toast } from "../../state/ui";
import { english, fmt, span12 } from "../forecast/util";
import { HereLine } from "../here/HereSheet";
import { MoonDisc } from "../home/MoonDisc";
import { Strip } from "./Strip";
import {
  DEFAULT_WINDOW,
  dateName,
  daysInWindow,
  forWhom,
  holdWords,
  isoDay,
  oneLine,
  sendText,
  shareText,
  WINDOWS,
  type WindowMonths,
  whenWord,
  windowOf,
  wordOf,
} from "./text";
import "./occasion.css";

const STEP = 4;
const DAY = 86_400_000;
const KIND_WORD: Record<RuleLine["kind"], string> = {
  classical: "",
  convention: "Common convention",
  custom: "Custom",
  regional: "Regional",
};
const STAND_WORD = { favoured: "Favoured", fair: "Fair", aside: "Set aside" } as const;

function Tick() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 8.5l3.2 3.2L13 4.8" strokeLinejoin="round" />
    </svg>
  );
}

/** Arrow keys move the choice inside a radiogroup, as they do between native radios. */
function onArrows<T extends string | number>(e: React.KeyboardEvent<HTMLElement>, ids: readonly T[], current: T, choose: (id: T) => void) {
  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  const at = (ids.indexOf(current) + step + ids.length) % ids.length;
  const next = ids[at];
  if (next === undefined) return;
  choose(next);
  e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[at]?.focus();
}

/** The birth star and Moon sign of each chosen person, read from their saved chart. */
function usePeople(chosen: readonly Profile[], preset: EnginePreset): { people: OccasionPerson[]; ready: boolean } {
  const key = `${chosen.map((p) => `${p.id}@${p.updatedAt}`).join(",")}|${PRESET_HASH(preset)}`;
  const [got, setGot] = useState<{ key: string; people: OccasionPerson[] } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the people and the preset
  useEffect(() => {
    if (!chosen.length) return;
    let live = true;
    Promise.all(
      chosen.map((p) =>
        castPatri(p, preset).then(
          (patri) => occasionPersonOf(p.id, p.name, patri),
          () => null,
        ),
      ),
    ).then((list) => {
      if (live) setGot({ key, people: list.filter((x): x is OccasionPerson => x !== null) });
    });
    return () => {
      live = false;
    };
  }, [key]);
  if (!chosen.length) return { people: NOBODY, ready: true };
  return got && got.key === key ? { people: got.people, ready: true } : { people: NOBODY, ready: false };
}
const NOBODY: OccasionPerson[] = [];

function Reasons({ title, kind, list, none }: { title: string; kind: "for" | "against"; list: OccasionReason[]; none: string }) {
  return (
    <div className="oc-why" data-kind={kind}>
      <h4>{title}</h4>
      {list.length ? (
        <ul>
          {list.map((r) => (
            <li key={`${r.factor}${r.text}`}>
              {r.text}
              <span className="oc-term" lang="sa-Latn">
                {r.term}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="v-muted">{none}</p>
      )}
    </div>
  );
}

function DateCard({
  d,
  index,
  zone,
  place,
  flag,
  open,
  id,
}: {
  d: OccasionDay;
  index: number;
  zone: string;
  place: string;
  flag?: string;
  open?: boolean;
  id?: string;
}) {
  const w = d.window;
  const out = d.excluded.length > 0;
  const year = fmt(d.noonMs, zone, { year: "numeric" });
  const share = async () => {
    const title = `A date for ${occasionOf(d.occasion).phrase}`;
    const how = await sendText(title, shareText(d, zone, place));
    if (how === "copied") toast("Copied. Paste it into a message.");
    else if (how === "failed") toast("This device would not share or copy the text.", "warn");
  };
  return (
    <article className="v-card oc-card" data-tone={out ? "testing" : d.tone} data-out={out || undefined} id={id}>
      <div className="oc-card__head">
        <span className="oc-date">
          <span>{fmt(d.noonMs, zone, { weekday: "short" })}</span>
          <b>{fmt(d.noonMs, zone, { day: "numeric" })}</b>
          <span>
            {fmt(d.noonMs, zone, { month: "short" })} {year}
          </span>
        </span>
        <div className="oc-card__body">
          <p className="oc-card__top">
            <span className="oc-word">
              <i aria-hidden="true" />
              {wordOf(d)}
            </span>
            {flag ? <span className="oc-tag">{flag}</span> : null}
            {d.regional ? <span className="oc-tag oc-tag--note">Regional note</span> : null}
            <span className="oc-when">{whenWord(index)}</span>
          </p>
          <p className="oc-card__line">{oneLine(d)}</p>
          {d.hold && !out ? <p className="oc-card__time">Star and lunar day hold {holdWords(d, zone)}</p> : null}
          {w && !out ? <p className="oc-card__time">Best time {span12(w.startMs, w.endMs, zone)}</p> : null}
        </div>
      </div>

      {d.people.length ? (
        <ul className="oc-people" aria-label="How the day stands for each person">
          {d.people.map((p) => (
            <li key={p.id} data-stand={p.stand}>
              <span className="v-avatar" aria-hidden="true">
                {p.name.trim().charAt(0) || "?"}
              </span>
              <span className="oc-people__body">
                <b>{p.name}</b>
                <span>{p.text}</span>
                <span className="oc-term" lang="sa-Latn">
                  {p.term}
                </span>
              </span>
              <span className="oc-stand">
                <i aria-hidden="true" />
                {STAND_WORD[p.stand]}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <details className="oc-more" open={open}>
        <summary>Reasons for and against</summary>
        <div className="oc-more__body">
          <Reasons title="In favour" kind="for" list={d.for} none="Nothing in tradition's list speaks for this day." />
          <Reasons title="Against" kind="against" list={d.against} none="Nothing in tradition's list speaks against this day." />
          {w && !out ? (
            <p className="v-small v-muted">
              {w.kind === "hora" && w.lord
                ? `Best time: ${span12(w.startMs, w.endMs, zone)}, the hour of ${english(w.lord)} (horā), clear of Rāhu Kāla.`
                : `Best time: ${span12(w.startMs, w.endMs, zone)}, the midday stretch tradition calls Abhijit.`}
            </p>
          ) : null}
        </div>
      </details>

      <div className="v-actions oc-card__acts">
        <Link to={`/today?d=${isoDay(d.noonMs, zone)}`} className="v-btn v-btn--ghost v-btn--sm">
          Almanac for this day
        </Link>
        <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={share}>
          Share
        </button>
      </div>
    </article>
  );
}

function Skeleton() {
  const w = (v: string) => ({ "--w": v }) as React.CSSProperties;
  return (
    <div className="v-sk" role="status" aria-busy="true">
      <span className="v-sk__label">Reading the sky…</span>
      <div className="v-sk--card" aria-hidden="true">
        <i className="v-sk--line" style={w("38%")} />
        <i className="v-sk--line" />
        <i className="v-sk--line" style={w("72%")} />
      </div>
      <div className="v-sk--card" aria-hidden="true">
        <i className="v-sk--line" style={w("52%")} />
        <i className="v-sk--line" />
      </div>
    </div>
  );
}

export default function OccasionScreen() {
  const [search, setSearch] = useSearchParams();
  const profiles = useProfiles();
  const active = useActiveProfile();
  const settings = useSettings();
  const now = useNowMs(60_000);

  // Everything chosen lives in the address, so a link, Find or the back button all land on the same screen.
  const occasion = occasionOf(search.get("for"));
  const months: WindowMonths = windowOf(search.get("m")).m;
  const weekendsOnly = search.get("we") === "1";
  const whoParam = search.get("who");
  const chosen = useMemo(() => {
    if (!profiles) return [];
    if (whoParam === null) return active ? [active] : [];
    const ids = whoParam.split(",").filter(Boolean);
    return ids.map((id) => profiles.find((p) => p.id === id)).filter((p): p is Profile => !!p);
  }, [profiles, active, whoParam]);

  const write = (next: { for?: OccasionId; m?: WindowMonths; we?: boolean; who?: string[] }) => {
    const f = next.for ?? occasion.id;
    const m = next.m ?? months;
    const we = next.we ?? weekendsOnly;
    const who = next.who ?? (whoParam === null ? null : chosen.map((p) => p.id));
    const q: Record<string, string> = {};
    if (f !== "wedding" || search.has("for")) q.for = f;
    if (who !== null) q.who = who.join(",");
    if (m !== DEFAULT_WINDOW || search.has("m")) q.m = String(m);
    if (we) q.we = "1";
    setSearch(q, { replace: true });
  };
  const toggle = (id: string) => {
    const ids = chosen.map((p) => p.id);
    write({ who: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] });
  };

  // Days, sunrise and the hours follow where the reader is now; the birth stars stay each person's own.
  const lead = chosen[0] ?? active ?? null;
  const here = useHere(lead);
  const zone = safeZone(here.zone);
  const [dayStart] = periodBounds("day", now, zone);
  const days = daysInWindow(dayStart, months, zone);
  const skies: OccasionSky[] | undefined = useCompute(
    "occasionSkies",
    { fromMs: dayStart, days, place: { lat: here.lat, lon: here.lon }, zone, preset: settings.preset },
    `${dayStart}|${days}|${here.lat},${here.lon}|${zone}|${PRESET_HASH(settings.preset)}`,
  );
  const { people, ready } = usePeople(chosen, settings.preset);

  const weighed = useMemo(() => (skies && ready ? weighOccasions(skies, occasion.id, people) : null), [skies, ready, occasion.id, people]);
  const offered = useMemo(() => (weighed ? bestDates(weighed, { weekendsOnly }) : []), [weighed, weekendsOnly]);
  const missing = useMemo(() => (weighed ? missingDates(weighed, { weekendsOnly }) : null), [weighed, weekendsOnly]);
  const marks = useMemo(() => new Set(offered.slice(0, 3).map((d) => d.startMs)), [offered]);

  // What is shown and which day is touched start again whenever the question changes.
  const question = `${occasion.id}|${months}|${weekendsOnly}|${chosen.map((p) => p.id).join(",")}|${dayStart}`;
  const [view, setView] = useState<{ q: string; shown: number; touched: number | null }>({ q: question, shown: STEP, touched: null });
  const cur = view.q === question ? view : { q: question, shown: STEP, touched: null };
  const touchedRef = useRef<HTMLDivElement>(null);

  if (profiles === undefined) return <Page label="A date for an occasion">{null}</Page>;

  const names = people.map((p) => p.name);
  const win = windowOf(String(months));
  const best = offered[0];
  const waiting = !weighed;
  const indexOf = (d: OccasionDay) => Math.round((d.startMs - dayStart) / DAY);
  const touched = cur.touched !== null ? (weighed?.find((d) => d.startMs === cur.touched) ?? null) : null;
  const selected = touched ?? best ?? null;
  const strongCount = offered.filter((d) => d.tone === "bright").length;
  const place = here.name.split(",")[0] ?? "";

  const hero = (
    <section className="oc-hero" aria-labelledby="oc-h">
      <h1 id="oc-h" className="oc-hero__title">
        A date for an occasion
      </h1>
      {waiting ? (
        <div className="oc-hero__wait" role="status" aria-busy="true">
          <p className="oc-hero__eyebrow">Reading {win.words} of sky…</p>
          <i className="oc-hero__ghost" aria-hidden="true" />
        </div>
      ) : weighed.length === 0 ? (
        <p className="oc-hero__line">The days ahead could not be read for this place.</p>
      ) : (
        <>
          <div className="oc-answer" aria-live="polite">
            <p className="oc-hero__eyebrow">
              {best
                ? `${best.tone === "bright" ? "Next strong date" : "Best open date"} for ${occasion.phrase}`
                : `No open date for ${occasion.phrase}`}
            </p>
            {best ? (
              <>
                <div className="oc-hero__row">
                  <h2 className="oc-hero__word">{dateName(best.noonMs, zone, now)}</h2>
                  <span className="oc-hero__moon">
                    <MoonDisc elongation={best.sky.elongation} size={52} />
                  </span>
                </div>
                <p className="oc-hero__score">
                  <b>{wordOf(best)}</b> · {whenWord(indexOf(best))} · {forWhom(names)}
                </p>
                <p className="oc-hero__why">{oneLine(best)}</p>
                <p className="oc-hero__sub">
                  The Moon that day: {best.sky.tithi.name}, in {best.sky.star.name}
                  {best.hold
                    ? ` · holds ${holdWords(best, zone)}`
                    : best.window
                      ? ` · best time ${span12(best.window.startMs, best.window.endMs, zone)}`
                      : ""}
                </p>
              </>
            ) : (
              <p className="oc-hero__line">
                Every day in {win.words} is set aside by one rule or another{weekendsOnly ? ", or is not at a weekend" : ""}. Try a longer
                window.
              </p>
            )}
          </div>
          <Strip
            days={weighed}
            zone={zone}
            marks={marks}
            selected={selected?.startMs ?? null}
            onSelect={(ms) => setView({ ...cur, touched: ms })}
            weekendsOnly={weekendsOnly}
            label={`The days of ${win.words}, each sized by how it stands for ${occasion.phrase}. ${strongCount} strong, ${missing?.excluded ?? 0} set aside by a rule.`}
          />
          <p className="oc-legend" aria-hidden="true">
            <span data-k="strong">Strong</span>
            <span data-k="good">Good</span>
            <span data-k="out">Set aside</span>
            <span data-k="best">Best dates</span>
          </p>
          {touched ? (
            <p className="oc-touch">
              <span>
                <b>
                  {fmt(touched.noonMs, zone, { weekday: "short", day: "numeric", month: "short" })} · {wordOf(touched)}
                </b>
                {oneLine(touched)}
              </span>
              <button
                type="button"
                className="oc-touch__go"
                onClick={() => touchedRef.current?.scrollIntoView?.({ block: "center", behavior: "smooth" })}
              >
                See this day
              </button>
            </p>
          ) : (
            <p className="oc-hint">Each dot is a day. Touch one to see how it stands.</p>
          )}
        </>
      )}
    </section>
  );

  return (
    <Page label="A date for an occasion" className="occasion" hero={hero} sky="dusk">
      <Reveal i={0}>
        <Section title="What is the occasion?" id="oc-what-h" />
        <div
          className="oc-chips"
          role="radiogroup"
          aria-labelledby="oc-what-h"
          onKeyDown={(e) =>
            onArrows(
              e,
              OCCASIONS.map((o) => o.id),
              occasion.id,
              (id) => write({ for: id }),
            )
          }
        >
          {OCCASIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              className="oc-chip"
              aria-checked={o.id === occasion.id}
              tabIndex={o.id === occasion.id ? 0 : -1}
              onClick={() => write({ for: o.id })}
            >
              <Tick />
              {o.label}
            </button>
          ))}
        </div>

        <div className="oc-ask">
          <h3 id="oc-who-h">Who is it for?</h3>
          {profiles.length ? (
            <>
              <div className="oc-chips" role="group" aria-labelledby="oc-who-h">
                {profiles.map((p) => {
                  const on = chosen.some((c) => c.id === p.id);
                  return (
                    <button key={p.id} type="button" role="checkbox" className="oc-chip" aria-checked={on} onClick={() => toggle(p.id)}>
                      <Tick />
                      {p.name}
                    </button>
                  );
                })}
              </div>
              <p className="oc-ask__hint">
                {occasion.whoHint}
                {chosen.length === 0 ? " With nobody chosen, the dates are the same for everyone." : ""}
              </p>
            </>
          ) : (
            <p className="oc-ask__hint">
              These dates are the same for everyone. <Link to="/leaf/new">Add birth details</Link> and each date is also counted from that
              person's own birth star and Moon sign, as tradition does. {occasion.whoHint}
            </p>
          )}
        </div>

        <div className="oc-ask">
          <h3 id="oc-far-h">How far ahead?</h3>
          <div className="oc-far">
            <div
              className="v-seg oc-seg"
              role="radiogroup"
              aria-labelledby="oc-far-h"
              onKeyDown={(e) =>
                onArrows(
                  e,
                  WINDOWS.map((w) => w.m),
                  months,
                  (m) => write({ m }),
                )
              }
            >
              {WINDOWS.map((w) => (
                <button
                  key={w.m}
                  type="button"
                  role="radio"
                  aria-checked={w.m === months}
                  tabIndex={w.m === months ? 0 : -1}
                  onClick={() => write({ m: w.m })}
                >
                  {w.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              role="switch"
              className="oc-switch"
              aria-checked={weekendsOnly}
              onClick={() => write({ we: !weekendsOnly })}
            >
              <i aria-hidden="true" />
              Weekends only
            </button>
          </div>
        </div>
      </Reveal>

      {waiting ? (
        <Skeleton />
      ) : (
        <Reveal i={1}>
          {touched ? (
            <div ref={touchedRef} className="oc-touched">
              <Section
                title="The day you touched"
                id="oc-touched-h"
                as="h3"
                action={
                  <button type="button" className="v-link" onClick={() => setView({ ...cur, touched: null })}>
                    Clear
                  </button>
                }
              />
              <DateCard d={touched} index={indexOf(touched)} zone={zone} place={place} open />
            </div>
          ) : null}
          <Section
            title="The best dates"
            id="oc-dates-h"
            note={`${forWhom(names)}, for ${occasion.phrase}, in ${win.words}${weekendsOnly ? ", weekends only" : ""}.`}
          />
          {offered.length ? (
            <ol className="oc-list" aria-labelledby="oc-dates-h">
              {offered.slice(0, cur.shown).map((d, i) => (
                <li key={d.startMs}>
                  <DateCard
                    d={d}
                    index={indexOf(d)}
                    zone={zone}
                    place={place}
                    {...(i === 0 ? { flag: d.tone === "bright" ? "Soonest strong date" : "Best open date" } : {})}
                  />
                </li>
              ))}
            </ol>
          ) : (
            <div className="v-card oc-none">
              <p>
                No day in {win.words} is left open for {occasion.phrase}
                {weekendsOnly ? " at a weekend" : ""}. A longer window, or any day of the week, may show some.
              </p>
            </div>
          )}
          {cur.shown < offered.length ? (
            <button
              type="button"
              className="v-btn v-btn--ghost v-btn--block oc-morebtn"
              onClick={() => setView({ ...cur, shown: cur.shown + STEP })}
            >
              Show more dates
            </button>
          ) : null}
          <p className="v-note oc-honest">
            Families and regions differ. A family priest's almanac may choose differently, and weighs the exact minute as well; take these
            dates as a first shortlist to talk over.
          </p>
          <HereLine profile={lead} className="oc-here" />
        </Reveal>
      )}

      {missing && !waiting ? (
        <Reveal i={2}>
          <details className="v-fold">
            <summary>
              <span>
                Why some dates are missing
                <span className="v-fold__s">
                  {missing.excluded} of {missing.total} days are set aside by a rule
                </span>
              </span>
            </summary>
            <div className="v-fold__body">
              {missing.by.length ? (
                <ul className="oc-missing">
                  {missing.by.map((x) => (
                    <li key={x.id}>
                      <span>
                        {EXCLUSION_LABEL[x.id].text}
                        <span className="oc-term" lang="sa-Latn">
                          {EXCLUSION_LABEL[x.id].term}
                        </span>
                      </span>
                      <b>
                        {x.count} {x.count === 1 ? "day" : "days"}
                      </b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="v-muted">No rule takes a day out of this window.</p>
              )}
              <p className="v-small v-muted">
                A day can fall under more than one rule. Such days are never offered and never called Strong; touch one in the picture to
                see its reasons.
                {missing.personAside
                  ? ` ${missing.personAside} more ${missing.personAside === 1 ? "day is" : "days are"} open but set aside for ${
                      names.length > 1 ? "one of the people involved" : (names[0] ?? "the person")
                    }: shown, but never as Strong.`
                  : ""}
                {missing.weekdays ? ` ${missing.weekdays} days are not at a weekend.` : ""}
              </p>
            </div>
          </details>
        </Reveal>
      ) : null}

      <Reveal i={3}>
        <details className="v-fold">
          <summary>
            <span>
              The rules used for {occasion.phrase}
              <span className="v-fold__s">{occasion.sanskrit} muhūrta, each rule as it is applied here</span>
            </span>
          </summary>
          <div className="v-fold__body oc-rules">
            <ul>
              {occasionRules(occasion.id).map((r) => (
                <li key={r.head + r.term}>
                  <b>{r.head}</b> {r.text}
                  <span className="oc-term" lang="sa-Latn">
                    {r.term}
                    {KIND_WORD[r.kind] ? <em lang="en"> · {KIND_WORD[r.kind]}</em> : null}
                  </span>
                </li>
              ))}
            </ul>
            <p className="v-small v-muted">
              A day is called Strong only when its star is one the occasion favours, neither the lunar day nor the weekday counts against
              it, it is set aside for nobody involved, and no regional custom is noted on it. Not weighed here: the exact minute and the
              sign rising at it (lagna),{" "}
              {occasion.id === "wedding" ? "the finer flaws a printed wedding almanac also checks (lattā, pāta, vedha and the like), " : ""}
              the charts of the people beyond their Moon, and your family's own custom.
              {occasion.id === "wedding"
                ? " Compared with a published 2027 wedding list for New Delhi, about four in five of its dates are offered here; most of the rest fall on lunar days the manuals leave out."
                : ""}{" "}
              Sources: {CITATIONS.manual.text} ({CITATIONS.manual.ref}) and the muhūrta lists of printed almanacs. Where almanacs differ,
              the rule is marked.
            </p>
          </div>
        </details>
      </Reveal>

      <p className="v-foot">Tradition's way of choosing a date, for reflection. Never a promise or advice; the choice is yours.</p>
    </Page>
  );
}
