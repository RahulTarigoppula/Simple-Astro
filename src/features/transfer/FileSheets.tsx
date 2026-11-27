// Everything by file: the two forms of the existing encrypted backup (Settings → Backup), offered
// here as the way to move a whole phone. The file format and the encryption are untouched: this is
// only a second door to exportEnvelope / importEnvelope.
import { useState } from "react";
import { useNavigate } from "react-router";
import { Sheet } from "../../components/ui/Sheet";
import { envelopeFileName, exportEnvelope, ImportError, type ImportErrorCode, importEnvelope } from "../../data/crypto";
import { clearPatriCache, setMeta } from "../../data/repo";
import { saveFile } from "../../platform/files";
import { isNative } from "../../platform/native";
import { play } from "../../platform/sound";
import { toast } from "../../state/ui";

export type FileMode = "none" | "make" | "restore";

const UNCHANGED = "Nothing on this phone was changed.";
/** What to say when a file cannot be restored. Every failure happens before anything is replaced. */
export const RESTORE_ERROR: Record<ImportErrorCode | "OTHER", string> = {
  // a wrong passphrase and a file damaged on the way cannot be told apart: both fail the same check
  BAD_PASSPHRASE: `That passphrase does not open this file. ${UNCHANGED} Check capital letters and spaces and try again. If you are sure of it, the file may have been damaged on the way: ask for it to be sent again.`,
  EMPTY_PASSPHRASE: "Type the passphrase that was chosen on the other phone.",
  NEWER_FORMAT: `This file was made by a newer Vyomaphala than the one on this phone. ${UNCHANGED} Update the app here, then restore again.`,
  NOT_AN_ENVELOPE: `This is not a Vyomaphala backup file. ${UNCHANGED} Look for the file whose name ends in .chowki.`,
  CORRUPT: `This backup file is damaged or incomplete. ${UNCHANGED} Ask for the file to be sent again, as a file and not as a picture or text.`,
  OTHER: `The file could not be restored. ${UNCHANGED} Try once more; if it fails again, close the app, open it and restore again.`,
};

export function FileSheets({ mode, onClose }: { mode: FileMode; onClose: () => void }) {
  const navigate = useNavigate();
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  // what went wrong stays in the sheet, beside the fields, until the person changes something
  const [error, setError] = useState("");

  const close = () => {
    setPass("");
    setPass2("");
    setFile(null);
    setError("");
    onClose();
  };

  const edit = <T,>(set: (v: T) => void, v: T) => {
    set(v);
    setError("");
  };

  const make = async () => {
    if (pass.length < 6 || pass !== pass2) return;
    setBusy(true);
    setError("");
    try {
      const blob = await exportEnvelope(pass);
      await saveFile(blob, envelopeFileName(), "Vyomaphala encrypted backup");
      await setMeta("lastExportAt", Date.now());
      play("thunk");
      toast(
        isNative()
          ? "The encrypted file is ready. Keep the passphrase: the other phone will ask for it."
          : "The encrypted file is saved to your downloads. Send it to the other phone, and keep the passphrase.",
      );
      close();
    } catch {
      setError("The file could not be made or saved. Nothing on this phone was changed. Check that there is free space, then try again.");
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!file || !pass) return;
    setBusy(true);
    setError("");
    try {
      const r = await importEnvelope(file, pass);
      clearPatriCache();
      play("snap");
      toast(`Backup restored: ${r.counts.profiles} ${r.counts.profiles === 1 ? "person" : "people"} restored.`);
      close();
      navigate("/circle");
    } catch (e) {
      setError(RESTORE_ERROR[e instanceof ImportError ? e.code : "OTHER"]);
    } finally {
      setBusy(false);
      setPass("");
    }
  };

  return (
    <Sheet open={mode !== "none"} onClose={close} label={mode === "make" ? "Make the encrypted file" : "Restore from a file"}>
      {mode === "make" ? (
        <form
          className="tr-sheet"
          onSubmit={(e) => {
            e.preventDefault();
            void make();
          }}
        >
          <h2>Make the encrypted file</h2>
          <p className="v-muted">
            Choose a passphrase. The other phone will ask for it. Without it the file cannot be opened, and it cannot be recovered.
          </p>
          <label className="v-field">
            <span className="v-label">Passphrase (6+ characters)</span>
            <input
              className="v-input"
              type="password"
              autoComplete="new-password"
              value={pass}
              onChange={(e) => edit(setPass, e.target.value)}
            />
          </label>
          <label className="v-field">
            <span className="v-label">Once more</span>
            <input
              className="v-input"
              type="password"
              autoComplete="new-password"
              value={pass2}
              onChange={(e) => edit(setPass2, e.target.value)}
            />
          </label>
          {pass2 && pass !== pass2 ? (
            <p className="v-error" role="alert">
              The two passphrases differ.
            </p>
          ) : null}
          {error ? (
            <p className="v-error tr-sheet__err" role="alert">
              {error}
            </p>
          ) : null}
          <div className="v-actions">
            <button type="submit" className="v-btn" disabled={busy || pass.length < 6 || pass !== pass2}>
              {busy ? "encrypting…" : isNative() ? "Encrypt and send" : "Encrypt and save"}
            </button>
            <button type="button" className="v-btn v-btn--quiet" onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      ) : mode === "restore" ? (
        <form
          className="tr-sheet"
          onSubmit={(e) => {
            e.preventDefault();
            void restore();
          }}
        >
          <h2>Restore from a file</h2>
          <p className="v-note v-note--care">Restoring replaces everything in Vyomaphala on this phone with what is in the file.</p>
          <label className="v-field">
            <span className="v-label">Backup file</span>
            <input
              className="tr-file"
              type="file"
              accept=".chowki,application/octet-stream"
              onChange={(e) => edit(setFile, e.target.files?.[0] ?? null)}
            />
          </label>
          <label className="v-field">
            <span className="v-label">Passphrase</span>
            <input
              className="v-input"
              type="password"
              autoComplete="current-password"
              value={pass}
              onChange={(e) => edit(setPass, e.target.value)}
            />
          </label>
          {error ? (
            <p className="v-error tr-sheet__err" role="alert">
              {error}
            </p>
          ) : null}
          <div className="v-actions">
            <button type="submit" className="v-btn" disabled={busy || !file || !pass}>
              {busy ? "restoring…" : "Restore"}
            </button>
            <button type="button" className="v-btn v-btn--quiet" onClick={close}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </Sheet>
  );
}
