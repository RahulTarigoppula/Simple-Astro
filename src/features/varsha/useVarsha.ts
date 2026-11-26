// One person's yearly chart for a screen: which year of life is running now, and the chart of the
// year being looked at. The search for the Sun's return and the cast run in the background worker.
import { useHere, usePatri, useSettings } from "../../app/hooks";
import { useNowMs } from "../../app/useNow";
import { safeZone } from "../../engine/time";
import type { Patri, Profile } from "../../engine/types";
import { guessVarshaYear, MAX_VARSHA_YEAR, settleVarshaYear, type VarshaChart, type VarshaPlace } from "../../engine/varsha";
import { useCompute } from "../../platform/compute";

export type VarshaWhere = "birth" | "here";

export interface VarshaState {
  patri: Patri | null;
  error: Error | null;
  /** The zone dates and times are written in: where the reader is now. */
  zone: string;
  nowMs: number;
  /** The place set as "where you are now", when it is not the birthplace. */
  herePlace: VarshaPlace | null;
  /** The place the chart on screen is cast for. */
  place: VarshaPlace | null;
  /** The running year of life (completed years); undefined while it is being found, null when it could not be. */
  current: number | null | undefined;
  /** The year being looked at. */
  year: number | undefined;
  /** Its chart: undefined while the worker computes, null when it could not be read. */
  data: VarshaChart | null | undefined;
}

const keyOf = (profile: Profile, patri: Patri, place: VarshaPlace, year: number): string =>
  `${profile.id}|${profile.updatedAt}|${patri.presetHash}|${place.lat},${place.lon}|${year}|${profile.timeUnknown ? 1 : 0}`;

/** `offset` steps from the running year (−1 last, 0 this, +1 next); `where` picks the place of the cast. */
export function useVarsha(profile: Profile | null | undefined, offset = 0, where: VarshaWhere = "birth"): VarshaState {
  const settings = useSettings();
  const { patri, error } = usePatri(profile, settings.preset);
  const here = useHere(profile);
  const zone = safeZone(here.zone);
  const nowMs = useNowMs(60_000);
  const ready = patri && profile && patri.profileId === profile.id ? patri : null;
  const timeUnknown = !!profile?.timeUnknown;

  const birthPlace: VarshaPlace | null = profile
    ? { name: profile.birth.place.name, lat: profile.birth.place.lat, lon: profile.birth.place.lon }
    : null;
  const herePlace: VarshaPlace | null = here.birthplace ? null : { name: here.name, lat: here.lat, lon: here.lon };
  const place = where === "here" && herePlace ? herePlace : birthPlace;

  // The moment of return is the same at every place, so the running year is always found at the birthplace.
  const guess = profile ? guessVarshaYear(profile.birth.utcMs, nowMs) : 0;
  const first = useCompute(
    "varsha",
    ready && birthPlace ? { patri: ready, year: guess, place: birthPlace, preset: settings.preset, timeUnknown } : null,
    ready && profile && birthPlace ? keyOf(profile, ready, birthPlace, guess) : "",
  );
  const current = first ? settleVarshaYear(first, nowMs) : first;
  const year = typeof current === "number" ? Math.min(MAX_VARSHA_YEAR, Math.max(0, current + offset)) : undefined;
  const data = useCompute(
    "varsha",
    ready && place && year !== undefined ? { patri: ready, year, place, preset: settings.preset, timeUnknown } : null,
    ready && profile && place && year !== undefined ? keyOf(profile, ready, place, year) : "",
  );
  return { patri: ready, error, zone, nowMs, herePlace, place, current, year, data: current === null ? null : data };
}
