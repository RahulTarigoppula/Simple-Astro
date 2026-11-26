package com.rahul.jyoti.speech;

import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Read aloud inside the app: the WebView has no speechSynthesis, so the web layer speaks through
 * the phone's own text-to-speech engine. Only a voice that lives on the phone is ever chosen (one
 * that needs the network would send the words away); with no such English voice the plugin says it
 * is not available and the button is not shown. Nothing is spoken unless the web layer asks.
 */
@CapacitorPlugin(name = "VyomSpeech")
public class SpeechPlugin extends Plugin {

    private static final int NONE = 0;
    private static final int STARTING = 1;
    private static final int READY = 2;
    private static final int FAILED = 3;

    private final Object lock = new Object();
    private final List<PluginCall> waiting = new ArrayList<>();
    /** Language code ("en", "hi", …) to its on-device voice; a null value means "looked, none". */
    private final Map<String, Voice> chosen = new HashMap<>();
    private TextToSpeech tts;
    private int state = NONE;

    @PluginMethod
    public void available(PluginCall call) {
        synchronized (lock) {
            if (state == READY || state == FAILED) {
                answer(call, state == READY);
                return;
            }
            waiting.add(call);
            if (state == STARTING) return;
            state = STARTING;
        }
        try {
            final TextToSpeech engine = new TextToSpeech(getContext().getApplicationContext(), status -> onEngine(status));
            synchronized (lock) {
                // released while it was starting: let this one go
                if (state == NONE) {
                    engine.shutdown();
                } else {
                    tts = engine;
                }
            }
        } catch (RuntimeException e) {
            finish(false);
        }
    }

    /** The engine's answer. It may arrive before the constructor has returned, so wait for the field. */
    private void onEngine(final int status) {
        getBridge()
            .execute(() -> {
                TextToSpeech engine;
                synchronized (lock) {
                    engine = tts;
                }
                boolean ok = false;
                if (status == TextToSpeech.SUCCESS && engine != null) {
                    try {
                        engine.setOnUtteranceProgressListener(new Progress());
                        ok = voiceFor(engine, "en") != null;
                    } catch (RuntimeException e) {
                        ok = false;
                    }
                }
                finish(ok);
            });
    }

    private void finish(boolean ok) {
        List<PluginCall> calls;
        synchronized (lock) {
            if (state != STARTING) return;
            state = ok ? READY : FAILED;
            calls = new ArrayList<>(waiting);
            waiting.clear();
        }
        for (PluginCall c : calls) answer(c, ok);
    }

