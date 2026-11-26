// #/rectify and #/rectify/:id, "Check the birth time": how much of a person's chart depends on the
// clock time it was cast for. The hours around the recorded time (or the whole day, when no time is
// saved) are laid out as one strip of rising signs with their real edges; the time under the finger
// is read out; and, with three or more life events saved, each stretch is held against them beside
// what chance alone would give. A sensitivity check and a mirror: it never claims to find the true
// time, and it never changes anything without a confirmation that reads both times back.
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { useActiveProfile, useLifeEvents, useProfiles, useSettingsLoaded } from "../../app/hooks";
import { Reveal } from "../../components/ui/Motion";
import { Page } from "../../components/ui/Page";
import { Screen } from "../../components/ui/Screen";
import { Sheet } from "../../components/ui/Sheet";
import { nakBoth, rashiName } from "../../data/regional";
import {
  type Band,
  bandAt,
  CITATIONS,
  type Clock,
  holdMargin,
  type RectifyScan,
  type ScanEvent,
  type ScanSample,
} from "../../engine/rectify";
import { MATTERS } from "../../engine/timeline";
import { PRESET_HASH, type Profile } from "../../engine/types";
import { useCompute } from "../../platform/compute";
import { toast } from "../../state/ui";
import { fieldsOfHour, Readback } from "../leaf/BirthFields";
import { applyTime, goBackTo, readPrev, type WrittenTime } from "./apply";
import { RectifyMark, rememberHold } from "./RectifyTeaser";
import { TimeStrip } from "./TimeStrip";
import {
  bandWhen,
  chanceText,
  chapterLine,
  clockText,
  durationText,
  fitText,
  headline,
  MIN_EVENTS,
  plural,
  shiftText,
  signWord,
  slideText,
  starLine,
  testedBands,
  testedLine,
} from "./words";
import "./rectify.css";

export { RectifyMark, RectifyTeaser } from "./RectifyTeaser";

const LABEL = "Check the birth time";
const DAY_MS = 86_400_000;

function Empty() {
  return (
    <Page label={LABEL} title={LABEL} back>
      <section className="v-card v-empty" aria-labelledby="rct-empty-h">
        <span className="v-empty__art" aria-hidden="true">
          <RectifyMark size={30} />
        </span>
        <h2 id="rct-empty-h" className="v-card__title">
          How much does the exact time matter?
        </h2>
        <p className="v-muted">
          Many families know a birth time only roughly. Add the birth details once, and Vyomaphala shows how far the time could be off
          before the chart would change.
        </p>
        <Link to="/leaf/new" className="v-btn">
          Add your birth details
        </Link>
        <p className="v-small v-muted">Takes about a minute. Stays on this device.</p>
      </section>
    </Page>
  );
}

const line = (w: string): React.CSSProperties => ({ "--w": w }) as React.CSSProperties;

/** The band and grey cards while the times are being worked through. */
function Waiting({ name }: { name: string }) {
  return (
    <Page
      label={LABEL}
      back
      className="rct"
      hero={
        <section className="rct-band" aria-labelledby="rct-h">
          <p className="rct-band__eyebrow">Check the birth time · {name}</p>
          <h1 id="rct-h" className="rct-band__title">
            How much the chart depends on the time
          </h1>
          <div className="rct-band__wait" aria-hidden="true" />
        </section>
      }
    >
      <div className="v-sk" role="status" aria-busy="true">
        <span className="v-sk__label">Working through the nearby times…</span>
        <div className="v-sk--card" aria-hidden="true">
          <i className="v-sk--line" style={line("40%")} />
          <i className="v-sk--line" />
          <i className="v-sk--line" style={line("70%")} />
        </div>
        <div className="v-sk--card" aria-hidden="true">
          <i className="v-sk--line" style={line("52%")} />
          <i className="v-sk--line" />
        </div>
      </div>
    </Page>
  );
}

/** Which sky the band wears: the hour under the finger, roughly as the day goes. */
function skyOf(c: Clock): string {
  const t = c.h + c.mi / 60;
  if (t < 5 || t >= 19.5) return "night";
  if (t < 7) return "dawn";
  if (t < 16) return "day";
  return t < 18 ? "golden" : "dusk";
}

const written = (c: Clock): WrittenTime => ({ y: c.y, mo: c.mo, d: c.d, h: c.h, mi: c.mi, unknown: false });
const prevWords = (t: WrittenTime): string => (t.unknown ? "time not known" : clockText({ ...t, day: 0 }));

