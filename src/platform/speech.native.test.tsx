// Read aloud inside the Android app: the same queue, spoken through the phone's own engine.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => {
  type Listener = (e: { id: string; code?: string }) => void;
  const listeners: Record<string, Listener> = {};
  const f = {
    native: true,
    ready: true,
    busy: false,
    spoken: [] as Array<{ text: string; lang: string; rate: number; id: string }>,
    stops: 0,
    listeners,
    plugin: {
      available: vi.fn(async () => ({ available: f.ready })),
      speak: vi.fn(async (o: { text: string; lang: string; rate: number; id: string }) => {
        f.spoken.push(o);
        f.busy = true;
      }),
      stop: vi.fn(async () => {
        f.stops++;
        f.busy = false;
      }),
      speaking: vi.fn(async () => ({ speaking: f.busy })),
      voices: vi.fn(async () => ({ voices: [] })),
      addListener: vi.fn(async (event: string, fn: Listener) => {
        listeners[event] = fn;
        return { remove: async () => undefined };
      }),
    },
    /** The engine reports on the sentence it was last given (or on the one named). */
    emit(event: "end" | "error" | "start", id?: string) {
      const last = f.spoken[f.spoken.length - 1];
      f.busy = false;
      listeners[event]?.({ id: id ?? last?.id ?? "" });
    },
    said: () => f.spoken.map((s) => s.text),
  };
  return f;
});

vi.mock("./native", () => ({ isNative: () => fake.native, reducedMotion: () => false }));
vi.mock("./nativeSpeech", () => ({ VyomSpeech: fake.plugin }));

import { ReadAloud } from "../components/ui/ReadAloud";
import {
  canSpeak,
  getSpeechState,
  pause,
  primeSpeech,
  RATE_KEY,
  resetSpeechForTests,
  resume,
  setSpeechRate,
  speak,
  stop,
  subscribeSpeech,
} from "./speech";

