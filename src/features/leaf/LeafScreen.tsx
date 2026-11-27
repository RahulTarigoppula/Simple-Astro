// Add or edit a person, as four short steps, one question each: Who (just the name), When (date, and
// the time on a 12-hour clock with am/pm chosen by hand, or "I don't know the time"), Where (the place,
// searched and picked, never assumed) and Check (everything read back in a sentence, with the Moon sign,
// birth star and rising sign, so a wrong am/pm, day or town is caught before it is saved).
// The family's tradition and the writing hand are not questions on the way: a tradition is suggested
// (the family's, else from the birth place) and both can be changed on the last step.
// `/leaf/new?example=1` opens the last step with the example person filled in.
// The step lives in the address (?step=2), so the Back button walks the steps and never drops what was typed.
// What was typed is also kept as a draft (leafDraft.ts): a new person's survives closing the app, an edit's lasts for the tab.
import tzlookup from "@photostructure/tz-lookup";
import * as A from "astronomy-engine";
import { DateTime } from "luxon";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { useProfile, useProfiles, useSettings } from "../../app/hooks";
import { DigitSet } from "../../components/ui/DigitSet";
import { InfoDot } from "../../components/ui/Explain";
import { Page } from "../../components/ui/Page";
import { Sheet } from "../../components/ui/Sheet";
import { loadGazetteer, NetError, searchOnline, searchPlaces } from "../../data/places";
import { nakBoth, rashiBoth, TRADITION_LABEL, type Tradition } from "../../data/regional";
import { saveSettings, upsertProfile } from "../../data/repo";
import { NAKSHATRA_NAMES, SIGN_ENGRAVED, SIGN_MARK, SIGN_WESTERN } from "../../data/tables/names";
import { ayanamsa } from "../../engine/ayanamsa";
import { EngineError } from "../../engine/errors";
import { lagna } from "../../engine/lagna";
import { signOf } from "../../engine/nakshatra";
import { angasAt } from "../../engine/panchang";
import { REFERENCE_PROFILE } from "../../engine/patri";
import { checkLocalTime, formatOffset, jdTtFromUtcMs, resolveBirthMoment } from "../../engine/time";
import type { BirthMoment, Place, Profile } from "../../engine/types";
import { type Key, useT } from "../../i18n";
import { nakL, rashiL } from "../../i18n/names";
import { haptics } from "../../platform/haptics";
import { play } from "../../platform/sound";
import { countEvent } from "../../platform/stats";
import { toast } from "../../state/ui";
import { SkyWindow } from "../explore/SkyArt";
import { DateFields, fieldsOfHour, hourOf, missingText, Readback, TimeFields } from "./BirthFields";
import { clearDraft, type Draft, draftKey, freshDraft, readDraft, sameDraft, writeDraft } from "./leafDraft";
import "./leaf.css";

/** Where the hand-typed coordinates start before a place is chosen; nothing else uses this. */
const SKY_FALLBACK: Place = { name: "Bengaluru", admin1: "Karnataka", country: "IN", lat: 12.9716, lon: 77.5946, source: "manual" };
const BOMBAY_TIME = 291; // +04:51, not in the IANA database

function draftFromProfile(p: Profile): Draft {
  const b = p.birth;
  const override = b.offsetOverrideMin == null ? "none" : b.offsetOverrideMin === BOMBAY_TIME ? "bombay" : "manual";
  return {
    name: p.name,
    y: b.localY,
    mo: b.localMo,
    d: b.localD,
    ...(p.timeUnknown ? { hour12: 0, ampm: null } : fieldsOfHour(b.localH)),
    mi: p.timeUnknown ? 0 : b.localMi,
    place: b.place,
    override,
    manualOffsetMin: Math.round(b.offsetOverrideMin ?? b.offsetMin),
    handedness: p.handedness,
    timeUnknown: p.timeUnknown === true,
    tradition: p.tradition ?? "north",
    traditionSet: true,
  };
}

/** The example person, exactly as the "Fill in an example" link fills it. */
const exampleDraft = (): Draft => draftFromProfile(REFERENCE_PROFILE);

/** The tradition most families from this birth place follow, when the place says anything about it. */
function traditionOfPlace(p: Place | null): Tradition | null {
  if (!p || (p.country !== "IN" && p.country !== "India")) return null;
  const state = (p.admin1 ?? "").trim().toLowerCase();
  if (state === "andhra pradesh" || state === "telangana") return "telugu";
  if (state === "tamil nadu" || state === "puducherry") return "tamil";
  return null;
}

/** Country codes as the names people say. Anything else is looked up, and failing that the code is shown. */
const COUNTRY: Record<string, string> = {
  IN: "India",
  US: "United States",
  GB: "United Kingdom",
  AE: "United Arab Emirates",
  SG: "Singapore",
  AU: "Australia",
  CA: "Canada",
  LK: "Sri Lanka",
  NP: "Nepal",
  BD: "Bangladesh",
  MY: "Malaysia",
  DE: "Germany",
  PK: "Pakistan",
  NZ: "New Zealand",
  ZA: "South Africa",
  MU: "Mauritius",
  FJ: "Fiji",
  QA: "Qatar",
  KW: "Kuwait",
  OM: "Oman",
  SA: "Saudi Arabia",
  BH: "Bahrain",
};
let regionNames: Intl.DisplayNames | null | undefined;
function countryName(code: string): string {
  const c = code.trim().toUpperCase();
  if (!c) return "";
  const known = COUNTRY[c];
  if (known) return known;
  if (!/^[A-Z]{2}$/.test(c)) return code.trim(); // an online lookup may already give the name
  if (regionNames === undefined) {
    try {
      regionNames = new Intl.DisplayNames(["en"], { type: "region" });
    } catch {
      regionNames = null;
    }
  }
  try {
    return regionNames?.of(c) ?? c;
  } catch {
    return c;
  }
}

