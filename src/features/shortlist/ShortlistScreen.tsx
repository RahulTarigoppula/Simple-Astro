// Compare matches, #/shortlist and #/shortlist/:id: one person in the middle, everyone else saved on
// the device read against them the way the Match screen reads a pair, ranked, and two or three of them
// side by side. Every word of judgement, number and Kuja doṣa line here is the engine's (milan(),
// bondReading()); this screen only orders and lays them out.
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useActiveProfile, useProfiles, useSettingsLoaded } from "../../app/hooks";
import { SegPill, useKeepInView } from "../../components/ui/gesture/SegPill";
import { useSwipe } from "../../components/ui/gesture/useSwipe";
import { Reveal } from "../../components/ui/Motion";
import { ChevronLeft, ChevronRight, Page, Section } from "../../components/ui/Page";
import { Avatar, birthLine } from "../../components/ui/PersonChip";
import { Sheet } from "../../components/ui/Sheet";
import type { Profile } from "../../engine/types";
import { haptics } from "../../platform/haptics";
import { BAND_WORD, ORDER_NOTE } from "../milan/BondCard";
import { fmtPts } from "../milan/rules";
import { ShortlistSky, SKY_MAX } from "./ShortlistSky";
import {
  bandSentence,
  type Entry,
  firstName,
  HONEST_LINE,
  kujaLabel,
  LEVEL_TONE,
  LEVEL_WORD,
  rank,
  SORTS,
  type SortKey,
  scoreTone,
} from "./shortlist";
import { type ShortlistRow, useShortlist } from "./useShortlist";
import "./shortlist.css";

/** Three is the most that reads side by side on a desk. */
const MAX_COMPARE = 3;
const ADD_LINE =
  "Only a name, the birth date, the birth time and the birth place are needed. About a minute; everything stays on this device.";

/** Keyed by the person, so choosing someone else starts a fresh comparison. */
export default function ShortlistRoute() {
  const { id } = useParams();
  return <ShortlistScreen key={id ?? ""} />;
}

function Hero({ children }: { children: React.ReactNode }) {
  return (
    <section className="sl-hero" aria-labelledby="sl-h">
      {children}
    </section>
  );
}

function LoadingHero() {
  return (
    <Hero>
      <div className="sl-hero__text">
        <h1 id="sl-h" className="sl-hero__eyebrow">
          Compare matches
        </h1>
      </div>
    </Hero>
  );
}

function ShortlistScreen() {
  const { id } = useParams();
  const profiles = useProfiles();
  const active = useActiveProfile();
  const settings = useSettingsLoaded();

  if (profiles === undefined || active === undefined) {
    return (
      <Page label="Compare matches" back wide sky="dusk" hero={<LoadingHero />}>
        <div className="v-sk" role="status" aria-busy="true">
          <span className="v-sk__label">Reading the charts…</span>
          <div className="v-sk--card" aria-hidden="true">
            <i className="v-sk--line" style={{ "--w": "40%" } as React.CSSProperties} />
            <i className="v-sk--line" />
            <i className="v-sk--line" style={{ "--w": "74%" } as React.CSSProperties} />
          </div>
        </div>
      </Page>
    );
  }

  const asked = id ? (profiles.find((p) => p.id === id) ?? null) : null;
  const person = asked ?? active;
  if (!person) return <Nobody />;
  return <Shortlist person={person} profiles={profiles} missing={!!id && !asked} settings={settings} />;
}

/** Nobody is saved at all. */
function Nobody() {
  const hero = (
    <Hero>
      <div className="sl-hero__text">
        <p className="sl-hero__eyebrow">Compare matches</p>
        <h1 id="sl-h" className="sl-hero__title">
          Several matches, side by side
        </h1>
        <p className="sl-hero__sub">
          Add the person this is for, then the people the family is considering. Each one is read against them the traditional way.
        </p>
        <div className="v-actions sl-hero__actions">
          <Link to="/leaf/new" className="v-btn">
            Add the first person
          </Link>
        </div>
        <p className="sl-hero__small">{ADD_LINE}</p>
      </div>
    </Hero>
  );
  return (
    <Page label="Compare matches" back wide hero={hero} sky="dusk">
      <WhatYouGet />
      <p className="v-foot">{HONEST_LINE}</p>
    </Page>
  );
}

