// Reminders and the home-screen widget, on Android only. The phone itself raises every reminder at
// the time laid down here: there is no push service and nothing is sent or fetched. On the web all of
// this is a no-op that says so.
//
// `syncReminders()` reads the active person, the place and the settings, works out two weeks of
// reminders in the background (`plan.ts`, through the compute worker), replaces what is pending with
// that plan, and hands the widget its coming week. It never asks for permission by itself:
// only a switch being turned on (or the test button) asks, through `askForReminders()`.
import { registerPlugin } from "@capacitor/core";
import { liveQuery } from "dexie";
import { hereFor } from "../../app/hooks";
import { db } from "../../data/db";
import { castPatri, getSettings } from "../../data/repo";
import { periodBounds } from "../../engine/forecast";
import { DEFAULT_SETTINGS, type NotifySettings } from "../../engine/types";
import { compute } from "../compute";
import { isNative } from "../native";
import type { Reminder, ReminderPlan } from "./plan";

export type { Reminder, ReminderPlan, WidgetSnapshot } from "./plan";

export type ReminderState =
  /** Not the Android app. */
  | "web"
  /** Nobody is saved, so there is no day to remind of. */
  | "nobody"
  /** Every switch is off. */
  | "off"
  /** A switch is on but the phone does not let Vyomaphala show notifications. */
  | "denied"
  | "scheduled"
  | "failed";

export interface SyncResult {
  state: ReminderState;
  /** Reminders now waiting on the phone. */
  count: number;
  /** One plain line for the Settings screen. */
  message: string;
}

export const WEB_MESSAGE = "Reminders are available in the Android app.";
/** Where the widget reads its day from: SharedPreferences file "CapacitorStorage" (the Preferences plugin's own). */
export const WIDGET_KEY = "vyom-widget";
const TEST_ID = 900_001;
const ICON = "ic_stat_vyom";

const CHANNEL: Record<Reminder["kind"], { id: string; name: string; description: string }> = {
  morning: { id: "vyom-day", name: "Your day", description: "The day's word and its good hours, each morning" },
  festival: { id: "vyom-festival", name: "Festivals and fasts", description: "The evening before a festival or fast" },
  planet: { id: "vyom-sky", name: "Slow planets", description: "When Jupiter, Saturn or the nodes change sign or turn" },
};

interface VyomWidgetPlugin {
  /** Ask the home-screen widgets to draw again from the saved snapshot. */
  refresh(): Promise<void>;
}
const VyomWidget = registerPlugin<VyomWidgetPlugin>("VyomWidget");

const notifications = async () => (await import("@capacitor/local-notifications")).LocalNotifications;
const preferences = async () => (await import("@capacitor/preferences")).Preferences;

const notifyOf = (n: Partial<NotifySettings> | undefined): NotifySettings => ({ ...DEFAULT_SETTINGS.notify, ...(n ?? {}) });
const wanted = (n: NotifySettings): boolean => n.morning || n.festivals || n.planets;

/** Whether the phone lets Vyomaphala show notifications right now. Never asks. */
export async function remindersAllowed(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    return (await (await notifications()).checkPermissions()).display === "granted";
  } catch {
    return false;
  }
}

/**
 * Ask the phone for leave to show notifications, if it has not been given. Call this only from a
 * person's own tap (a switch turned on, the test button). False when it is refused, or on the web.
 */
export async function askForReminders(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const LN = await notifications();
    if ((await LN.checkPermissions()).display === "granted") return true;
    return (await LN.requestPermissions()).display === "granted";
  } catch {
    return false;
  }
}

async function cancelPending(): Promise<void> {
  const LN = await notifications();
  const { notifications: pending } = await LN.getPending();
  if (pending.length) await LN.cancel({ notifications: pending.map((n) => ({ id: n.id })) });
}

async function writeWidget(snapshot: ReminderPlan["widget"] | null): Promise<void> {
  try {
    const P = await preferences();
    if (snapshot?.days.length) await P.set({ key: WIDGET_KEY, value: JSON.stringify(snapshot) });
    else await P.remove({ key: WIDGET_KEY });
    await VyomWidget.refresh();
  } catch {
    // the widget is a convenience; without it the app is whole
  }
}

const toSchedule = (r: Reminder) => ({
  id: r.id,
  title: r.title,
  body: r.body,
  largeBody: r.body,
  channelId: CHANNEL[r.kind].id,
  smallIcon: ICON,
  autoCancel: true,
  // Inexact on purpose: a reminder a few minutes late is fine, and it needs no "alarms" permission.
  isExactNotification: false,
  schedule: { at: new Date(r.atMs), allowWhileIdle: true },
  extra: { route: r.route },
});

let lastSig = "";
let lastResult: SyncResult | null = null;
let chain: Promise<unknown> = Promise.resolve();

