// The read side of Compare matches: the person's chart and each candidate's, taken from the chart
// cache one at a time with a breath between them, so the screen paints first and each card fills in
// as it is ready. Scoring a pair is table look-ups (well under a millisecond), so it stays here.
import { useEffect, useMemo, useRef, useState } from "react";
import { castPatri } from "../../data/repo";
import { type Patri, PRESET_HASH, type Profile, type Settings } from "../../engine/types";
import { type Entry, readPair } from "./shortlist";

export interface ShortlistRow {
  profile: Profile;
  /** undefined while the charts are being read, null when one could not be. */
  entry: Entry | null | undefined;
}

const breath = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

/** Everyone in `candidates` read against `person`, in the order given. Pass `settings` undefined until it has loaded. */
export function useShortlist(person: Profile | null, candidates: readonly Profile[], settings: Settings | undefined): ShortlistRow[] {
  const jobs = useMemo(() => {
    if (!person || !settings) return [];
    const base = `${person.id}|${person.updatedAt}|${PRESET_HASH(settings.preset)}|${settings.ashtakootaSchool}|${settings.bhakootCancellation ? 1 : 0}`;
    return candidates.map((profile) => ({ profile, key: `${base}|${profile.id}|${profile.updatedAt}` }));
  }, [person, candidates, settings]);
  const done = useRef(new Map<string, Entry | null>());
  const [, bump] = useState(0);
  const wanted = jobs.map((j) => j.key).join("\n");

  // biome-ignore lint/correctness/useExhaustiveDependencies: `wanted` names the person, every candidate, each edit and the settings read
  useEffect(() => {
    if (!person || !settings || jobs.length === 0) return;
    let live = true;
    void (async () => {
      let mine: Patri | null = null;
      try {
        mine = await castPatri(person, settings.preset);
      } catch {
        mine = null;
      }
      for (const job of jobs) {
        if (!live) return;
        if (done.current.has(job.key)) continue;
        let entry: Entry | null = null;
        if (mine) {
          await breath();
          try {
            entry = readPair(person, job.profile, mine, await castPatri(job.profile, settings.preset), settings);
          } catch {
            entry = null;
          }
        }
        if (!live) return;
        done.current.set(job.key, entry);
        bump((n) => n + 1);
      }
      const keep = new Set(jobs.map((j) => j.key));
      for (const k of [...done.current.keys()]) if (!keep.has(k)) done.current.delete(k);
    })();
    return () => {
      live = false;
    };
  }, [wanted]);

  return jobs.length
    ? jobs.map((j) => ({ profile: j.profile, entry: done.current.get(j.key) }))
    : candidates.map((profile) => ({ profile, entry: undefined }));
}
