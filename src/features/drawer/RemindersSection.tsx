// Settings → Reminders: three switches and a time. The phone itself raises each reminder; nothing is
// sent anywhere. In a browser the section explains that reminders belong to the Android app.
import { useEffect, useState } from "react";
import { useSettings } from "../../app/hooks";
import { Section } from "../../components/ui/Page";
import { saveSettings } from "../../data/repo";
import { DEFAULT_SETTINGS, type NotifySettings } from "../../engine/types";
import { haptics } from "../../platform/haptics";
import { isNative } from "../../platform/native";
import { askForReminders, sendTestReminder, syncReminders } from "../../platform/notify";
import { play } from "../../platform/sound";
import "./drawer.css";
import "./reminders.css";

const DENIED = "Notifications are switched off for Vyomaphala. Allow them in the phone's settings, under Apps, then try again.";

type Switch = "morning" | "festivals" | "planets";
const SWITCHES: ReadonlyArray<{ key: Switch; label: string; help: string }> = [
  { key: "morning", label: "Morning reminder", help: "The day's word, the good hours and when to pause new starts." },
  { key: "festivals", label: "Festivals and fasts", help: "At 6 in the evening, the day before." },
  { key: "planets", label: "Slow planets", help: "The morning Jupiter, Saturn or the nodes change sign or turn." },
];

export function RemindersSection() {
  const settings = useSettings();
  const native = isNative();
  const notify: NotifySettings = { ...DEFAULT_SETTINGS.notify, ...settings.notify };
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  // What is set on the phone right now, said once when the screen opens.
  useEffect(() => {
    if (!native) return;
    let live = true;
    void syncReminders().then((r) => {
      if (live && r.state !== "off") setStatus(r.message);
    });
    return () => {
      live = false;
    };
  }, [native]);

  const save = async (next: NotifySettings) => {
    try {
      await saveSettings({ notify: next });
      setStatus((await syncReminders()).message);
    } catch {
      setStatus("The setting could not be saved.");
    }
  };

  const flip = async (key: Switch) => {
    if (busy) return;
    const on = !notify[key];
    play("tick");
    haptics.selection();
    setBusy(true);
    try {
      // The phone asks for leave only here: when a person turns a reminder on.
      if (on && !(await askForReminders())) {
        setStatus(DENIED);
        return;
      }
      await save({ ...notify, [key]: on });
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      const r = await sendTestReminder();
      setStatus(r.state === "denied" ? DENIED : r.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Section title="Reminders" id="set-remind" />
      {native ? null : (
        <p className="v-note" data-testid="remind-web">
          Reminders work in the Android app. This browser cannot raise them.
        </p>
      )}
      <ul className="v-list" aria-labelledby="set-remind">
        {SWITCHES.map((s) => (
          <li key={s.key}>
            <div className="set-row">
              <span className="set-row__body">
                <span className="set-row__t">{s.label}</span>
                <span className="set-row__s">{s.help}</span>
              </span>
              <span className="set-row__end">
                <button
                  type="button"
                  role="switch"
                  className="set-switch"
                  aria-checked={native && notify[s.key]}
                  aria-label={s.label}
                  disabled={!native || busy}
                  onClick={() => void flip(s.key)}
                >
                  <span className="set-switch__track" aria-hidden="true" />
                  <span className="set-switch__word" aria-hidden="true">
                    {native && notify[s.key] ? "On" : "Off"}
                  </span>
                </button>
              </span>
            </div>
          </li>
        ))}
        <li>
          <label className="set-row">
            <span className="set-row__body">
              <span className="set-row__t">Morning time</span>
              <span className="set-row__s">Give or take a few minutes.</span>
            </span>
            <span className="set-row__end">
              <input
                className="v-input set-time"
                type="time"
                value={notify.time}
                disabled={!native || busy}
                onChange={(e) => {
                  const time = e.target.value;
                  if (/^\d{2}:\d{2}$/.test(time)) void save({ ...notify, time });
                }}
              />
            </span>
          </label>
        </li>
        {native ? (
          <li>
            <div className="set-row">
              <span className="set-row__body">
                <span className="set-row__t">See what one looks like</span>
                <span className="set-row__s">Arrives in a few seconds.</span>
              </span>
              <span className="set-row__end">
                <button type="button" className="v-btn v-btn--ghost v-btn--sm" disabled={busy} onClick={() => void test()}>
                  Send a test reminder
                </button>
              </span>
            </div>
          </li>
        ) : null}
      </ul>
      <p className="v-small v-muted set-remind__note">
        Reminders are made on this phone, from the chart it already holds. Nothing is sent anywhere, and no reminder names a person or a
        birth detail.
        {native ? " There is a home-screen widget too: press and hold the home screen, choose Widgets, then Vyomaphala." : ""}
      </p>
      <p className="v-small set-remind__status" role="status" aria-live="polite">
        {status}
      </p>
    </>
  );
}
