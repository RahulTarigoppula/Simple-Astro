// The names a family has hearted, kept on this device only: one list per saved person, and one
// ("any") for names chosen from a star picked by hand. Stored as the names themselves, in the order
// they were added.
import { useCallback, useEffect, useState } from "react";

export const SHORTLIST_PREFIX = "vyom-names-";
export const shortlistKey = (personId: string | null | undefined) => `${SHORTLIST_PREFIX}${personId || "any"}`;

export function readShortlist(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? [...new Set(list.filter((x): x is string => typeof x === "string" && x.length > 0))] : [];
  } catch {
    return [];
  }
}

function writeShortlist(key: string, list: string[]): void {
  try {
    if (list.length) localStorage.setItem(key, JSON.stringify(list));
    else localStorage.removeItem(key);
  } catch {
    // storage is full or switched off: the list lives for this visit only
  }
}

export interface Shortlist {
  list: string[];
  has: (name: string) => boolean;
  toggle: (name: string) => void;
}

/** The shortlist for one person (or "any"), kept in step with storage. */
export function useShortlist(personId: string | null | undefined): Shortlist {
  const key = shortlistKey(personId);
  const [state, setState] = useState(() => ({ key, list: readShortlist(key) }));
  useEffect(() => {
    setState((s) => (s.key === key ? s : { key, list: readShortlist(key) }));
  }, [key]);
  const list = state.key === key ? state.list : readShortlist(key);
  const toggle = useCallback(
    (name: string) => {
      const now = readShortlist(key);
      const next = now.includes(name) ? now.filter((n) => n !== name) : [...now, name];
      writeShortlist(key, next);
      setState({ key, list: next });
    },
    [key],
  );
  const has = useCallback((name: string) => list.includes(name), [list]);
  return { list, has, toggle };
}

/** Whether names that open with a joined sound are shown too: one choice for the device. Not a shortlist key. */
export const JOINED_KEY = "vyom-name-joined";

export function useJoinedChoice(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(JOINED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const set = useCallback((next: boolean) => {
    setOn(next);
    try {
      if (next) localStorage.setItem(JOINED_KEY, "1");
      else localStorage.removeItem(JOINED_KEY);
    } catch {
      // storage is switched off: the choice lasts for this visit
    }
  }, []);
  return [on, set];
}

export type TextShare = "shared" | "copied" | "cancelled" | "failed";

/**
 * Hand plain text to the device: the system share sheet where there is one (the Capacitor one on
 * Android), else the clipboard. Nothing is uploaded; the person picks where it goes.
 */
export async function shareText(title: string, text: string): Promise<TextShare> {
  const cancelled = (e: unknown) =>
    typeof e === "object" && e !== null && ((e as { name?: string }).name === "AbortError" || /cancel/i.test(String((e as Error).message)));
  try {
    const { isNative } = await import("../../platform/native");
    if (isNative()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, text, dialogTitle: title });
      return "shared";
    }
  } catch (e) {
    if (cancelled(e)) return "cancelled";
  }
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  if (nav && typeof nav.share === "function") {
    try {
      await nav.share({ title, text });
      return "shared";
    } catch (e) {
      if (cancelled(e)) return "cancelled";
      // refused for another reason: fall through to the clipboard
    }
  }
  try {
    if (nav?.clipboard?.writeText) {
      await nav.clipboard.writeText(text);
      return "copied";
    }
  } catch {
    // no clipboard here
  }
  return "failed";
}
