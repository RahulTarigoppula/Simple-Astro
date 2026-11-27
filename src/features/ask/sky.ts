// Jupiter's and Saturn's ten years, as every answer reads them. They are the same for everyone on
// a given day, so they are worked out once a day in the background and kept on the device: every
// later opening of Ask that day, a cold start included, has them before its first paint and never
// waits for the background worker to start.
import { useEffect, useMemo } from "react";
import type { AskSky } from "../../engine/ask";
import { type EnginePreset, PRESET_HASH } from "../../engine/types";
import { useCompute } from "../../platform/compute";

const KEY = "vyom-ask-sky";
const DAY = 86_400_000;

/** The start of the day (UTC) a sky is read for. */
export const skyDay = (nowMs: number): number => Math.floor(nowMs / DAY) * DAY;

interface Kept {
  hash: string;
  sky: AskSky;
}

const isSky = (v: unknown): v is AskSky => {
  const s = v as AskSky | null;
  return (
    !!s &&
    typeof s.nowMs === "number" &&
    typeof s.jupiterLon === "number" &&
    typeof s.saturnLon === "number" &&
    Array.isArray(s.jupiter) &&
    Array.isArray(s.saturn) &&
    s.jupiter.length > 0 &&
    s.saturn.length > 0
  );
};

/** The sky kept for this day and preset, or undefined. Never computes. */
export function keptSky(dayMs: number, hash: string): AskSky | undefined {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as Kept | null) : null;
    return v && v.hash === hash && isSky(v.sky) && v.sky.nowMs === dayMs ? v.sky : undefined;
  } catch {
    return undefined;
  }
}

function keepSky(hash: string, sky: AskSky): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ hash, sky } satisfies Kept));
  } catch {
    // no storage: the sky is simply worked out again next time
  }
}

/** The sky for the day `nowMs` falls in: at once when it is kept, `undefined` while it is worked out, `null` when it cannot be read. */
export function useAskSky(nowMs: number, preset: EnginePreset): AskSky | null | undefined {
  const dayMs = skyDay(nowMs);
  const hash = PRESET_HASH(preset);
  const kept = useMemo(() => keptSky(dayMs, hash), [dayMs, hash]);
  const got = useCompute("askSky", kept ? null : { nowMs: dayMs, preset }, `${dayMs}|${hash}`);
  useEffect(() => {
    if (!kept && got) keepSky(hash, got);
  }, [kept, got, hash]);
  return kept ?? got;
}
