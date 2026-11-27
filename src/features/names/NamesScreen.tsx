// Names for a baby: the opening sound tradition gives the quarter of the birth star, and names in
// everyday use that begin with it. Two ways in: a saved person (their chart gives the star and the
// quarter), or a star chosen by hand. The band is the star's own stretch of sky, cut into its four
// quarters. The list of names is a separate chunk, fetched after the frame is on screen.
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { usePatri, useProfiles, useSettings } from "../../app/hooks";
import { Reveal } from "../../components/ui/Motion";
import { Page, Section } from "../../components/ui/Page";
import { Sheet } from "../../components/ui/Sheet";
import type { BabyName, NameGender } from "../../data/names";
import { nakName } from "../../data/regional";
import { NAKSHATRA_NAMES } from "../../data/tables/names";
import { moonTransitAt } from "../../engine/gochar";
import { alsoReadAs, NAME_SOUNDS, nameSounds } from "../../engine/namesounds";
import { nameNumber } from "../../engine/profile";
import { NameSky } from "./NameSky";
import { shareText, type TextShare, useJoinedChoice, useShortlist } from "./shortlist";
import "./names.css";

type Lib = typeof import("../../data/names");
type Pada = 1 | 2 | 3 | 4;
type Filter = "all" | NameGender;

const PADAS: readonly Pada[] = [1, 2, 3, 4];
const FILTERS: ReadonlyArray<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "girl", label: "Girl" },
  { id: "boy", label: "Boy" },
  { id: "either", label: "Either" },
];
const GENDER_WORD: Record<NameGender, string> = { girl: "girl", boy: "boy", either: "girl or boy" };
const STEP = 24;
const TITLE = "Names for a baby";