async function syncNow(force: boolean): Promise<SyncResult> {
  const settings = await getSettings();
  const notify = notifyOf(settings.notify);
  const profiles = await db.profiles.orderBy("updatedAt").reverse().toArray();
  const profile = profiles.find((p) => p.id === settings.activeProfileId) ?? profiles[0] ?? null;

  if (!profile) {
    lastSig = "";
    await cancelPending();
    await writeWidget(null);
    return { state: "nobody", count: 0, message: "Add a person first: reminders are about their day." };
  }

  const here = hereFor(settings, profile);
  const nowMs = Date.now();
  const [dayStart] = periodBounds("day", nowMs, here.zone);
  const allowed = await remindersAllowed();
  const key = [
    __APP_VERSION__,
    profile.id,
    profile.updatedAt,
    dayStart,
    here.lat,
    here.lon,
    here.zone,
    JSON.stringify(settings.preset),
    JSON.stringify(notify),
  ].join("|");
  const sig = `${key}|${allowed}`;
  if (!force && sig === lastSig && lastResult) return lastResult;

  const patri = await castPatri(profile, settings.preset);
  const plan = await compute(
    "reminderPlan",
    { patri, place: { lat: here.lat, lon: here.lon }, zone: here.zone, preset: settings.preset, notify, nowMs },
    key,
  );
  await writeWidget(plan.widget);

  let result: SyncResult;
  if (!wanted(notify)) {
    await cancelPending();
    result = { state: "off", count: 0, message: "Reminders are off." };
  } else if (!allowed) {
    // Scheduling without leave would make the phone ask, and the phone asks only on a person's own tap.
    result = { state: "denied", count: 0, message: "Notifications are switched off for Vyomaphala in the phone's settings." };
  } else {
    const LN = await notifications();
    const due = plan.reminders.filter((r) => r.atMs > Date.now() + 5_000);
    for (const c of Object.values(CHANNEL)) await LN.createChannel({ ...c, importance: 3, visibility: 0 });
    await cancelPending();
    if (due.length) await LN.schedule({ notifications: due.map(toSchedule) });
    result = {
      state: "scheduled",
      count: due.length,
      message: due.length
        ? `${due.length} reminders are set on this phone for the next two weeks.`
        : "Nothing falls in the next two weeks.",
    };
  }
  lastSig = sig;
  lastResult = result;
  return result;
}

/**
 * Bring the phone's pending reminders and the widget in line with the settings, the active person
 * and the place. Safe to call often: the same day, person, place and settings do nothing twice
 * (pass `force` to lay the plan down again regardless). On the web it only reports.
 */
export function syncReminders(opts: { force?: boolean } = {}): Promise<SyncResult> {
  if (!isNative()) return Promise.resolve({ state: "web", count: 0, message: WEB_MESSAGE });
  const run = chain.then(() => syncNow(opts.force === true));
  const safe = run.catch((): SyncResult => ({ state: "failed", count: 0, message: "The reminders could not be set just now." }));
  chain = safe;
  return safe;
}

/** One reminder a few seconds from now, so a person can see what they look like. Asks for leave if needed. */
export async function sendTestReminder(): Promise<SyncResult> {
  if (!isNative()) return { state: "web", count: 0, message: WEB_MESSAGE };
  if (!(await askForReminders())) {
    return { state: "denied", count: 0, message: "Notifications are switched off for Vyomaphala in the phone's settings." };
  }
  try {
    const LN = await notifications();
    await LN.createChannel({ ...CHANNEL.morning, importance: 3, visibility: 0 });
    await LN.schedule({
      notifications: [
        toSchedule({
          id: TEST_ID,
          kind: "morning",
          atMs: Date.now() + 4_000,
          title: "A test reminder",
          body: "This is how a reminder looks. It was made on this phone; nothing was sent anywhere.",
          route: "/",
        }),
      ],
    });
    return { state: "scheduled", count: 1, message: "A test reminder is on its way, in a few seconds." };
  } catch {
    return { state: "failed", count: 0, message: "The test reminder could not be set." };
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Sync soon, once, however many changes arrive together. */
export function syncRemindersSoon(ms = 2_500): void {
  if (!isNative()) return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncReminders(), ms);
}

let started = false;
/**
 * Keep the reminders current for the life of the app: when it comes to the foreground, and after
 * the settings, the people or the place change. A tap on a reminder opens its screen. Call once.
 */
export function startReminders(): void {
  if (started || !isNative()) return;
  started = true;

  void import("@capacitor/app").then(({ App }) => {
    void App.addListener("appStateChange", ({ isActive }) => {
      if (isActive) syncRemindersSoon(1_000);
    });
  });

  void notifications().then((LN) => {
    void LN.addListener("localNotificationActionPerformed", (e) => {
      const route = (e.notification.extra as { route?: unknown } | undefined)?.route;
      // only our own in-app routes: a slash, then plain path characters
      if (typeof route === "string" && /^\/[\w/-]*$/.test(route)) window.location.hash = `#${route}`;
    });
  });

  // The settings row (switches, time, place, method, active person) and the people themselves.
  // The first answer arrives at once, which is the sync at app start.
  liveQuery(async () => [await db.settings.get("app"), await db.profiles.toArray()] as const).subscribe({
    next: () => syncRemindersSoon(),
    error: () => undefined,
  });
}
