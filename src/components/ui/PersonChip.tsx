// Whose chart is this? One chip on every screen names the person; tapping it switches person,
// adds one, or opens People and Settings. Replaces the old People tab and the Settings gear.
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useActiveProfile, useProfiles } from "../../app/hooks";
import { saveSettings } from "../../data/repo";
import { formatClock12 } from "../../engine/time";
import type { Profile } from "../../engine/types";
import { civilDate, type Lang, timeWords, translate, useT } from "../../i18n";
import { Sheet } from "./Sheet";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "14 Mar 1994 · 7:25 am · Bengaluru" */
export function birthLine(p: Profile, lang: Lang = "en"): string {
  const b = p.birth;
  if (lang !== "en") {
    const day = civilDate(lang, b.localY, b.localMo, b.localD, { day: "numeric", month: "short", year: "numeric" });
    const at = p.timeUnknown ? translate(lang, "chip.timeUnknown") : timeWords(lang, b.localH, b.localMi);
    return `${day} · ${at} · ${b.place.name.split(",")[0]}`;
  }
  const date = `${b.localD} ${MONTHS[b.localMo - 1] ?? ""} ${b.localY}`;
  const time = p.timeUnknown ? "time not known" : formatClock12(b.localH, b.localMi);
  return `${date} · ${time} · ${b.place.name.split(",")[0]}`;
}

export function Avatar({ name, size = 30 }: { name: string; size?: number }) {
  return (
    <span className="v-avatar" style={{ "--av": `${size}px` } as React.CSSProperties} aria-hidden="true">
      {name.trim()[0] ?? "?"}
    </span>
  );
}

export function PersonChip() {
  const profiles = useProfiles();
  const active = useActiveProfile();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const loc = useLocation();
  const { t, lang } = useT();

  if (profiles === undefined) return null;

  // A screen that is about one person (its id is in the address) names that person, and follows a switch.
  const m = /^\/(patri|forecast|hast|journal|pick|ask|timeline|dosha|names|shortlist|varsha|rectify|year|report)\/([^/]+)(\/.*)?$/.exec(
    loc.pathname,
  );
  const shown = (m ? profiles.find((p) => p.id === m[2]) : undefined) ?? active;

  const choose = (p: Profile) => {
    setOpen(false);
    if (p.id !== active?.id) void saveSettings({ activeProfileId: p.id });
    if (m && p.id !== m[2]) navigate(`/${m[1]}/${p.id}${m[1] === "hast" ? "" : (m[3] ?? "") + loc.search}`, { replace: true });
  };
  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  return (
    <>
      <button
        type="button"
        className="v-person"
        aria-haspopup="dialog"
        aria-label={shown ? t("chip.aria", { name: shown.name }) : t("chip.sheet")}
        onClick={() => setOpen(true)}
      >
        {shown ? <Avatar name={shown.name} /> : null}
        <span className="v-person__name">{shown ? shown.name : t("chip.menu")}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={t("chip.sheet")}>
        <div className="v-people">
          <h2>{profiles.length ? t("chip.whose") : t("chip.none")}</h2>
          {profiles.length ? (
            <div className="v-people__list" role="radiogroup" aria-label={t("chip.choose")}>
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={p.id === shown?.id}
                  className="v-people__one"
                  onClick={() => choose(p)}
                >
                  <Avatar name={p.name} size={40} />
                  <span>
                    <span className="t">{p.name}</span>
                    <span className="s">{birthLine(p, lang)}</span>
                  </span>
                  {p.id === shown?.id ? (
                    <svg
                      className="tick"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  ) : null}
                </button>
              ))}
            </div>
          ) : (
            <p className="v-muted">{t("chip.addHint")}</p>
          )}
          <button type="button" className="v-btn v-btn--block" onClick={() => go("/leaf/new")}>
            {t("chip.add")}
          </button>
          <p className="v-people__more">{t("chip.more")}</p>
          <div className="v-people__links">
            <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={() => go("/circle")}>
              {t("nav.people")}
            </button>
            <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={() => go("/drawer")}>
              {t("nav.settings")}
            </button>
            <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={() => go("/guide")}>
              {t("nav.guide")}
            </button>
            <button type="button" className="v-btn v-btn--ghost v-btn--sm" onClick={() => go("/about")}>
              {t("chip.about")}
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

/** A plain link to People for places that only need the door. */
export function PeopleLink() {
  const { t } = useT();
  return (
    <Link to="/circle" className="v-link">
      {t("nav.people")}
    </Link>
  );
}