function ReadTime({ t, lead }: { t: WrittenTime; lead: string }) {
  return <Readback y={t.y} mo={t.mo} d={t.d} {...fieldsOfHour(t.h)} mi={t.mi} timeUnknown={t.unknown} lead={lead} />;
}

/** What is different at the selected time, against the recorded one. */
function diffLine(scan: RectifyScan, cur: ScanSample, rec: ScanSample | undefined, profile: Profile): string {
  if (scan.timeUnknown || !rec) {
    return `For a birth at ${clockText(cur.clock)} the rising sign would be ${signWord(cur.lagnaSign)}. Nothing is saved unless you choose to use this time.`;
  }
  if (cur.offMin === 0) return "This is the time saved now.";
  const changed: string[] = [];
  if (cur.lagnaSign !== rec.lagnaSign)
    changed.push(`the rising sign would be ${signWord(cur.lagnaSign)} instead of ${signWord(rec.lagnaSign)}`);
  if (cur.moonSign !== rec.moonSign) changed.push(`the Moon sign ${signWord(cur.moonSign)} instead of ${signWord(rec.moonSign)}`);
  if (cur.moonStar !== rec.moonStar)
    changed.push(`the birth star ${nakBoth(cur.moonStar, profile.tradition)} instead of ${nakBoth(rec.moonStar, profile.tradition)}`);
  else if (cur.moonPada !== rec.moonPada) changed.push(`the star's quarter ${cur.moonPada} instead of ${rec.moonPada}`);
  const slide = cur.moonStar === rec.moonStar ? (scan.slideMsPer10Min * cur.offMin) / 10 : 0;
  const dates = slide ? ` Every chapter date would fall ${slideText(slide)} ${slide < 0 ? "earlier" : "later"}.` : "";
  if (!changed.length) return `The Moon sign, birth star and rising sign are the same as at the recorded time.${dates}`;
  return `At this time ${changed.join(", ")}.${dates}`;
}

