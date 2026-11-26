// Changing a person's birth time from "Check the birth time", and the way back. The new moment is
// resolved and saved by the same two functions the edit-person flow uses (`resolveBirthMoment`,
// `upsertProfile`), so the zone, the clock offset and the chart caches are handled identically.
// The time that was saved before the first change is kept on this device until it is gone back to.
import { upsertProfile } from "../../data/repo";
import { resolveBirthMoment } from "../../engine/time";
import type { Profile } from "../../engine/types";

/** A birth date and clock time as written, or "not known" (noon is then used, as everywhere). */
export interface WrittenTime {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  unknown: boolean;
}

export const prevKey = (id: string): string => `vyom-rectify-prev-${id}`;

export const writtenOf = (p: Profile): WrittenTime => ({
  y: p.birth.localY,
  mo: p.birth.localMo,
  d: p.birth.localD,
  h: p.birth.localH,
  mi: p.birth.localMi,
  unknown: p.timeUnknown === true,
});

export const sameWritten = (a: WrittenTime, b: WrittenTime): boolean =>
  a.unknown === b.unknown && a.y === b.y && a.mo === b.mo && a.d === b.d && (a.unknown || (a.h === b.h && a.mi === b.mi));

const isWritten = (v: unknown): v is WrittenTime => {
  if (!v || typeof v !== "object") return false;
  const t = v as Record<string, unknown>;
  return ["y", "mo", "d", "h", "mi"].every((k) => Number.isInteger(t[k])) && typeof t.unknown === "boolean";
};

/** The time saved before this screen first changed it; null when it never did (or it is the one saved now). */
export function readPrev(profile: Profile): WrittenTime | null {
  try {
    const raw = localStorage.getItem(prevKey(profile.id));
    const v: unknown = raw ? JSON.parse(raw) : null;
    return isWritten(v) && !sameWritten(v, writtenOf(profile)) ? v : null;
  } catch {
    return null;
  }
}

function keepPrev(profile: Profile): void {
  try {
    // the first time is the one from the family's record: later changes never overwrite it
    if (!readPrev(profile)) localStorage.setItem(prevKey(profile.id), JSON.stringify(writtenOf(profile)));
  } catch {
    // no storage: the change still goes through, and the edit screen remains a way back
  }
}

function dropPrev(id: string): void {
  try {
    localStorage.removeItem(prevKey(id));
  } catch {
    // nothing to drop
  }
}

/** Save `t` as the person's birth time. Throws what the edit flow would refuse (a clock time that did not exist, or happened twice). */
async function save(profile: Profile, t: WrittenTime): Promise<Profile> {
  const b = profile.birth;
  const birth = resolveBirthMoment({
    localY: t.y,
    localMo: t.mo,
    localD: t.d,
    localH: t.unknown ? 12 : t.h,
    localMi: t.unknown ? 0 : t.mi,
    place: b.place,
    ...(b.offsetOverrideMin != null ? { offsetOverrideMin: b.offsetOverrideMin } : {}),
  });
  const { timeUnknown: _was, ...rest } = profile;
  const now = Date.now();
  return upsertProfile({ ...rest, birth, ...(t.unknown ? { timeUnknown: true as const } : {}), updatedAt: now }, now);
}

/** "Use this time": remember the time saved until now, then save the new one. */
export async function applyTime(profile: Profile, t: WrittenTime): Promise<Profile> {
  const before = readPrev(profile);
  const saved = await save(profile, t);
  if (before && sameWritten(before, t)) dropPrev(profile.id);
  else if (!before) keepPrev(profile);
  return saved;
}

/** "Go back to …": save the remembered time again and forget it. */
export async function goBackTo(profile: Profile, prev: WrittenTime): Promise<Profile> {
  const saved = await save(profile, prev);
  dropPrev(profile.id);
  return saved;
}