/** "Andhra Pradesh, India": the line under a place's name. */
const placeRegion = (p: Place) => [p.admin1, countryName(p.country)].filter(Boolean).join(", ");
/** "Bengaluru, Karnataka, India" (a name that already carries its region is left as it is). */
const placeLabel = (p: Place) => (p.name.includes(",") ? p.name : [p.name, placeRegion(p)].filter(Boolean).join(", "));
const latLon = (p: Place) =>
  `${Math.abs(p.lat).toFixed(4)} ${p.lat >= 0 ? "N" : "S"} · ${Math.abs(p.lon).toFixed(4)} ${p.lon >= 0 ? "E" : "W"}`;

const plain = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/**
 * The list as it is shown: the search's own order, minus the loose look-alikes that trail after the
 * last place whose name really holds what was typed ("Vijayaw" shows Vijayawada, not seven near
 * misses). When no name holds it (an old name such as "Madras"), the list is left exactly as found.
 */
function shownResults(q: string, found: Place[]): Place[] {
  const want = plain(q);
  if (!want) return found;
  let last = -1;
  found.forEach((p, i) => {
    if (plain(p.name).includes(want)) last = i;
  });
  return last === -1 ? found : found.slice(0, last + 1);
}

/** Two places with the same name in the same state can only be told apart by where they are. */
const roughly = (p: Place, t: (key: Key, vars?: Record<string, string | number>) => string) =>
  t("leaf.near", {
    lat: `${Math.abs(p.lat).toFixed(1)}° ${p.lat >= 0 ? "N" : "S"}`,
    lon: `${Math.abs(p.lon).toFixed(1)}° ${p.lon >= 0 ? "E" : "W"}`,
  });

/** The steps. `you` is the wording for the very first person (nobody saved yet), `they` for everyone after. */
const STEPS: ReadonlyArray<{ label: Key; you: Key; they: Key; hint: Key; go: Key | null }> = [
  { label: "leaf.s1.label", you: "leaf.s1.you", they: "leaf.s1.they", hint: "leaf.s1.hint", go: "leaf.s1.go" },
  { label: "leaf.s2.label", you: "leaf.s2.you", they: "leaf.s2.they", hint: "leaf.s2.hint", go: "leaf.s2.go" },
  { label: "leaf.s3.label", you: "leaf.s3.you", they: "leaf.s3.they", hint: "leaf.s3.hint", go: "leaf.s3.go" },
  { label: "leaf.s4.label", you: "leaf.s4.q", they: "leaf.s4.q", hint: "leaf.s4.hint", go: null },
];
const FIRST_STEP = STEPS[0] as (typeof STEPS)[number];
const LAST = STEPS.length - 1;
const NAK_SPAN = 360 / 27;

/** What each history entry of the flow remembers: how many steps deep it is, and the step it came from. */
interface Trail {
  depth?: number;
  from?: number;
}