function BandRows({
  bands,
  judged,
  best,
  cur,
  recorded,
}: {
  bands: Band[];
  judged: number;
  best: Band[];
  cur: ScanSample;
  recorded: Band | undefined;
}) {
  return (
    <ol className="rct-rows">
      {bands.map((b) => {
        const on = cur.offMin >= b.startMin && (b.openEnd || cur.offMin < b.endMin);
        return (
          <li key={b.startMin} data-on={on ? "" : undefined} data-best={best.includes(b) ? "" : undefined}>
            <span className="rct-rows__n">
              <b>{signWord(b.value)} rising</b>
              <span>{bandWhen(b)}</span>
            </span>
            <span className="rct-rows__f">
              <b>{fitText(b, judged)}</b>
              <span>{chanceText(b)}</span>
            </span>
            {best.includes(b) || b === recorded ? (
              <span className="rct-rows__c">
                {best.includes(b) ? <span className="v-chip v-chip--calm">Fits your events best</span> : null}
                {b === recorded ? <span className="v-chip">Recorded time</span> : null}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

export default function RectifyScreen() {
  const { id } = useParams();
  const profiles = useProfiles();
  const active = useActiveProfile();
  const profile = (id ? profiles?.find((p) => p.id === id) : active) ?? active;
  const settings = useSettingsLoaded();
  const events = useLifeEvents(profile?.id);
  // The screen is a picture of the day it was opened on.
  const [nowMs] = useState(() => Math.floor(Date.now() / DAY_MS) * DAY_MS);
  const [picked, setPicked] = useState<{ key: string; i: number } | null>(null);
  const [asking, setAsking] = useState<WrittenTime | null>(null);
  const [busy, setBusy] = useState(false);

  const presetHash = settings ? PRESET_HASH(settings.preset) : "";
  const key = profile && settings ? `${profile.id}|${profile.updatedAt}|${presetHash}|${nowMs}` : "";
  const ready = profile && settings ? { profile, preset: settings.preset, nowMs } : null;
  // The sky alone is quick; the events need a full cast per candidate and arrive after it.
  const scan = useCompute("rectifyScan", ready ? { ...ready, events: [] } : null, key);
  const judgeable = useMemo<ScanEvent[]>(
    () => (events ?? []).filter((e) => MATTERS[e.kind]).map((e) => ({ kind: e.kind, when: e.when })),
    [events],
  );
  const enough = judgeable.length >= MIN_EVENTS;
  const tested = useCompute(
    "rectifyScan",
    ready && enough ? { ...ready, events: judgeable } : null,
    `${key}|${judgeable.map((e) => `${e.kind}:${e.when}`).join(",")}`,
  );

  const hold = scan?.hold ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` names the person and the birth details
  useEffect(() => {
    if (profile && hold && !(hold.openStart || hold.openEnd)) rememberHold(profile, presetHash, holdMargin(hold));
  }, [key, hold]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again after every save
  const prev = useMemo(() => (profile ? readPrev(profile) : null), [profile?.id, profile?.updatedAt, busy]);

  if (profiles === undefined) return <Screen label={LABEL}>{null}</Screen>;
  if (!profile) return <Empty />;
  if (scan === null) {
    return (
      <Page label={LABEL} title={LABEL} back>
        <section className="v-card v-empty">
          <p>These birth details could not be worked through. Check the date, time and place.</p>
          <Link className="v-btn" to={`/leaf/${profile.id}/edit`}>
            Open the birth details
          </Link>
        </section>
      </Page>
    );
  }
  if (!scan) return <Waiting name={profile.name} />;

  const zero = Math.max(
    0,
    scan.samples.findIndex((s) => s.offMin === 0),
  );
  const sel = Math.min(scan.samples.length - 1, picked && picked.key === key ? picked.i : zero);
  const cur = scan.samples[sel] as ScanSample;
  const rec = scan.timeUnknown ? undefined : scan.samples[zero];
  const moved = !scan.timeUnknown && cur.offMin !== 0;
  const head = headline(scan, profile);
  const shift = shiftText(cur.offMin);
  const t = profile.tradition;
  const curClock = clockText(cur.clock);

  const closed = scan.lagnaBands.filter((b) => !b.openStart && !b.openEnd).map((b) => b.endMin - b.startMin);
  const results = tested ?? null;
  const judged = results?.judged ?? 0;
  const verdict = results && judged >= MIN_EVENTS ? testedBands(results) : null;
  const recordedBand = results && !results.timeUnknown ? bandAt(results.lagnaBands, 0) : undefined;
  const testedCur = results?.samples[sel];
  const manyBands = scan.lagnaBands.length > 5;

  const confirm = async () => {
    if (!asking || busy) return;
    setBusy(true);
    try {
      await applyTime(profile, asking);
      toast(`Birth time changed to ${prevWords(asking)}. The chart is worked out again from it.`);
      setAsking(null);
      setPicked(null);
    } catch {
      toast("That clock time cannot be saved here. Open the birth details to set it by hand.", "danger");
    } finally {
      setBusy(false);
    }
  };
  const goBack = async () => {
    if (!prev || busy) return;
    setBusy(true);
    try {
      await goBackTo(profile, prev);
      toast(`Back to ${prevWords(prev)}.`);
      setPicked(null);
    } catch {
      toast("Could not go back. Open the birth details to set the time by hand.", "danger");
    } finally {
      setBusy(false);
    }
  };

  const hero = (
    <section className="rct-band" aria-labelledby="rct-h">
      <p className="rct-band__eyebrow">Check the birth time · {profile.name}</p>
      <h1 id="rct-h" className="rct-band__title">
        {head.title}
      </h1>
      <p className="rct-band__line">{head.line}</p>
      <TimeStrip
        scan={scan}
        tested={verdict ? (results ?? undefined) : undefined}
        sel={sel}
        onSel={(i) => setPicked({ key, i })}
        tradition={t}
      />
      <p className="rct-read" aria-live="polite">
        <b>{curClock}</b>
        <span>
          {scan.timeUnknown ? "" : shift ? `${shift} than recorded · ` : "the recorded time · "}
          {signWord(cur.lagnaSign)} rising, {Math.floor(cur.lagnaDeg)}° risen
        </span>
      </p>
      {moved ? (
        <button type="button" className="rct-backto" onClick={() => setPicked(null)}>
          Back to the recorded time
        </button>
      ) : null}
    </section>
  );

  return (
    <Page label={`${LABEL}: ${profile.name}`} back wide className="rct" hero={hero} sky={skyOf(cur.clock)}>
      {scan.timeUnknown ? (
        <p className="v-note rct-note" role="note">
          No birth time is saved for {profile.name}, so noon is used and the rising sign is left out of every reading. Nothing here can find
          the time: it shows what each hour of that day would change.
        </p>
      ) : null}
      <div className="rct-cols">
        <Reveal i={0}>
          <section className="v-card rct-sel" aria-labelledby="rct-sel-h">
            <h2 id="rct-sel-h" className="rct-h">
              At {curClock}
              {scan.timeUnknown ? null : <span className={`v-chip${moved ? "" : " v-chip--gold"}`}>{moved ? shift : "Recorded time"}</span>}
            </h2>
            <dl className="rct-three" aria-label="The three key signs at this time">
              <div data-changed={rec && cur.moonSign !== rec.moonSign ? "" : undefined}>
                <dt>Moon sign</dt>
                <dd>
                  {rashiName(cur.moonSign, t)}
                  <small>{signWord(cur.moonSign)}</small>
                </dd>
              </div>
              <div data-changed={rec && (cur.moonStar !== rec.moonStar || cur.moonPada !== rec.moonPada) ? "" : undefined}>
                <dt>Birth star</dt>
                <dd>
                  {nakBoth(cur.moonStar, t)}
                  <small>Quarter (pada) {cur.moonPada}</small>
                </dd>
              </div>
              <div data-changed={rec && cur.lagnaSign !== rec.lagnaSign ? "" : undefined}>
                <dt>Rising sign</dt>
                <dd>
                  {rashiName(cur.lagnaSign, t)}
                  <small>{signWord(cur.lagnaSign)}</small>
                </dd>
              </div>
            </dl>
            <p className="rct-sel__diff">{diffLine(scan, cur, rec, profile)}</p>
            {testedCur && testedCur.fits !== null && verdict ? (
              <p className="rct-sel__fit">
                {testedCur.fits} of {testedCur.judged} of your events fit at this time; chance alone would give about{" "}
                {Math.round(testedCur.chance ?? 0)}.
              </p>
            ) : null}
            {moved || scan.timeUnknown || prev ? (
              <div className="v-actions rct-sel__acts">
                {moved || scan.timeUnknown ? (
                  <button type="button" className="v-btn" disabled={busy} onClick={() => setAsking(written(cur.clock))}>
                    Use this time
                  </button>
                ) : null}
                {prev ? (
                  <button type="button" className="v-btn v-btn--ghost" disabled={busy} onClick={() => void goBack()}>
                    Go back to {prevWords(prev)}
                  </button>
                ) : null}
              </div>
            ) : null}
            {moved || scan.timeUnknown ? (
              <p className="rct-sel__s">Nothing changes until you confirm, and you can always go back.</p>
            ) : null}
          </section>
        </Reveal>

        <Reveal i={1}>
          <section className="v-card rct-chg" aria-labelledby="rct-chg-h">
            <h2 id="rct-chg-h" className="rct-h">
              What changes with the time
            </h2>
            <dl className="rct-dl">
              <div>
                <dt>Rising sign</dt>
                <dd>
                  {manyBands ? (
                    <>
                      {plural(scan.lagnaBands.length, "stretch", "stretches")} that day
                      {closed.length
                        ? `, each lasting between ${durationText(Math.min(...closed))} and ${durationText(Math.max(...closed))}`
                        : ""}
                      . The houses of the chart are counted from it, so most of a reading rests on it.
                    </>
                  ) : (
                    <>
                      {scan.lagnaBands.map((b) => `${signWord(b.value)} ${bandWhen(b)}`).join("; ")}. The houses of the chart are counted
                      from it, so most of a reading rests on it.
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt>Finer divisions</dt>
                <dd>
                  The rising sign of the ninth-part chart (navāṁśa) is {signWord(cur.navLagna)} at {curClock}. It changes about every{" "}
                  {hold && !hold.openStart && !hold.openEnd ? durationText((hold.endMin - hold.startMin) / 9) : "10 to 15 minutes"}, so it
                  needs a time known almost to the minute.
                </dd>
              </div>
              <div>
                <dt>The Moon's star</dt>
                <dd>{starLine(scan, profile)}</dd>
              </div>
              <div>
                <dt>Life chapters</dt>
                <dd>{chapterLine(scan)}</dd>
              </div>
            </dl>
            {manyBands ? (
              <details className="rct-more">
                <summary>All {scan.lagnaBands.length} stretches, with their times</summary>
                <ol className="rct-list">
                  {scan.lagnaBands.map((b) => (
                    <li key={b.startMin}>
                      <b>{signWord(b.value)}</b>
                      <span>{bandWhen(b)}</span>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </section>
        </Reveal>
      </div>

      <Reveal i={2}>
        <section className="v-card rct-test" aria-labelledby="rct-test-h">
          <h2 id="rct-test-h" className="rct-h">
            Test it against your life
          </h2>
          {events === undefined || (enough && tested === undefined) ? (
            <div className="rct-test__wait" role="status" aria-busy="true">
              <span className="v-sk__label">Holding each time against your events…</span>
              <i className="v-sk--line" style={line("60%")} aria-hidden="true" />
              <i className="v-sk--line" aria-hidden="true" />
              <i className="v-sk--line" style={line("80%")} aria-hidden="true" />
            </div>
          ) : results && verdict ? (
            <>
              <p className="rct-lede">
                Each stretch of time gives a different chart. Here is how many of your {judged} saved events fall in periods tradition would
                link to them under each, beside what chance alone would give.
              </p>
              <BandRows
                bands={manyBands ? verdict.bestBands : results.lagnaBands}
                judged={judged}
                best={verdict.allTie ? [] : verdict.bestBands}
                cur={cur}
                recorded={recordedBand}
              />
              <p className="rct-test__say">{testedLine(results, verdict)}</p>
              {manyBands ? (
                <details className="rct-more">
                  <summary>All {results.lagnaBands.length} stretches against your events</summary>
                  <BandRows bands={results.lagnaBands} judged={judged} best={[]} cur={cur} recorded={recordedBand} />
                </details>
              ) : null}
              <Link className="v-link rct-link" to={`/timeline/${profile.id}`}>
                Add or change events on the life timeline
              </Link>
            </>
          ) : (
            <>
              <p className="rct-lede">
                With three or more turning points saved (a marriage, a move, a first job), each stretch of time here is held against them,
                to see which chart your own life fits best.{" "}
                {judgeable.length ? `You have ${judgeable.length} so far.` : "You have none saved yet."}
              </p>
              <Link className="v-btn v-btn--ghost rct-test__go" to={`/timeline/${profile.id}`}>
                Add events on the life timeline
              </Link>
            </>
          )}
        </section>
      </Reveal>

      <details className="v-fold">
        <summary>
          <span>
            How far to trust this
            <span className="v-fold__s">A mirror, not a way to find the true time</span>
          </span>
        </summary>
        <div className="v-fold__body rct-about">
          <p>
            The first part is plain astronomy: the rising sign is the sign coming up over the eastern horizon, and the whole circle passes
            in a day, so a sign rises for about two hours ({CITATIONS.lagna.text} {CITATIONS.lagna.ref}). How long depends on the sign and
            on the latitude. The edges shown are worked out to the minute for the birth place.
          </p>
          <p>
            The test against your events uses the life timeline's one simple rule: an event fits when the planet of the chapter or
            sub-chapter it fell in is linked to that kind of event ({CITATIONS.dasha.text} {CITATIONS.dasha.ref}). That rule is broad. For
            most charts it covers more than half of a life, which is why the count is always shown beside what chance alone would give.
            Several stretches often tie, and a chart that fits one more event than its neighbour proves nothing.
          </p>
          <p>
            Astrologers call adjusting a birth time from life events rectification. It is a working practice, not a procedure laid down in
            one classical text, and schools differ on how to do it. Vyomaphala does not claim to find a true birth time. A hospital record
            or a family note is better evidence than any chart.
          </p>
          <p>
            If you do use another time, the time saved before is kept on this device, and this screen offers the way back to it. Nothing is
            changed without asking.
          </p>
        </div>
      </details>
      <p className="v-foot">Worked out on this device, for reflection.</p>

      <Sheet open={asking !== null} onClose={() => setAsking(null)} label="Change the birth time?">
        {asking ? (
          <div className="rct-ask">
            <h2>Change the birth time?</h2>
            <div className="rct-ask__two">
              <ReadTime t={{ ...written(scan.recorded), unknown: scan.timeUnknown }} lead="Saved now:" />
              <ReadTime t={asking} lead="Change to:" />
            </div>
            <p>
              {profile.name}'s chart, life chapters and every reading will be worked out again from the new time. This screen will offer the
              way back to {prevWords(prev ?? { ...written(scan.recorded), unknown: scan.timeUnknown })}.
            </p>
            <div className="v-actions">
              <button type="button" className="v-btn" disabled={busy} onClick={() => void confirm()}>
                Yes, use {clockText({ ...asking, day: 0 })}
              </button>
              <button type="button" className="v-btn v-btn--ghost" onClick={() => setAsking(null)}>
                Keep it as it is
              </button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </Page>
  );
}
