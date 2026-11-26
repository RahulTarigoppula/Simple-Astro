// The app in the family's language: English, తెలుగు, हिन्दी, தமிழ்.
//   const { t, lang } = useT();   t("home.goodFor"), t("nav.chart.name", { name })
//   translate(lang, key, vars)    the same for code outside React
//   rich(lang, key, { town: <strong>…</strong> })   a message with elements in its placeholders
// en.ts is the source of truth; see GLOSSARY.md for the terms. The screens that are translated are
// listed in routes.ts; every other screen stays wholly in English and says so in one line.
import { Fragment, type ReactNode, useEffect, useMemo, useSyncExternalStore } from "react";
import { useSettingsLoaded } from "../app/hooks";
import { saveSettings } from "../data/repo";
import type { SpeakItem } from "../platform/speech";
import {
  currentLang,
  ensureLang,
  isLang,
  type Key,
  LANG_NAME,
  LANGS,
  type Lang,
  rememberLang,
  tablesVersion,
  template,
  translate,
  type Vars,
  watchTables,
} from "./core";

export * from "./core";
export * from "./format";

/** The language in use: the saved setting once it has been read, the remembered one until then. */
export function useLang(): Lang {
  const settings = useSettingsLoaded();
  const lang = settings ? (isLang(settings.language) ? settings.language : "en") : currentLang();
  const loaded = settings !== undefined;
  // Re-render when this language's table arrives (it is fetched on first use).
  useSyncExternalStore(watchTables, tablesVersion, tablesVersion);
  useEffect(() => {
    void ensureLang(lang);
    if (loaded) rememberLang(lang);
  }, [loaded, lang]);
  return lang;
}

/** A message with elements in its placeholders: text and nodes in order. */
export function rich(lang: Lang, key: Key, vars: Record<string, ReactNode>): ReactNode[] {
  const n = vars.n;
  return template(lang, key, typeof n === "number" ? n : undefined)
    .split(/(\{\w+\})/)
    .filter((part) => part !== "")
    .map((part, i) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1];
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one message never reorder
      return name !== undefined && name in vars ? <Fragment key={i}>{vars[name]}</Fragment> : part;
    });
}

export interface T {
  lang: Lang;
  t: (key: Key, vars?: Vars) => string;
  rich: (key: Key, vars: Record<string, ReactNode>) => ReactNode[];
}

export function useT(): T {
  const lang = useLang();
  const ver = useSyncExternalStore(watchTables, tablesVersion, tablesVersion);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a table arriving changes what `translate` answers
  return useMemo(
    () => ({
      lang,
      t: (key: Key, vars?: Vars) => translate(lang, key, vars),
      rich: (key: Key, vars: Record<string, ReactNode>) => rich(lang, key, vars),
    }),
    [lang, ver],
  );
}

/**
 * Sentences for the read-aloud button, marked with the language they are written in so the phone
 * picks a Telugu, Hindi or Tamil voice for them. English sentences are passed through untouched.
 */
export function speakable(lang: Lang, strings: ReadonlyArray<string | false | null | undefined>): Array<string | SpeakItem> {
  const kept = strings.filter((s): s is string => typeof s === "string" && s !== "");
  return lang === "en" ? kept : kept.map((text) => ({ text, lang }));
}

/** Save the language; the screens follow at once. */
export function chooseLanguage(lang: Lang): void {
  rememberLang(lang);
  void saveSettings({ language: lang });
}

/**
 * "English · తెలుగు · हिन्दी · தமிழ்": a small row for the welcome screen, each language in its own
 * script. It sits on a picture band or on the page (the colours follow the text around it).
 */
export function LanguageRow({ className }: { className?: string }) {
  const { lang, t } = useT();
  return (
    <div className={`lang-row${className ? ` ${className}` : ""}`} role="group" aria-label={t("lang.row")}>
      {LANGS.map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={l === lang} onClick={() => chooseLanguage(l)}>
          {LANG_NAME[l]}
        </button>
      ))}
    </div>
  );
}
