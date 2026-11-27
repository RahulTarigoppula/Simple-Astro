// What travels in a code: one person's birth details as written, small enough for a QR code that a
// phone camera reads easily. Pure: no storage, no clock.
//
//   VYOM1:J<json>      the JSON below as plain ASCII (other letters as \uXXXX)
//   VYOM1:B<base64url> the same JSON as UTF-8, base64url; chosen when it is the shorter of the two
//
//   [name, yyyymmdd, hhmm | -1 (time not known), place name, lat, lon, zone, flags, country,
//    admin1 | 0, clock offset in minutes | null]          trailing 0 / null are left off
//   flags: hand (r|l), tradition (n north | e telugu | a tamil | - not set),
//          where the place came from (b bundle | o open-meteo | n nominatim | m by hand), gender (a|b, optional)
//
// Several people are several codes: one after another in text, one at a time on the screen.
import { EngineError } from "../../engine/errors";
import { isValidCivil, MAX_YEAR, MIN_YEAR, resolveBirthMoment, safeZone } from "../../engine/time";
import type { BirthMoment, Place, Profile } from "../../engine/types";

export const PREFIX = "VYOM1:";
const ANY_PREFIX = /VYOM(\d+):/g;

/** One person as carried by a code: the birth as written, before it is resolved to an instant. */
export interface Carried {
  name: string;
  y: number;
  mo: number;
  d: number;
  /** 24-hour clock; 12:00 when the time is not known. */
  h: number;
  mi: number;
  timeUnknown: boolean;
  place: Pick<Place, "name" | "country" | "lat" | "lon" | "source"> & { admin1?: string };
  zone: string;
  /** Set only when the sender's clock offset was chosen by hand (for example Bombay Time). */
  offsetOverrideMin?: number;
  handedness: Profile["handedness"];
  tradition?: NonNullable<Profile["tradition"]>;
  gender?: NonNullable<Profile["gender"]>;
}

export type TransferErrorCode = "NOT_A_CODE" | "NEWER" | "DAMAGED";
export class TransferError extends Error {
  constructor(
    readonly code: TransferErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "TransferError";
  }
}

/** What to say when a code cannot be read. */
export const ERROR_TEXT: Record<TransferErrorCode, string> = {
  NOT_A_CODE: "This is not a Vyomaphala code. It starts with VYOM1:",
  NEWER: "This code was made by a newer Vyomaphala. Update the app on this phone first.",
  DAMAGED: "Part of the code is missing or changed. Copy it again, whole, or scan the picture.",
};

const TRADITION_CODE = { north: "n", telugu: "e", tamil: "a" } as const;
const SOURCE_CODE = { bundle: "b", "open-meteo": "o", nominatim: "n", manual: "m" } as const;
const unCode = <K extends string>(table: Record<K, string>, c: string | undefined): K | undefined =>
  (Object.keys(table) as K[]).find((k) => table[k] === c);

/** Five decimals of a degree is about a metre: more than a birth place ever needs. */
const round5 = (x: number): number => Math.round(x * 1e5) / 1e5;

/** The part of a saved person that a code carries. */
export function carry(p: Profile): Carried {
  const b = p.birth;
  const out: Carried = {
    name: p.name,
    y: b.localY,
    mo: b.localMo,
    d: b.localD,
    h: p.timeUnknown ? 12 : b.localH,
    mi: p.timeUnknown ? 0 : b.localMi,
    timeUnknown: p.timeUnknown === true,
    place: { name: b.place.name, country: b.place.country, lat: round5(b.place.lat), lon: round5(b.place.lon), source: b.place.source },
    zone: b.zone,
    handedness: p.handedness,
  };
  if (b.place.admin1) out.place.admin1 = b.place.admin1;
  if (b.offsetOverrideMin != null) out.offsetOverrideMin = b.offsetOverrideMin;
  if (p.tradition) out.tradition = p.tradition;
  if (p.gender) out.gender = p.gender;
  return out;
}

/** The longest name, place name and region a code carries (the reader refuses anything longer). */
export const MAX_NAME = 120;
export const MAX_PLACE = 160;
const MAX_COUNTRY = 8;

/** Cut to at most `max` UTF-16 units without splitting a character that takes two (an emoji). */
function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const last = s.charCodeAt(max - 1);
  return s.slice(0, last >= 0xd800 && last <= 0xdbff ? max - 1 : max).trimEnd();
}

