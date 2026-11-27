// "Your events": a person's own turning points, each placed in the chapter and sub-chapter it fell
// in and held against one stated rule. Adding one is a chip, a year and Save; removing one can be undone.
import { useEffect, useMemo, useRef, useState } from "react";
import { LIFE_EVENT_KINDS, LIFE_EVENT_TITLE_MAX, type LifeEventKind, type LifeEventRow } from "../../data/db";
import { deleteLifeEvent, saveLifeEvent } from "../../data/repo";
import { ORDINAL } from "../../data/tables/names";
import {
  type Chapter,
  CITATIONS,
  fitShare,
  MATTERS,
  type PeriodFit,
  type Placement,
  periodFit,
  placeEvent,
  whenRange,
} from "../../engine/timeline";
import type { Patri, Profile } from "../../engine/types";
import { ageAt, eventHead, joinAnd, KIND_LABEL, MONTHS, periodWords, planet, tallyWords, verdictWords } from "./words";

export interface PlacedEvent {
  ev: LifeEventRow;
  at: Placement | null;
  fit: PeriodFit | null;
}

/** Each event with where it falls and what the rule says of it. */
export function placeEvents(
  events: readonly LifeEventRow[],
  chapters: readonly Chapter[],
  patri: Patri,
  offsetMin: number,
  timeKnown: boolean,
): PlacedEvent[] {
  return events.map((ev) => {
    const range = whenRange(ev.when, offsetMin);
    const at = range ? placeEvent(chapters, range) : null;
    const ch = at ? chapters[at.chapter] : undefined;
    const sub = at ? ch?.subs[at.sub] : undefined;
    return { ev, at, fit: ch && sub ? periodFit(patri, ch.lord, sub.lord, ev.kind, timeKnown) : null };
  });
}

interface Draft {
  /** Set when an existing event is being changed. */
  id?: string;
  kind: LifeEventKind;
  year: string;
  month: string;
  title: string;
  /** The day of an event that was saved with one, kept while its year and month stay the same. */
  keep?: string;
}

const UNDO_MS = 10_000;
const FIRST = 4;

interface Props {
  profile: Profile;
  patri: Patri;
  chapters: readonly Chapter[];
  placed: readonly PlacedEvent[] | undefined;
  timeKnown: boolean;
  nowMs: number;
}