let libReady: Lib | null = null;
/** The list of names, fetched once after the screen is up (it is large and never in the first load). */
function useNames(): Lib | null {
  const [lib, setLib] = useState<Lib | null>(libReady);
  useEffect(() => {
    if (lib) return;
    let live = true;
    import("../../data/names")
      .then((m) => {
        libReady = m;
        if (live) setLib(m);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [lib]);
  return lib;
}

const asStar = (s: string | null): number | null => {
  if (s === null || !/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 0 && n < 27 ? n : null;
};
const asPada = (s: string | null): Pada | null => (s === "1" || s === "2" || s === "3" || s === "4" ? (Number(s) as Pada) : null);

/** Every quarter a sound belongs to: "Uttara Phalgunī, quarter 3". */
function quartersOf(sound: string): string[] {
  const out: string[] = [];
  NAME_SOUNDS.forEach((row, nak) => {
    row.forEach((s, i) => {
      if (s === sound) out.push(`${NAKSHATRA_NAMES[nak] ?? ""}, quarter ${i + 1}`);
    });
  });
  return out;
}

/** Arrow keys move the choice inside a radiogroup, as they do between native radios. */
function onArrows<T>(e: React.KeyboardEvent<HTMLElement>, ids: readonly T[], current: T, choose: (id: T) => void) {
  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  const at = (ids.indexOf(current) + step + ids.length) % ids.length;
  const next = ids[at];
  if (next === undefined) return;
  choose(next);
  e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[at]?.focus();
}

function Heart({ on, size = 20 }: { on: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={on ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z" />
    </svg>
  );
}

function NameButton({
  n,
  hearted,
  showSound,
  onOpen,
  onHeart,
}: {
  n: BabyName;
  hearted: boolean;
  showSound?: boolean;
  onOpen: (n: BabyName) => void;
  onHeart: (name: string) => void;
}) {
  const how = n.joined ? `opens ${n.joined}` : showSound ? `begins with ${n.readAs ?? n.sound}` : "";
  return (
    <div className="nm-cell">
      <button type="button" className="nm-name" aria-haspopup="dialog" onClick={() => onOpen(n)}>
        <span className="nm-name__n">{n.name}</span>
        <span className="nm-name__d">
          <span lang="hi">{n.deva}</span> · {how && showSound ? how : GENDER_WORD[n.gender]}
          {how && !showSound ? ` · ${how}` : ""}
        </span>
        <span className="nm-name__m">{n.meaning}</span>
      </button>
      <button
        type="button"
        className={hearted ? "nm-heart is-on" : "nm-heart"}
        aria-pressed={hearted}
        aria-label={hearted ? `Take ${n.name} off the shortlist` : `Add ${n.name} to the shortlist`}
        onClick={() => onHeart(n.name)}
      >
        <Heart on={hearted} size={19} />
      </button>
    </div>
  );
}

/** Girl and Boy also show the names used for either. */
const ofGender = (n: BabyName, f: Filter) => f === "all" || n.gender === f || (f !== "either" && n.gender === "either");

const SHARE_WORD: Record<TextShare, string> = {
  shared: "Shared.",
  copied: "Copied. Paste it into a message.",
  cancelled: "",
  failed: "This device would not share or copy the list. Select the names and copy them by hand.",
};

export default function NamesScreen() {
  const { id } = useParams();
  const [search, setSearch] = useSearchParams();
  const profiles = useProfiles();
  const settings = useSettings();
  const person = id ? (profiles?.find((p) => p.id === id) ?? null) : null;
  const { patri, error } = usePatri(person, settings.preset);
  const chart = person && patri && patri.profileId === person.id ? patri : null;
  const lib = useNames();

  // With no person and no star chosen, start where the Moon is at this moment.
  const [now] = useState(() => {
    try {
      const m = moonTransitAt(Date.now(), settings.preset);
      return { nak: m.nakshatra, pada: m.pada };
    } catch {
      return { nak: 3, pada: 1 as Pada };
    }
  });
  const starParam = asStar(search.get("star"));
  const padaParam = asPada(search.get("q"));
  // In a person's view the quarter can be changed to see the star's other sounds; the star is theirs.
  const [picked, setPicked] = useState<{ id: string; pada: Pada } | null>(null);

  const byHand = !person;
  const fromNow = byHand && starParam === null;
  const birth = chart ? { nak: chart.grahas.MO.nakshatra, pada: chart.grahas.MO.pada } : null;
  const nak = birth ? birth.nak : (starParam ?? now.nak);
  const pada: Pada = birth
    ? picked && picked.id === person?.id
      ? picked.pada
      : birth.pada
    : (padaParam ?? (starParam === null ? now.pada : 1));
  const sounds = nameSounds(nak, pada);
  const sound = sounds.own;
  const waiting = profiles === undefined || (!!person && !chart && !error);
  const unread = !!person && !chart && !!error;

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(STEP);
  // A thin sound can be swapped for its nearest one without changing the star.
  const [via, setVia] = useState<{ from: string; to: string } | null>(null);
  const listSound = via && via.from === sound ? via.to : sound;
  const [open, setOpen] = useState<BabyName | null>(null);
  const [shareNote, setShareNote] = useState("");
  const shortlist = useShortlist(person?.id);
  const [withJoined, setWithJoined] = useJoinedChoice();

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new sound starts the list from its top
  useEffect(() => {
    setShown(STEP);
  }, [listSound, filter, query]);

  const choosePada = (p: Pada) => {
    if (person) setPicked({ id: person.id, pada: p });
    else setSearch({ star: String(nak), q: String(p) }, { replace: true });
  };
  const chooseStar = (n: number) => setSearch({ star: String(n), q: "1" }, { replace: true });

  const info = useMemo(() => (lib ? lib.namesFor(sound) : null), [lib, sound]);
  const listed = useMemo(() => (lib ? lib.namesFor(listSound).names : []), [lib, listSound]);
  const q = query.trim();
  const matches = useMemo(() => {
    if (!lib) return [];
    return lib.searchNames(
      listed.filter((n) => ofGender(n, filter)),
      q,
    );
  }, [lib, listed, filter, q]);
  // Names that open with a joined sound (Pr, Shr, Kr) are no part of the old table: a separate, optional group.
  const joinedHere = useMemo(() => (lib ? lib.joinedFor(listSound) : []), [lib, listSound]);
  const joinedShown = useMemo(() => {
    if (!lib || !withJoined) return [];
    return lib.searchNames(
      joinedHere.filter((n) => ofGender(n, filter)),
      q,
    );
  }, [lib, withJoined, joinedHere, filter, q]);
  // Many almanacs read the five Va sounds as Ba: those names sit under the same sound, in a group of their own.
  const readAs = alsoReadAs(listSound);
  const alsoHere = useMemo(() => (lib ? lib.alsoReadFor(listSound) : []), [lib, listSound]);
  const alsoShown = useMemo(() => {
    if (!lib) return [];
    return lib.searchNames(
      alsoHere.filter((n) => ofGender(n, filter)),
      q,
    );
  }, [lib, alsoHere, filter, q]);
  const joinedOpenings = [...new Set(joinedHere.map((n) => n.joined ?? ""))].slice(0, 3).join(", ");
  const elsewhere = useMemo(() => {
    if (!lib || q.length < 2) return [];
    return lib.searchNames(
      [
        ...lib.ALL_NAMES.filter((n) => n.sound !== listSound),
        ...lib.B_NAMES.filter((n) => n.sound !== listSound),
        ...lib.JOINED_NAMES.filter((n) => !withJoined || n.sound !== listSound),
      ],
      q,
    );
  }, [lib, listSound, q, withJoined]);
  const elsewhereShown = elsewhere.filter((n) => ofGender(n, filter)).slice(0, 8);

  const hearted = useMemo(() => {
    if (!lib) return [];
    const byName = new Map([...lib.ALL_NAMES, ...lib.B_NAMES, ...lib.JOINED_NAMES].map((n) => [n.name, n]));
    return shortlist.list.map((name) => byName.get(name)).filter((n): n is BabyName => !!n);
  }, [lib, shortlist.list]);

  const starName = person ? nakName(nak, person.tradition) : (NAKSHATRA_NAMES[nak] ?? "");
  const starPlain = NAKSHATRA_NAMES[nak] ?? "";
  const starBoth = starName === starPlain ? starPlain : `${starName} (${starPlain})`;
  const isBirthQuarter = !!birth && pada === birth.pada;

  const share = async () => {
    const lines = hearted.map((n) => `${n.name} (${n.deva}): ${n.meaning}`);
    const head = person ? `Names we like for ${person.name}` : "Names we like";
    const out = await shareText(head, `${head}\n\n${lines.join("\n")}`);
    setShareNote(SHARE_WORD[out]);
  };

  const who = waiting
    ? person
      ? `Reading ${person.name}'s chart…`
      : "Reading…"
    : person && birth
      ? `For ${person.name} · Moon in ${starBoth}, quarter ${birth.pada}`
      : fromNow
        ? `The Moon is in ${starPlain}, quarter ${now.pada}, right now`
        : `${starPlain}, quarter ${pada}`;

  const hero = (
    <section className="nm-hero" aria-labelledby="nm-h">
      <h1 id="nm-h" className="nm-hero__title">
        {TITLE}
      </h1>
      <p className="nm-hero__eyebrow">{who}</p>
      {waiting ? (
        <div className="v-sk" aria-hidden="true">
          <i className="v-sk--dial" />
        </div>
      ) : (
        <>
          <div className="nm-hero__answer" aria-live="polite">
            <h2 className="nm-hero__word">{sound}</h2>
            <p className="nm-hero__line">
              {birth && !isBirthQuarter
                ? `The sound of quarter ${pada} of ${starName}. ${person?.name ?? "The baby"}'s own quarter is ${birth.pada}: ${nameSounds(nak, birth.pada).own}.`
                : `Tradition begins the name with this sound: the one for quarter ${pada} of ${starName}.`}
            </p>
          </div>
          <NameSky
            nak={nak}
            pada={pada}
            sounds={sounds.all}
            name={starName}
            moon={chart ? { lon: chart.grahas.MO.lonSidereal, lat: chart.grahas.MO.latEcliptic } : undefined}
            label={`The real stars of ${starPlain}, in four quarters with the sounds ${sounds.all.join(", ")}. Quarter ${pada}, ${sound}, is lit.${chart ? " The Moon is marked where it stood at birth." : ""}`}
          />
          <div
            className="nm-quarters"
            role="radiogroup"
            aria-label={`The four sounds of ${starPlain}, by quarter`}
            onKeyDown={(e) => onArrows(e, PADAS, pada, choosePada)}
          >
            {PADAS.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={p === pada}
                tabIndex={p === pada ? 0 : -1}
                onClick={() => choosePada(p)}
              >
                <span className="nm-quarters__n">
                  Quarter {p}
                  {birth && p === birth.pada ? <span className="nm-sr"> (the birth quarter)</span> : null}
                </span>
                <b>{sounds.all[p - 1]}</b>
                {birth && p === birth.pada ? <i aria-hidden="true" /> : null}
              </button>
            ))}
          </div>
          <p className="nm-hero__note">
            {birth
              ? "The dot marks the quarter the Moon was in at birth. Many families use any of the star's four sounds."
              : "The Moon crosses a star from right to left, about six hours to a quarter. Many families use any of the four sounds."}
          </p>
        </>
      )}
    </section>
  );

  const openNumber = open ? nameNumber(open.plain) : null;
  const openOn = open ? shortlist.has(open.name) : false;
  const openQuarters = open ? quartersOf(open.sound) : [];

  return (
    <Page label={TITLE} className="names" back hero={hero} sky="night">
      {byHand && profiles !== undefined ? (
        <Reveal i={0}>
          <section className="v-card nm-pick" aria-labelledby="nm-pick-h">
            <label id="nm-pick-h" className="v-label" htmlFor="nm-star">
              Birth star
            </label>
            <select id="nm-star" className="v-select" value={nak} onChange={(e) => chooseStar(Number(e.target.value))}>
              {NAKSHATRA_NAMES.map((name, i) => (
                <option key={name} value={i}>
                  {i + 1}. {name} · {NAME_SOUNDS[i]?.join(" ")}
                </option>
              ))}
            </select>
            <p className="v-small v-muted nm-pick__hint">
              {id && !person ? "That person is no longer saved here. " : ""}
              Do not know the star or the quarter? <Link to="/leaf/new">Add a person</Link> with the date, time and place of birth and
              Vyomaphala reads both from the sky.
            </p>
          </section>
        </Reveal>
      ) : null}

      {unread ? (
        <p className="v-note" role="status">
          {person?.name}'s chart could not be read just now, so the birth star is not known here. Open their chart once, or choose the star
          by hand.
        </p>
      ) : null}

      {hearted.length ? (
        <Reveal i={1}>
          <section className="v-card nm-short" aria-labelledby="nm-short-h">
            <h2 id="nm-short-h" className="v-card__title">
              {person ? `Shortlist for ${person.name}` : "Your shortlist"}
            </h2>
            <ul className="nm-short__list">
              {hearted.map((n) => (
                <li key={n.name}>
                  <button type="button" className="nm-short__name" aria-haspopup="dialog" onClick={() => setOpen(n)}>
                    <b>{n.name}</b>
                    <span>{n.meaning}</span>
                  </button>
                  <button
                    type="button"
                    className="v-iconbtn nm-short__x"
                    aria-label={`Take ${n.name} off the shortlist`}
                    onClick={() => shortlist.toggle(n.name)}
                  >
                    <Heart on />
                  </button>
                </li>
              ))}
            </ul>
            <div className="nm-short__foot">
              <button type="button" className="v-btn v-btn--ghost" onClick={share}>
                Share the list
              </button>
              <p className="v-small v-muted" role="status">
                {shareNote || "Kept on this device only."}
              </p>
            </div>
          </section>
        </Reveal>
      ) : null}

      {waiting || unread ? null : (
        <Reveal i={2}>
          <Section
            title={`Names that begin with ${listSound}`}
            id="nm-list-h"
            note={
              listSound !== sound
                ? `The nearest sound to ${sound}, taken by custom.`
                : lib && listed.length
                  ? `${listed.length} ${listed.length === 1 ? "name" : "names"} in everyday use, each with its meaning.`
                  : undefined
            }
          />
          {listSound !== sound ? (
            <button type="button" className="v-link nm-back" onClick={() => setVia(null)}>
              Back to {sound}
            </button>
          ) : null}

          {info?.thin && listSound === sound ? (
            <div className="v-card nm-thin">
              <p>
                <strong>
                  {info.thin === "none" ? `No name in everyday use begins with “${sound}”.` : `Few names begin with “${sound}”.`}
                </strong>{" "}
                {info.thin === "none" ? "It is a sound of the old table that hardly opens a word." : "They are listed below."}
              </p>
              <p className="v-muted">
                A common custom is to take the nearest sound instead, or another of {starName}'s four sounds (choose a quarter on the
                picture). That is custom, not a rule.
              </p>
              {info.nearest.length ? (
                <div className="nm-thin__alts">
                  {info.nearest.map((s) => (
                    <button key={s} type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={() => setVia({ from: sound, to: s })}>
                      Names with {s}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {!lib ? (
            <div className="v-sk" role="status" aria-busy="true">
              <span className="v-sk__label">Fetching the names…</span>
              <div className="v-sk--card" aria-hidden="true">
                <i className="v-sk--line" style={{ "--w": "40%" } as React.CSSProperties} />
                <i className="v-sk--line" />
                <i className="v-sk--line" style={{ "--w": "72%" } as React.CSSProperties} />
              </div>
            </div>
          ) : listed.length || joinedHere.length || alsoHere.length ? (
            <>
              <div className="nm-tools">
                <div
                  className="v-seg nm-filter"
                  role="radiogroup"
                  aria-label="Show names for"
                  onKeyDown={(e) =>
                    onArrows(
                      e,
                      FILTERS.map((f) => f.id),
                      filter,
                      setFilter,
                    )
                  }
                >
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      role="radio"
                      aria-checked={f.id === filter}
                      tabIndex={f.id === filter ? 0 : -1}
                      onClick={() => setFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  className="v-input nm-search"
                  aria-label="Search the names or their meanings"
                  placeholder="Search names or meanings"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  enterKeyHint="search"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              {matches.length ? (
                <ul className="nm-list" aria-labelledby="nm-list-h">
                  {matches.slice(0, shown).map((n) => (
                    <li key={n.name}>
                      <NameButton n={n} hearted={shortlist.has(n.name)} onOpen={setOpen} onHeart={shortlist.toggle} />
                    </li>
                  ))}
                </ul>
              ) : !listed.length ? null : (
                <p className="v-note" role="status">
                  {q
                    ? `No name beginning with ${listSound} matches “${q}”${filter === "all" ? "" : " in this group"}.`
                    : filter === "either"
                      ? `None of the ${listSound} names here is used for both girls and boys. See Girl or Boy.`
                      : `No ${listSound} names in this group. See All.`}
                </p>
              )}
              {shown < matches.length ? (
                <button type="button" className="v-btn v-btn--ghost v-btn--block nm-more" onClick={() => setShown(matches.length)}>
                  Show all {matches.length} names
                </button>
              ) : null}
              {readAs && alsoHere.length ? (
                <section className="nm-also" aria-labelledby="nm-also-h">
                  <h3 id="nm-also-h">Names that begin with {readAs}</h3>
                  <p className="v-small v-muted nm-joined__why">
                    Many almanacs read {listSound} as {readAs}, since the two are said alike in much of the north. The table itself has only{" "}
                    {listSound}; families who follow that reading choose from these too.
                  </p>
                  {alsoShown.length ? (
                    <ul className="nm-list" aria-label={`The ${readAs} names, as many almanacs read ${listSound}`}>
                      {alsoShown.map((n) => (
                        <li key={n.name}>
                          <NameButton n={n} hearted={shortlist.has(n.name)} onOpen={setOpen} onHeart={shortlist.toggle} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="v-note">
                      {q
                        ? `No name beginning with ${readAs} matches “${q}”${filter === "all" ? "" : " in this group"}.`
                        : `No ${readAs} names in this group. See All.`}
                    </p>
                  )}
                </section>
              ) : null}
              {joinedHere.length ? (
                <section className="nm-joined" aria-labelledby="nm-joined-h">
                  <button
                    type="button"
                    role="switch"
                    className="nm-switch"
                    aria-checked={withJoined}
                    onClick={() => setWithJoined(!withJoined)}
                  >
                    <i aria-hidden="true" />
                    <span id="nm-joined-h">
                      Include {joinedHere.length === 1 ? "the 1 name" : `the ${joinedHere.length} names`} that begin with a joined sound{" "}
                      <span className="nm-switch__eg">({joinedOpenings})</span>
                    </span>
                  </button>
                  <p className="v-small v-muted nm-joined__why">
                    The old table lists no joined sounds. A modern habit, not a classical rule, files such a name by its first consonant and
                    the vowel after it: {joinedHere[0]?.name} with {listSound}. Not every astrologer agrees.
                  </p>
                  {withJoined ? (
                    joinedShown.length ? (
                      <ul className="nm-list" aria-label={`Names with a joined sound, filed with ${listSound} by a modern habit`}>
                        {joinedShown.map((n) => (
                          <li key={n.name}>
                            <NameButton n={n} hearted={shortlist.has(n.name)} onOpen={setOpen} onHeart={shortlist.toggle} />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="v-note" role="status">
                        {q
                          ? `None of these matches “${q}”${filter === "all" ? "" : " in this group"}.`
                          : "None of these is in this group. See All."}
                      </p>
                    )
                  ) : null}
                </section>
              ) : null}
            </>
          ) : null}

          {elsewhereShown.length ? (
            <section className="nm-else" aria-labelledby="nm-else-h">
              <h3 id="nm-else-h">“{q}” under other sounds</h3>
              <ul className="nm-list">
                {elsewhereShown.map((n) => (
                  <li key={n.name}>
                    <NameButton n={n} hearted={shortlist.has(n.name)} showSound onOpen={setOpen} onHeart={shortlist.toggle} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </Reveal>
      )}

      <Reveal i={3}>
        <details className="v-fold">
          <summary>
            <span>
              Where the sounds come from
              <span className="v-fold__s">108 quarters of the sky, each with its own sound</span>
            </span>
          </summary>
          <div className="v-fold__body nm-about">
            <p>
              The Moon's path is divided into 27 birth stars, and each star into four quarters: 108 quarters in all. An old table, printed
              in every almanac, gives each quarter one opening sound. The quarter the Moon was in at birth gives the sound for the name.
              <span className="nm-term" lang="sa-Latn">
                Avakahaḍā cakra · nāmākṣara · pada
              </span>
            </p>
            <p>
              A few sounds differ a little from region to region, and English letters cannot show every difference: the two kinds of t, d
              and n of Indian languages are written the same here, and a long vowel files with its short one (Geeta is the sound Gi).
            </p>
            <p>
              Some sounds open almost no name (Nga, Jha, Tha, Yi…). Families then take the nearest sound, or another of the star's four.
              That is custom, not a rule of the table.
            </p>
            <p>
              Many families choose freely: for a grandparent, for a deity, or simply a name they love. Some keep the star's sound for a
              second name used at ceremonies. Nothing here says what a child must be called.
            </p>
            <p>
              The table has no Ba, Bi or Bu either. Many almanacs, above all in the north where the two are said alike, read Rohiṇī's Va,
              Vi, Vu and Mṛgaśīrṣa's Ve, Vo as Ba, Bi, Bu, Be, Bo. Names that begin with B are listed under those sounds, in a group of
              their own that says so.
            </p>
            <p>
              The table has no joined sounds: nothing for Pra, Shri, Kṛ or Swā. Naming sites and many astrologers today file such a name by
              its first consonant and the vowel that follows, so Pranav goes with Pa and Kṛshṇa with Ki. That is a modern habit, not part of
              the table, and not everyone follows it; some such names (Shruti, Dhruv, Jyoti) then fall on a sound the table does not have at
              all. Here they are kept as a separate group you can switch on, and search finds them all.
            </p>
            <p className="v-muted">
              About the list{lib ? `: ${lib.ALL_NAMES.length} names` : ""} from Sanskrit, Tamil, Telugu and other Indian languages
              {lib ? `, and ${lib.JOINED_NAMES.length} more that begin with a joined sound` : ""}, each with a meaning that is well
              attested. A name whose meaning is doubtful is left out.
            </p>
          </div>
        </details>
        {person && birth ? (
          <p className="v-small v-muted nm-foot">
            The star and quarter are read from {person.name}'s chart. <Link to={`/names?star=${nak}&q=${pada}`}>Choose a star by hand</Link>
          </p>
        ) : null}
      </Reveal>

      <Sheet open={open !== null} onClose={() => setOpen(null)} label={open ? `${open.name}: the name and its meaning` : "A name"}>
        {open ? (
          <div className="nm-sheet">
            <p className="nm-sheet__deva" lang="hi">
              {open.deva}
            </p>
            <h2 className="nm-sheet__h">{open.name}</h2>
            <p className="nm-sheet__m">{open.meaning}</p>
            <dl className="nm-sheet__facts">
              <div>
                <dt>Spelled</dt>
                <dd>
                  {open.name === open.plain ? open.plain : `${open.name} or ${open.plain}`} · <span lang="hi">{open.deva}</span>
                </dd>
              </div>
              <div>
                <dt>Used for</dt>
                <dd>{open.gender === "either" ? "a girl or a boy" : `a ${open.gender}`}</dd>
              </div>
              <div>
                <dt>From</dt>
                <dd>{lib?.ORIGIN_LABEL[open.origin] ?? "Sanskrit"}</dd>
              </div>
              <div>
                <dt>Begins with</dt>
                <dd>
                  {open.readAs
                    ? `${open.readAs}. The old table has no ${open.readAs}; many almanacs read its ${open.sound} that way${
                        openQuarters.length ? `: ${openQuarters.join(" and ")}` : ""
                      }.`
                    : open.joined
                      ? `${open.joined}, a joined sound the old table does not list. By a modern habit (first consonant, next vowel) it goes with ${open.sound}${
                          openQuarters.length ? `: ${openQuarters.join(" and ")}` : ", which is not one of the table's 108 sounds"
                        }.`
                      : `${open.sound}${openQuarters.length ? `: the sound of ${openQuarters.join(" and ")}` : ""}`}
                </dd>
              </div>
              {openNumber && openNumber.letters > 0 ? (
                <div>
                  <dt>Name number</dt>
                  <dd>
                    {openNumber.single}, counted from the spelling {open.plain} (total {openNumber.compound}), the way the{" "}
                    <Link to="/explore/numbers">Numbers</Link> page counts a name
                  </dd>
                </div>
              ) : null}
            </dl>
            <div className="nm-sheet__actions">
              <button
                type="button"
                className={openOn ? "v-btn v-btn--ghost nm-heartbtn is-on" : "v-btn nm-heartbtn"}
                aria-pressed={openOn}
                onClick={() => shortlist.toggle(open.name)}
              >
                <Heart on={openOn} />
                {openOn ? "On your shortlist" : "Add to shortlist"}
              </button>
              <button type="button" className="v-btn v-btn--quiet" onClick={() => setOpen(null)}>
                Close
              </button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </Page>
  );
}
