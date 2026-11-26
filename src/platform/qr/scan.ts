// Reading a QR code with the device's own BarcodeDetector (Android Chrome and the Android WebView
// have it; desktop Firefox and Safari do not). Nothing here decodes pixels itself, and nothing
// leaves the device: the detector is part of the browser.

interface DetectedCode {
  rawValue: string;
}
interface Detector {
  detect(source: CanvasImageSource | Blob | ImageData): Promise<DetectedCode[]>;
}
interface DetectorClass {
  new (options?: { formats?: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
}

const detectorClass = (): DetectorClass | null => {
  const g = globalThis as unknown as { BarcodeDetector?: DetectorClass };
  return typeof g.BarcodeDetector === "function" ? g.BarcodeDetector : null;
};

/** True when this browser can read codes at all (a quick, synchronous check for what to offer). */
export const canScan = (): boolean => detectorClass() !== null;

/** True when this browser can open a camera from a page. */
export const hasCamera = (): boolean => typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";

export type QrReader = (source: CanvasImageSource | Blob | ImageData) => Promise<string[]>;

/** A reader of QR codes, or null where the browser has no detector or it does not know QR codes. */
export async function makeQrReader(): Promise<QrReader | null> {
  const Cls = detectorClass();
  if (!Cls) return null;
  try {
    if (typeof Cls.getSupportedFormats === "function") {
      const formats = await Cls.getSupportedFormats();
      if (!formats.includes("qr_code")) return null;
    }
    const detector = new Cls({ formats: ["qr_code"] });
    return async (source) => (await detector.detect(source)).map((c) => c.rawValue).filter((v) => typeof v === "string" && v.length > 0);
  } catch {
    return null;
  }
}

export type CameraFailure = "denied" | "none";

/** Open the back camera. Rejects with "denied" (switched off for this app) or "none" (no camera). */
export async function openCamera(): Promise<MediaStream> {
  if (!hasCamera()) throw "none" satisfies CameraFailure;
  try {
    return await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
  } catch (e) {
    const denied = e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError");
    throw (denied ? "denied" : "none") satisfies CameraFailure;
  }
}

export function closeCamera(stream: MediaStream | null | undefined): void {
  for (const t of stream?.getTracks() ?? []) t.stop();
}
