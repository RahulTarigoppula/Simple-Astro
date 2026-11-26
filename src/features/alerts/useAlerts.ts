// One person's coming changes for a screen or a card. The year of events is worked out in the
// background (`useCompute`), once per person, civil day and place; nothing here costs a first paint.
import { useHere, usePatri, useSettings } from "../../app/hooks";
import { useNowMs } from "../../app/useNow";
import type { AlertsRead } from "../../engine/alerts";
import { safeZone } from "../../engine/time";
import type { Patri, Profile } from "../../engine/types";
import { useCompute } from "../../platform/compute";

const DAY = 86_400_000;
/** How far ahead the screen looks. */
export const ALERT_DAYS = 366;

export interface AlertsState {
  patri: Patri | null;
  error: Error | null;
  zone: string;
  nowMs: number;
  /** undefined while the year is being read; null when it could not be. */
  read: AlertsRead | null | undefined;
}

export function useAlerts(profile: Profile | null | undefined): AlertsState {
  const settings = useSettings();
  const { patri, error } = usePatri(profile, settings.preset);
  const here = useHere(profile);
  const zone = safeZone(here.zone);
  const nowMs = useNowMs(60_000);
  const dayMs = Math.floor(nowMs / DAY) * DAY;
  const ready = patri && profile && patri.profileId === profile.id ? patri : null;
  const timeUnknown = !!profile?.timeUnknown;
  const key =
    ready && profile
      ? `${profile.id}|${profile.updatedAt}|${ready.presetHash}|${dayMs}|${zone}|${here.lat.toFixed(2)}|${here.lon.toFixed(2)}|${timeUnknown ? 1 : 0}`
      : "";
  const read = useCompute(
    "personalAlerts",
    ready
      ? {
          patri: ready,
          fromMs: dayMs,
          days: ALERT_DAYS,
          place: { lat: here.lat, lon: here.lon },
          zone,
          preset: settings.preset,
          timeUnknown,
        }
      : null,
    key,
  );
  return { patri: ready, error, zone, nowMs, read };
}
