// Move to another phone. People travel as a QR code the other phone scans (a person is tiny: a
// name, a date, a time and a place); everything else travels as the existing encrypted backup file.
// No account and no server: the code on the screen is the data itself.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useActiveProfile, useProfiles } from "../../app/hooks";
import { Reveal } from "../../components/ui/Motion";
import { Page } from "../../components/ui/Page";
import { Avatar } from "../../components/ui/PersonChip";
import { saveSettings, upsertProfile } from "../../data/repo";
import { clockWords } from "../../engine/time";
import type { Profile } from "../../engine/types";
import { haptics } from "../../platform/haptics";
import { isNative } from "../../platform/native";
import { encodeText } from "../../platform/qr/encode";
import { canScan, hasCamera, makeQrReader } from "../../platform/qr/scan";
import { play } from "../../platform/sound";
import { toast } from "../../state/ui";
import { MONTH_NAMES, weekdayOf } from "../leaf/BirthFields";
import { type FileMode, FileSheets } from "./FileSheets";
import {
  type Carried,
  carry,
  decodeText,
  ERROR_TEXT,
  encodePeople,
  encodePerson,
  findSaved,
  looksLikeCode,
  TransferError,
  toProfile,
} from "./payload";
import { QrPicture } from "./QrPicture";
import { Scanner } from "./Scanner";
import "./transfer.css";

type Mode = "send" | "receive";

/** From this QR version up the squares are small on a phone screen: the text is offered as the easier way. */
const DENSE_FROM = 15;
const TOO_LONG = 99;

const firstName = (name: string): string => name.trim().split(/\s+/)[0] || name;
const people = (n: number): string => (n === 1 ? "1 person" : `${n} people`);

/** The date and time read back in the words the add-person flow uses before it saves. */
function BornLine({ c }: { c: Carried }) {
  return (
    <p className="tr-born" data-testid="transfer-readback">
      Born{" "}
      <b>
        {weekdayOf(c.y, c.mo, c.d)} {c.d} {MONTH_NAMES[c.mo - 1]} {c.y}
      </b>
      , <b>{c.timeUnknown ? "time of birth not known, noon is used" : clockWords(c.h, c.mi)}</b>
      <span className="tr-born__place">in {c.place.name}</span>
    </p>
  );
}

function SendIcon({ into }: { into?: boolean }) {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <rect x="4" y="3" width="12" height="22" rx="3" />
      {into ? <path d="M26 14h-8m3-3.5L17.5 14l3.5 3.5" /> : <path d="M19 14h7m-3-3.5L26.5 14 23 17.5" />}
    </svg>
  );
}

/** Hand text to the share sheet (Android app and browsers that have one). */
async function shareText(title: string, text: string): Promise<"shared" | "cancelled" | "none"> {
  try {
    if (isNative()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, text });
      return "shared";
    }
    if (typeof navigator.share === "function") {
      await navigator.share({ title, text });
      return "shared";
    }
  } catch (e) {
    const name = (e as { name?: string } | null)?.name;
    if (name === "AbortError" || /cancel/i.test(String((e as Error | null)?.message))) return "cancelled";
  }
  return "none";
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ─── the picture band ────────────────────────────────────────────────────────