function Tick() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export default function LeafScreen() {
  const { id } = useParams();
  const editing = useProfile(id);
  const people = useProfiles();
  const settings = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const key = draftKey(id);
  // "?example=1": the example person, filled in and opened on the last step (it replaces a kept draft).
  const wantsExample = !id && params.get("example") === "1";
  // "Add a person" picks up the draft that was being kept, if there is one.
  const [kept] = useState(() => (id || wantsExample ? null : readDraft(draftKey())));
  const [draft, setDraft] = useState<Draft>(() => (wantsExample ? exampleDraft() : (kept ?? freshDraft())));
  const [restored, setRestored] = useState(kept !== null);
  const [loadedFrom, setLoadedFrom] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [gazReady, setGazReady] = useState(false);
  const [online, setOnline] = useState<"idle" | "asking" | "busy" | "failed">("idle");
  const [manual, setManual] = useState(false);
  const [tried, setTried] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [leaving, setLeaving] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const lastSign = useRef(-1);
  const body = useRef<HTMLFormElement>(null);
  const { t, lang, rich } = useT();
  const en = lang === "en";

  // Edit mode: load the person once (or the unsaved changes kept for them). Leaving an edit for
  // "Add a person" starts from that flow's own draft, or an empty one (both routes render this same
  // screen, so React would otherwise keep the old state).
  useEffect(() => {
    if (!id && loadedFrom !== null) {
      const mine = readDraft(draftKey());
      setDraft(mine ?? freshDraft());
      setRestored(mine !== null);
      setLoadedFrom(null);
      return;
    }
    if (editing && loadedFrom !== editing.id) {
      setDraft(readDraft(draftKey(editing.id)) ?? draftFromProfile(editing));
      setRestored(false);
      setLoadedFrom(editing.id);
    }
  }, [id, editing, loadedFrom]);

  /** The place's own clock offset on that day (whole minutes), the sensible start for a manual offset. */
  const offsetAtPlace = (): number => {
    const p = draft.place;
    if (!p || !(draft.y > 0)) return 330;
    try {
      const zone = tzlookup(p.lat, p.lon);
      const dt = DateTime.fromObject({ year: draft.y, month: draft.mo || 1, day: draft.d || 1, hour: 12 }, { zone });
      return dt.isValid ? Math.round(dt.offset) : 330;
    } catch {
      return 330;
    }
  };

  useEffect(() => {
    let live = true;
    loadGazetteer()
      .then(() => live && setGazReady(true))
      .catch(() => live && setGazReady(false));
    return () => {
      live = false;
      abort.current?.abort();
      // The decoded index stays resident: rebuilding it on every visit took seconds on a phone.
    };
  }, []);

  useEffect(() => {
    if (!gazReady) return;
    const q = query.trim();
    setResults(q.length >= 2 ? shownResults(q, searchPlaces(q, 8)) : []);
  }, [query, gazReady]);

  const set = useCallback(<K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v })), []);
  const patch = useCallback((p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p })), []);

  // The tradition: what was picked by hand, else the family's (the person saved last), else what the
  // birth place suggests, else North Indian. It only changes names and the way the chart is drawn.
  const suggested: Tradition = people?.[0]?.tradition ?? traditionOfPlace(draft.place) ?? "north";
  const tradition: Tradition = draft.traditionSet ? draft.tradition : suggested;
  const isExample = !id && sameDraft(draft, exampleDraft());
  const first = !id && people?.length === 0 && !isExample; // the very first person is nearly always the one holding the phone

  const offsetOverrideMin = draft.override === "bombay" ? BOMBAY_TIME : draft.override === "manual" ? draft.manualOffsetMin : undefined;

  // With the clock time unknown the chart is cast for 12:00 local.
  const effH = draft.timeUnknown ? 12 : hourOf(draft);
  const effMi = draft.timeUnknown ? 0 : draft.mi;
  const missing = missingText(draft, draft.timeUnknown, lang);

  // Resolve the written moment: zone, offset and Julian Day are the contract with reality.
  const resolved = useMemo((): { m: BirthMoment | null; err: EngineError | null } => {
    if (missing) return { m: null, err: new EngineError("TIME_INVALID", missing) };
    if (!draft.place) return { m: null, err: new EngineError("PLACE_MISSING", t("leaf.p.choosePlace")) };
    try {
      const m = resolveBirthMoment({
        localY: draft.y,
        localMo: draft.mo,
        localD: draft.d,
        localH: effH,
        localMi: effMi,
        place: draft.place,
        ...(offsetOverrideMin != null ? { offsetOverrideMin } : {}),
      });
      return { m, err: null };
    } catch (e) {
      return { m: null, err: e instanceof EngineError ? e : new EngineError("TIME_INVALID", String(e)) };
    }
  }, [missing, draft.y, draft.mo, draft.d, effH, effMi, draft.place, offsetOverrideMin, t]);

  // The check card: Moon sign, birth star and rising sign for the moment as written.
  const check = useMemo(() => {
    const m = resolved.m;
    const place = draft.place;
    if (!m || !place) return null;
    try {
      const a = angasAt(m.utcMs, settings.preset.ayanamsa);
      const ay = ayanamsa(jdTtFromUtcMs(m.utcMs), settings.preset.ayanamsa);
      const r = lagna(A.MakeTime(new Date(m.utcMs)), place.lat, place.lon, ay);
      return {
        moonSign: signOf(a.moonSid),
        // for the picture on the last step: where the Moon stood, and its phase
        moonSid: a.moonSid,
        elong: a.elongation,
        nak: a.nakshatra.index,
        pada: a.nakshatra.pada,
        lagnaSign: signOf(r.ascSid),
      };
    } catch {
      return null;
    }
  }, [resolved.m, settings.preset.ayanamsa, draft.place]);
  const lg = check?.lagnaSign ?? null;

  useEffect(() => {
    if (lg == null) return;
    if (lastSign.current !== -1 && lastSign.current !== lg) {
      play("tickBright");
      haptics.selection();
    }
    lastSign.current = lg;
  }, [lg]);

  const localStatus = useMemo(() => {
    if (offsetOverrideMin != null || !resolved.m) return null;
    return checkLocalTime(draft.y, draft.mo, draft.d, effH, effMi, resolved.m.zone);
  }, [offsetOverrideMin, resolved.m, draft.y, draft.mo, draft.d, effH, effMi]);

  const clockTrouble =
    resolved.err?.code === "TIME_AMBIGUOUS"
      ? t("leaf.p.twice")
      : localStatus === "nonexistent" || (resolved.err?.code === "TIME_INVALID" && !missing && !!draft.place)
        ? t("leaf.p.skipped")
        : null;
  // Each new clock trouble opens the Advanced panel once, even if the person closed it before.
  const [advOpen, setAdvOpen] = useState(false);
  const lastTrouble = useRef<string | null>(null);
  useEffect(() => {
    if (clockTrouble && clockTrouble !== lastTrouble.current) setAdvOpen(true);
    lastTrouble.current = clockTrouble;
  }, [clockTrouble]);

  // ── The steps ──────────────────────────────────────────────────────────────
  // What stops each step, in plain words (null = the step is complete).
  const problems: Array<string | null> = [
    draft.name.trim() ? null : t("leaf.p.name"),
    missing,
    !draft.place ? t("leaf.p.place") : resolved.m ? null : (clockTrouble ?? resolved.err?.detail ?? t("leaf.p.cannotUse")),
  ];
  const firstBad = problems.findIndex((p) => p !== null);
  const reach = firstBad === -1 ? LAST : firstBad; // the furthest step that may be opened
  const asked = Number(params.get("step"));
  const wanted = Number.isInteger(asked) && asked >= 1 && asked <= STEPS.length ? asked - 1 : id || wantsExample ? LAST : 0;
  const step = Math.min(wanted, reach);
  const problem = step < LAST ? (problems[step] ?? null) : resolved.m ? null : (problems[2] ?? t("leaf.p.cannotSave"));
  const shownProblem = tried ? problem : null; // said only after Next was pressed, beside the field it is about
  const trail = (location.state ?? {}) as Trail;
  const depth = trail.depth ?? 0;
  const fromReview = step < LAST && depth > 0 && trail.from === LAST;
  // Which way the step slides in: forward from the right, back from the left. Still for less motion, and in tests.
  const reduced = useReducedMotion();
  const still = !!reduced || import.meta.env.MODE === "test";
  const lastStep = useRef(step);
  const dir = step >= lastStep.current ? 1 : -1;
  useEffect(() => {
    lastStep.current = step;
  }, [step]);
  const ready = (id ? loadedFrom === id : loadedFrom === null) && people !== undefined;

  // "?example=1" (also when this screen was already open): fill the example in, then drop the flag
  // from the address so a reload or Back does not fill it in again over what was changed since.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the flag itself re-runs this
  useEffect(() => {
    if (!wantsExample) return;
    setDraft(exampleDraft());
    setRestored(false);
    setTried(false);
    navigate({ search: `?step=${LAST + 1}` }, { replace: true, state: location.state });
  }, [wantsExample]);

  // Keep the draft as it changes. A form with nothing new in it keeps nothing.
  useEffect(() => {
    if (!ready || leaving) return;
    const untouched = id ? (editing ? draftFromProfile(editing) : null) : freshDraft();
    if (untouched && sameDraft(draft, untouched)) clearDraft(key);
    else writeDraft(key, draft);
  }, [draft, key, ready, leaving, id, editing]);

  // The address always names the step that is on screen (a reload on a later step with an empty form
  // shows the first one), so Back never lands on a step that was never really reached.
  const stale = ready && !leaving && params.has("step") && wanted !== step;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the mismatch itself re-runs this
  useEffect(() => {
    if (stale) navigate({ search: `?step=${step + 1}` }, { replace: true, state: location.state });
  }, [stale, step]);

  const goTo = (i: number) => {
    if (i === step) return;
    setTried(false);
    navigate({ search: `?step=${i + 1}` }, { state: { depth: depth + 1, from: step } satisfies Trail });
  };
  const next = () => {
    if (problem) {
      setTried(true);
      setNudge((n) => n + 1); // the sentence beside the field says what is missing: bring it into view
      play("dull");
      return;
    }
    // Came here from an Edit on the last step: one tap returns there, to the same history entry.
    if (fromReview) {
      setTried(false);
      navigate(-1);
    } else goTo(step + 1);
  };
  const back = () => {
    setTried(false);
    // Arrived here from the step before: really go back, so the phone's Back button and this one agree.
    if (depth > 0 && trail.from === step - 1) navigate(-1);
    else navigate({ search: `?step=${step}` }, { replace: true, state: trail });
  };

  useEffect(() => {
    if (!nudge) return;
    const said = body.current?.querySelector<HTMLElement>('[role="alert"]');
    if (said && typeof said.scrollIntoView === "function") said.scrollIntoView({ block: "nearest" });
    // ...and put the cursor back in the box it is about, so typing answers it straight away.
    body.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus({ preventScroll: true });
  }, [nudge]);

  // A new step starts at its top with its first field focused. The first screen is one question and
  // one box, so the name box is ready to type in as soon as the screen opens.
  const shown = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (shown.current === null) {
      shown.current = step;
      if (step === 0) body.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
      return;
    }
    if (shown.current === step) return;
    shown.current = step;
    const form = body.current;
    const scroller = form?.closest("main");
    if (scroller && typeof scroller.scrollTo === "function") scroller.scrollTo(0, 0);
    form?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [step, ready]);

  // After a save the steps are taken back out of the history, so Back from the chart does not
  // walk through an empty form. A short timer covers a history that does not answer.
  useEffect(() => {
    if (!leaving) return;
    if (depth === 0) {
      navigate(leaving, { replace: true });
      return;
    }
    const t = window.setTimeout(() => navigate(leaving, { replace: true }), 600);
    return () => window.clearTimeout(t);
  }, [leaving, depth, navigate]);

  const saving = useRef(false);
  const seal = async () => {
    if (!resolved.m) {
      setTried(true);
      play("dull");
      toast(problem ?? t("leaf.p.cannotSave"), "danger");
      return;
    }
    if (saving.current) return;
    saving.current = true;
    const now = Date.now();
    const name = draft.name.trim() || t("leaf.unnamed");
    const profile: Profile = {
      id: editing?.id ?? crypto.randomUUID(),
      name,
      birth: resolved.m,
      handedness: draft.handedness,
      tradition,
      ...(draft.timeUnknown ? { timeUnknown: true } : {}),
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    try {
      await upsertProfile(profile, now);
      await saveSettings({ activeProfileId: profile.id }).catch(() => undefined); // the person is saved either way
      play("thunk");
      haptics.impact("medium");
      toast(t("leaf.toast.saved", { name }));
      countEvent(editing ? "person-edited" : "person-added");
      clearDraft(key);
      setLeaving(`/patri/${profile.id}`); // stays "saving": this screen is on its way out
      if (depth > 0) navigate(-depth);
    } catch (e) {
      saving.current = false;
      toast(t("leaf.toast.fail", { message: e instanceof Error ? e.message : String(e) }), "danger");
    }
  };

  const openManual = () => {
    setManual(true);
    setAdvOpen(true);
  };

  const goOnline = async (allowed = settings.onlineLookupAllowed) => {
    const q = query.trim();
    if (!q) return;
    if (!allowed) {
      setOnline("asking");
      return;
    }
    abort.current?.abort();
    const ac = new AbortController();
    abort.current = ac;
    setOnline("busy");
    try {
      const found = await searchOnline(q, ac.signal);
      setResults(found);
      setOnline(found.length ? "idle" : "failed");
      if (!found.length) openManual();
    } catch (e) {
      setOnline("failed");
      openManual();
      toast(e instanceof NetError ? t("leaf.toast.noNet") : t("leaf.toast.notFound"), "warn");
    }
  };

  const choosePlace = (p: Place) => {
    set("place", p);
    setQuery("");
    setResults([]);
    setTried(false);
    play("tick");
    haptics.selection();
  };

  /** Throw the kept draft away and begin with an empty form. */
  const startAgain = () => {
    clearDraft(key);
    setDraft(freshDraft());
    setRestored(false);
    setTried(false);
    setQuery("");
    setResults([]);
    setManual(false);
    setAdvOpen(false);
    play("tick");
  };

  const fillExample = () => {
    // The example replaces whatever draft was being kept.
    setRestored(false);
    setDraft(exampleDraft());
    play("tick");
    goTo(LAST);
  };

  /** From the example on the last step: empty the form and start at the name. */
  const enterOwn = () => {
    startAgain();
    if (step !== 0) navigate({ search: "?step=1" }, { replace: true, state: location.state });
  };

  const pre1955India = draft.y > 0 && draft.y < 1955 && draft.place?.country === "IN";
  const offSign = draft.manualOffsetMin < 0 ? -1 : 1;
  const offAbs = Math.abs(draft.manualOffsetMin);
  const strip = resolved.m;
  const title = id ? t("leaf.title.edit") : t("leaf.title.add");
  const now = STEPS[step] ?? FIRST_STEP;
  const saveLabel = id ? t("leaf.save.edit") : first ? t("leaf.save.me") : t("leaf.save.them");
  // The sign and star names on the last step: the family's tradition in English, the reader's own script otherwise.
  const rashiShown = (sign: number) => (en ? rashiBoth(sign, tradition) : rashiL(lang, sign, rashiBoth(sign, tradition)));
  const nakShown = (i: number) => (en ? nakBoth(i, tradition) : nakL(lang, i, nakBoth(i, tradition)));

  if (id && editing === null) {
    return (
      <Page label={t("leaf.notFound")} title={t("leaf.notFound")} back noPerson>
        <div className="v-card v-empty">
          <p>{t("leaf.notFound.p")}</p>
          <Link className="v-btn" to="/circle">
            {t("leaf.seePeople")}
          </Link>
        </div>
      </Page>
    );
  }
  if (!ready || leaving) {
    return (
      <Page label={title} title={title} back noPerson>
        <div className="v-skel" role="status">
          {leaving ? t("leaf.saved.opening") : t("c.opening")}
        </div>
      </Page>
    );
  }

  /** Zone, clock offset, Julian Day and rising sign as worked out: the technical read-back. */
  const stripEl = (
    <div className="engraved leaf-strip" role="status" aria-label={t("leaf.strip.aria")}>
      {strip ? (
        <>
          <b>{strip.zone.toUpperCase()}</b>
          <span className="sep" aria-hidden="true">
            ·
          </span>
          <span>
            {formatOffset(strip.offsetMin)}
            {strip.offsetSource === "override" ? t("leaf.strip.manual") : ""}
          </span>
          <span className="sep" aria-hidden="true">
            ·
          </span>
          <span>
            JD <DigitSet text={strip.jdUt.toFixed(4)} />
          </span>
          <span className="sep" aria-hidden="true">
            ·
          </span>
          <span>
            LAGNA {lg != null ? `${SIGN_MARK[lg]} ` : ""}
            <b>
              <DigitSet text={lg != null ? (SIGN_ENGRAVED[lg] ?? "") : "-"} />
            </b>
          </span>
        </>
      ) : (
        <span>{resolved.err?.code === "TIME_AMBIGUOUS" ? t("leaf.strip.needsOffset") : t("leaf.strip.waiting")}</span>
      )}
    </div>
  );

  return (
    <Page label={title} back noPerson className="leafscreen">
      <header className="leaf-head">
        <div className="leaf-head__row">
          <h1 className="leaf-kicker">{title}</h1>
          <p className="leaf-steps__now" aria-live="polite">
            {t("leaf.step", { n: step + 1, total: STEPS.length })}
          </p>
        </div>
        <nav className="leaf-steps" aria-label={t("leaf.steps")}>
          <ol>
            {STEPS.map((s, i) => (
              <li key={s.label}>
                <button
                  type="button"
                  className={i < step ? "is-done" : undefined}
                  aria-label={t("leaf.step.aria", { n: i + 1, label: t(s.label) })}
                  aria-current={i === step ? "step" : undefined}
                  disabled={i > reach}
                  onClick={() => goTo(i)}
                >
                  <span className="leaf-steps__bar" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      <form
        ref={body}
        className="leaf-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step === LAST) void seal();
          else next();
        }}
      >
        <motion.div
          key={step}
          className="leaf-stepbody"
          initial={still ? false : { opacity: 0, x: 28 * dir }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 0.8, 0.2, 1] }}
        >
          <div className="leaf-ask-head">
            <h2 className="v-title leaf-q" id="leaf-q" tabIndex={-1} data-autofocus={step === LAST ? "" : undefined}>
              {first ? t(now.you) : t(now.they)}
            </h2>
            <p className="v-lede" id={step === 2 ? "leaf-place-hint" : "leaf-hint"}>
              {t(now.hint)}
            </p>
          </div>

          {step === 0 ? (
            <>
              {restored && !id ? (
                <div className="v-note leaf-kept" role="status">
                  <span>{t("leaf.kept")}</span>
                  <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={startAgain}>
                    {t("leaf.startAgain")}
                  </button>
                </div>
              ) : null}
              <div className="v-field">
                <label className="vh" htmlFor="leaf-name">
                  {t("leaf.name")}
                </label>
                <input
                  id="leaf-name"
                  className="v-input leaf-name"
                  type="text"
                  value={draft.name}
                  placeholder={t("leaf.name.ph")}
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  maxLength={60}
                  data-autofocus=""
                  aria-describedby={shownProblem ? "leaf-name-err leaf-hint" : "leaf-hint"}
                  aria-invalid={shownProblem ? true : undefined}
                  onChange={(e) => set("name", e.target.value)}
                />
                {shownProblem ? (
                  <p className="v-error leaf-problem" id="leaf-name-err" role="alert">
                    {shownProblem}
                  </p>
                ) : null}
              </div>
              {!id && (restored || (!draft.name && !draft.d && !draft.place)) ? (
                <div className="leaf-example">
                  <span className="v-muted">{t("leaf.looking")}</span>
                  <button type="button" className="v-link" onClick={fillExample}>
                    {t("leaf.example")}
                  </button>
                </div>
              ) : null}
            </>
          ) : null}

          {step === 1 ? (
            <>
              <DateFields y={draft.y} mo={draft.mo} d={draft.d} onChange={patch} />
              <TimeFields hour12={draft.hour12} ampm={draft.ampm} mi={draft.mi} timeUnknown={draft.timeUnknown} onChange={patch} />
              <div className="leaf-switchrow">
                <button
                  type="button"
                  role="switch"
                  className="leaf-switch"
                  aria-checked={draft.timeUnknown}
                  aria-describedby="leaf-unknown-s"
                  onClick={() => {
                    set("timeUnknown", !draft.timeUnknown);
                    play("tick");
                  }}
                >
                  <span className="leaf-switch__t">{t("leaf.unknown")}</span>
                  <span className="leaf-switch__knob" aria-hidden="true" />
                </button>
                <p className="v-hint" id="leaf-unknown-s">
                  {t("leaf.unknown.s")} <InfoDot id="unknown-time" />
                </p>
              </div>
              <Readback
                y={draft.y}
                mo={draft.mo}
                d={draft.d}
                hour12={draft.hour12}
                ampm={draft.ampm}
                mi={draft.mi}
                timeUnknown={draft.timeUnknown}
                urgent={tried}
              />
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="v-field">
                <label className="vh" htmlFor="leaf-place">
                  {t("leaf.place")}
                </label>
                <input
                  id="leaf-place"
                  className="v-input"
                  type="search"
                  value={query}
                  placeholder={draft.place ? t("leaf.place.ph.change") : t("leaf.place.ph")}
                  spellCheck={false}
                  autoComplete="off"
                  enterKeyHint="search"
                  aria-describedby="leaf-place-hint leaf-place-chosen"
                  aria-invalid={shownProblem && !draft.place ? true : undefined}
                  data-autofocus=""
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setOnline("idle");
                  }}
                  onKeyDown={(e) => {
                    // Enter in a half-typed search must not skip ahead: the place is picked from the list.
                    if (e.key !== "Enter" || !query.trim()) return;
                    e.preventDefault();
                    // The keyboard's own Search key does something useful: a single match is taken,
                    // and with several the keyboard gets out of the way of the list.
                    const only = results.length === 1 ? results[0] : undefined;
                    if (only) choosePlace(only);
                    else if (results.length > 1) e.currentTarget.blur();
                  }}
                />
              </div>
              {results.length ? (
                <ul className="v-list leaf-results" aria-label={t("leaf.found")}>
                  {results.map((p) => {
                    const region = placeRegion(p);
                    const twin = results.some((o) => o !== p && o.name === p.name && placeRegion(o) === region);
                    const sub = [region, twin ? roughly(p, t) : ""].filter(Boolean).join(" · ");
                    return (
                      <li key={`${p.geonameId ?? ""}-${p.lat}-${p.lon}`}>
                        <button type="button" className="v-row" onClick={() => choosePlace(p)}>
                          <span className="v-row__body">
                            <span className="v-row__t">{p.name}</span>
                            {sub ? <span className="v-row__s">{sub}</span> : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              {query.trim().length >= 2 && results.length === 0 ? (
                <div className="leaf-online">
                  <p role="status">{gazReady ? t("leaf.notInList") : t("leaf.loadingPlaces")}</p>
                  <div className="v-actions">
                    <button
                      type="button"
                      className="v-btn v-btn--ghost v-btn--sm"
                      disabled={online === "busy"}
                      onClick={() => void goOnline()}
                    >
                      {online === "busy" ? t("leaf.searching") : t("leaf.searchOnline")}
                    </button>
                    <button type="button" className="v-btn v-btn--quiet v-btn--sm" onClick={openManual}>
                      {t("leaf.typeCoords")}
                    </button>
                  </div>
                </div>
              ) : null}
              <div
                className={`leaf-chosen${draft.place ? " is-set" : tried ? " is-missing" : ""}`}
                id="leaf-place-chosen"
                role={!draft.place && tried ? "alert" : undefined}
                aria-live={!draft.place && tried ? undefined : "polite"}
              >
                {draft.place ? (
                  <>
                    <span className="leaf-chosen__tick">
                      <Tick />
                    </span>
                    <span className="leaf-chosen__body">
                      <span className="leaf-chosen__t">{placeLabel(draft.place)}</span>
                      {draft.place.source === "manual" ? <span className="leaf-ll">{latLon(draft.place)}</span> : null}
                    </span>
                  </>
                ) : (
                  <span>{tried ? t("leaf.notChosen") : t("leaf.willShow")}</span>
                )}
              </div>

              {clockTrouble ? (
                <p className="v-note v-note--warn" role={shownProblem ? "alert" : "status"}>
                  {clockTrouble}
                </p>
              ) : draft.place && shownProblem ? (
                <p className="v-error leaf-problem" role="alert">
                  {shownProblem}
                </p>
              ) : null}
              {draft.override !== "none" ? <p className="v-note v-note--warn">{t("leaf.manualNote")}</p> : null}

              <details className="v-fold" open={draft.override !== "none" || advOpen} onToggle={(e) => setAdvOpen(e.currentTarget.open)}>
                <summary>
                  <span>
                    {t("leaf.adv")}
                    <span className="v-fold__s">{t("leaf.adv.s")}</span>
                  </span>
                </summary>
                <div className="v-fold__body">
                  <div className="v-field">
                    <span className="v-label" id="leaf-off-l">
                      {t("leaf.offset")} <InfoDot id="timezone" />
                    </span>
                    <span className="v-hint">{pre1955India ? t("leaf.offset.pre1955") : t("leaf.offset.auto")}</span>
                    <div className="v-seg leaf-seg" role="radiogroup" aria-labelledby="leaf-off-l">
                      {(["none", "bombay", "manual"] as const).map((o) => (
                        <button
                          key={o}
                          type="button"
                          role="radio"
                          aria-checked={draft.override === o}
                          onClick={() =>
                            o === "manual" && draft.override !== "manual"
                              ? patch({ override: o, manualOffsetMin: offsetAtPlace() })
                              : set("override", o)
                          }
                        >
                          {t(`leaf.off.${o}`)}
                        </button>
                      ))}
                    </div>
                  </div>
                  {draft.override === "manual" ? (
                    <fieldset className="bf-group">
                      <legend className="v-label">{t("leaf.off.legend")}</legend>
                      <div className="bf-row bf-row--pair">
                        <div className="bf-cell">
                          <label htmlFor="leaf-off-h">{t("leaf.off.h")}</label>
                          <select
                            id="leaf-off-h"
                            className="v-select bf-select"
                            value={offSign * Math.floor(offAbs / 60)}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              set("manualOffsetMin", (v < 0 ? -1 : 1) * (Math.abs(v) * 60 + (offAbs % 60)));
                            }}
                          >
                            {Array.from({ length: 27 }, (_, i) => i - 12).map((v) => (
                              <option key={v} value={v}>
                                {v < 0 ? "−" : "+"}
                                {String(Math.abs(v)).padStart(2, "0")}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="bf-cell">
                          <label htmlFor="leaf-off-m">{t("leaf.off.m")}</label>
                          <select
                            id="leaf-off-m"
                            className="v-select bf-select"
                            value={offAbs % 60}
                            onChange={(e) => set("manualOffsetMin", offSign * (Math.floor(offAbs / 60) * 60 + Number(e.target.value)))}
                          >
                            {Array.from({ length: 60 }, (_, i) => i).map((m) => (
                              <option key={m} value={m}>
                                {String(m).padStart(2, "0")}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </fieldset>
                  ) : null}

                  <div className="v-field">
                    <span className="v-label">{t("leaf.coords")}</span>
                    <span className="v-hint">{t("leaf.coords.hint")}</span>
                    {draft.place ? <span className="leaf-ll">{t("leaf.coords.now", { ll: latLon(draft.place) })}</span> : null}
                    {manual ? (
                      <ManualPlace
                        initial={draft.place ?? SKY_FALLBACK}
                        onSet={(p) => {
                          choosePlace(p);
                          setManual(false);
                        }}
                      />
                    ) : (
                      <div>
                        <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={() => setManual(true)}>
                          {t("leaf.coords.byHand")}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="v-field">
                    <span className="v-label">{t("leaf.worked")}</span>
                    {stripEl}
                  </div>
                  <div className="v-field">
                    <span className="v-label">
                      {t("alm.f.ayanamsa")} <InfoDot id="ayanamsha" />
                    </span>
                    <span className="v-hint">
                      Lahiri (
                      {settings.preset.ayanamsa === "se-true"
                        ? "SE-true"
                        : settings.preset.ayanamsa === "se-mean"
                          ? "SE-mean"
                          : "Drik-compatible"}
                      ) · node: {settings.preset.node}.{" "}
                      <Link className="leaf-inline" to="/drawer">
                        {t("leaf.changeInSettings")}
                      </Link>
                    </span>
                  </div>
                </div>
              </details>
            </>
          ) : null}

          {step === LAST ? (
            <>
              {isExample ? (
                <div className="v-note leaf-kept" role="note">
                  <span>{t("leaf.exampleNote")}</span>
                  <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={enterOwn}>
                    {t("leaf.useOwn")}
                  </button>
                </div>
              ) : null}
              <ul className="v-card v-card--flush leaf-review" aria-label={t("leaf.entered")}>
                <li>
                  <p className="leaf-review__name">{draft.name.trim()}</p>
                  <button type="button" className="v-btn v-btn--quiet v-btn--sm" aria-label={t("leaf.change.name")} onClick={() => goTo(0)}>
                    {t("c.edit")}
                  </button>
                </li>
                <li>
                  <Readback
                    y={draft.y}
                    mo={draft.mo}
                    d={draft.d}
                    hour12={draft.hour12}
                    ampm={draft.ampm}
                    mi={draft.mi}
                    timeUnknown={draft.timeUnknown}
                    lead={t("leaf.born")}
                    weekday
                  />
                  <button type="button" className="v-btn v-btn--quiet v-btn--sm" aria-label={t("leaf.change.when")} onClick={() => goTo(1)}>
                    {t("c.edit")}
                  </button>
                </li>
                <li>
                  <p>{draft.place ? rich("leaf.in", { place: <b>{placeLabel(draft.place)}</b> }) : t("leaf.noPlace")}</p>
                  <button
                    type="button"
                    className="v-btn v-btn--quiet v-btn--sm"
                    aria-label={t("leaf.change.place")}
                    onClick={() => goTo(2)}
                  >
                    {t("c.edit")}
                  </button>
                </li>
              </ul>

              {check ? (
                <figure className="leaf-sky v-night">
                  <SkyWindow
                    centre={check.moonSid}
                    from={check.nak * NAK_SPAN}
                    span={NAK_SPAN}
                    bodies={[{ id: "MO", lon: check.moonSid, name: t("leaf.sky.moon") }]}
                    elong={check.elong}
                    label={t("leaf.sky.aria", {
                      star: nakL(lang, check.nak, NAKSHATRA_NAMES[check.nak] ?? ""),
                      sign: rashiL(lang, check.moonSign, SIGN_WESTERN[check.moonSign] ?? ""),
                    })}
                  />
                  <figcaption>
                    <span className="leaf-sky__k">{t("leaf.sky.under")}</span>
                    <span className="leaf-sky__v">{nakShown(check.nak)}</span>
                    <span className="leaf-sky__s">
                      {t("leaf.sky.s", { sign: rashiL(lang, check.moonSign, SIGN_WESTERN[check.moonSign] ?? "") })}
                      {draft.timeUnknown ? t("leaf.sky.noon") : ""}
                    </span>
                  </figcaption>
                </figure>
              ) : null}

              <section className={`leaf-check${check ? "" : " is-waiting"}`} aria-labelledby="leaf-check-h" aria-live="polite">
                <div className="v-sec">
                  <h3 id="leaf-check-h">{t("leaf.check.h")}</h3>
                </div>
                {check ? (
                  <>
                    <dl className="v-card leaf-check__grid">
                      <div>
                        <dt>{t("leaf.check.moon")}</dt>
                        <dd>
                          {rashiShown(check.moonSign)}
                          {en ? <small>{SIGN_WESTERN[check.moonSign]}</small> : null}
                        </dd>
                      </div>
                      <div>
                        <dt>{t("leaf.check.star")}</dt>
                        <dd>
                          {nakShown(check.nak)}
                          <small>{t("leaf.check.pada", { n: check.pada })}</small>
                        </dd>
                      </div>
                      <div>
                        <dt>{t("leaf.check.lagna")}</dt>
                        <dd>
                          {draft.timeUnknown ? t("leaf.check.needsTime") : rashiShown(check.lagnaSign)}
                          {draft.timeUnknown || !en ? null : <small>{SIGN_WESTERN[check.lagnaSign]}</small>}
                        </dd>
                      </div>
                    </dl>
                    <p className="leaf-check__p">{t("leaf.check.p")}</p>
                  </>
                ) : (
                  <p className="v-card leaf-check__p">
                    {problem ?? t("leaf.check.fail")} {t("leaf.check.wait")}
                  </p>
                )}
              </section>

              {clockTrouble ? (
                <p className="v-note v-note--warn" role="status">
                  {clockTrouble}
                </p>
              ) : null}
              {draft.timeUnknown ? <p className="v-note">{t("leaf.noonNote")}</p> : null}
              {draft.override !== "none" ? <p className="v-note v-note--warn">{t("leaf.manualNote")}</p> : null}

              <div className="v-field leaf-trad">
                <span className="v-label" id="leaf-trad-l">
                  {t("leaf.trad")} <span className="leaf-label-s">{t("leaf.trad.s")}</span>
                </span>
                <div className="v-seg leaf-seg" role="radiogroup" aria-labelledby="leaf-trad-l" aria-describedby="leaf-trad-s">
                  {(Object.keys(TRADITION_LABEL) as Tradition[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={tradition === k}
                      onClick={() => patch({ tradition: k, traditionSet: true })}
                    >
                      {t(`leaf.trad.${k}`)}
                    </button>
                  ))}
                </div>
                <span className="v-hint" id="leaf-trad-s" aria-live="polite">
                  {t(`leaf.trad.n.${tradition}`)} {t("leaf.trad.same")}
                </span>
              </div>

              <details className="v-fold">
                <summary>
                  <span>
                    {t("leaf.more")}
                    <span className="v-fold__s">{t("leaf.more.s")}</span>
                  </span>
                </summary>
                <div className="v-fold__body">
                  <div className="v-field">
                    <span className="v-label" id="leaf-hand-l">
                      {t("leaf.hand")} <span className="leaf-label-s">{t("leaf.hand.s")}</span>
                    </span>
                    <div className="v-seg leaf-seg" role="radiogroup" aria-labelledby="leaf-hand-l">
                      {(["right", "left"] as const).map((h) => (
                        <button
                          key={h}
                          type="button"
                          role="radio"
                          aria-checked={draft.handedness === h}
                          onClick={() => set("handedness", h)}
                        >
                          {h === "right" ? t("leaf.hand.right") : t("leaf.hand.left")}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="v-field">
                    <span className="v-label">{t("leaf.worked")}</span>
                    {stripEl}
                    {draft.place ? <p className="leaf-ll leaf-coords">{t("leaf.coordsOf", { ll: latLon(draft.place) })}</p> : null}
                  </div>
                </div>
              </details>
            </>
          ) : null}
        </motion.div>

        {/* The way forward stays in reach: this bar is pinned to the bottom of the scrolling page. */}
        <div className="leaf-foot" data-testid="leaf-actions">
          <div className="leaf-foot__row">
            {step > 0 ? (
              <button type="button" className="v-btn v-btn--ghost" onClick={back}>
                {t("c.back")}
              </button>
            ) : null}
            {step === LAST ? (
              <button type="submit" className="v-btn leaf-foot__go" disabled={!resolved.m}>
                {saveLabel}
              </button>
            ) : (
              <button type="submit" className="v-btn leaf-foot__go">
                {fromReview ? t("leaf.done") : now.go ? t(now.go) : ""}
              </button>
            )}
          </div>
        </div>
      </form>

      <Sheet open={online === "asking"} onClose={() => setOnline("idle")} label={t("leaf.online.q")}>
        <div className="leaf-ask">
          <h2>{t("leaf.online.q")}</h2>
          <p>{t("leaf.online.p", { q: query.trim() })}</p>
          <div className="v-actions">
            <button
              type="button"
              className="v-btn"
              onClick={() => {
                void saveSettings({ onlineLookupAllowed: true }).then(() => {
                  setOnline("idle");
                  void goOnline(true);
                });
              }}
            >
              {t("leaf.online.allow")}
            </button>
            <button type="button" className="v-btn v-btn--ghost" onClick={() => setOnline("idle")}>
              {t("leaf.online.stay")}
            </button>
          </div>
        </div>
      </Sheet>
    </Page>
  );
}

function ManualPlace({ initial, onSet }: { initial: Place; onSet: (p: Place) => void }) {
  const [lat, setLat] = useState(String(initial.lat));
  const [lon, setLon] = useState(String(initial.lon));
  const [name, setName] = useState("");
  const { t } = useT();
  const la = Number(lat);
  const lo = Number(lon);
  const ok =
    lat.trim() !== "" && lon.trim() !== "" && Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
  const use = () => {
    if (ok) onSet({ name: name.trim() || `${la.toFixed(2)}, ${lo.toFixed(2)}`, country: "", lat: la, lon: lo, source: "manual" });
  };
  // Enter in these boxes uses the coordinates; it must not skip to the next step.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    use();
  };
  return (
    <fieldset className="bf-group leaf-manual">
      <legend className="v-label">{t("leaf.man.legend")}</legend>
      <div className="bf-cell">
        <label htmlFor="leaf-man-name">{t("leaf.man.name")}</label>
        <input
          id="leaf-man-name"
          className="v-input"
          value={name}
          autoComplete="off"
          placeholder={t("leaf.man.ph")}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      <div className="bf-row bf-row--pair">
        <div className="bf-cell">
          <label htmlFor="leaf-man-lat">{t("leaf.man.lat")}</label>
          <input
            id="leaf-man-lat"
            className="v-input"
            inputMode="decimal"
            autoComplete="off"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
        <div className="bf-cell">
          <label htmlFor="leaf-man-lon">{t("leaf.man.lon")}</label>
          <input
            id="leaf-man-lon"
            className="v-input"
            inputMode="decimal"
            autoComplete="off"
            value={lon}
            onChange={(e) => setLon(e.target.value)}
            onKeyDown={onKeyDown}
          />
        </div>
      </div>
      <div>
        <button type="button" className="v-btn v-btn--ghost v-btn--sm" disabled={!ok} onClick={use}>
          {t("leaf.man.use")}
        </button>
      </div>
    </fieldset>
  );
}
