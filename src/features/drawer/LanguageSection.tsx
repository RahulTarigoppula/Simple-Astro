// Settings → Language: the four languages, each named in its own script, so a reader who has landed
// in a language they cannot read still finds their own. The choice is saved at once and every
// translated screen follows; the rest stay in English and say so.
import { Section } from "../../components/ui/Page";
import { chooseLanguage, LANG_NAME, LANGS, useT } from "../../i18n";
import { haptics } from "../../platform/haptics";
import { play } from "../../platform/sound";
import "./drawer.css";

export function LanguageSection() {
  const { lang, t } = useT();
  // Settings itself is still in English: this one block is in the reader's language, and says so to the browser.
  return (
    <div lang={lang} style={{ display: "contents" }}>
      <Section title={t("lang.title")} id="set-lang" />
      <ul className="v-list" aria-labelledby="set-lang">
        <li>
          <div className="set-row set-row--stack">
            <span className="set-row__body">
              <span className="set-row__t" aria-hidden="true">
                English · తెలుగు · हिन्दी · தமிழ்
              </span>
              <span className="set-row__s">{t("lang.help")}</span>
            </span>
            <span className="set-row__end">
              <span className="v-seg set-seg set-lang" role="radiogroup" aria-label={t("lang.row")}>
                {LANGS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    role="radio"
                    lang={l}
                    aria-checked={l === lang}
                    onClick={() => {
                      chooseLanguage(l);
                      play("tick");
                      haptics.selection();
                    }}
                  >
                    {LANG_NAME[l]}
                  </button>
                ))}
              </span>
            </span>
          </div>
        </li>
      </ul>
    </div>
  );
}

export default LanguageSection;
