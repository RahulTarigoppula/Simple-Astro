// Persisted shapes and the Dexie schema (IMPLEMENTATION-PROMPT §5).
// Reads may happen anywhere (useLiveQuery); WRITES go only through ./repo.ts.

import Dexie, { type EntityTable, type Table } from "dexie";
import type { HandCapture, MilanResult, PalmReading, Patri, Place, Profile, ProfileId, Settings } from "../engine/types";
import { repairProfile } from "./profileGuard";

export const DB_NAME = "chowki";
/** Bumped together with a new `db.version(n)` block + upgrade function + migration test. */
export const SCHEMA_VERSION = 3;

/** Cached chart, disposable derived data, primary key [profileId+presetHash]. */
export type PatriRow = Patri;
/** A palm capture; photos live out of line in `blobs`. */
export type PalmRow = HandCapture;
/** A palm reading, denormalised with its owner so Burn can find it by index. */
export type ReadingRow = PalmReading & { profileId: ProfileId };
/** A Guna Milan result, primary key [a+b+presetHash]. */
export type MilanRow = MilanResult;

export interface BlobRow {
  /** `${profileId}/${captureId}/${kind}`, the prefix lets Burn sweep orphans by key range. */
  key: string;
  blob: Blob;
  /** MIME type, duplicated so the row survives a Blob that lost its type in transit. */
  type: string;
}

export interface PlaceCacheRow {
  /** The lower-cased, whitespace-collapsed query, the primary key. */
  name: string;
  results: Place[];
  fetchedAt: number;
}

export interface SettingsRow {
  key: "app";
  value: Settings;
}

/** How a day really went, in the person's own word: 4 great, 3 good, 2 mixed, 1 hard. */
export type JournalMood = 1 | 2 | 3 | 4;
export type JournalTone = "bright" | "steady" | "mixed" | "testing";
export const JOURNAL_NOTE_MAX = 280;

/** One day of "Your days", primary key [profileId+day]. Never leaves the device except inside a backup. */
export interface JournalRow {
  profileId: ProfileId;
  /** The civil day in the reader's zone, "YYYY-MM-DD". */
  day: string;
  mood: JournalMood;
  /** A few words of their own, at most JOURNAL_NOTE_MAX characters. */
  note?: string;
  /** What the app said for that day when the entry was first made (null when it could not be read).
   *  Stored, never recomputed, so a later engine change cannot rewrite the comparison. */
  predictedTone: JournalTone | null;
  /** The day's score then, -1 … +1. */
  predictedScore: number | null;
  createdAt: number;
  updatedAt: number;
}

/** What kind of turning point a life event was. Plain categories; the person's own words go in `title`. */
export type LifeEventKind = "study" | "work" | "move" | "partner" | "marriage" | "child" | "home" | "travel" | "loss" | "other";
export const LIFE_EVENT_KINDS: readonly LifeEventKind[] = [
  "study",
  "work",
  "move",
  "partner",
  "marriage",
  "child",
  "home",
  "travel",
  "loss",
  "other",
];
export const LIFE_EVENT_TITLE_MAX = 80;

/** One turning point in a person's life, entered by them ("married", "moved city"). Used by the life
 *  timeline and the birth-time check. Never leaves the device except inside a backup. */
export interface LifeEventRow {
  id: string;
  profileId: ProfileId;
  /** When it happened: "YYYY", "YYYY-MM" or "YYYY-MM-DD", as exactly as the person remembers. */
  when: string;
  kind: LifeEventKind;
  /** A few words of their own, at most LIFE_EVENT_TITLE_MAX characters. */
  title?: string;
  createdAt: number;
  updatedAt: number;
}

export type MetaKey = "presetRevision" | "lastExportAt" | "lastImportAt";
export interface MetaRow {
  key: MetaKey;
  value: number;
}

/**
 * Version-1 stores. Deviation from §5: `places` is keyed by `name` (the normalised query)
 * because a cache row holds the *results of a query*, not one place, a `geonameId` key
 * cannot hold Nominatim results (no id) or several hits per query.
 */
export const SCHEMA_V1 = {
  profiles: "id, name, updatedAt",
  patris: "[profileId+presetHash], profileId, computedAt",
  palms: "id, profileId, hand, capturedAt",
  blobs: "key",
  readings: "captureId, profileId",
  milans: "[a+b+presetHash]",
  places: "name, fetchedAt",
  settings: "key",
  meta: "key",
} as const;

