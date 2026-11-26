// One person's doṣa check for a screen: the three readings that need only the birth chart at once,
// and the whole report (Saturn's seasons over a lifetime are the slow part) from the background.
import { useMemo } from "react";
import { useHere, usePatri, useSettings } from "../../app/hooks";
import { useNowMs } from "../../app/useNow";
import { type DoshaReport, type NatalDoshas, natalDoshas } from "../../engine/dosha";
import { safeZone } from "../../engine/time";
import type { Patri, Profile } from "../../engine/types";
import { peek, useCompute } from "../../platform/compute";

const DAY = 86_400_000;

/** What the kept answer depends on: the person, their chart's settings, the civil day and the zone. */
export const doshaKey = (profile: Profile, patri: Patri, dayMs: number, zone: string): string =>
  `${profile.id}|${profile.updatedAt}|${patri.presetHash}|${dayMs}|${zone}|${profile.timeUnknown ? 1 : 0}`;

export interface DoshaState {
  patri: Patri | null;
  error: Error | null;
  zone: string;
  /** Kuja, Kāla Sarpa and Pitṛ, as soon as there is a chart. */
  natal: NatalDoshas | null;
  /** undefined while Saturn's seasons are being read; null when they could not be. */
  report: DoshaReport | null | undefined;
}

/** `start: false` only looks for an answer already worked out this session (a row on another screen). */
export function useDosha(profile: Profile | null | undefined, start = true): DoshaState {
  const settings = useSettings();
  const { patri, error } = usePatri(profile, settings.preset);
  const zone = safeZone(useHere(profile).zone);
  const dayMs = Math.floor(useNowMs(60_000) / DAY) * DAY;
  const ready = patri && profile && patri.profileId === profile.id ? patri : null;
  const timeUnknown = !!profile?.timeUnknown;
  const natal = useMemo(() => (ready ? natalDoshas(ready, timeUnknown) : null), [ready, timeUnknown]);
  const key = ready && profile ? doshaKey(profile, ready, dayMs, zone) : "";
  const worked = useCompute("doshaCheck", ready && start ? { patri: ready, nowMs: dayMs, zone, timeUnknown } : null, key);
  const report = start ? worked : key ? peek("doshaCheck", key) : undefined;
  return { patri: ready, error, zone, natal, report };
}
