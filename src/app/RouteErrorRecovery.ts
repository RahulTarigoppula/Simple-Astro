// What kind of failure an error is, and the one automatic recovery there is: a single reload when a
// screen's own file cannot be fetched (after a new version has replaced the files this page was
// built from). Shared by the route error page, the root boundary and the page-wide guards.
import { EngineError } from "../engine/errors";

export type FailureKind =
  /** A screen's file could not be loaded: a newer version replaced it, or there is no connection. */
  | "chunk"
  /** The browser will not let the app keep or read anything (private window, storage off or full). */
  | "storage"
  /** The saved data was written by a newer version than the one running. */
  | "newer-data"
  /** The engine refused the input and says why in plain words. */
  | "engine"
  | "other";

// Only the browsers' and Vite's own words for a module that would not load: a plain failed fetch
// (a place search with no signal) must never be taken for one, or it would reload the page.
const CHUNK = /dynamically imported module|Importing a module script failed|Loading chunk|Unable to preload|is missing from this build/i;
const STORAGE_NAMES = [
  "MissingAPIError",
  "OpenFailedError",
  "DatabaseClosedError",
  "InvalidStateError",
  "UnknownError",
  "QuotaExceededError",
  "SecurityError",
  "StorageError",
];

function names(e: unknown, depth = 0): string[] {
  if (typeof e !== "object" || e === null || depth > 3) return [];
  const o = e as { name?: unknown; inner?: unknown };
  return [...(typeof o.name === "string" ? [o.name] : []), ...names(o.inner, depth + 1)];
}

export function failureKind(err: unknown): FailureKind {
  if (err instanceof EngineError) return "engine";
  const all = names(err);
  if (all.includes("VersionError")) return "newer-data";
  if (all.some((n) => STORAGE_NAMES.includes(n))) return "storage";
  const message = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  if (CHUNK.test(message) || all.includes("ChunkLoadError")) return "chunk";
  return "other";
}

/** The sentence a person reads. Never a stack trace, never a property name. */
export function failureWords(err: unknown): string {
  switch (failureKind(err)) {
    case "chunk":
      return "This screen could not be loaded. If you are online, a newer version is probably waiting: reload. If you are offline, open it once with a connection, or use Settings, Prepare for offline.";
    case "storage":
      return "This browser is not letting Vyomaphala keep or read anything on this device just now. That happens in a private window, when storage is switched off, or when the device is full. Free some space or open the app in a normal window, then reload.";
    case "newer-data":
      return "What is saved here was written by a newer version of Vyomaphala than the one that just opened. Reload to get the newer version.";
    case "engine":
      return `${sentence((err as EngineError).detail)} Check the birth date, time and place of this person.`;
    default:
      return "This screen ran into a problem and could not be shown. Trying again usually clears it.";
  }
}

const sentence = (s: string): string => {
  const t = s.trim();
  if (!t) return "This chart could not be worked out.";
  const cap = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(cap) ? cap : `${cap}.`;
};

/** One short technical line for whoever is asked to help: the error's own name and message. */
export function failureDetail(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`.slice(0, 240);
  if (typeof err === "string") return err.slice(0, 240);
  const status = (err as { status?: unknown; statusText?: unknown } | null)?.status;
  return typeof status === "number" ? `${status} ${String((err as { statusText?: unknown }).statusText ?? "")}`.trim() : "";
}

const RELOADED_AT = "vyom-reloaded-at";
const RELOAD_GAP_MS = 60_000;

/** Replaced in tests; the page's own reload everywhere else. */
export const recovery = {
  reload: (): void => window.location.reload(),
  now: (): number => Date.now(),
  /** True from the moment an automatic reload is asked for: the page is about to go, so nothing else should be drawn. */
  leaving: false,
};

/**
 * Reload the page, but at most once a minute and never offline (where a reload cannot fetch what
 * was missing). The time of the last automatic reload is kept for this tab only; where that cannot
 * be kept, nothing is reloaded, so a page can never reload itself in a loop. True when it reloads.
 */
export function reloadOnce(): boolean {
  try {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
    const last = Number(sessionStorage.getItem(RELOADED_AT) ?? 0);
    const now = recovery.now();
    if (Number.isFinite(last) && last > 0 && now - last < RELOAD_GAP_MS) return false;
    sessionStorage.setItem(RELOADED_AT, String(now));
    if (sessionStorage.getItem(RELOADED_AT) !== String(now)) return false;
  } catch {
    return false;
  }
  recovery.leaving = true;
  recovery.reload();
  return true;
}

/**
 * For a route's `lazy`: load a screen's module, and if its file cannot be fetched, hand the router
 * a screen that throws that error when drawn, so the route's error page shows it (and reloads once).
 * Without this, React Router 7 keeps the failed route "still loading" for ever: the error sits in
 * its state, the shell is drawn with nothing inside it, and no error page ever appears.
 */
export async function loadScreen(load: () => Promise<{ default: React.ComponentType }>): Promise<{ Component: React.ComponentType }> {
  try {
    return { Component: (await load()).default };
  } catch (err) {
    return {
      Component: function ScreenNotLoaded(): never {
        throw err;
      },
    };
  }
}

let installed = false;
/**
 * Page-wide guards, set once at start-up, before the first render:
 *  - Vite's `vite:preloadError` (a lazy file that is gone after a new deploy) reloads once instead
 *    of throwing;
 *  - a promise nobody caught that failed for the same reason reloads once too.
 * Any other uncaught promise is left to the console: it cannot take the page down, and nothing is
 * sent anywhere.
 */
export function installCrashGuards(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("vite:preloadError", (e) => {
    if (reloadOnce()) e.preventDefault();
  });
  window.addEventListener("unhandledrejection", (e) => {
    if (failureKind(e.reason) === "chunk" && reloadOnce()) e.preventDefault();
  });
}
