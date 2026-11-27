// Data safety: what is saved on the device must survive an upgrade, a bad restore, a full or absent
// store and a row written by an older build, and "delete" must leave nothing of the person behind.
import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PRESET, DEFAULT_SETTINGS, type Profile } from "../engine/types";
import { fakePatri, makeCapture, makeMilan, makeProfile, makeReading, photoBytes } from "../test/data-fixtures";
import { exportEnvelope, exportPlaintext, ImportError, importEnvelope, importPlaintext, resetUnsealThrottle, seal } from "./crypto";
import { ChowkiDB, db, mendPeople, SCHEMA_V1, SCHEMA_V2, SCHEMA_VERSION, TABLE_NAMES, UNREADABLE_KEY } from "./db";
import { isSoundProfile, repairProfile, UNNAMED } from "./profileGuard";
import {
  burnProfile,
  castPatri,
  clearPatriCache,
  StorageError,
  saveJournalEntry,
  saveLifeEvent,
  saveMilan,
  savePalmCapture,
  saveReading,
  saveSettings,
  upsertProfile,
  wipeEverything,
} from "./repo";

const PASS = "a long enough passphrase";

/** A Web Storage stand-in: items are own enumerable keys, as in a browser. */
function makeStorage(): Storage {
  const proto = {
    getItem(this: Record<string, string>, k: string) {
      return Object.hasOwn(this, k) ? this[k] : null;
    },
    setItem(this: Record<string, string>, k: string, v: string) {
      this[k] = String(v);
    },
    removeItem(this: Record<string, string>, k: string) {
      delete this[k];
    },
    clear(this: Record<string, string>) {
      for (const k of Object.keys(this)) delete this[k];
    },
  };
  return Object.create(proto) as Storage;
}

const throwingStorage = (): Storage =>
  new Proxy({} as Storage, {
    get() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
    ownKeys() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
  });

async function dumpAll(): Promise<Record<string, unknown[]>> {
  const out: Record<string, unknown[]> = {};
  for (const t of TABLE_NAMES) out[t] = (await db.table(t).toArray()).map((r) => (t === "blobs" ? { key: (r as { key: string }).key } : r));
  return out;
}

async function seed(): Promise<void> {
  const p = await upsertProfile(makeProfile("p-1"));
  await upsertProfile(makeProfile("p-2", { name: "Second Leaf" }));
  await saveSettings({ activeProfileId: "p-1" });
  await castPatri(p, DEFAULT_PRESET);
  const cap = await savePalmCapture(
    makeCapture("p-1", "c-1"),
    new Blob([photoBytes(3, 2000)], { type: "image/jpeg" }),
    new Blob([photoBytes(4, 900)], { type: "image/png" }),
  );
  await saveReading(makeReading(cap.id));
  await saveMilan(makeMilan("p-1", "p-2"));
  await saveJournalEntry({ profileId: "p-1", day: "2026-11-16", mood: 3, note: "a day" });
  await saveLifeEvent({ profileId: "p-1", when: "2020-05", kind: "work", title: "a new post" });
}