/** Version 2 (app 4.0) adds `journal`: purely additive, so it needs no upgrade function. */
export const SCHEMA_V2 = {
  ...SCHEMA_V1,
  journal: "[profileId+day], profileId, day",
} as const;

/** Version 3 (app 5.0) adds `events` (life events): purely additive again. */
export const SCHEMA_V3 = {
  ...SCHEMA_V2,
  events: "id, profileId, when",
} as const;

/** The stores of the current version. Backup, restore and wipe walk this list. */
export const SCHEMA = SCHEMA_V3;
export type TableName = keyof typeof SCHEMA;
export const TABLE_NAMES = Object.keys(SCHEMA) as TableName[];

export class ChowkiDB extends Dexie {
  declare profiles: EntityTable<Profile, "id">;
  declare patris: Table<PatriRow, [ProfileId, string]>;
  declare palms: EntityTable<PalmRow, "id">;
  declare blobs: EntityTable<BlobRow, "key">;
  declare readings: EntityTable<ReadingRow, "captureId">;
  declare milans: Table<MilanRow, [ProfileId, ProfileId, string]>;
  declare places: EntityTable<PlaceCacheRow, "name">;
  declare settings: EntityTable<SettingsRow, "key">;
  declare meta: EntityTable<MetaRow, "key">;
  declare journal: Table<JournalRow, [ProfileId, string]>;
  declare events: EntityTable<LifeEventRow, "id">;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores(SCHEMA_V1);
    // Only the new store is declared; Dexie carries the version-1 stores and their rows over untouched.
    this.version(2).stores({ journal: SCHEMA_V2.journal });
    this.version(3).stores({ events: SCHEMA_V3.events });
    // Once per opening, before anything else reads: make every saved person readable (see `mendPeople`).
    this.on("ready", () => mendPeople(this));
    // Another tab or window has a newer build that needs a newer database. Dexie closes this
    // connection so that one can go on; this tab then has nothing to read with, so it starts again
    // on the new build rather than failing on its next query.
    this.on("versionchange", () => {
      this.close();
      if (typeof window !== "undefined" && typeof window.location?.reload === "function") window.location.reload();
    });
  }
}

/** Where people that could not be read are set aside (as JSON), so nothing is thrown away unseen. */
export const UNREADABLE_KEY = "vyom-unreadable-people";

/**
 * Bring every saved person to the shape the screens read. Rows from older builds, an old backup or
 * a hand edit can lack a field (a missing `updatedAt` even hides the person from every list); one
 * such row used to stop every screen that lists people. A row is rewritten only when it needs it.
 * A row whose birth cannot be recovered at all is set aside under `UNREADABLE_KEY` and removed from
 * the list. A failure here never stops the database opening.
 */
export async function mendPeople(d: ChowkiDB): Promise<{ mended: number; setAside: number }> {
  const out = { mended: 0, setAside: 0 };
  try {
    await d.transaction("rw", [d.profiles, d.patris, d.settings], async () => {
      const lost: unknown[] = [];
      await d.profiles.toCollection().modify((row, ref) => {
        const fixed = repairProfile(row);
        if (fixed === row) return;
        if (fixed) {
          ref.value = fixed;
          out.mended++;
        } else {
          lost.push(row);
          delete (ref as { value?: unknown }).value;
          out.setAside++;
        }
      });
      // a settings row with nothing in it reads as "no settings yet"
      const s = (await d.settings.get("app")) as { value?: unknown } | undefined;
      if (s && (typeof s.value !== "object" || s.value === null)) await d.settings.delete("app");
      if (lost.length) {
        try {
          const kept = JSON.parse(localStorage.getItem(UNREADABLE_KEY) ?? "[]") as unknown[];
          localStorage.setItem(UNREADABLE_KEY, JSON.stringify([...(Array.isArray(kept) ? kept : []), ...lost].slice(-20)));
        } catch {
          // nowhere to set them aside
        }
      }
    });
  } catch {
    // the database opens regardless; a row that still cannot be read meets the error page, not a blank one
  }
  return out;
}

export const db = new ChowkiDB();