export function EventsSection({ profile, patri, chapters, placed, timeKnown, nowMs }: Props) {
  const birthMs = profile.birth.utcMs;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removed, setRemoved] = useState<LifeEventRow | null>(null);
  const [whole, setWhole] = useState(false);
  const [failed, setFailed] = useState(false);
  const yearRef = useRef<HTMLSelectElement>(null);
  const opened = draft ? `${draft.id ?? "new"}` : "";
  // focus moves once, when the form opens
  useEffect(() => {
    if (opened) yearRef.current?.focus();
  }, [opened]);
  useEffect(() => {
    if (!removed) return;
    const t = window.setTimeout(() => setRemoved(null), UNDO_MS);
    return () => window.clearTimeout(t);
  }, [removed]);

  const thisYear = new Date(nowMs).getUTCFullYear();
  const years = useMemo(() => {
    const out: number[] = [];
    for (let y = thisYear; y >= profile.birth.localY; y--) out.push(y);
    return out;
  }, [thisYear, profile.birth.localY]);

  // The tally, and how many would fall this way by chance: the rule's share of the life lived so far.
  const tally = useMemo(() => {
    const judged = (placed ?? []).filter((p) => p.fit?.judged);
    if (!judged.length) return null;
    const upTo = Math.max(birthMs + 1, Math.min(nowMs, chapters[chapters.length - 1]?.endMs ?? nowMs));
    const share = new Map<LifeEventKind, number>();
    let chance = 0;
    for (const p of judged) {
      if (!share.has(p.ev.kind)) share.set(p.ev.kind, fitShare(patri, chapters, p.ev.kind, birthMs, upTo, timeKnown));
      chance += share.get(p.ev.kind) ?? 0;
    }
    return { judged: judged.length, fits: judged.filter((p) => p.fit?.fits).length, chance: Math.round(chance) };
  }, [placed, patri, chapters, birthMs, nowMs, timeKnown]);

  const start = (kind: LifeEventKind) => setDraft((d) => (d ? { ...d, kind } : { kind, year: "", month: "", title: "" }));
  const edit = (ev: LifeEventRow) => {
    const [y = "", m = "", d] = ev.when.split("-");
    setDraft({ id: ev.id, kind: ev.kind, year: y, month: m, title: ev.title ?? "", ...(d ? { keep: ev.when } : {}) });
  };
  const save = async () => {
    if (!draft?.year) return;
    const ym = draft.month ? `${draft.year}-${draft.month}` : draft.year;
    const when = draft.keep?.startsWith(`${ym}-`) ? draft.keep : ym;
    try {
      await saveLifeEvent({
        ...(draft.id ? { id: draft.id } : {}),
        profileId: profile.id,
        when,
        kind: draft.kind,
        title: draft.title,
      });
      setFailed(false);
      setDraft(null);
    } catch {
      setFailed(true);
    }
  };
  const remove = async (ev: LifeEventRow) => {
    await deleteLifeEvent(ev.id);
    if (draft?.id === ev.id) setDraft(null);
    setRemoved(ev);
  };
  const undo = async () => {
    if (!removed) return;
    const { id, profileId, when, kind, title } = removed;
    setRemoved(null);
    await saveLifeEvent({ id, profileId, when, kind, ...(title ? { title } : {}) });
  };

  const list = placed ?? [];
  const shown = whole ? list : list.slice(0, FIRST);
  const empty = placed !== undefined && list.length === 0;
  // "Removed … Undo" stands where the event stood, so it is seen without scrolling to the end of the list.
  const undoAt = removed ? shown.findIndex((p) => p.ev.when > removed.when) : -1;
  const undoRow = removed ? (
    <li key="undo" className="tml-undo" role="status">
      <span>Removed “{eventHead(removed)}”.</span>
      <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={() => void undo()}>
        Undo
      </button>
    </li>
  ) : null;

  return (
    <section className="v-card tml-evs" aria-labelledby="tml-evs-h">
      <h2 id="tml-evs-h" className="tml-h">
        Your events
      </h2>
      {tally ? (
        <div className="tml-tally">
          <p className="tml-tally__n">{tallyWords(tally.fits, tally.judged)}.</p>
          <p className="tml-tally__s">
            A mirror, not proof: the rule is broad, and by chance alone about {tally.chance} of {tally.judged} would fall this way.
            {timeKnown ? "" : " Without a birth time only the planets' natural meanings could be used."}
          </p>
        </div>
      ) : placed === undefined ? null : (
        <p className="tml-lede">
          {empty
            ? "Add a turning point you remember, and see which chapter it fell in and whether tradition would have linked that time with it."
            : "Each turning point is placed in the chapter it fell in."}
        </p>
      )}

      {shown.length || removed ? (
        <ul className="tml-evlist" aria-label="Your events, earliest first">
          {shown.flatMap(({ ev, at, fit }, i) => {
            const head = eventHead(ev);
            return [
              i === undoAt ? undoRow : null,
              <li key={ev.id} className="tml-ev">
                <div className="tml-ev__main">
                  <p className="tml-ev__h">
                    {head}
                    {ev.title ? <span className="tml-ev__title"> · {ev.title}</span> : null}
                  </p>
                  {at && fit ? (
                    <>
                      <p className="tml-ev__where">
                        {periodWords(chapters, at)} · age {ageAt(at.atMs, birthMs)}
                      </p>
                      <p className="tml-ev__why">
                        <span className={`v-chip${fit.fits ? " v-chip--good" : ""}`}>
                          {fit.fits ? "✓ Fits" : fit.judged ? "Not singled out" : "Placed"}
                        </span>{" "}
                        {verdictWords(fit, ev.kind)}
                        {at.exact || !fit.judged ? "" : " The date crosses a change of sub-chapter: add the month to place it more surely."}
                      </p>
                    </>
                  ) : (
                    <p className="tml-ev__where">This date lies outside the life the chapters cover, so it is not placed.</p>
                  )}
                </div>
                <div className="tml-ev__acts">
                  <button type="button" className="v-link" aria-label={`Change ${head}`} onClick={() => edit(ev)}>
                    Change
                  </button>
                  <button type="button" className="v-link" aria-label={`Remove ${head}`} onClick={() => void remove(ev)}>
                    Remove
                  </button>
                </div>
              </li>,
            ];
          })}
          {undoAt < 0 ? undoRow : null}
        </ul>
      ) : null}
      {!whole && list.length > FIRST ? (
        <button type="button" className="v-link tml-more" onClick={() => setWhole(true)}>
          Show all {list.length} events
        </button>
      ) : null}

      <form
        hidden={placed === undefined}
        className="tml-add"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <fieldset className="tml-kinds">
          <legend>
            {draft?.id
              ? "Change this event"
              : draft
                ? "What kind of turning point?"
                : empty
                  ? "Start with one, for example"
                  : "Add a turning point"}
          </legend>
          {(empty && !draft ? (["work", "move"] as const) : LIFE_EVENT_KINDS).map((k) => (
            <button key={k} type="button" aria-pressed={draft?.kind === k} onClick={() => start(k)}>
              {empty && !draft ? (k === "work" ? "Started work" : "Moved city") : KIND_LABEL[k]}
            </button>
          ))}
          {empty && !draft ? (
            <button type="button" aria-pressed={false} onClick={() => start("other")}>
              Something else
            </button>
          ) : null}
        </fieldset>
        {draft ? (
          <div className="tml-form">
            <label className="tml-f">
              <span>Year</span>
              <select
                ref={yearRef}
                className="v-select"
                required
                value={draft.year}
                onChange={(e) => setDraft({ ...draft, year: e.target.value })}
              >
                <option value="">Choose</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="tml-f">
              <span>Month, if you remember</span>
              <select className="v-select" value={draft.month} onChange={(e) => setDraft({ ...draft, month: e.target.value })}>
                <option value="">Not sure</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={String(i + 1).padStart(2, "0")}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label className="tml-f tml-f--wide">
              <span>A few words, if you like</span>
              <input
                className="v-input"
                type="text"
                maxLength={LIFE_EVENT_TITLE_MAX}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                autoComplete="off"
              />
            </label>
            {failed ? (
              <p className="v-error tml-f--wide" role="alert">
                This could not be saved. Please try again.
              </p>
            ) : null}
            <div className="v-actions tml-f--wide">
              <button type="submit" className="v-btn v-btn--sm" disabled={!draft.year}>
                {draft.id ? "Save the change" : "Save"}
              </button>
              <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={() => setDraft(null)}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </form>

      <details className="tml-how">
        <summary>How this is judged</summary>
        <div className="tml-how__body">
          <p>
            One simple rule, the same for every event. Tradition would link a period with a matter when the planet of the chapter, or of the
            sub-chapter inside it,
          </p>
          <ol>
            <li>is the natural significator of that matter (Venus for partnership, Jupiter for children), or</li>
            <li>rules the house of that matter in this chart, or</li>
            <li>sits in that house, or</li>
            <li>
              casts its full aspect on that house: the 7th from itself for every planet, and also the 4th and 8th for Mars, the 5th and 9th
              for Jupiter, the 3rd and 10th for Saturn. Rahu and Ketu are given no aspect, because the schools differ.
            </li>
          </ol>
          {timeKnown ? null : <p>The houses need the rising sign, so without a birth time only the first line is used.</p>}
          <table className="tml-rule">
            <caption className="vh">What each kind of event is judged by</caption>
            <thead>
              <tr>
                <th scope="col">Event</th>
                <th scope="col">Houses</th>
                <th scope="col">Significators</th>
              </tr>
            </thead>
            <tbody>
              {LIFE_EVENT_KINDS.map((k) => {
                const m = MATTERS[k];
                return m ? (
                  <tr key={k}>
                    <th scope="row">{KIND_LABEL[k]}</th>
                    <td>{joinAnd(m.houses.map((h) => ORDINAL(h)))}</td>
                    <td>{joinAnd(m.karakas.map((g) => planet(g)))}</td>
                  </tr>
                ) : null;
              })}
            </tbody>
          </table>
          <p>
            The 4th house for schooling, the 12th house for living far from the birthplace, and Rahu for far places are widely taught
            conventions rather than lines of one classical text. “Something else” is placed but not judged.
          </p>
          <p>
            Any such rule covers a large part of every life, which is why the tally also says what chance alone would give. Tradition offers
            this for reflection; choices and circumstances decide what happens.
          </p>
          <p className="v-small v-muted">
            Sources: chapters, {CITATIONS.dasha.text} {CITATIONS.dasha.ref}; houses, {CITATIONS.houses.ref}; significators,{" "}
            {CITATIONS.karakas.ref} and the planets' natural meanings as every school gives them; aspects, {CITATIONS.aspects.ref}.
          </p>
        </div>
      </details>
    </section>
  );
}
