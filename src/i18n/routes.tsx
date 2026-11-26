// Which screens are translated. Every other screen stays wholly in English, and when the app is in
// another language it says so in one small calm line under the top bar. Add a route here only when
// every string on that screen (and its empty, loading and error states) is in te.ts, hi.ts and ta.ts.
import { useLocation } from "react-router";
import { useT } from "./index";

export const TRANSLATED_ROUTES: readonly RegExp[] = [
  /^\/$/, // Today
  /^\/today(\/|$)/, // the almanac
  /^\/festivals(\/|$)/,
  /^\/tools(\/|$)/,
  /^\/leaf(\/|$)/, // add or edit a person
];

export const isTranslatedRoute = (pathname: string): boolean => TRANSLATED_ROUTES.some((r) => r.test(pathname));

/** The reader's language when this screen is still in English for them, else null. */
export function useEnglishOnly(): string | null {
  const { lang } = useT();
  const { pathname } = useLocation();
  return lang !== "en" && !isTranslatedRoute(pathname) ? lang : null;
}

/** "ఈ పేజీ ప్రస్తుతం ఇంగ్లీష్‌లో ఉంది": shown once, by Page, on a screen that is not translated yet. */
export function PageNote() {
  const { t } = useT();
  const lang = useEnglishOnly();
  if (!lang) return null;
  return (
    <p className="lang-note" lang={lang}>
      {t("c.inEnglish")}
    </p>
  );
}