beforeEach(async () => {
  if (!db.isOpen()) await db.open();
  await Promise.all(TABLE_NAMES.map((t) => db.table(t).clear()));
  clearPatriCache();
  resetUnsealThrottle();
  vi.stubGlobal("localStorage", makeStorage());
  vi.stubGlobal("sessionStorage", makeStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("upgrading the database", () => {
  it("a version-2 database (app 4.x: people, charts, day notes) opens under version 3 with nothing lost", async () => {
    const name = "chowki-migration-2-3";
    await Dexie.delete(name);
    const v2 = new Dexie(name);
    v2.version(1).stores(SCHEMA_V1);
    v2.version(2).stores({ journal: SCHEMA_V2.journal });
    await v2.open();
    expect(v2.verno).toBe(2);
    const people = [makeProfile("p-1"), makeProfile("p-2", { name: "Second Leaf" })];
    await v2.table("profiles").bulkAdd(people);
    await v2.table("patris").add(fakePatri(people[0] as Profile));
    await v2
      .table("palms")
      .add({ ...makeCapture("p-1", "c-1"), originalBlobKey: "p-1/c-1/original", rectifiedBlobKey: "p-1/c-1/rectified" });
    await v2.table("blobs").add({ key: "p-1/c-1/original", blob: new Blob([photoBytes(7)], { type: "image/jpeg" }), type: "image/jpeg" });
    await v2.table("readings").add({ ...makeReading("c-1"), profileId: "p-1" });
    await v2.table("milans").add(makeMilan("p-1", "p-2"));
    await v2.table("settings").add({ key: "app", value: { ...DEFAULT_SETTINGS, activeProfileId: "p-2" } });
    await v2.table("meta").add({ key: "lastExportAt", value: 77 });
    await v2.table("journal").bulkAdd([
      {
        profileId: "p-1",
        day: "2026-01-02",
        mood: 4,
        note: "kept",
        predictedTone: "bright",
        predictedScore: 0.5,
        createdAt: 1,
        updatedAt: 2,
      },
      { profileId: "p-2", day: "2026-01-03", mood: 1, predictedTone: null, predictedScore: null, createdAt: 3, updatedAt: 3 },
    ]);
    const before: Record<string, unknown[]> = {};
    for (const t of Object.keys(SCHEMA_V2)) if (t !== "blobs") before[t] = await v2.table(t).toArray();
    v2.close();

    const now = new ChowkiDB(name);
    await now.open();
    try {
      expect(now.verno).toBe(SCHEMA_VERSION);
      for (const t of Object.keys(before)) expect(await now.table(t).toArray(), t).toEqual(before[t]);
      expect(await now.blobs.count()).toBe(1);
      expect(await now.events.count()).toBe(0);
      // the list every screen reads still has both people
      expect((await now.profiles.orderBy("updatedAt").toArray()).map((p) => p.id).sort()).toEqual(["p-1", "p-2"]);
    } finally {
      now.close();
      await Dexie.delete(name);
    }
  });
});

describe("a person row from an older build or a hand edit", () => {
  it("a sound row is left exactly as it is", () => {
    const p = makeProfile("p-1");
    expect(repairProfile(p)).toBe(p);
    expect(isSoundProfile(p)).toBe(true);
    const future = { ...p, somethingNew: { a: 1 } };
    expect(repairProfile(future)).toBe(future);
  });

  it("missing fields are filled from the rest of the row, never invented", () => {
    const p = makeProfile("p-1");
    const { handedness: _h, updatedAt: _u, name: _n, ...bare } = p;
    const fixed = repairProfile({ ...bare, tradition: "klingon", gender: 7, timeUnknown: "yes" }) as Profile;
    expect(fixed.handedness).toBe("right");
    expect(fixed.name).toBe(UNNAMED);
    expect(fixed.updatedAt).toBe(p.createdAt);
    expect(fixed.tradition).toBeUndefined();
    expect(fixed.gender).toBeUndefined();
    expect(fixed.timeUnknown).toBeUndefined();
    expect(fixed.birth).toEqual(p.birth);

    // the instant is lost, the written date and clock are not: it is worked out again
    const { utcMs: _ms, jdUt: _jd, offsetMin: _off, ...written } = p.birth;
    const again = repairProfile({ ...p, birth: written }) as Profile;
    expect(again.birth.utcMs).toBe(p.birth.utcMs);
    expect(again.birth.offsetMin).toBe(330);
    expect(again.birth.jdUt).toBeCloseTo(p.birth.jdUt, 5);

    // the written clock is lost, the instant is not: the clock is read back from it
    const { localY: _y, localMo: _mo, localD: _d, localH: _hh, localMi: _mi, zone: _z, ...instant } = p.birth;
    const read = repairProfile({ ...p, birth: instant }) as Profile;
    expect([read.birth.localY, read.birth.localMo, read.birth.localD, read.birth.localH, read.birth.localMi]).toEqual([1987, 3, 14, 5, 42]);
    expect(read.birth.zone).toBe("Asia/Kolkata");
  });

  it("a row with no recoverable birth is not a person", () => {
    const p = makeProfile("p-1");
    expect(repairProfile(null)).toBeNull();
    expect(repairProfile("p-1")).toBeNull();
    expect(repairProfile({ ...p, id: "" })).toBeNull();
    expect(repairProfile({ ...p, birth: undefined })).toBeNull();
    expect(repairProfile({ ...p, birth: { ...p.birth, place: { ...p.birth.place, lat: Number.NaN } } })).toBeNull();
    expect(repairProfile({ ...p, birth: { ...p.birth, place: "Madurai" } })).toBeNull();
    expect(repairProfile({ ...p, birth: { place: p.birth.place, zone: "Asia/Kolkata" } })).toBeNull();
    expect(repairProfile({ ...p, birth: { ...p.birth, utcMs: "soon", localMo: 13 } })).toBeNull();
  });

  it("opening the database mends such rows, shows people a missing field had hidden, and sets aside what cannot be read", async () => {
    const name = "chowki-mend";
    await Dexie.delete(name);
    const raw = new Dexie(name);
    raw.version(1).stores(SCHEMA_V1);
    await raw.open();
    const good = makeProfile("good");
    const { updatedAt: _u, handedness: _h, ...hidden } = makeProfile("hidden", { name: "Hidden Leaf" });
    const { utcMs: _ms, ...noInstant } = makeProfile("no-instant").birth;
    await raw
      .table("profiles")
      .bulkAdd([
        good,
        hidden,
        { ...makeProfile("no-instant"), birth: noInstant },
        { id: "empty", name: "No birth at all" },
        { id: "garbled", name: 5, birth: "1987" },
      ]);
    await raw.table("settings").add({ key: "app" });
    // without its `updatedAt` the person is in the table but in no list
    expect((await raw.table("profiles").orderBy("updatedAt").toArray()).map((p: Profile) => p.id)).toEqual(["good", "no-instant"]);
    raw.close();

    const d = new ChowkiDB(name);
    await d.open();
    try {
      const people = await d.profiles.orderBy("updatedAt").toArray();
      expect(people.map((p) => p.id).sort()).toEqual(["good", "hidden", "no-instant"]);
      for (const p of people) expect(isSoundProfile(p), p.id).toBe(true);
      expect(people.find((p) => p.id === "good")).toEqual(good);
      expect(people.find((p) => p.id === "no-instant")?.birth.utcMs).toBe(good.birth.utcMs);
      expect(await d.settings.get("app")).toBeUndefined();
      const aside = JSON.parse(localStorage.getItem(UNREADABLE_KEY) ?? "[]") as Array<{ id: string }>;
      expect(aside.map((r) => r.id).sort()).toEqual(["empty", "garbled"]);
      // a second pass finds nothing to do
      expect(await mendPeople(d)).toEqual({ mended: 0, setAside: 0 });
    } finally {
      d.close();
      await Dexie.delete(name);
    }
  });

  it("a person that cannot be read is refused at the door", async () => {
    await expect(upsertProfile({ ...makeProfile("p-1"), birth: undefined } as unknown as Profile)).rejects.toMatchObject({
      code: "INVALID",
    });
    expect(await db.profiles.count()).toBe(0);
    const { handedness: _h, ...bare } = makeProfile("p-2");
    expect((await upsertProfile(bare as Profile)).handedness).toBe("right");
  });
});

describe("restoring a backup", () => {
  it("a truncated, damaged or foreign file changes nothing", async () => {
    await seed();
    const env = new Uint8Array(await (await exportEnvelope(PASS)).arrayBuffer());
    const before = await dumpAll();
    const cut = (n: number) => new Blob([env.slice(0, n)]);
    const flipped = env.slice();
    flipped[flipped.length - 40] = (flipped[flipped.length - 40] ?? 0) ^ 0xff;
    const files: Array<[string, Blob]> = [
      ["empty", new Blob([])],
      ["header only", cut(env.indexOf(0x0a) + 1)],
      ["half the header", cut(40)],
      ["cut in the middle", cut(Math.floor(env.length / 2))],
      ["one byte short", cut(env.length - 1)],
      ["one byte changed", new Blob([flipped])],
      ["some other file", new Blob(["%PDF-1.7 not a backup at all\n", photoBytes(1, 500)])],
      ["a photo", new Blob([photoBytes(9, 5000)])],
    ];
    for (const [what, file] of files) {
      resetUnsealThrottle();
      const err = await importEnvelope(file, PASS).then(
        () => null,
        (e: unknown) => e,
      );
      expect(err, what).toBeInstanceOf(ImportError);
      expect(await dumpAll(), what).toEqual(before);
    }
    // and the true file still restores
    await importEnvelope(new Blob([env]), PASS);
    expect(await dumpAll()).toEqual(before);
  }, 120_000);

  it("a well-sealed envelope with damaged contents changes nothing", async () => {
    await seed();
    const before = await dumpAll();
    const doc = JSON.parse(await exportPlaintext()) as { tables: Record<string, Array<Record<string, unknown>>> };
    const first = doc.tables.profiles?.[0] as Record<string, unknown>;
    const bad: Array<[string, string]> = [
      ["not JSON", "{{{{"],
      ["truncated JSON", JSON.stringify(doc).slice(0, 300)],
      ["another document", JSON.stringify({ hello: "world" })],
      ["tables not a map", JSON.stringify({ ...doc, tables: [] })],
      ["no tables in it", JSON.stringify({ ...doc, tables: {} })],
      ["a table that is not a list", JSON.stringify({ ...doc, tables: { ...doc.tables, profiles: "many" } })],
      ["a row that is not a row", JSON.stringify({ ...doc, tables: { ...doc.tables, journal: [5] } })],
      ["a row with no key", JSON.stringify({ ...doc, tables: { ...doc.tables, palms: [{ hand: "left" }] } })],
      ["the same row twice", JSON.stringify({ ...doc, tables: { ...doc.tables, profiles: [first, first] } })],
      [
        "a photo that does not decode",
        JSON.stringify({ ...doc, tables: { ...doc.tables, blobs: [{ key: "k", blob: { $chowki: "blob", b64: "***" } }] } }),
      ],
      ["a newer schema", JSON.stringify({ ...doc, schema: SCHEMA_VERSION + 1 })],
    ];
    for (const [what, text] of bad) {
      const err = await importPlaintext(text).then(
        () => null,
        (e: unknown) => e,
      );
      expect(err, what).toBeInstanceOf(ImportError);
      expect(await dumpAll(), what).toEqual(before);
    }
    // sealed and opened with the right passphrase, the same damage is still refused whole
    const env = await seal(new Blob([bad[6]?.[1] ?? ""]), PASS);
    await expect(importEnvelope(env, PASS)).rejects.toMatchObject({ code: "CORRUPT" });
    expect(await dumpAll()).toEqual(before);
  }, 120_000);

  it("a device that cannot take the backup (storage full) keeps what it had, and says it was storage", async () => {
    await seed();
    const before = await dumpAll();
    const text = await exportPlaintext();
    // the last table to be written is refused: everything cleared and added before it must come back
    const full = () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };
    db.events.hook("creating", full);
    try {
      await expect(importPlaintext(text)).rejects.toMatchObject({ name: "StorageError", code: "QUOTA" });
    } finally {
      db.events.hook("creating").unsubscribe(full);
    }
    expect(await dumpAll()).toEqual(before);
    await importPlaintext(text);
    expect(await dumpAll()).toEqual(before);
  });

  it("a backup from an older build restores, with its people brought to today's shape", async () => {
    await seed();
    const doc = JSON.parse(await exportPlaintext()) as { schema: number; tables: Record<string, Array<Record<string, unknown>>> };
    const { journal: _j, events: _e, ...v1 } = doc.tables;
    // what an early build wrote: no handedness, no tradition, and one row nobody can read
    v1.profiles = [...(v1.profiles ?? []).map(({ handedness: _h, ...p }) => p), { id: "ghost", name: "Ghost" }];
    const counts = await importPlaintext(JSON.stringify({ ...doc, schema: 1, tables: v1 }));
    expect(counts.profiles).toBe(2);
    expect(counts.journal).toBe(0);
    expect(counts.events).toBe(0);
    const people = await db.profiles.orderBy("updatedAt").toArray();
    expect(people.map((p) => p.id).sort()).toEqual(["p-1", "p-2"]);
    for (const p of people) expect(isSoundProfile(p)).toBe(true);
    expect(await db.palms.count()).toBe(1);
    expect(await db.blobs.count()).toBe(2);
  });
});

describe("deleting", () => {
  const FLAGS = [
    "chowki-theme",
    "vyom-day-cache",
    "vyom-journey-seen",
    "vyom-journal-skip",
    "vyom-speech-rate",
    "vyom-names-any",
    "vyom-names-p-1",
    "vyom-rectify-prev-p-1",
    "vyom-rectify-hold-p-1",
    "vyom-names-p-2",
    "vyom-rectify-prev-p-2",
    UNREADABLE_KEY,
  ];

  it("delete everything leaves no table row and no vyom or chowki key, and keeps only the counting opt-out", async () => {
    await seed();
    for (const k of FLAGS) localStorage.setItem(k, "x");
    localStorage.setItem("vyom-stats-off", "1");
    localStorage.setItem("someone-elses-key", "theirs");
    sessionStorage.setItem("vyom-leaf-draft", "{}");
    sessionStorage.setItem("vyom-leaf-draft:p-1", "{}");
    await wipeEverything();
    for (const t of db.tables) expect(await t.count(), t.name).toBe(0);
    expect(db.tables.map((t) => t.name).sort()).toEqual([...TABLE_NAMES].sort());
    expect(Object.keys(localStorage).sort()).toEqual(["someone-elses-key", "vyom-stats-off"]);
    expect(Object.keys(sessionStorage)).toEqual([]);
    // the chart memo is gone too: the next cast is worked out afresh and stored
    await upsertProfile(makeProfile("p-1"));
    expect(await db.patris.count()).toBe(0);
  });

  it("delete everything still empties the database when browser storage is switched off, and the other way round", async () => {
    await seed();
    vi.stubGlobal("localStorage", throwingStorage());
    sessionStorage.setItem("vyom-leaf-draft", "{}");
    await wipeEverything();
    for (const t of db.tables) expect(await t.count(), t.name).toBe(0);
    expect(Object.keys(sessionStorage)).toEqual([]);

    // the tables cannot be emptied one by one: the whole database is removed and made again, and the flags still go
    await seed();
    vi.stubGlobal("localStorage", makeStorage());
    localStorage.setItem("vyom-rectify-prev-p-1", "x");
    vi.spyOn(db, "transaction").mockImplementationOnce(() => {
      throw new Error("the database is damaged");
    });
    await wipeEverything();
    expect(db.isOpen()).toBe(true);
    for (const t of db.tables) expect(await t.count(), t.name).toBe(0);
    expect(Object.keys(localStorage)).toEqual([]);
  });

  it("deleting one person removes what was kept about them outside the database, and nobody else's", async () => {
    await seed();
    for (const k of FLAGS) localStorage.setItem(k, "x");
    sessionStorage.setItem("vyom-leaf-draft:p-1", "{}");
    sessionStorage.setItem("vyom-leaf-draft:p-2", "{}");
    sessionStorage.setItem("vyom-leaf-draft", "{}");
    await burnProfile("p-1");
    const left = Object.keys(localStorage);
    expect(left.filter((k) => k.endsWith("p-1"))).toEqual([]);
    expect(left).not.toContain("vyom-day-cache");
    expect(left).toEqual(
      expect.arrayContaining(["vyom-names-p-2", "vyom-rectify-prev-p-2", "vyom-names-any", "chowki-theme", "vyom-speech-rate"]),
    );
    expect(Object.keys(sessionStorage).sort()).toEqual(["vyom-leaf-draft", "vyom-leaf-draft:p-2"]);
    expect(await db.profiles.count()).toBe(1);
    for (const t of ["patris", "palms", "blobs", "readings", "milans", "journal", "events"] as const)
      expect(await db.table(t).count(), t).toBe(0);
  });

  it("a person whose palm row lost its photo keys can still be deleted", async () => {
    await seed();
    await db.palms.toCollection().modify((p) => {
      delete (p as Partial<typeof p>).originalBlobKey;
    });
    await burnProfile("p-1");
    expect(await db.profiles.get("p-1")).toBeUndefined();
    expect(await db.blobs.count()).toBe(0);
  });
});

describe("a full or absent store", () => {
  it("a chart is still cast when it cannot be stored or read back", async () => {
    const p = await upsertProfile(makeProfile("p-1"));
    vi.spyOn(db.patris, "put").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });
    vi.spyOn(db.patris, "get").mockImplementation(() => Dexie.Promise.reject(new Dexie.MissingAPIError("IndexedDB API missing")) as never);
    const patri = await castPatri(p, DEFAULT_PRESET);
    expect(patri.profileId).toBe("p-1");
    expect(patri.grahas.MO.sign).toBeGreaterThanOrEqual(0);
    clearPatriCache();
    expect((await castPatri(p, DEFAULT_PRESET)).grahas.MO.lonSidereal).toBe(patri.grahas.MO.lonSidereal);
  });

  it("a write that does not fit says so as a StorageError the screens can explain", async () => {
    vi.spyOn(db.profiles, "put").mockImplementationOnce(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });
    const err = await upsertProfile(makeProfile("p-1")).then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(StorageError);
    expect((err as StorageError).code).toBe("QUOTA");
    expect(await db.profiles.count()).toBe(0);
  });
});