    private static void answer(PluginCall call, boolean ok) {
        JSObject out = new JSObject();
        out.put("available", ok);
        call.resolve(out);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        String id = call.getString("id", "");
        String lang = base(call.getString("lang", "en"));
        Double rate = call.getDouble("rate", 1.0);
        TextToSpeech engine = ready();
        if (engine == null) {
            call.reject("The voice is not ready", "not-ready");
            return;
        }
        if (text == null || text.trim().isEmpty() || id == null || id.isEmpty()) {
            call.reject("Nothing to say", "empty");
            return;
        }
        try {
            Voice voice = voiceFor(engine, lang);
            if (voice == null) {
                // no voice on the phone for this language: the web layer goes on to the next sentence
                event("error", id, "lang-unavailable");
                call.resolve();
                return;
            }
            engine.setVoice(voice);
            float r = rate == null ? 1f : rate.floatValue();
            engine.setSpeechRate(Math.max(0.5f, Math.min(2f, r)));
            int queued = engine.speak(text, TextToSpeech.QUEUE_ADD, null, id);
            if (queued != TextToSpeech.SUCCESS) event("error", id, "speak-failed");
            call.resolve();
        } catch (RuntimeException e) {
            event("error", id, "speak-failed");
            call.resolve();
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        quiet();
        call.resolve();
    }

    @PluginMethod
    public void speaking(PluginCall call) {
        TextToSpeech engine = ready();
        boolean busy = false;
        try {
            busy = engine != null && engine.isSpeaking();
        } catch (RuntimeException e) {
            busy = false;
        }
        JSObject out = new JSObject();
        out.put("speaking", busy);
        call.resolve(out);
    }

    /** For checking a phone: every voice the engine has, and whether it lives on the device. */
    @PluginMethod
    public void voices(PluginCall call) {
        JSArray list = new JSArray();
        TextToSpeech engine = ready();
        if (engine != null) {
            for (Voice v : all(engine)) {
                JSObject o = new JSObject();
                o.put("name", v.getName());
                o.put("lang", v.getLocale() == null ? "" : v.getLocale().toLanguageTag());
                o.put("local", isLocal(v));
                list.put(o);
            }
        }
        JSObject out = new JSObject();
        out.put("voices", list);
        call.resolve(out);
    }

    @Override
    protected void handleOnPause() {
        quiet();
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        TextToSpeech engine;
        List<PluginCall> calls;
        synchronized (lock) {
            engine = tts;
            tts = null;
            state = NONE;
            chosen.clear();
            calls = new ArrayList<>(waiting);
            waiting.clear();
        }
        for (PluginCall c : calls) answer(c, false);
        if (engine != null) {
            try {
                engine.stop();
                engine.shutdown();
            } catch (RuntimeException e) {
                // already gone
            }
        }
        super.handleOnDestroy();
    }

    private TextToSpeech ready() {
        synchronized (lock) {
            return state == READY ? tts : null;
        }
    }

    private void quiet() {
        TextToSpeech engine;
        synchronized (lock) {
            engine = tts;
        }
        if (engine == null) return;
        try {
            engine.stop();
        } catch (RuntimeException e) {
            // nothing was being said
        }
    }

    private void event(String name, String id, String code) {
        JSObject data = new JSObject();
        data.put("id", id);
        if (code != null) data.put("code", code);
        notifyListeners(name, data);
    }

    // ── Choosing a voice ────────────────────────────────────────────────────

    /** "en-IN", "hi_IN", "HI" → "en", "hi", "hi". */
    private static String base(String lang) {
        if (lang == null || lang.isEmpty()) return "en";
        String l = lang.toLowerCase(Locale.ROOT).replace('_', '-');
        int cut = l.indexOf('-');
        return cut > 0 ? l.substring(0, cut) : l;
    }

    private Voice voiceFor(TextToSpeech engine, String lang) {
        synchronized (lock) {
            if (chosen.containsKey(lang)) return chosen.get(lang);
        }
        Voice v = "en".equals(lang) ? english(engine) : marked(engine, lang);
        synchronized (lock) {
            chosen.put(lang, v);
        }
        return v;
    }

    /** Indian English, then British, then American, then the engine's own English voice, then any. */
    private Voice english(TextToSpeech engine) {
        List<Voice> voices = all(engine);
        for (String country : new String[] { "IN", "GB", "US" }) {
            if (engine.isLanguageAvailable(new Locale("en", country)) < TextToSpeech.LANG_COUNTRY_AVAILABLE) continue;
            Voice v = best(voices, "en", country);
            if (v != null) return v;
        }
        try {
            Voice own = engine.getDefaultVoice();
            if (own != null && isLocal(own) && speaks(own, "en", null)) return own;
        } catch (RuntimeException e) {
            // an engine without a default voice
        }
        return best(voices, "en", null);
    }

    /** Hindi, Tamil or Telugu: only when the engine says it has the language, and has it on the phone. */
    private Voice marked(TextToSpeech engine, String lang) {
        if (!"hi".equals(lang) && !"ta".equals(lang) && !"te".equals(lang)) return null;
        if (engine.isLanguageAvailable(new Locale(lang, "IN")) < TextToSpeech.LANG_AVAILABLE) return null;
        List<Voice> voices = all(engine);
        Voice v = best(voices, lang, "IN");
        return v != null ? v : best(voices, lang, null);
    }

    private static List<Voice> all(TextToSpeech engine) {
        List<Voice> out = new ArrayList<>();
        try {
            Set<Voice> set = engine.getVoices();
            if (set != null) for (Voice v : set) if (v != null) out.add(v);
        } catch (RuntimeException e) {
            // an engine that cannot list its voices has none we can vouch for
        }
        return out;
    }

    /** On the phone, and installed: never a voice that needs the network. */
    private static boolean isLocal(Voice v) {
        if (v.isNetworkConnectionRequired()) return false;
        Set<String> features = v.getFeatures();
        return features == null || !features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED);
    }

    private static boolean speaks(Voice v, String lang, String country) {
        Locale l = v.getLocale();
        if (l == null) return false;
        String tag = l.toLanguageTag().toLowerCase(Locale.ROOT);
        boolean sameLang = tag.equals(lang) || tag.startsWith(lang + "-") || iso3(new Locale(lang)).equalsIgnoreCase(l.getLanguage());
        if (!sameLang) return false;
        if (country == null) return true;
        String c = l.getCountry();
        return country.equalsIgnoreCase(c) || iso3Country(new Locale(lang, country)).equalsIgnoreCase(c);
    }

    private static String iso3(Locale l) {
        try {
            return l.getISO3Language();
        } catch (RuntimeException e) {
            return "";
        }
    }

    private static String iso3Country(Locale l) {
        try {
            return l.getISO3Country();
        } catch (RuntimeException e) {
            return "";
        }
    }

    /** The best on-device voice for a language (and country): highest quality, then by name so it is steady. */
    private static Voice best(List<Voice> voices, String lang, String country) {
        Voice pick = null;
        for (Voice v : voices) {
            if (!isLocal(v) || !speaks(v, lang, country)) continue;
            if (
                pick == null ||
                v.getQuality() > pick.getQuality() ||
                (v.getQuality() == pick.getQuality() && v.getName().compareTo(pick.getName()) < 0)
            ) pick = v;
        }
        return pick;
    }

    private final class Progress extends UtteranceProgressListener {

        @Override
        public void onStart(String id) {
            event("start", id, null);
        }

        @Override
        public void onDone(String id) {
            event("end", id, null);
        }

        @Override
        @SuppressWarnings("deprecation")
        public void onError(String id) {
            event("error", id, "engine");
        }

        @Override
        public void onError(String id, int code) {
            event("error", id, String.valueOf(code));
        }

        @Override
        public void onStop(String id, boolean interrupted) {
            // our own stop(): the web layer already knows
        }
    }
}
