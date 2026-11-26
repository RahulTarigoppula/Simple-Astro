import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NAKSHATRA_NAMES, SIGN_NAMES, TITHI_NAMES, VARA_NAMES, YOGA_NAMES } from "../data/tables/names";
import { type FakeSynth, installFakeSpeech, removeFakeSpeech, voice } from "../test/fake-speech";
import {
  canSpeak,
  getSpeechState,
  MAX_CHUNK,
  pause,
  pickVoice,
  prepareSpeech,
  pronounce,
  RATE_KEY,
  resetSpeechForTests,
  resume,
  setSpeechRate,
  speak,
  stop,
  subscribeSpeech,
  toSentences,
} from "./speech";

describe("words for the ear", () => {
  it("says the app's vocabulary the way people say it", () => {
    expect(pronounce("Rāhu Kāla")).toBe("Rahu Kaal");
    expect(pronounce("Sāḍe Sātī")).toBe("Sade Sati");
    expect(pronounce("Jyotiṣa")).toBe("Jyotish");
    expect(pronounce("the nakṣatra and the rāśi")).toBe("the nakshatra and the rashi");
    expect(pronounce("Candra in Citrā, Śukra in Vṛścika")).toBe("Chandra in Chitra, Shukra in Vrishchika");
    expect(pronounce("Aśvinī, Svātī, Mṛgaśīrṣa, Śravaṇa")).toBe("Ashwini, Swati, Mrigashira, Shravan");
    expect(pronounce("Kṛṣṇa Tṛtīyā on Budhavāra")).toBe("Krishna Tritiya on Budhvaar");
  });

  it("leaves English alone", () => {
    const plain = "A calm, careful cat sat in a café: nothing to force.";
    expect(pronounce(plain)).toBe(plain);
  });

  it("leaves no mark a voice would stumble on in any name from the tables", () => {
    for (const name of [...NAKSHATRA_NAMES, ...SIGN_NAMES, ...TITHI_NAMES, ...VARA_NAMES, ...YOGA_NAMES]) {
      const said = pronounce(name);
      expect(said, name).toMatch(/^[A-Za-z ]+$/);
      expect(said[0], name).toBe(said[0]?.toUpperCase());
    }
  });

  it("reads times and ranges naturally", () => {
    expect(toSentences("Good hours: 8:14 am to 9:11 am")).toEqual(["Good hours: 8:14 a.m. to 9:11 a.m."]);
    expect(toSentences("8:14–9:11 am")).toEqual(["8:14 to 9:11 a.m."]);
    expect(toSentences("8:14 am - 9:11 am, Jupiter hour")).toEqual(["8:14 a.m. to 9:11 a.m., Jupiter hour"]);
    expect(toSentences("Sunrise 6:23 AM · Sunset 5:50 PM")).toEqual(["Sunrise 6:23 a.m., Sunset 5:50 p.m."]);
    expect(toSentences("The first starts at 8:00 am.")).toEqual(["The first starts at 8 a.m."]);
  });

  it("does not let a time end a sentence early", () => {
    expect(toSentences("Rāhu Kāla now. Hold new starts until 4:30 pm. Next good hour starts at 5:05 pm.")).toEqual([
      "Rahu Kaal now.",
      "Hold new starts until 4:30 p.m.",
      "Next good hour starts at 5:05 p.m.",
    ]);
  });

  it("turns symbols into pauses and words", () => {
    expect(toSentences("57 of 100 · More help than hindrance")).toEqual(["57 of 100, More help than hindrance"]);
    expect(toSentences("Q4 · Oct - Dec 2026")).toEqual(["quarter 4, Oct to Dec 2026"]);
    expect(toSentences("23 Nov - 29 Nov")).toEqual(["23 Nov to 29 Nov"]);
    expect(toSentences("sunrise → sunrise, noon ± 6 hours")).toEqual(["sunrise to sunrise, noon plus or minus 6 hours"]);
    expect(toSentences("Aśvinī अश्विनी ♈")).toEqual(["Ashwini"]);
    expect(toSentences(" · ")).toEqual([]);
  });

  it("cuts a long sentence at its commas so no piece is too long", () => {
    const long = `${Array.from({ length: 30 }, (_, i) => `part number ${i + 1} of the reading`).join(", ")}.`;
    const parts = toSentences(long);
    expect(parts.length).toBeGreaterThan(3);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(MAX_CHUNK);
    expect(parts.join(" ")).toBe(long);
  });

  it("prepares only English for an English voice", () => {
    expect(prepareSpeech(["Rāhu Kāla.", { text: "राहु काल। शुभ दिन।", lang: "hi" }])).toEqual([
      { text: "Rahu Kaal.", lang: "en" },
      { text: "राहु काल।", lang: "hi" },
      { text: "शुभ दिन।", lang: "hi" },
    ]);
  });
});

describe("the voice", () => {
  const voices = [
    voice("Remote Indian", "en-IN", false),
    voice("US", "en-US", true, true),
    voice("UK", "en_GB"),
    voice("India", "en_IN"),
    voice("Hindi", "hi-IN"),
  ];
  it("prefers an Indian English voice that lives on the device, then any English one", () => {
    expect(pickVoice(voices, "en")?.name).toBe("India");
    expect(pickVoice([voice("US", "en-US"), voice("UK", "en-GB")], "en")?.name).toBe("UK");
    expect(pickVoice([voice("US", "en-US"), voice("French", "fr-FR")], "en")?.name).toBe("US");
  });
  it("never chooses a voice that would send the words away", () => {
    expect(pickVoice([voice("Remote Indian", "en-IN", false)], "en")).toBeNull();
  });
  it("gives a marked language its own voice, or none", () => {
    expect(pickVoice(voices, "hi")?.name).toBe("Hindi");
    expect(pickVoice(voices, "te")).toBeNull();
  });
});

