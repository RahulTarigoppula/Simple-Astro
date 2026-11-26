// The read side of the one-way data flow: Dexie live queries + memoised engine calls.
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { db, type JournalRow, type LifeEventRow } from "../data/db";
import { castPatri } from "../data/repo";
import { safeZone } from "../engine/time";
import { DEFAULT_SETTINGS, type EnginePreset, type HerePlace, type Patri, type Profile, type Settings } from "../engine/types";

const mergeRow = (v: Partial<Settings>): Settings => ({
  ...DEFAULT_SETTINGS,
  ...v,
  preset: { ...DEFAULT_SETTINGS.preset, ...v.preset },
  notify: { ...DEFAULT_SETTINGS.notify, ...v.notify },
});

export function useSettings(): Settings {
  return useSettingsLoaded() ?? DEFAULT_SETTINGS;
}

/** undefined until IndexedDB has answered, use it where a default would be a wrong answer. */
export function useSettingsLoaded(): Settings | undefined {
  const row = useLiveQuery(async () => (await db.settings.get("app")) ?? null, []);
  // One object per stored row: `settings` and `settings.preset` keep their identity between renders,
  // so effects and memos that depend on them do not run again on every render.
  return useMemo(() => (row === undefined ? undefined : row ? mergeRow(row.value) : DEFAULT_SETTINGS), [row]);
}

/** undefined while loading, [] when the bundle is empty. */
export function useProfiles(): Profile[] | undefined {
  return useLiveQuery(() => db.profiles.orderBy("updatedAt").reverse().toArray(), []);
}

/** undefined while loading, null when the leaf is not in the bundle. */
export function useProfile(id: string | undefined): Profile | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.profiles.get(id)) ?? null) : null), [id]);
}

/** The active profile: the setting if it still exists, else the most recently touched leaf. */
export function useActiveProfile(): Profile | null | undefined {
  const settings = useSettings();
  const profiles = useProfiles();
  if (profiles === undefined) return undefined;
  if (profiles.length === 0) return null;
  return profiles.find((p) => p.id === settings.activeProfileId) ?? profiles[0] ?? null;
}

/** A person's day notes, oldest first, live. undefined while loading (or with no person). */
export function useJournal(profileId: string | null | undefined): JournalRow[] | undefined {
  return useLiveQuery(
    async () => (profileId ? db.journal.where("[profileId+day]").between([profileId, ""], [profileId, "\uffff"]).toArray() : undefined),
    [profileId],
  );
}

/** A person's life events, earliest first, live. undefined while loading (or with no person). */
export function useLifeEvents(profileId: string | null | undefined): LifeEventRow[] | undefined {
  return useLiveQuery(
    async () =>
      profileId ? (await db.events.where("profileId").equals(profileId).toArray()).sort((a, b) => a.when.localeCompare(b.when)) : undefined,
    [profileId],
  );
}

export interface Here extends HerePlace {
  /** True when no "where I am now" place is set and the person's birthplace stands in. */
  birthplace: boolean;
}
const BENGALURU: HerePlace = { name: "Bengaluru, Karnataka, IN", lat: 12.9716, lon: 77.5946, zone: "Asia/Kolkata" };

/** The place today's hours, the almanac and day boundaries are worked out for: the place set in
 *  Settings ("Where you are now"), else the person's birthplace, else Bengaluru. */
export function hereFor(settings: Settings, profile: Profile | null | undefined): Here {
  const c = settings.currentPlace;
  if (c && Number.isFinite(c.lat) && Number.isFinite(c.lon)) return { ...c, zone: safeZone(c.zone), birthplace: false };
  if (profile) {
    const b = profile.birth;
    return { name: b.place.name, lat: b.place.lat, lon: b.place.lon, zone: safeZone(b.zone), birthplace: true };
  }
  return { ...BENGALURU, birthplace: true };
}
export function useHere(profile: Profile | null | undefined): Here {
  return hereFor(useSettings(), profile);
}

export interface PatriState {
  patri: Patri | null;
  error: Error | null;
  fromCache: boolean;
}

/** Cast (or read the cached) Patri for a profile under a preset. The draw is the wait. */
export function usePatri(profile: Profile | null | undefined, preset: EnginePreset, nonce = 0): PatriState {
  const [state, setState] = useState<PatriState>({ patri: null, error: null, fromCache: false });
  const key = profile ? `${profile.id}|${profile.updatedAt}|${JSON.stringify(preset)}|${nonce}` : "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` captures profile + preset identity
  useEffect(() => {
    if (!profile) return;
    let live = true;
    const t0 = performance.now();
    castPatri(profile, preset, nonce > 0 ? { force: true } : {})
      .then((patri) => {
        if (live) setState({ patri, error: null, fromCache: performance.now() - t0 < 8 && patri.computedAt < Date.now() - 2000 });
      })
      .catch((error: unknown) => {
        if (live) setState((s) => ({ ...s, error: error instanceof Error ? error : new Error(String(error)) }));
      });
    return () => {
      live = false;
    };
  }, [key]);
  return state;
}