function Band({ mode, code, person, read }: { mode: Mode; code: string | null; person: Profile | null; read: readonly Carried[] }) {
  const sending = mode === "send";
  return (
    <div className="tr-hero">
      <div className="tr-hero__words">
        <h1 className="tr-hero__title">Move to another phone</h1>
        <p className="tr-hero__line">
          {sending
            ? person
              ? `${firstName(person.name)}'s birth details, as a code the other phone reads.`
              : "A person travels as a code that the other phone reads."
            : read.length
              ? `${people(read.length)} read from the code. Check the details below.`
              : "Scan the code that the other phone shows, or paste it."}
        </p>
        <p className="tr-hero__small">No account. No server.</p>
      </div>
      <div className="tr-art" aria-hidden="true">
        <div className="tr-art__col">
          <div className="tr-phone">
            {sending && code ? (
              <QrPicture text={code} className="tr-phone__qr" />
            ) : (
              <span className={`tr-phone__blank${sending ? "" : " tr-phone__blank--code"}`} />
            )}
          </div>
          <span className="tr-art__cap">{sending ? "This phone" : "The other phone"}</span>
        </div>
        <svg className="tr-art__arrow" viewBox="0 0 64 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M2 12h54" strokeDasharray="1 7" />
          <path d="M52 5l8 7-8 7" />
        </svg>
        <div className="tr-art__col">
          <div className={`tr-phone${sending ? "" : " tr-phone--scan"}`}>
            {sending ? (
              person ? (
                <span className="tr-phone__who">
                  <Avatar name={person.name} size={34} />
                  <span>{firstName(person.name)}</span>
                </span>
              ) : (
                <span className="tr-phone__blank" />
              )
            ) : read.length ? (
              <span className="tr-phone__who">
                <Avatar name={read[0]?.name ?? "?"} size={34} />
                <span>{read.length === 1 ? firstName(read[0]?.name ?? "") : people(read.length)}</span>
              </span>
            ) : (
              <span className="tr-phone__blank" />
            )}
          </div>
          <span className="tr-art__cap">{sending ? "The other phone" : "This phone"}</span>
        </div>
      </div>
    </div>
  );
}

// ─── send ────────────────────────────────────────────────────────────────────

