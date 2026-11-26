// Everything by file: the two forms of the existing encrypted backup (Settings → Backup), offered
// here as the way to move a whole phone. The file format and the encryption are untouched: this is
// only a second door to exportEnvelope / importEnvelope.
import { useState } from "react";
import { useNavigate } from "react-router";
import { Sheet } from "../../components/ui/Sheet";
import { envelopeFileName, exportEnvelope, ImportError, importEnvelope } from "../../data/crypto";
import { clearPatriCache, setMeta } from "../../data/repo";
import { saveFile } from "../../platform/files";
import { isNative } from "../../platform/native";
import { play } from "../../platform/sound";
import { toast } from "../../state/ui";

export type FileMode = "none" | "make" | "restore";

export function FileSheets({ mode, onClose }: { mode: FileMode; onClose: () => void }) {
  const navigate = useNavigate();
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    setPass("");
    setPass2("");
    setFile(null);
    onClose();
  };

  const make = async () => {
    if (pass.length < 6 || pass !== pass2) return;
    setBusy(true);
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
    } catch (e) {
      toast(`Could not create the backup: ${e instanceof Error ? e.message : String(e)}`, "danger");
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!file || !pass) return;
    setBusy(true);
    try {
      const r = await importEnvelope(file, pass);
      clearPatriCache();
      play("snap");
      toast(`Backup restored: ${r.counts.profiles} ${r.counts.profiles === 1 ? "person" : "people"} restored.`);
      close();
      navigate("/circle");
    } catch (e) {
      const code = e instanceof ImportError ? e.code : "";
      toast(
        code === "BAD_PASSPHRASE"
          ? "That passphrase does not match this backup."
          : code === "NEWER_FORMAT"
            ? "This backup was made by a newer Vyomaphala. Update the app first."
            : "This file is not a Vyomaphala backup.",
        "danger",
      );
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
            <input className="v-input" type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
          </label>
          <label className="v-field">
            <span className="v-label">Once more</span>
            <input
              className="v-input"
              type="password"
              autoComplete="new-password"
              value={pass2}
              onChange={(e) => setPass2(e.target.value)}
            />
          </label>
          {pass2 && pass !== pass2 ? (
            <p className="v-error" role="alert">
              The two passphrases differ.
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
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label className="v-field">
            <span className="v-label">Passphrase</span>
            <input
              className="v-input"
              type="password"
              autoComplete="current-password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
            />
          </label>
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
