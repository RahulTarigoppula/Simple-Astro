// The camera, looking for a Vyomaphala code. The device's own BarcodeDetector reads the frames;
// no picture is kept and nothing leaves the phone. The camera is released as soon as a code is read
// or this pane closes.
import { useEffect, useRef, useState } from "react";
import { type CameraFailure, closeCamera, makeQrReader, openCamera } from "../../platform/qr/scan";
import { looksLikeCode } from "./payload";

interface Props {
  /** A Vyomaphala code was seen (its text). The parent closes the scanner. */
  onCode: (text: string) => void;
  onClose: () => void;
}

export function Scanner({ onCode, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "live" | CameraFailure>("starting");
  const [other, setOther] = useState(false);
  const report = useRef(onCode);
  report.current = onCode;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let over = false;
    void (async () => {
      const read = await makeQrReader();
      if (over) return;
      if (!read) {
        setState("none");
        return;
      }
      try {
        stream = await openCamera();
      } catch (e) {
        if (!over) setState(e === "denied" ? "denied" : "none");
        return;
      }
      if (over) {
        closeCamera(stream);
        return;
      }
      const el = video.current;
      if (el) {
        el.srcObject = stream;
        void el.play().catch(() => undefined);
      }
      setState("live");
      const look = async () => {
        if (over) return;
        const v = video.current;
        if (v && v.readyState >= 2) {
          try {
            const texts = await read(v);
            if (over) return;
            const mine = texts.find(looksLikeCode);
            if (mine) {
              over = true;
              closeCamera(stream);
              report.current(mine);
              return;
            }
            if (texts.length) setOther(true);
          } catch {
            // a frame that could not be read: look at the next one
          }
        }
        timer = window.setTimeout(look, 180);
      };
      timer = window.setTimeout(look, 180);
    })();
    return () => {
      over = true;
      window.clearTimeout(timer);
      closeCamera(stream);
    };
  }, []);

  return (
    <div className="tr-cam v-night">
      <video ref={video} playsInline muted aria-label="Camera preview" hidden={state !== "live"} />
      {state === "live" ? (
        <>
          <span className="tr-cam__frame" aria-hidden="true" />
          <p className="tr-cam__hint" role="status">
            {other ? "That is a different kind of code. Point at the Vyomaphala code." : "Point at the code on the other phone."}
          </p>
        </>
      ) : state === "starting" ? (
        <div className="tr-cam__msg" role="status">
          <h3>Opening the camera…</h3>
          <p>If the browser asks, allow the camera. The picture never leaves this device.</p>
        </div>
      ) : (
        <div className="tr-cam__msg" role="alert">
          <h3>{state === "denied" ? "The camera is switched off for this app" : "No camera was found"}</h3>
          <p>
            {state === "denied"
              ? "You can allow the camera in the browser or phone settings and come back. Until then, close this and choose a photo of the code, or paste the code as text."
              : "Close this and choose a photo of the code, or paste the code as text."}
          </p>
        </div>
      )}
      <button type="button" className="v-btn v-btn--ghost v-btn--sm tr-cam__close" onClick={onClose}>
        {state === "live" || state === "starting" ? "Stop the camera" : "Close"}
      </button>
    </div>
  );
}