function Send({
  all,
  chosen,
  toggle,
  at,
  setAt,
  codes,
}: {
  all: Profile[];
  chosen: Profile[];
  toggle: (id: string) => void;
  at: number;
  setAt: (i: number) => void;
  codes: string[];
}) {
  const [note, setNote] = useState("");
  const many = chosen.length > 1;
  const current = chosen[at];
  const code = codes[at];
  // one size for all the codes, so the picture does not jump while stepping through them
  const minVersion = useMemo(() => {
    let v = 1;
    for (const c of codes) {
      try {
        v = Math.max(v, encodeText(c).version);
      } catch {
        // drawn as "too long" below
      }
    }
    return v;
  }, [codes]);
  const step = (by: number) => {
    setAt((at + by + chosen.length) % chosen.length);
    play("tick");
    haptics.selection();
  };
  const text = encodePeople(chosen.map(carry));
  // a long name or place makes a bigger code: say so before the other phone struggles with it
  const version = useMemo(() => {
    try {
      return code ? encodeText(code).version : 0;
    } catch {
      return TOO_LONG;
    }
  }, [code]);
  const what = chosen.length === 1 ? "the code" : `the ${chosen.length} codes`;

  if (all.length === 0) {
    return (
      <section className="v-card tr-empty" aria-label="Nobody to send yet">
        <h2 className="v-card__title">Nobody is saved on this phone yet</h2>
        <p className="v-card__sub">Add a person first, or receive people from another phone.</p>
        <div className="v-actions">
          <Link to="/leaf/new" className="v-btn">
            Add birth details
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      {all.length > 1 ? (
        <fieldset className="tr-who">
          <legend className="tr-h">Who is going?</legend>
          <div className="tr-who__list">
            {all.map((p) => {
              const on = chosen.some((c) => c.id === p.id);
              return (
                <button key={p.id} type="button" role="checkbox" aria-checked={on} className="tr-pick" onClick={() => toggle(p.id)}>
                  <Avatar name={p.name} size={28} />
                  <span className="tr-pick__n">{p.name}</span>
                  <span className="tr-pick__tick" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {current && code ? (
        <section className="v-card tr-code" aria-label="The code to scan">
          {version === TOO_LONG ? (
            <p className="v-note v-note--warn tr-code__dense" role="status">
              {firstName(current.name)}'s details are too long for one code. Send them as text instead, with the button below: nothing is
              lost that way.
            </p>
          ) : null}
          <div className="tr-code__card" hidden={version === TOO_LONG}>
            {many ? (
              <button
                type="button"
                className="tr-code__tap"
                onClick={() => step(1)}
                aria-label={`Show the next code. This is ${current.name}, ${at + 1} of ${chosen.length}`}
              >
                <QrPicture text={code} minVersion={minVersion} className="tr-code__qr" />
              </button>
            ) : (
              <QrPicture
                text={code}
                minVersion={minVersion}
                className="tr-code__qr"
                label={`QR code with the birth details of ${current.name}`}
              />
            )}
          </div>
          <p className="tr-code__who" aria-live="polite">
            <b>{current.name}</b>
            {many ? (
              <span>
                {" "}
                · {at + 1} of {chosen.length}
              </span>
            ) : null}
          </p>
          {many ? (
            <div className="tr-code__nav">
              <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={() => step(-1)}>
                Previous
              </button>
              <button type="button" className="v-btn v-btn--sm" onClick={() => step(1)}>
                Next person
              </button>
            </div>
          ) : null}
          {version >= DENSE_FROM && version !== TOO_LONG ? (
            <p className="v-note tr-code__dense" role="status">
              A long name or place makes this a fine-grained code. Hold the other phone steady and close. If it will not read, send the text
              below instead.
            </p>
          ) : null}
          <ol className="tr-steps" hidden={version === TOO_LONG} style={version === TOO_LONG ? { display: "none" } : undefined}>
            <li>Turn this screen's brightness up.</li>
            <li>
              On the other phone, open Vyomaphala and find <b>Move to another phone</b>, then <b>Receive on this phone</b>.
            </li>
            <li>Point its camera at this code{many ? ", one person at a time" : ""}.</li>
          </ol>
        </section>
      ) : (
        <p className="v-note">Choose at least one person to see a code.</p>
      )}

      {chosen.length ? (
        <section className="tr-text" aria-label="The code as text">
          <h2 className="tr-h">No camera on the other side?</h2>
          <p className="tr-p">The same code as a line of text. Send it by any messenger; the other phone pastes it.</p>
          <div className="tr-text__btns">
            <button
              type="button"
              className="v-btn v-btn--ghost"
              onClick={() =>
                void copyText(text).then((ok) => {
                  setNote(ok ? `Copied ${what}.` : "Could not copy. Press and hold the text below to copy it.");
                  if (ok) play("tick");
                })
              }
            >
              Copy {what} as text
            </button>
            {isNative() || typeof navigator.share === "function" ? (
              <button
                type="button"
                className="v-btn v-btn--ghost"
                onClick={() =>
                  void shareText("Vyomaphala code", text).then((r) => {
                    if (r === "none") setNote("Could not open the share sheet. Copy the text instead.");
                  })
                }
              >
                Send…
              </button>
            ) : null}
          </div>
          <p className="tr-text__note" role="status">
            {note}
          </p>
          <details className="v-fold">
            <summary>See the text</summary>
            <div className="v-fold__body">
              <p className="tr-raw">{text}</p>
            </div>
          </details>
        </section>
      ) : null}
    </>
  );
}

// ─── receive ─────────────────────────────────────────────────────────────────

interface Found {
  key: string;
  carried: Carried;
  /** null when this phone's calendar cannot place the birth time. */
  profile: Profile | null;
}

function Receive({
  saved,
  found,
  addText,
  clear,
  onFile,
}: {
  saved: Profile[];
  found: Found[];
  addText: (text: string) => string | null;
  clear: () => void;
  onFile: () => void;
}) {
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  const [anyway, setAnyway] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const photo = useRef<HTMLInputElement>(null);
  const review = useRef<HTMLElement>(null);
  const scans = canScan();
  const camera = scans && hasCamera();

  const take = (text: string) => {
    const problem = addText(text);
    setError(problem ?? "");
    if (!problem) {
      setPasted("");
      play("snap");
      haptics.impact("light");
    }
    return !problem;
  };

  // bring what was read into view
  const count = found.length;
  useEffect(() => {
    if (count > 0 && typeof review.current?.scrollIntoView === "function")
      review.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [count]);

  const readPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const read = await makeQrReader();
      if (!read) {
        setError("This phone cannot read codes from pictures. Ask for the code as text and paste it below.");
        return;
      }
      const bitmap = await createImageBitmap(file);
      const texts = await read(bitmap);
      bitmap.close();
      const mine = texts.find(looksLikeCode);
      if (mine) take(mine);
      else
        setError(
          texts.length
            ? "That picture holds a different kind of code, not one from Vyomaphala."
            : "No code was found in that picture. Try a closer, sharper photo with the whole square in it, or paste the code as text.",
        );
    } catch {
      setError("That picture could not be opened. Try another photo, or paste the code as text.");
    }
  };

  const rows = found.map((f) => ({ ...f, twin: f.profile ? findSaved(f.profile, saved) : undefined }));
  const adding = rows.filter((r) => r.profile && (!r.twin || anyway[r.key]));

  const add = async () => {
    if (!adding.length || busy) return;
    setBusy(true);
    setSaveError("");
    const ids: string[] = [];
    try {
      const now = Date.now();
      for (const [i, r] of adding.entries()) {
        const id = crypto.randomUUID();
        // each a millisecond apart, so the people list keeps the order of the codes
        await upsertProfile({ ...(r.profile as Profile), id, createdAt: now - i, updatedAt: now - i }, now - i);
        ids.push(id);
      }
      const first = ids[0] as string;
      await saveSettings({ activeProfileId: first }).catch(() => undefined); // the people are saved either way
      play("thunk");
      haptics.impact("medium");
      const name = adding[0]?.carried.name ?? "";
      toast(
        adding.length === 1
          ? `Saved ${name}. Their birth chart is ready.`
          : `Saved ${people(adding.length)}. Their birth charts are ready.`,
      );
      clear();
      navigate(`/patri/${first}`);
    } catch {
      setSaveError(
        ids.length
          ? `Only ${people(ids.length)} of ${adding.length} could be saved on this phone. They are in your people list; press Start again and read the others once more.`
          : "Could not save on this phone, so nobody was added. Try again; if it keeps happening, close the app and open it again.",
      );
      setBusy(false);
    }
  };

  return (
    <>
      {rows.length ? (
        <section className="v-card tr-review" aria-label="What will be added" ref={review}>
          <h2 className="v-card__title">{rows.length === 1 ? "Check before you add" : `Check these ${rows.length} before you add`}</h2>
          <ul className="tr-review__list">
            {rows.map((r) => (
              <li key={r.key} className="tr-found">
                <div className="tr-found__head">
                  <Avatar name={r.carried.name} size={36} />
                  <h3 className="tr-found__n">{r.carried.name}</h3>
                </div>
                <BornLine c={r.carried} />
                {!r.profile ? (
                  <p className="v-note v-note--warn">This phone cannot place that clock time. Add this person by hand instead.</p>
                ) : r.twin ? (
                  <div className="tr-twin">
                    <p className="tr-twin__t">
                      <span className="v-chip v-chip--mixed">Already on this phone</span>
                      <span>The same name and birth moment are saved here.</span>
                    </p>
                    <div className="v-seg tr-twin__seg" role="radiogroup" aria-label={`${r.carried.name} is already saved`}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={!anyway[r.key]}
                        onClick={() => setAnyway((a) => ({ ...a, [r.key]: false }))}
                      >
                        Skip
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={anyway[r.key] === true}
                        onClick={() => setAnyway((a) => ({ ...a, [r.key]: true }))}
                      >
                        Add anyway
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="v-actions">
            <button type="button" className="v-btn" disabled={busy || adding.length === 0} onClick={() => void add()}>
              {adding.length === 0
                ? "Nothing new to add"
                : adding.length === 1
                  ? `Add ${firstName(adding[0]?.carried.name ?? "")}`
                  : `Add ${people(adding.length)}`}
            </button>
            <button type="button" className="v-btn v-btn--quiet" onClick={clear}>
              Start again
            </button>
          </div>
          {saveError ? (
            <p className="v-error" role="alert">
              {saveError}
            </p>
          ) : null}
          {adding.length === 0 && rows[0]?.twin ? (
            <Link className="v-link" to={`/patri/${rows[0].twin.id}`}>
              Open {firstName(rows[0].twin.name)}'s chart
            </Link>
          ) : null}
        </section>
      ) : null}

      <section className="v-card tr-get" aria-label="Read a code">
        <h2 className="v-card__title">{rows.length ? "Another person?" : "Read the code"}</h2>
        {scanning ? (
          <Scanner
            onCode={(text) => {
              setScanning(false);
              take(text);
            }}
            onClose={() => setScanning(false)}
          />
        ) : scans ? (
          <div className="tr-get__btns">
            {camera ? (
              <button type="button" className={`v-btn${rows.length ? " v-btn--ghost" : ""}`} onClick={() => setScanning(true)}>
                {rows.length ? "Scan the next code" : "Scan with the camera"}
              </button>
            ) : null}
            <button type="button" className="v-btn v-btn--ghost" onClick={() => photo.current?.click()}>
              Choose a photo of the code
            </button>
            <input
              ref={photo}
              type="file"
              accept="image/*"
              hidden
              aria-label="A photo of the code"
              onChange={(e) => {
                void readPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        ) : (
          <p className="tr-p">This browser cannot scan codes. Ask for the code as text and paste it here.</p>
        )}
        <form
          className="tr-paste"
          onSubmit={(e) => {
            e.preventDefault();
            take(pasted);
          }}
        >
          <label className="v-field">
            <span className="v-label">{scans ? "Or paste the code" : "Paste the code"}</span>
            <textarea
              className="v-input tr-paste__box"
              rows={3}
              placeholder="VYOM1:…"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={pasted}
              onChange={(e) => {
                setPasted(e.target.value);
                setError("");
              }}
            />
          </label>
          <button type="submit" className="v-btn v-btn--ghost" disabled={!pasted.trim()}>
            Read the pasted code
          </button>
        </form>
        {error ? (
          <p className="v-error tr-get__err" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      <section className="tr-all" aria-label="Everything, by file">
        <h2 className="tr-h">Was a backup file sent instead?</h2>
        <p className="tr-p">A file that ends in .chowki holds everything from the other phone. It asks for the passphrase chosen there.</p>
        <button type="button" className="v-btn v-btn--ghost" onClick={onFile}>
          Restore from a file
        </button>
      </section>
    </>
  );
}

// ─── the screen ──────────────────────────────────────────────────────────────

export default function TransferScreen() {
  const profiles = useProfiles();
  const active = useActiveProfile();
  const [params, setParams] = useSearchParams();
  const [picked, setPicked] = useState<string[] | null>(null);
  const [at, setAt] = useState(0);
  const [found, setFound] = useState<Found[]>([]);
  const [file, setFile] = useState<FileMode>("none");

  const asked = params.get("do");
  const mode: Mode = asked === "receive" || asked === "send" ? asked : profiles && profiles.length === 0 ? "receive" : "send";
  const setMode = (m: Mode) => {
    setParams({ do: m }, { replace: true });
    play("tick");
    haptics.selection();
  };

  const all = useMemo(() => profiles ?? [], [profiles]);
  // until someone is ticked by hand, the person the app is about goes
  const chosenIds = picked ?? (active ? [active.id] : []);
  const chosen = useMemo(() => all.filter((p) => chosenIds.includes(p.id)), [all, chosenIds]);
  const codes = useMemo(() => chosen.map((p) => encodePerson(carry(p))), [chosen]);
  const index = Math.min(at, Math.max(0, chosen.length - 1));

  const toggle = (id: string) => {
    setPicked(chosenIds.includes(id) ? chosenIds.filter((x) => x !== id) : [...chosenIds, id]);
    setAt(0);
    play("tick");
    haptics.selection();
  };

  /** Read people out of scanned or pasted text; returns what went wrong, in words, or null. */
  const addText = (text: string): string | null => {
    let carried: Carried[];
    try {
      carried = decodeText(text);
    } catch (e) {
      return ERROR_TEXT[e instanceof TransferError ? e.code : "DAMAGED"];
    }
    const now = Date.now();
    const next = [...found];
    let fresh = 0;
    for (const c of carried) {
      const key = encodePerson(c);
      if (next.some((f) => f.key === key)) continue;
      let profile: Profile | null = null;
      try {
        profile = toProfile(c, `incoming-${next.length}`, now);
      } catch {
        profile = null;
      }
      next.push({ key, carried: c, profile });
      fresh++;
    }
    if (!fresh) return carried.length === 1 ? "That code is already in the list below." : "Those codes are already in the list below.";
    setFound(next);
    return null;
  };

  return (
    <Page
      label="Move to another phone"
      back
      noPerson
      className="tr"
      sky="dusk"
      hero={<Band mode={mode} code={codes[index] ?? null} person={chosen[index] ?? null} read={found.map((f) => f.carried)} />}
    >
      <div className="tr-choice" role="radiogroup" aria-label="What this phone does">
        <button type="button" role="radio" aria-checked={mode === "send"} onClick={() => setMode("send")}>
          <SendIcon />
          <span className="tr-choice__t">Send from this phone</span>
          <span className="tr-choice__s">Show a code for the other phone</span>
        </button>
        <button type="button" role="radio" aria-checked={mode === "receive"} onClick={() => setMode("receive")}>
          <SendIcon into />
          <span className="tr-choice__t">Receive on this phone</span>
          <span className="tr-choice__s">Scan or paste a code</span>
        </button>
      </div>

      {profiles === undefined ? (
        <div className="v-sk v-sk--card" role="status" aria-label="Loading the people on this phone" />
      ) : mode === "send" ? (
        <Reveal key="send" className="tr-flow">
          <Send all={all} chosen={chosen} toggle={toggle} at={index} setAt={setAt} codes={codes} />
          <p className="v-note tr-private">
            Nothing goes through any server. The code is the data itself, so anyone who photographs it has these birth details. Show it only
            to the phone it is meant for.
          </p>
          <section className="v-card tr-all" aria-label="Everything, by file">
            <h2 className="v-card__title">Everything, not only people</h2>
            <p className="v-card__sub">
              One encrypted file carries the people, palm photos, the journal, life events and your settings. On the other phone it replaces
              what is there.
            </p>
            <ol className="tr-steps">
              <li>Make the file here and choose a passphrase.</li>
              <li>Send it to the other phone: any messenger, mail or a cable.</li>
              <li>
                There, open <b>Move to another phone</b>, <b>Receive on this phone</b>, <b>Restore from a file</b>.
              </li>
            </ol>
            <button type="button" className="v-btn v-btn--ghost" disabled={all.length === 0} onClick={() => setFile("make")}>
              Make the encrypted file
            </button>
          </section>
        </Reveal>
      ) : (
        <Reveal key="receive" className="tr-flow">
          <Receive saved={all} found={found} addText={addText} clear={() => setFound([])} onFile={() => setFile("restore")} />
          <p className="v-note tr-private">
            Nothing goes through any server.
            {canScan() ? " The camera only looks for the code; no picture is kept." : " The code is read on this phone."}
          </p>
        </Reveal>
      )}

      <FileSheets mode={file} onClose={() => setFile("none")} />
    </Page>
  );
}
