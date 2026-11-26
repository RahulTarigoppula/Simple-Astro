// A QR code as a crisp SVG: dark on light in both themes, with the four-module quiet zone the
// standard asks for drawn into the picture itself.
import { useMemo } from "react";
import { encodeText, svgPath } from "../../platform/qr/encode";

const QUIET = 4;

interface Props {
  text: string;
  /** Accessible name; omit for a decorative copy (the picture band). */
  label?: string;
  /** Keep several codes the same size while cycling through them. */
  minVersion?: number;
  className?: string;
}

export function QrPicture({ text, label, minVersion, className }: Props) {
  const code = useMemo(() => {
    try {
      return encodeText(text, minVersion ? { minVersion } : {});
    } catch {
      return null; // too long for any code: the caller offers the text instead
    }
  }, [text, minVersion]);
  if (!code) return null;
  const side = code.size + QUIET * 2;
  return (
    <svg
      className={className}
      viewBox={`0 0 ${side} ${side}`}
      shapeRendering="crispEdges"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-qr-version={code.version}
    >
      <rect width={side} height={side} fill="white" />
      <path d={svgPath(code, QUIET)} fill="black" />
    </svg>
  );
}
