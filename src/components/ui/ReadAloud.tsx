// <ReadAloud text={…} label="Read the day aloud" />: a round button that reads a reading in the
// device's own voice. A press plays, the next press pauses; a ring fills sentence by sentence. A long
// press (or the small caret that appears while it reads) opens the speed and Stop. Nothing is spoken
// until the button is pressed, and where the device has no voice the button is not there at all.
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useSettings } from "../../app/hooks";
import {
  canSpeak,
  getSpeechState,
  pause,
  RATES,
  resume,
  type SpeakInput,
  setSpeechRate,
  speak,
  stop,
  subscribeSpeech,
} from "../../platform/speech";
import { Sheet } from "./Sheet";
import "./readaloud.css";

export interface ReadAloudProps {
  /** What to read: a string, its parts in order, or a function asked for them at the moment of the press. */
  text: SpeakInput | (() => SpeakInput);
  /** The button's accessible name. */
  label?: string;
  /** When this changes while the button is reading (another day, another person), the reading stops. */
  resetKey?: string | number;
  /** `v-read--float` sets the button at the end of the line that follows it. */
  className?: string;
}

const SKIP =
  "[data-speak-skip], [aria-hidden='true'], [hidden], button, nav, [role='navigation'], [role='tablist'], [role='button'], svg, script, style, input, select, textarea, dialog";
const BLOCK = new Set([
  "ADDRESS",
  "ARTICLE",
  "ASIDE",
  "BLOCKQUOTE",
  "DD",
  "DETAILS",
  "DIV",
  "DL",
  "DT",
  "FIGCAPTION",
  "FIGURE",
  "FOOTER",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "HEADER",
  "LI",
  "MAIN",
  "OL",
  "P",
  "SECTION",
  "SUMMARY",
  "TABLE",
  "TD",
  "TH",
  "TR",
  "UL",
]);

/**
 * A rendered section as the sentences to read, in reading order. Left out: anything `aria-hidden`
 * or marked `data-speak-skip`, buttons, navigation, pictures, form fields, and the inside of a fold
 * that is closed. Each block (a heading, a paragraph, a list item) becomes a sentence of its own.
 */