type Wire = [string, number, number, string, number, number, string, string, string, (string | 0)?, (number | null)?];

function toWire(c: Carried): Wire {
  const flags = `${c.handedness === "left" ? "l" : "r"}${c.tradition ? TRADITION_CODE[c.tradition] : "-"}${SOURCE_CODE[c.place.source]}${c.gender ?? ""}`;
  // a name or place longer than the reader accepts is shortened here, so a code this phone shows is
  // never one the other phone calls damaged
  const wire: Wire = [
    clip(c.name, MAX_NAME),
    c.y * 10000 + c.mo * 100 + c.d,
    c.timeUnknown ? -1 : c.h * 100 + c.mi,
    clip(c.place.name, MAX_PLACE),
    c.place.lat,
    c.place.lon,
    c.zone,
    flags,
    clip(c.place.country, MAX_COUNTRY),
  ];
  if (c.place.admin1 || c.offsetOverrideMin != null) wire.push(c.place.admin1 ? clip(c.place.admin1, MAX_NAME) : 0);
  if (c.offsetOverrideMin != null) wire.push(c.offsetOverrideMin);
  return wire;
}

// A name that itself contains "VYOM" would look like the start of another code: its V is written as an escape.
const asciiJson = (value: unknown): string =>
  JSON.stringify(value)
    .replace(/VYOM/g, "\\u0056YOM")
    .replace(/[\u007f-￿]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`);

function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unBase64url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
}

/** One person as the text of one code: plain ASCII, so every scanner reads it the same way. */
export function encodePerson(c: Carried): string {
  const wire = toWire(c);
  const plain = `J${asciiJson(wire)}`;
  const packed = `B${base64url(new TextEncoder().encode(JSON.stringify(wire)))}`;
  return PREFIX + (packed.length < plain.length ? packed : plain);
}

/** Several people as text to copy or send: one code per line. */
export const encodePeople = (people: readonly Carried[]): string => people.map(encodePerson).join("\n");

const isStr = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function fromWire(w: unknown): Carried {
  const bad = () => new TransferError("DAMAGED", "the code does not hold a person");
  if (!Array.isArray(w) || w.length < 9 || w.length > 11) throw bad();
  const [name, ymd, hm, placeName, lat, lon, zone, flags, country, admin1, offset] = w as unknown[];
  if (!isStr(name, MAX_NAME) || !isStr(placeName, MAX_PLACE) || !isStr(zone, 64) || !isStr(flags, 4) || !isStr(country, MAX_COUNTRY))
    throw bad();
  if (!isNum(ymd) || !isNum(hm) || !isNum(lat) || !isNum(lon)) throw bad();
  if (!Number.isInteger(ymd) || !Number.isInteger(hm) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw bad();
  const y = Math.floor(ymd / 10000);
  const mo = Math.floor(ymd / 100) % 100;
  const d = ymd % 100;
  const timeUnknown = hm === -1;
  const h = timeUnknown ? 12 : Math.floor(hm / 100);
  const mi = timeUnknown ? 0 : hm % 100;
  if (hm < -1 || !isValidCivil(y, mo, d, h, mi) || y < MIN_YEAR || y > MAX_YEAR) throw bad();
  if (!/^[A-Za-z0-9_+\-/]+$/.test(zone) || flags.length < 3) throw bad();
  const source = unCode(SOURCE_CODE, flags[2]);
  if ((flags[0] !== "r" && flags[0] !== "l") || !source) throw bad();
  const tradition = unCode(TRADITION_CODE, flags[1]);
  if (!tradition && flags[1] !== "-") throw bad();
  const gender = flags[3];
  if (gender !== undefined && gender !== "a" && gender !== "b") throw bad();
  if (admin1 !== undefined && admin1 !== 0 && !isStr(admin1, MAX_NAME)) throw bad();
  if (offset !== undefined && offset !== null && (!isNum(offset) || Math.abs(offset) > 18 * 60)) throw bad();
  const out: Carried = {
    name: name.trim() || "Unnamed",
    y,
    mo,
    d,
    h,
    mi,
    timeUnknown,
    place: { name: placeName, country, lat, lon, source },
    zone,
    handedness: flags[0] === "l" ? "left" : "right",
  };
  if (typeof admin1 === "string" && admin1) out.place.admin1 = admin1;
  if (isNum(offset)) out.offsetOverrideMin = offset;
  if (tradition) out.tradition = tradition;
  if (gender) out.gender = gender;
  return out;
}

/** Where the JSON array that opens `raw` closes (one past its "]"), so words after a code, brackets included, are left out. */
function endOfArray(raw: string): number {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "[") depth++;
    else if (ch === "]" && --depth <= 0) return i + 1;
  }
  return raw.length;
}

function decodeOne(body: string): Carried {
  const kind = body[0];
  let json: string;
  try {
    if (kind === "J") {
      // a keyboard or messenger may have curled the quotes; words after the code are not part of it
      const raw = body.slice(1).replace(/[“”]/g, '"');
      json = raw.slice(0, endOfArray(raw));
    } else if (kind === "B") {
      json = new TextDecoder("utf-8", { fatal: true }).decode(unBase64url(/^[A-Za-z0-9_-]*/.exec(body.slice(1))?.[0] ?? ""));
    } else throw new Error("unknown packing");
    return fromWire(JSON.parse(json));
  } catch (e) {
    if (e instanceof TransferError) throw e;
    throw new TransferError("DAMAGED", "the code could not be read");
  }
}

/** True when text looks like a Vyomaphala code of any version (so a scanner can ignore other QR codes). */
export const looksLikeCode = (text: string): boolean => /VYOM\d+:/.test(text);

/**
 * Read every person out of scanned or pasted text. Text around the codes (a greeting in a message)
 * is ignored. Throws TransferError: NOT_A_CODE, NEWER (a later format) or DAMAGED.
 */
export function decodeText(text: string): Carried[] {
  const marks = [...text.matchAll(ANY_PREFIX)];
  if (marks.length === 0) throw new TransferError("NOT_A_CODE", "no code in this text");
  const out: Carried[] = [];
  marks.forEach((m, i) => {
    if (m[1] !== "1") throw new TransferError("NEWER", `format ${m[1]}`);
    const from = (m.index ?? 0) + m[0].length;
    const to = marks[i + 1]?.index ?? text.length;
    out.push(decodeOne(text.slice(from, to).trim()));
  });
  return out;
}

/**
 * The birth moment of a carried person, resolved on this device the way the add-person flow does.
 * The sender's zone is used when this device knows it; otherwise the zone is looked up from the place.
 * Throws EngineError when the clock time cannot be placed (which the sender's device already ruled out).
 */
export function resolveCarried(c: Carried): BirthMoment {
  const place: Place = { name: c.place.name, country: c.place.country, lat: c.place.lat, lon: c.place.lon, source: c.place.source };
  if (c.place.admin1) place.admin1 = c.place.admin1;
  const input = {
    localY: c.y,
    localMo: c.mo,
    localD: c.d,
    localH: c.h,
    localMi: c.mi,
    place,
    ...(c.offsetOverrideMin != null ? { offsetOverrideMin: c.offsetOverrideMin } : {}),
  };
  if (safeZone(c.zone) === c.zone) {
    try {
      return resolveBirthMoment({ ...input, zoneOverride: c.zone });
    } catch (e) {
      if (!(e instanceof EngineError)) throw e;
      // this device's calendar data disagrees about that zone: fall back to the place's own
    }
  }
  return resolveBirthMoment(input);
}

/** A new saved person from a carried one (fresh id; the caller stores it with upsertProfile). */
export function toProfile(c: Carried, id: string, now: number): Profile {
  const profile: Profile = {
    id,
    name: c.name,
    birth: resolveCarried(c),
    handedness: c.handedness,
    createdAt: now,
    updatedAt: now,
  };
  if (c.tradition) profile.tradition = c.tradition;
  if (c.timeUnknown) profile.timeUnknown = true;
  if (c.gender) profile.gender = c.gender;
  return profile;
}

const nameKey = (s: string): string => s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** The same person for our purposes: the same name (case and spacing aside) and the same birth moment. */
export function samePerson(
  a: Pick<Profile, "name" | "birth" | "timeUnknown">,
  b: Pick<Profile, "name" | "birth" | "timeUnknown">,
): boolean {
  return nameKey(a.name) === nameKey(b.name) && a.birth.utcMs === b.birth.utcMs && (a.timeUnknown === true) === (b.timeUnknown === true);
}

/** The saved person a new one duplicates, if any. */
export function findSaved(candidate: Profile, saved: readonly Profile[]): Profile | undefined {
  return saved.find((p) => samePerson(p, candidate));
}
