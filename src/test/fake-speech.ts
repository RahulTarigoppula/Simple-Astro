// A stand-in for the Web Speech API in DOM tests: it records what it was asked to say and lets the
// test end a sentence by hand.
export class FakeUtterance {
  text: string;
  lang = "";
  voice: SpeechSynthesisVoice | null = null;
  rate = 1;
  onend: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

export interface FakeSynth {
  spoken: FakeUtterance[];
  cancels: number;
  speaking: boolean;
  pending: boolean;
  paused: boolean;
  voices: SpeechSynthesisVoice[];
  speak(u: FakeUtterance): void;
  cancel(): void;
  pause(): void;
  resume(): void;
  getVoices(): SpeechSynthesisVoice[];
  /** The sentence in hand ends, as the engine would report it. */
  finish(): void;
  /** Everything said so far, as plain text. */
  said(): string[];
}

export const voice = (name: string, lang: string, localService = true, isDefault = false): SpeechSynthesisVoice =>
  ({ name, lang, localService, default: isDefault, voiceURI: name }) as SpeechSynthesisVoice;

export function installFakeSpeech(): FakeSynth {
  const synth: FakeSynth = {
    spoken: [],
    cancels: 0,
    speaking: false,
    pending: false,
    paused: false,
    voices: [],
    speak(u) {
      this.spoken.push(u);
      this.speaking = true;
    },
    cancel() {
      this.cancels++;
      this.speaking = false;
    },
    pause() {},
    resume() {},
    getVoices() {
      return this.voices;
    },
    finish() {
      const u = this.spoken[this.spoken.length - 1];
      this.speaking = false;
      u?.onend?.({});
    },
    said() {
      return this.spoken.map((u) => u.text);
    },
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true, writable: true });
  (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = FakeUtterance;
  return synth;
}

export function removeFakeSpeech(): void {
  delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
  delete (globalThis as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
}
