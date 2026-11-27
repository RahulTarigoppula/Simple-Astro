// Building an Intl.DateTimeFormat costs milliseconds on a phone; lists built one per row made whole
// screens slow to open. Each zone + options pair is built once and kept.
const KEPT = new Map<string, Intl.DateTimeFormat>();

/** A kept en-GB formatter for a zone and a set of options. */
export function dtf(zone: string, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${zone}|${JSON.stringify(o)}`;
  let f = KEPT.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", { ...o, timeZone: zone });
    KEPT.set(key, f);
  }
  return f;
}
