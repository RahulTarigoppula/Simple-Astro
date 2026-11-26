// The bridge to the phone's own voice inside the Android app, where the WebView has no
// `speechSynthesis`. The native side is `SpeechPlugin.java` (android.speech.tts.TextToSpeech):
// it only ever uses a voice that lives on the phone, so the words never leave it.
import { type PluginListenerHandle, registerPlugin } from "@capacitor/core";

export interface NativeSpeechEvent {
  /** The `id` given to `speak()`. */
  id: string;
  /** On `error`: "lang-unavailable", "speak-failed" or the engine's own number. */
  code?: string;
}

export interface NativeVoice {
  name: string;
  lang: string;
  /** False for a voice that needs the network: such a voice is never used. */
  local: boolean;
}

export interface VyomSpeechPlugin {
  /** Starts the engine on the first call and answers once it is ready (or has failed). */
  available(): Promise<{ available: boolean }>;
  /** Queues one sentence. `lang` is "en", "hi", "ta" or "te"; `rate` is 1 for the normal speed. */
  speak(options: { text: string; lang: string; rate: number; id: string }): Promise<void>;
  stop(): Promise<void>;
  /** Whether the engine is saying (or about to say) something: the watchdog asks this. */
  speaking(): Promise<{ speaking: boolean }>;
  voices(): Promise<{ voices: NativeVoice[] }>;
  addListener(event: "start" | "end" | "error", listener: (e: NativeSpeechEvent) => void): Promise<PluginListenerHandle>;
}

export const VyomSpeech = registerPlugin<VyomSpeechPlugin>("VyomSpeech");
