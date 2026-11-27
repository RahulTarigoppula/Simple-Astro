// A saved person, checked field by field. Rows written by older builds, restored from an old backup
// or edited by hand can lack a field the screens now read without asking; one such row used to be
// enough to stop every screen that lists people. `repairProfile` returns a row every screen can
// open, filling what can be worked out from the rest (never inventing a birth), or null when the
// birth itself cannot be recovered.
import tzlookup from "@photostructure/tz-lookup";
import { isValidCivil, resolveBirthMoment } from "../engine/time";
import type { BirthMoment, Place, Profile } from "../engine/types";

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const text = (x: unknown): x is string => typeof x === "string";

const SOURCES: ReadonlyArray<Place["source"]> = ["bundle", "open-meteo", "nominatim", "manual"];
const TRADITIONS: ReadonlyArray<NonNullable<Profile["tradition"]>> = ["north", "telugu", "tamil"];

/** The name shown for a person whose name was lost. */
export const UNNAMED = "Unnamed";

function placeOf(x: unknown): Place | null {
  if (!isRecord(x)) return null;
  const { lat, lon } = x;
  if (!num(lat) || !num(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  // Fields this build does not know are kept as they are: a newer build may have written them.
  const out = {
    ...x,
    name: text(x.name) ? x.name : "",
    country: text(x.country) ? x.country : "",
    lat,
    lon,
    source: SOURCES.includes(x.source as Place["source"]) ? (x.source as Place["source"]) : "manual",
  } as Place;
  if (!text(x.admin1)) delete out.admin1;
  if (!num(x.elevation)) delete out.elevation;
  if (!num(x.geonameId)) delete out.geonameId;
  if (!text(x.timezone) || !x.timezone) delete out.timezone;
  return out;
}

function zoneAt(place: Place): string {
  try {
    return place.timezone || tzlookup(place.lat, place.lon);
  } catch {
    return "UTC";
  }
}

function birthOf(x: unknown): BirthMoment | null {
  if (!isRecord(x)) return null;
  const place = placeOf(x.place);
  if (!place) return null;
  const zone = text(x.zone) && x.zone ? x.zone : zoneAt(place);
  const override = num(x.offsetOverrideMin) && Math.abs(x.offsetOverrideMin) <= 18 * 60 ? x.offsetOverrideMin : undefined;
  const { localY: y, localMo: mo, localD: d, localH: h, localMi: mi } = x;
  const civil = num(y) && num(mo) && num(d) && num(h) && num(mi) && isValidCivil(y, mo, d, h, mi);

  if (!num(x.utcMs)) {
    // The instant is lost: work it out again from the written date, clock and place, or give up.
    if (!civil) return null;
    try {
      return resolveBirthMoment({
        localY: y,
        localMo: mo,
        localD: d,
        localH: h,
        localMi: mi,
        place,
        zoneOverride: zone,
        ...(override !== undefined ? { offsetOverrideMin: override } : num(x.offsetMin) ? { offsetOverrideMin: x.offsetMin } : {}),
      });
    } catch {
      return null;
    }
  }

  const utcMs = x.utcMs;
  let offsetMin = override ?? (num(x.offsetMin) && Math.abs(x.offsetMin) <= 18 * 60 ? x.offsetMin : undefined);
  // The offset is lost but the written clock is not: the two together give it back.
  if (offsetMin === undefined && civil) {
    const guess = (Date.UTC(y, mo - 1, d, h, mi) - utcMs) / 60_000;
    if (Math.abs(guess) <= 18 * 60) offsetMin = guess;
  }
  if (offsetMin === undefined) offsetMin = 0;
  const wall = new Date(utcMs + offsetMin * 60_000);
  const out = {
    ...x,
    localY: civil ? y : wall.getUTCFullYear(),
    localMo: civil ? mo : wall.getUTCMonth() + 1,
    localD: civil ? d : wall.getUTCDate(),
    localH: civil ? h : wall.getUTCHours(),
    localMi: civil ? mi : wall.getUTCMinutes(),
    place,
    zone,
    utcMs,
    offsetMin,
    jdUt: num(x.jdUt) ? x.jdUt : utcMs / 86_400_000 + 2440587.5,
    offsetSource:
      override !== undefined ? "override" : x.offsetSource === "override" || x.offsetSource === "tzdb" ? x.offsetSource : "tzdb",
  } as BirthMoment;
  if (override !== undefined) out.offsetOverrideMin = override;
  else delete out.offsetOverrideMin;
  return out;
}

/**
 * The row as a Profile every screen can open, or null when there is no person in it (no id, or a
 * birth that cannot be recovered). A sound row comes back as the very same object.
 */
export function repairProfile(raw: unknown): Profile | null {
  if (!isRecord(raw) || !text(raw.id) || !raw.id) return null;
  const birth = birthOf(raw.birth);
  if (!birth) return null;
  const out = {
    ...raw,
    id: raw.id,
    name: text(raw.name) && raw.name.trim() ? raw.name : UNNAMED,
    birth,
    handedness: raw.handedness === "left" ? "left" : "right",
    createdAt: num(raw.createdAt) ? raw.createdAt : num(raw.updatedAt) ? raw.updatedAt : 0,
    updatedAt: num(raw.updatedAt) ? raw.updatedAt : num(raw.createdAt) ? raw.createdAt : 0,
  } as Profile;
  if (!TRADITIONS.includes(raw.tradition as NonNullable<Profile["tradition"]>)) delete out.tradition;
  if (typeof raw.timeUnknown !== "boolean") delete out.timeUnknown;
  if (raw.gender !== "a" && raw.gender !== "b") delete out.gender;
  return same(raw, out) ? (raw as unknown as Profile) : out;
}

/** Deep equality of plain data, blind to key order and to keys whose value is undefined. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  }
  if (!isRecord(a) || !isRecord(b)) return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (a[k] === undefined && b[k] === undefined) continue;
    if (!same(a[k], b[k])) return false;
  }
  return true;
}

/** True when the row needs no repair. */
export const isSoundProfile = (raw: unknown): raw is Profile => raw !== null && repairProfile(raw) === raw;