export function collectText(root: HTMLElement | null | undefined): string[] {
  if (!root) return [];
  const out: string[] = [];
  let buf = "";
  const flush = () => {
    const t = buf.replace(/\s+/g, " ").trim();
    buf = "";
    if (!t) return;
    out.push(/[.!?:;,]$/.test(t) ? t : `${t}.`);
  };
  const walk = (node: Node): void => {
    if (node.nodeType === 3) {
      buf += node.textContent ?? "";
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as HTMLElement;
    if (el.matches(SKIP)) return;
    const block = BLOCK.has(el.tagName);
    if (block) flush();
    else if (el.tagName === "BR") buf += " ";
    const closed = el.tagName === "DETAILS" && !(el as HTMLDetailsElement).open;
    for (const child of Array.from(el.childNodes)) {
      // a closed fold says only its title
      if (closed && !(child.nodeType === 1 && (child as HTMLElement).tagName === "SUMMARY")) continue;
      walk(child);
    }
    if (block) flush();
  };
  walk(root);
  flush();
  return out;
}

function Icon({ kind }: { kind: "speaker" | "pause" | "play" | "caret" }) {
  const common = {
    width: kind === "caret" ? 16 : 20,
    height: kind === "caret" ? 16 : 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "pause")
    return (
      <svg {...common} strokeWidth={2.4}>
        <path d="M9 6.5v11M15 6.5v11" />
      </svg>
    );
  if (kind === "play")
    return (
      <svg {...common}>
        <path d="M8.5 5.8v12.4a.6.6 0 0 0 .9.5l9.6-6.2a.6.6 0 0 0 0-1L9.4 5.3a.6.6 0 0 0-.9.5Z" fill="currentColor" stroke="none" />
      </svg>
    );
  if (kind === "caret")
    return (
      <svg {...common} strokeWidth={2.2}>
        <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M4 9.6v4.8h3.4l4.6 3.8V5.8L7.4 9.6H4Z" />
      <path d="M15.6 9.2a4 4 0 0 1 0 5.6M18.3 6.6a7.7 7.7 0 0 1 0 10.8" />
    </svg>
  );
}

const R = 20.5;
const C = 2 * Math.PI * R;
const HOLD_MS = 550;

export function ReadAloud({ text, label = "Read aloud", resetKey, className }: ReadAloudProps) {
  const id = useId();
  const s = useSyncExternalStore(subscribeSpeech, getSpeechState, getSpeechState);
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const mine = s.owner === id && s.status !== "idle";
  const speaking = mine && s.status === "speaking";

  // Leaving the screen, or the reading under the button changing, ends what this button started.
  const first = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetKey is the trigger, not an input
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (getSpeechState().owner === id) stop();
  }, [resetKey, id]);
  useEffect(
    () => () => {
      if (getSpeechState().owner === id) stop();
    },
    [id],
  );

  // Its own switch, apart from the desk sounds; but turning sound off silences a voice as well.
  const sound = settings.sound;
  const hadSound = useRef(sound);
  useEffect(() => {
    if (hadSound.current && !sound) stop();
    hadSound.current = sound;
  }, [sound]);

  // A long press opens the options; the click that ends it must not also start or pause the voice.
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const release = () => {
    if (hold.current !== undefined) clearTimeout(hold.current);
    hold.current = undefined;
  };
  useEffect(
    () => () => {
      if (hold.current !== undefined) clearTimeout(hold.current);
    },
    [],
  );

  if (!canSpeak()) return null;

  const toggle = () => {
    if (held.current) {
      held.current = false;
      return;
    }
    if (speaking) pause();
    else if (mine) resume();
    else speak(typeof text === "function" ? text() : text, { owner: id });
  };

  const extra = className ? ` ${className}` : "";
  const done = mine && s.total > 0 ? (s.index + 1) / s.total : 0;
  const sheet = (
    <Sheet open={open} onClose={() => setOpen(false)} label="Reading aloud">
      <div className="v-read-sheet">
        <h2 className="v-read-sheet__h">Reading aloud</h2>
        <div className="v-read-sheet__speed">
          <span id={`${id}-speed`} className="v-read-sheet__k">
            Speed
          </span>
          <div className="v-seg" role="radiogroup" aria-labelledby={`${id}-speed`}>
            {RATES.map((r) => (
              <button key={r.id} type="button" role="radio" aria-checked={s.rate === r.id} onClick={() => setSpeechRate(r.id)}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="v-actions v-read-sheet__actions">
          <button
            type="button"
            className="v-btn"
            disabled={!mine}
            onClick={() => {
              stop();
              setOpen(false);
            }}
          >
            Stop reading
          </button>
          <button type="button" className="v-btn v-btn--quiet" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
        <p className="v-read-sheet__small">
          {mine ? `Sentence ${s.index + 1} of ${s.total}. ` : ""}Spoken by this device's own voice. Hold the button to open this again.
        </p>
      </div>
    </Sheet>
  );

  return (
    <span className={`v-read${extra}`} data-state={mine ? s.status : "idle"} data-speak-skip="" data-noswipe="">
      <button
        type="button"
        className="v-iconbtn v-read__btn"
        aria-label={label}
        aria-pressed={speaking}
        onClick={toggle}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          held.current = false;
          release();
          hold.current = setTimeout(() => {
            held.current = true;
            setOpen(true);
          }, HOLD_MS);
        }}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onContextMenu={(e) => {
          e.preventDefault();
          release();
          setOpen(true);
        }}
      >
        <svg className="v-read__ring" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r={R} />
          <circle cx="22" cy="22" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - done)} />
        </svg>
        <Icon kind={speaking ? "pause" : mine ? "play" : "speaker"} />
      </button>
      {mine ? (
        <button
          type="button"
          className="v-iconbtn v-read__more"
          aria-haspopup="dialog"
          aria-label="Reading speed and stop"
          onClick={() => setOpen(true)}
        >
          <Icon kind="caret" />
        </button>
      ) : null}
      {/* at the root, so the sheet takes the page's theme even when the button stands on a night band */}
      {typeof document === "undefined" ? sheet : createPortal(sheet, document.body)}
    </span>
  );
}