describe("the phone's own voice", () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = "#/forecast";
    fake.native = true;
    fake.ready = true;
    fake.busy = false;
    fake.spoken.length = 0;
    fake.stops = 0;
    resetSpeechForTests();
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
  });

  it("cannot speak until the engine has answered, and tells its subscribers when it has", async () => {
    expect(canSpeak()).toBe(false);
    speak("Nothing yet.");
    expect(fake.spoken).toHaveLength(0);
    let told = 0;
    const off = subscribeSpeech(() => told++);
    const before = getSpeechState();
    expect(await primeSpeech()).toBe(true);
    expect(canSpeak()).toBe(true);
    expect(told).toBe(1);
    expect(getSpeechState()).not.toBe(before);
    off();
  });

  it("asks only once", async () => {
    const asked = fake.plugin.available.mock.calls.length;
    await Promise.all([primeSpeech(), primeSpeech()]);
    await primeSpeech();
    expect(fake.plugin.available.mock.calls.length).toBe(asked + 1);
  });

  it("stays silent when the phone has no voice of its own, or when this is not the app", async () => {
    fake.ready = false;
    expect(await primeSpeech()).toBe(false);
    expect(canSpeak()).toBe(false);

    resetSpeechForTests();
    fake.ready = true;
    fake.native = false;
    const asked = fake.plugin.available.mock.calls.length;
    expect(await primeSpeech()).toBe(false);
    expect(fake.plugin.available.mock.calls.length).toBe(asked);
    expect(canSpeak()).toBe(false);
  });

  it("speaks one sentence at a time, the next when the engine reports the end", async () => {
    await primeSpeech();
    const seen: number[] = [];
    const off = subscribeSpeech(() => seen.push(getSpeechState().index));
    speak(["Good. 57 of 100.", { text: "राहु काल।", lang: "hi" }], { owner: "a" });
    expect(fake.said()).toEqual(["Good."]);
    expect(fake.spoken[0]).toMatchObject({ lang: "en", rate: 1 });
    expect(getSpeechState()).toMatchObject({ status: "speaking", index: 0, total: 3, owner: "a" });
    // a start, and an end for some other sentence, move nothing
    fake.emit("start");
    fake.emit("end", "not-mine");
    expect(fake.spoken).toHaveLength(1);
    fake.emit("end");
    expect(fake.said()).toEqual(["Good.", "57 of 100."]);
    fake.emit("end");
    expect(fake.spoken[2]).toMatchObject({ text: "राहु काल।", lang: "hi" });
    fake.emit("end");
    expect(getSpeechState()).toMatchObject({ status: "idle", index: -1, total: 0, owner: null });
    expect(new Set(fake.spoken.map((s) => s.id)).size).toBe(3);
    expect(seen).toEqual([0, 1, 2, -1]);
    off();
  });

  it("pauses by stopping, and says the sentence in hand again on resume", async () => {
    await primeSpeech();
    speak("One. Two. Three.");
    fake.emit("end");
    const stale = fake.spoken[1]?.id;
    pause();
    expect(fake.stops).toBeGreaterThan(0);
    expect(getSpeechState()).toMatchObject({ status: "paused", index: 1 });
    // the engine reports the stopped sentence late: it must not move the queue
    fake.emit("end", stale);
    fake.emit("error", stale);
    expect(fake.spoken).toHaveLength(2);
    resume();
    expect(fake.said()).toEqual(["One.", "Two.", "Two."]);
    expect(getSpeechState()).toMatchObject({ status: "speaking", index: 1 });
    fake.emit("end", stale);
    expect(fake.spoken).toHaveLength(3);
  });

  it("stops at once and forgets the rest", async () => {
    await primeSpeech();
    speak("One. Two.");
    const id = fake.spoken[0]?.id;
    stop();
    expect(fake.stops).toBeGreaterThan(0);
    expect(getSpeechState().status).toBe("idle");
    fake.emit("end", id);
    expect(fake.spoken).toHaveLength(1);
  });

  it("passes over a sentence the engine cannot say, and ends quietly when it was the last", async () => {
    await primeSpeech();
    speak("One. Two.");
    fake.emit("error");
    expect(fake.said()).toEqual(["One.", "Two."]);
    expect(getSpeechState()).toMatchObject({ status: "speaking", index: 1 });
    fake.emit("error");
    expect(getSpeechState().status).toBe("idle");
  });

  it("gives up when the engine itself refuses", async () => {
    await primeSpeech();
    fake.plugin.speak.mockRejectedValueOnce(new Error("not-ready"));
    speak("One. Two.");
    await Promise.resolve();
    await Promise.resolve();
    expect(getSpeechState().status).toBe("idle");
    expect(fake.spoken).toHaveLength(0);
  });

  it("a new reading replaces the one being spoken", async () => {
    await primeSpeech();
    speak("One. Two.", { owner: "a" });
    const stops = fake.stops;
    speak("Other.", { owner: "b" });
    expect(fake.stops).toBe(stops + 1);
    expect(fake.said()).toEqual(["One.", "Other."]);
    expect(getSpeechState()).toMatchObject({ owner: "b", index: 0, total: 1 });
  });

  it("moves on when the engine never reports an end and has fallen silent, but waits while it speaks", async () => {
    await primeSpeech();
    vi.useFakeTimers();
    speak("One. Two.");
    // still speaking when the patience runs out: asked again later, nothing moves
    await vi.advanceTimersByTimeAsync(6000);
    expect(fake.said()).toEqual(["One."]);
    fake.busy = false;
    await vi.advanceTimersByTimeAsync(2000);
    expect(fake.said()).toEqual(["One.", "Two."]);
  });

  it("reads at the stored speed, and starts the sentence again at a new one", async () => {
    localStorage.setItem(RATE_KEY, "slow");
    resetSpeechForTests();
    await primeSpeech();
    speak("One. Two.");
    expect(fake.spoken[0]?.rate).toBe(0.8);
    setSpeechRate("fast");
    expect(localStorage.getItem(RATE_KEY)).toBe("fast");
    expect(fake.spoken[1]).toMatchObject({ text: "One.", rate: 1.2 });
  });

  it("stops on another screen and when the app is hidden", async () => {
    await primeSpeech();
    speak("One. Two. Three.");
    window.history.pushState(null, "", "#/today");
    fake.emit("end");
    expect(getSpeechState().status).toBe("idle");
    expect(fake.spoken).toHaveLength(1);

    window.location.hash = "#/forecast";
    speak("One. Two.");
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    expect(getSpeechState().status).toBe("idle");
  });

  it("the button appears when the engine answers, and plays through it", async () => {
    render(<ReadAloud text="One. Two." label="Read the day aloud" />);
    expect(screen.queryByRole("button")).toBeNull();
    await act(async () => {
      await primeSpeech();
    });
    const button = screen.getByRole("button", { name: "Read the day aloud" });
    fireEvent.click(button);
    expect(fake.said()).toEqual(["One."]);
    expect(button).toHaveAttribute("aria-pressed", "true");
    act(() => fake.emit("end"));
    act(() => fake.emit("end"));
    expect(button).toHaveAttribute("aria-pressed", "false");
  });
});