describe("the queue", () => {
  let synth: FakeSynth;
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = "#/forecast";
    synth = installFakeSpeech();
    resetSpeechForTests();
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
    removeFakeSpeech();
  });

  it("knows whether the device can speak", () => {
    expect(canSpeak()).toBe(true);
    removeFakeSpeech();
    expect(canSpeak()).toBe(false);
    speak("Nothing happens.");
    expect(getSpeechState().status).toBe("idle");
  });

  it("speaks one sentence at a time, queueing the next when the last one ends", () => {
    const seen: number[] = [];
    const off = subscribeSpeech(() => seen.push(getSpeechState().index));
    speak(["Good. 57 of 100.", "Rāhu Kāla, 3:00 pm to 4:30 pm."], { owner: "a" });
    expect(synth.said()).toEqual(["Good."]);
    expect(getSpeechState()).toMatchObject({ status: "speaking", index: 0, total: 3, owner: "a" });
    synth.finish();
    expect(synth.said()).toEqual(["Good.", "57 of 100."]);
    synth.finish();
    expect(synth.said()[2]).toBe("Rahu Kaal, 3 p.m. to 4:30 p.m.");
    expect(getSpeechState().index).toBe(2);
    synth.finish();
    expect(getSpeechState()).toMatchObject({ status: "idle", index: -1, total: 0, owner: null });
    expect(synth.spoken).toHaveLength(3);
    expect(seen).toEqual([0, 1, 2, -1]);
    off();
  });

  it("pauses, and says the sentence in hand again on resume", () => {
    speak("One. Two. Three.");
    synth.finish();
    pause();
    expect(synth.cancels).toBeGreaterThan(0);
    expect(getSpeechState()).toMatchObject({ status: "paused", index: 1 });
    // the engine reports the cancelled sentence late: it must not move the queue
    synth.spoken[1]?.onend?.({});
    synth.spoken[1]?.onerror?.({ error: "interrupted" });
    expect(synth.spoken).toHaveLength(2);
    resume();
    expect(synth.said()).toEqual(["One.", "Two.", "Two."]);
    expect(getSpeechState()).toMatchObject({ status: "speaking", index: 1 });
  });

  it("stops at once and forgets the rest", () => {
    speak("One. Two.");
    stop();
    expect(getSpeechState().status).toBe("idle");
    synth.spoken[0]?.onend?.({});
    expect(synth.spoken).toHaveLength(1);
  });

  it("gives up quietly when the voice fails", () => {
    speak("One. Two.");
    synth.spoken[0]?.onerror?.({ error: "synthesis-failed" });
    expect(getSpeechState().status).toBe("idle");
  });

  it("a new reading replaces the one being spoken, after the engine has had a moment", () => {
    vi.useFakeTimers();
    speak("One. Two.", { owner: "a" });
    speak("Other.", { owner: "b" });
    expect(synth.cancels).toBeGreaterThan(0);
    expect(synth.spoken).toHaveLength(1);
    vi.advanceTimersByTime(100);
    expect(synth.said()).toEqual(["One.", "Other."]);
    expect(getSpeechState()).toMatchObject({ owner: "b", index: 0, total: 1 });
  });

  it("moves on when an engine never reports the end of a sentence", () => {
    vi.useFakeTimers();
    speak("One. Two.");
    synth.speaking = false; // fell silent without an event
    vi.advanceTimersByTime(6000);
    expect(synth.said()).toEqual(["One.", "Two."]);
  });

  it("reads at the stored speed and keeps a new one", () => {
    localStorage.setItem(RATE_KEY, "slow");
    resetSpeechForTests();
    speak("One. Two.");
    expect(synth.spoken[0]?.rate).toBe(0.8);
    synth.speaking = false;
    setSpeechRate("fast");
    expect(localStorage.getItem(RATE_KEY)).toBe("fast");
    expect(getSpeechState().rate).toBe("fast");
    // the sentence in hand starts again at the new speed
    expect(synth.spoken[1]).toMatchObject({ text: "One.", rate: 1.2 });
  });

  it("chooses the voice for each sentence", () => {
    synth.voices = [voice("US", "en-US"), voice("India", "en-IN"), voice("Hindi", "hi-IN")];
    speak(["Hello.", { text: "नमस्ते।", lang: "hi" }, { text: "వందనం.", lang: "te" }]);
    expect(synth.spoken[0]?.voice?.name).toBe("India");
    synth.finish();
    expect(synth.spoken[1]?.voice?.name).toBe("Hindi");
    synth.finish();
    expect(synth.spoken[2]?.voice).toBeNull();
    expect(synth.spoken[2]?.lang).toBe("te-IN");
  });

  it("stops when the page is hidden", () => {
    speak("One. Two.");
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    expect(getSpeechState().status).toBe("idle");
  });

  it("stops on another screen, but not when only the query changes", () => {
    speak("One. Two. Three.");
    window.history.replaceState(null, "", "#/forecast?p=week");
    synth.finish();
    expect(getSpeechState()).toMatchObject({ status: "speaking", index: 1 });
    // a router push fires no event: the next sentence notices
    window.history.pushState(null, "", "#/today");
    synth.finish();
    expect(getSpeechState().status).toBe("idle");
    expect(synth.spoken).toHaveLength(2);

    window.location.hash = "#/forecast";
    speak("One. Two.");
    window.history.pushState(null, "", "#/milan");
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(getSpeechState().status).toBe("idle");
  });
});