function WhatYouGet() {
  return (
    <div className="v-card">
      <h2 className="v-card__title">What this screen shows</h2>
      <ul className="v-ticks sl-ticks">
        <li>Everyone you add, ordered by how the two charts fit: a word, a score out of 100 and the traditional 36 points.</li>
        <li>The five things people ask about: understanding, companionship, trust, closeness and family.</li>
        <li>Two or three people side by side, and a report of any match to print and hand over.</li>
      </ul>
    </div>
  );
}

function AddPerson({ lead }: { lead: string }) {
  return (
    <div className="v-card sl-add">
      <div>
        <h2 className="v-card__title">{lead}</h2>
        <p className="v-card__sub">{ADD_LINE}</p>
      </div>
      <Link to="/leaf/new" className="v-btn v-btn--ghost">
        Add a person
      </Link>
    </div>
  );
}

function CheckMark({ on }: { on: boolean }) {
  return (
    <svg className="sl-check" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" data-on={on ? "" : undefined}>
      <rect x="3" y="3" width="18" height="18" rx="6" />
      {on ? <path d="M7.5 12.5l3 3 6-6.5" /> : null}
    </svg>
  );
}

/** The five everyday headings as five small meters. */
function Parts({ e, sort, words }: { e: Entry; sort: SortKey; words?: boolean }) {
  return (
    <ul className={`sl-parts${words ? " sl-parts--words" : ""}`}>
      {e.bond.parts.map((p) => (
        <li key={p.id} data-tone={LEVEL_TONE[p.level]} className={sort === p.id ? "is-sort" : undefined}>
          <span className="sl-parts__l">{p.label}</span>
          <span className="v-meter" role="img" aria-label={`${p.label}: ${LEVEL_WORD[p.level]}, ${p.score} out of 100`}>
            <span style={{ width: `${Math.max(4, p.score)}%` }} />
          </span>
          <span className="sl-parts__w" aria-hidden="true">
            {words ? LEVEL_WORD[p.level] : p.score}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Verdict({ e }: { e: Entry }) {
  return (
    <p className="sl-verdict" data-tone={scoreTone(e.bond.score)}>
      <b className="sl-verdict__w">{BAND_WORD[e.r.band]}</b>
      <span className="sl-verdict__n">
        <b>{e.bond.score}</b> of 100
      </span>
    </p>
  );
}

function Trad({ e }: { e: Entry }) {
  return (
    <p className="sl-trad">
      <b>{fmtPts(e.r.total)} of 36</b> by tradition
      {e.porutham ? (
        <>
          {" "}
          · South Indian check:{" "}
          <b>
            {e.porutham.pass} of {e.porutham.of}
          </b>{" "}
          agree
        </>
      ) : null}
    </p>
  );
}

function Kuja({ e, both }: { e: Entry; both?: boolean }) {
  return (
    <p className="sl-kuja">
      <b>Kuja doṣa</b> <span className="v-muted">(Manglik)</span>: {e.bond.manglik}
      {both ? (
        <span className="sl-kuja__each">
          {firstName(e.profile.name)}: {kujaLabel(e.r.manglik.b)}.
        </span>
      ) : null}
    </p>
  );
}

interface CardProps {
  person: Profile;
  row: ShortlistRow;
  sort: SortKey;
  chosen: boolean;
  full: boolean;
  canCompare: boolean;
  onToggle: () => void;
}

function Card({ person, row, sort, chosen, full, canCompare, onToggle }: CardProps) {
  const p = row.profile;
  const e = row.entry;
  if (e === undefined) {
    return (
      <li className="v-card sl-card" aria-busy="true">
        <div className="sl-card__head">
          <Avatar name={p.name} size={44} />
          <div className="sl-card__who">
            <h3>{p.name}</h3>
            <p>Reading the two charts…</p>
          </div>
        </div>
        <div className="sl-card__wait" aria-hidden="true">
          <i className="v-sk--line" style={{ "--w": "46%" } as React.CSSProperties} />
          <i className="v-sk--line" />
          <i className="v-sk--line" style={{ "--w": "70%" } as React.CSSProperties} />
        </div>
      </li>
    );
  }
  if (e === null) {
    return (
      <li className="v-card sl-card">
        <div className="sl-card__head">
          <Avatar name={p.name} size={44} />
          <div className="sl-card__who">
            <h3>{p.name}</h3>
            <p>This match could not be worked out. Check the birth details of both people.</p>
          </div>
        </div>
        <div className="v-actions sl-card__actions">
          <Link to={`/leaf/${p.id}/edit`} className="v-btn v-btn--ghost v-btn--sm">
            Check {firstName(p.name)}'s details
          </Link>
        </div>
      </li>
    );
  }
  return (
    <li className="v-card sl-card" data-chosen={chosen ? "" : undefined}>
      <div className="sl-card__head">
        <Avatar name={p.name} size={44} />
        <div className="sl-card__who">
          <h3>{p.name}</h3>
          <p>{birthLine(p)}</p>
        </div>
      </div>
      <Verdict e={e} />
      <Trad e={e} />
      <Parts e={e} sort={sort} />
      <Kuja e={e} />
      <div className="v-actions sl-card__actions">
        <Link to={`/milan/${person.id}/${p.id}`} className="v-btn v-btn--ghost v-btn--sm" aria-label={`Open the full match with ${p.name}`}>
          Open the full match
        </Link>
        {canCompare ? (
          <button
            type="button"
            className="v-btn v-btn--quiet v-btn--sm sl-pick"
            aria-pressed={chosen}
            aria-label={`Compare ${p.name}`}
            disabled={full && !chosen}
            onClick={onToggle}
          >
            <CheckMark on={chosen} />
            Compare
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** Two or three people in columns on a desk; one card at a time, swiped, on a phone. */
function Compare({ person, entries, sort, onBack }: { person: Profile; entries: readonly Entry[]; sort: SortKey; onBack: () => void }) {
  const [at, setAt] = useState(0);
  const n = entries.length;
  const cur = Math.min(at, n - 1);
  const go = (d: number) => {
    const next = Math.min(n - 1, Math.max(0, cur + d));
    if (next === cur) return;
    haptics.selection();
    setAt(next);
  };
  const swipe = useSwipe({ onLeft: () => go(1), onRight: () => go(-1) });
  const shown = entries[cur];
  return (
    <section className="sl-cmp" aria-labelledby="sl-cmp-h">
      <Section
        id="sl-cmp-h"
        title="Side by side"
        note={`Each read with ${firstName(person.name)}.`}
        action={
          <button type="button" className="v-link" onClick={onBack}>
            Back to the list
          </button>
        }
      />
      <div className="sl-cmp__cols v-swipe" data-n={n} {...swipe}>
        {entries.map((e, i) => (
          <article key={e.profile.id} className={`v-card sl-col${i === cur ? " is-on" : ""}`} aria-label={e.profile.name}>
            <div className="sl-card__head">
              <Avatar name={e.profile.name} size={44} />
              <div className="sl-card__who">
                <h3>{e.profile.name}</h3>
                <p>{birthLine(e.profile)}</p>
              </div>
            </div>
            <Verdict e={e} />
            <p className="sl-col__head">{e.bond.headline}</p>
            <Trad e={e} />
            <Parts e={e} sort={sort} words />
            <Kuja e={e} both />
            <div className="sl-col__links">
              <Link to={`/milan/${person.id}/${e.profile.id}`} className="v-btn v-btn--ghost v-btn--sm v-btn--block">
                Open the full match
              </Link>
              <Link to={`/match-report/${person.id}/${e.profile.id}`} className="v-btn v-btn--quiet v-btn--sm v-btn--block">
                Report to print
              </Link>
            </div>
          </article>
        ))}
      </div>
      <div className="sl-cmp__nav">
        <button type="button" className="v-iconbtn" aria-label="Previous person" disabled={cur === 0} onClick={() => go(-1)}>
          <ChevronLeft />
        </button>
        <p aria-live="polite">
          <b>{shown ? firstName(shown.profile.name) : ""}</b> · {cur + 1} of {n}
          <span className="sl-cmp__hint">Swipe to see the next person</span>
        </p>
        <button type="button" className="v-iconbtn" aria-label="Next person" disabled={cur === n - 1} onClick={() => go(1)}>
          <ChevronRight size={20} />
        </button>
      </div>
      <p className="sl-honest">{HONEST_LINE}</p>
    </section>
  );
}

interface ShortlistProps {
  person: Profile;
  profiles: Profile[];
  missing: boolean;
  settings: ReturnType<typeof useSettingsLoaded>;
}

function Shortlist({ person, profiles, missing, settings }: ShortlistProps) {
  const navigate = useNavigate();
  const [sort, setSort] = useState<SortKey>("overall");
  const [picked, setPicked] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  useKeepInView(sortRef, sort);

  const candidates = useMemo(() => profiles.filter((p) => p.id !== person.id), [profiles, person.id]);
  const rows = useShortlist(person, candidates, settings);
  const who = firstName(person.name);

  const entries = rows.flatMap((r) => (r.entry ? [r.entry] : []));
  const overall = rank(entries, "overall");
  const ranked = sort === "overall" ? overall : rank(entries, sort);
  const order = new Map(ranked.map((e, i) => [e.profile.id, i]));
  // read matches first, in order; the ones still being read, then the ones that could not be, keep their place under them
  const sorted = [...rows].sort((a, b) => {
    const ka = a.entry ? (order.get(a.profile.id) ?? 0) : a.entry === undefined ? 1e6 : 2e6;
    const kb = b.entry ? (order.get(b.profile.id) ?? 0) : b.entry === undefined ? 1e6 : 2e6;
    return ka - kb;
  });
  const settled = rows.length > 0 && rows.every((r) => r.entry !== undefined);
  const chosen = ranked.filter((e) => picked.includes(e.profile.id));
  const showCompare = comparing && chosen.length >= 2;
  const sortLabel = SORTS.find((s) => s.id === sort)?.label ?? "Overall";

  const toggle = (id: string) => {
    haptics.selection();
    setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : now.length >= MAX_COMPARE ? now : [...now, id]));
  };

  const sentence = settled && overall.length ? bandSentence(person.name, overall) : null;
  const top = overall[0];
  const skyLabel = overall.length
    ? `${who} in the middle. ${overall
        .slice(0, SKY_MAX)
        .map((e) => `${e.profile.name}: ${BAND_WORD[e.r.band]}, ${e.bond.score} of 100`)
        .join(". ")}. A nearer, brighter disc is a higher score.`
    : `${who} in the middle; nobody to compare yet.`;

  const forButton = (
    <button
      type="button"
      className="sl-for"
      aria-haspopup="dialog"
      aria-label={`Who is this for: ${person.name}. Change`}
      onClick={() => setChoosing(true)}
    >
      <span className="sl-for__k">Who is this for</span>
      <span className="sl-for__v">
        {person.name}
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </span>
    </button>
  );

  const hero = (
    <Hero>
      <div className="sl-hero__text">
        <p className="sl-hero__eyebrow">Compare matches</p>
        {candidates.length === 0 ? (
          <>
            <h1 id="sl-h" className="sl-hero__title">
              Add the people {who}'s family is considering
            </h1>
            <p className="sl-hero__sub">
              Only {who} is saved so far. Add one more person and their match appears here; add several and they stand side by side.
            </p>
            <div className="v-actions sl-hero__actions">
              <Link to="/leaf/new" className="v-btn">
                Add a person
              </Link>
            </div>
            <p className="sl-hero__small">{ADD_LINE}</p>
          </>
        ) : (
          <>
            <h1 id="sl-h" className="sl-hero__title">
              {sentence ? sentence.title : settled ? `Matches for ${who}` : "Reading the charts…"}
            </h1>
            <p className="sl-hero__sub">
              {sentence
                ? top && overall.length > 1
                  ? `${BAND_WORD[top.r.band]}, ${top.bond.score} of 100. ${sentence.sub}`
                  : sentence.sub
                : settled
                  ? "No match could be worked out. Check the birth details below."
                  : " "}
            </p>
            {forButton}
          </>
        )}
      </div>
      <div className="sl-hero__pic">
        <ShortlistSky
          person={person.name}
          bodies={overall.map((e) => ({ id: e.profile.id, name: e.profile.name, score: e.bond.score }))}
          label={skyLabel}
        />
        {overall.length > SKY_MAX ? (
          <p className="sl-hero__small sl-hero__small--pic">
            The picture shows the {SKY_MAX} nearest; all {overall.length} are in the list.
          </p>
        ) : null}
      </div>
    </Hero>
  );

  const sheet = (
    <Sheet open={choosing} onClose={() => setChoosing(false)} label="Who is this for">
      {choosing ? (
        <div className="v-people">
          <h2>Who is this for?</h2>
          <div className="v-people__list" role="radiogroup" aria-label="Choose a person">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={p.id === person.id}
                className="v-people__one"
                onClick={() => {
                  haptics.selection();
                  setChoosing(false);
                  if (p.id !== person.id) navigate(`/shortlist/${p.id}`, { replace: true });
                }}
              >
                <Avatar name={p.name} size={40} />
                <span>
                  <span className="t">{p.name}</span>
                  <span className="s">{birthLine(p)}</span>
                </span>
              </button>
            ))}
          </div>
          <Link to="/leaf/new" className="v-btn v-btn--ghost v-btn--block">
            + Add a person
          </Link>
        </div>
      ) : null}
    </Sheet>
  );

  if (candidates.length === 0) {
    return (
      <Page label="Compare matches" back wide hero={hero} sky="dusk">
        {missing ? <div className="v-note v-note--warn">That person is no longer saved. Showing {person.name} instead.</div> : null}
        <WhatYouGet />
        <p className="v-foot">{HONEST_LINE}</p>
        {sheet}
      </Page>
    );
  }

  return (
    <Page label="Compare matches" back wide hero={hero} sky="dusk">
      {missing ? <div className="v-note v-note--warn">That person is no longer saved. Showing {person.name} instead.</div> : null}

      {showCompare ? (
        <Compare
          key={chosen.map((e) => e.profile.id).join("|")}
          person={person}
          entries={chosen}
          sort={sort}
          onBack={() => setComparing(false)}
        />
      ) : (
        <Reveal i={0} className="sl-block">
          <Section
            title={`Compared with ${who}`}
            note={sort === "overall" ? "Highest overall score first." : `Highest ${sortLabel.toLowerCase()} score first.`}
          />
          {rows.length > 1 ? (
            <div ref={sortRef} className="v-seg v-seg--pill sl-sort" role="group" aria-label="Sort by" data-noswipe="">
              {SORTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={sort === s.id}
                  onClick={() => {
                    haptics.selection();
                    setSort(s.id);
                  }}
                >
                  {sort === s.id ? <SegPill id="sl-sort" /> : null}
                  {s.label}
                </button>
              ))}
            </div>
          ) : null}
          {entries.length > 1 ? (
            <div className="sl-bar" aria-live="polite">
              {chosen.length >= 2 ? (
                <>
                  <button type="button" className="v-btn" onClick={() => setComparing(true)}>
                    Compare {chosen.length} side by side
                  </button>
                  <button type="button" className="v-btn v-btn--quiet v-btn--sm" onClick={() => setPicked([])}>
                    Clear
                  </button>
                  {chosen.length >= MAX_COMPARE ? <span className="sl-bar__t">Three is the most that fit side by side.</span> : null}
                </>
              ) : (
                <span className="sl-bar__t">
                  {chosen.length === 1
                    ? `${firstName(chosen[0]?.profile.name ?? "")} is ticked. Tick one or two more to see them side by side.`
                    : "Tick Compare on two or three people to see them side by side."}
                </span>
              )}
            </div>
          ) : null}
          <ul className="sl-list">
            {sorted.map((row) => (
              <Card
                key={row.profile.id}
                person={person}
                row={row}
                sort={sort}
                chosen={picked.includes(row.profile.id)}
                full={chosen.length >= MAX_COMPARE}
                canCompare={entries.length > 1}
                onToggle={() => toggle(row.profile.id)}
              />
            ))}
          </ul>
          <p className="sl-honest">{HONEST_LINE}</p>
        </Reveal>
      )}

      <Reveal i={1} className="sl-block">
        <AddPerson lead={candidates.length === 1 ? "Add more people to compare" : "Add another person"} />
      </Reveal>

      <details className="v-fold">
        <summary>
          <span>
            How this is worked out
            <span className="v-fold__s">The same reading as the Match screen, once for each person</span>
          </span>
        </summary>
        <div className="v-fold__body sl-how">
          <p>
            Each person is read with {who} the way families have matched horoscopes for centuries: the eight tests of Guṇa Milan (Aṣṭakūṭa)
            from the two Moons, 36 points in all. The score out of 100 is those 36 points as a percentage, and the five headings regroup the
            same eight tests.
          </p>
          <p>
            {ORDER_NOTE} Here {who} is always the first person. Kuja doṣa (Manglik) is shown beside the score, never added to it. The South
            Indian check (poruttham) is shown when either person follows the Telugu or Tamil tradition.
          </p>
          <p className="v-muted">
            The school of tables and the Bhakūṭa exception follow <Link to="/drawer">Settings</Link>, as on the Match screen. Open a full
            match to see every test, its rule and its source.
          </p>
        </div>
      </details>

      <p className="v-foot">
        Read from two Moons at a time. It is tradition, not a prediction about real people. Respect, kindness and effort decide the rest.
        Everything was worked out on this device.
      </p>
      {sheet}
    </Page>
  );
}
