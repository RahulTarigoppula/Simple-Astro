// A QR Code encoder (ISO/IEC 18004): byte mode, error-correction level M, versions 1 to 40.
// Written for "Move to another phone", where a person's birth details travel as a code on the
// screen. Pure and deterministic: bytes in, a square of dark and light modules out.
//
// The steps, in the order of the standard: pick the smallest version that holds the bytes, write
// the bit stream (mode, length, data, terminator, pad bytes), split it into blocks and add
// Reed-Solomon codewords over GF(256), interleave, lay the bits out in the zigzag around the
// function patterns, try all eight masks and keep the one with the lowest penalty, then write the
// format (and, from version 7, the version) information.

export const MIN_VERSION = 1;
export const MAX_VERSION = 40;

/** Level M: Reed-Solomon codewords per block, by version (index 0 unused). */
const EC_PER_BLOCK: readonly number[] = [
  0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
  28, 28, 28, 28, 28, 28,
];
/** Level M: number of blocks, by version (index 0 unused). */
const BLOCKS: readonly number[] = [
  0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43,
  45, 47, 49,
];

/** The two format-information bits that name level M. */
const LEVEL_M_BITS = 0b00;

export interface QrCode {
  version: number;
  /** Modules along one side: 17 + 4 × version. */
  size: number;
  /** The mask that was chosen, 0 to 7. */
  mask: number;
  /** Row-major, 1 = dark. No quiet zone: the drawing adds it. */
  modules: Uint8Array;
}

export const sizeOf = (version: number): number => 17 + 4 * version;

function checkVersion(version: number): void {
  if (!Number.isInteger(version) || version < MIN_VERSION || version > MAX_VERSION) throw new RangeError(`QR version ${version}`);
}

/** Centres of the alignment patterns along one axis. */
export function alignmentCentres(version: number): number[] {
  checkVersion(version);
  if (version === 1) return [];
  const n = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (n * 2 - 2)) * 2;
  const out = [6];
  for (let pos = sizeOf(version) - 7; out.length < n; pos -= step) out.splice(1, 0, pos);
  return out;
}

/** Modules that carry data and error correction (everything that is not a function pattern). */
export function rawDataModules(version: number): number {
  checkVersion(version);
  let n = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const a = Math.floor(version / 7) + 2;
    n -= (25 * a - 10) * a - 55;
    if (version >= 7) n -= 36;
  }
  return n;
}

export const totalCodewords = (version: number): number => Math.floor(rawDataModules(version) / 8);
/** Data codewords at level M. */
export const dataCodewords = (version: number): number =>
  totalCodewords(version) - (EC_PER_BLOCK[version] as number) * (BLOCKS[version] as number);
/** Bytes of payload a version holds in byte mode at level M (after the mode and length fields). */
export function byteCapacity(version: number): number {
  return Math.floor((dataCodewords(version) * 8 - 4 - (version < 10 ? 8 : 16)) / 8);
}
/** The smallest version that holds `n` bytes, or 0 when none does. */
export function versionFor(n: number, min = MIN_VERSION, max = MAX_VERSION): number {
  for (let v = min; v <= max; v++) if (byteCapacity(v) >= n) return v;
  return 0;
}

// ─── GF(256), reduced by x⁸ + x⁴ + x³ + x² + 1 ───────────────────────────────

const EXP = new Uint8Array(510);
const LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 510; i++) EXP[i] = EXP[i - 255] as number;
}

export function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[(LOG[a] as number) + (LOG[b] as number)] as number;
}

/** α to the power n. */
export const gfExp = (n: number): number => EXP[((n % 255) + 255) % 255] as number;

/**
 * The generator polynomial of `degree`: (x − α⁰)(x − α¹)…(x − α^(degree−1)).
 * Returned without its leading 1, highest power first.
 */
export function rsGenerator(degree: number): Uint8Array {
  const g = new Uint8Array(degree);
  g[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      g[j] = gfMul(g[j] as number, root);
      if (j + 1 < degree) g[j] = (g[j] as number) ^ (g[j + 1] as number);
    }
    root = gfMul(root, 2);
  }
  return g;
}

/** The Reed-Solomon codewords for one block of data: the remainder of data·x^degree by the generator. */
export function rsRemainder(data: Uint8Array, degree: number): Uint8Array {
  const gen = rsGenerator(degree);
  const rem = new Uint8Array(degree);
  for (const b of data) {
    const factor = b ^ (rem[0] as number);
    rem.copyWithin(0, 1);
    rem[degree - 1] = 0;
    for (let i = 0; i < degree; i++) rem[i] = (rem[i] as number) ^ gfMul(gen[i] as number, factor);
  }
  return rem;
}

// ─── the bit stream ──────────────────────────────────────────────────────────

/** The data codewords for `bytes` in byte mode: mode 0100, the length, the bytes, terminator, pads. */
export function dataStream(bytes: Uint8Array, version: number): Uint8Array {
  checkVersion(version);
  const capacity = dataCodewords(version);
  if (bytes.length > byteCapacity(version)) throw new RangeError(`${bytes.length} bytes do not fit QR version ${version} at level M`);
  const out = new Uint8Array(capacity);
  let bit = 0;
  const put = (value: number, width: number) => {
    for (let i = width - 1; i >= 0; i--, bit++) if ((value >>> i) & 1) out[bit >>> 3] = (out[bit >>> 3] as number) | (0x80 >>> (bit & 7));
  };
  put(0b0100, 4);
  put(bytes.length, version < 10 ? 8 : 16);
  for (const b of bytes) put(b, 8);
  put(0, Math.min(4, capacity * 8 - bit)); // terminator
  bit = Math.ceil(bit / 8) * 8; // to a byte boundary (the bits are already 0)
  for (let pad = 0xec; bit < capacity * 8; pad ^= 0xec ^ 0x11) put(pad, 8);
  return out;
}

/** How a version's codewords are split: the data length of each block, and the EC length of all. */
export function blockPlan(version: number): { ec: number; data: number[] } {
  checkVersion(version);
  const blocks = BLOCKS[version] as number;
  const ec = EC_PER_BLOCK[version] as number;
  const total = totalCodewords(version);
  const short = Math.floor(total / blocks) - ec; // data codewords of a short block
  const longBlocks = total % blocks;
  return { ec, data: Array.from({ length: blocks }, (_, i) => short + (i >= blocks - longBlocks ? 1 : 0)) };
}

/** Split the data into blocks, add Reed-Solomon codewords to each, and interleave: the final codeword sequence. */
export function interleave(data: Uint8Array, version: number): Uint8Array {
  const plan = blockPlan(version);
  const blocks: Uint8Array[] = [];
  const ecs: Uint8Array[] = [];
  let at = 0;
  for (const len of plan.data) {
    const block = data.subarray(at, at + len);
    at += len;
    blocks.push(block);
    ecs.push(rsRemainder(block, plan.ec));
  }
  const out = new Uint8Array(totalCodewords(version));
  let k = 0;
  const longest = Math.max(...plan.data);
  for (let i = 0; i < longest; i++) for (const b of blocks) if (i < b.length) out[k++] = b[i] as number;
  for (let i = 0; i < plan.ec; i++) for (const e of ecs) out[k++] = e[i] as number;
  return out;
}

// ─── format and version information ──────────────────────────────────────────

/** The 15 format bits for level M and a mask: 5 data bits, 10 BCH bits, XOR 101010000010010. */
export function formatBits(mask: number): number {
  const data = (LEVEL_M_BITS << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

/** The 18 version bits (versions 7 and up): 6 data bits and 12 BCH bits. */
export function versionBits(version: number): number {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (version << 12) | rem;
}

/** Where the 15 format bits sit: for bit i (0 = least significant), its [x, y] in each of the two copies. */
export function formatPositions(size: number): Array<[[number, number], [number, number]]> {
  const out: Array<[[number, number], [number, number]]> = [];
  for (let i = 0; i < 15; i++) {
    const first: [number, number] = i < 6 ? [8, i] : i === 6 ? [8, 7] : i === 7 ? [8, 8] : i === 8 ? [7, 8] : [14 - i, 8];
    const second: [number, number] = i < 8 ? [size - 1 - i, 8] : [8, size - 15 + i];
    out.push([first, second]);
  }
  return out;
}

// ─── the matrix ──────────────────────────────────────────────────────────────

/** True where mask `m` flips the module at column x, row y. */
export function maskAt(m: number, x: number, y: number): boolean {
  switch (m) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      throw new RangeError(`QR mask ${m}`);
  }
}

/**
 * The function patterns of a version: finders and separators, timing, alignment, the dark module,
 * and the reserved format and version areas (left light here; written later).
 * `fn` is 1 where a module is not available for data.
 */
export function functionPatterns(version: number): { size: number; modules: Uint8Array; fn: Uint8Array } {
  checkVersion(version);
  const size = sizeOf(version);
  const modules = new Uint8Array(size * size);
  const fn = new Uint8Array(size * size);
  const set = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    modules[y * size + x] = dark ? 1 : 0;
    fn[y * size + x] = 1;
  };
  // timing
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  // finders with their light separators: a 9 × 9 square centred on each finder, clipped to the symbol
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
  }
  // alignment patterns, except where a finder is
  const centres = alignmentCentres(version);
  const last = centres.length - 1;
  centres.forEach((cy, i) => {
    centres.forEach((cx, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    });
  });
  // format areas (reserved), and the module that is always dark
  for (const [a, b] of formatPositions(size)) {
    set(a[0], a[1], false);
    set(b[0], b[1], false);
  }
  set(8, size - 8, true);
  // version areas
  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, dark);
      set(b, a, dark);
    }
  }
  return { size, modules, fn };
}

/**
 * The order in which data bits are laid: two-module columns from the right edge, snaking up and
 * down, skipping the vertical timing column and every function module. Each entry is an index
 * into the row-major matrix.
 */
export function dataPath(size: number, fn: Uint8Array): number[] {
  const out: number[] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let v = 0; v < size; v++) {
      const y = upward ? size - 1 - v : v;
      for (let j = 0; j < 2; j++) {
        const at = y * size + right - j;
        if (!fn[at]) out.push(at);
      }
    }
  }
  return out;
}

function writeFormat(modules: Uint8Array, size: number, mask: number): void {
  const bits = formatBits(mask);
  formatPositions(size).forEach(([a, b], i) => {
    const dark = (bits >>> i) & 1;
    modules[a[1] * size + a[0]] = dark;
    modules[b[1] * size + b[0]] = dark;
  });
}

/** The four penalty rules of the standard, summed: lower is easier to read. */
export function penalty(modules: Uint8Array, size: number): number {
  let score = 0;
  const at = (x: number, y: number): number => modules[y * size + x] as number;
  // 1: runs of five or more in a row or column; 3: finder-like 1:1:3:1:1 with four light on a side
  for (let pass = 0; pass < 2; pass++) {
    for (let a = 0; a < size; a++) {
      let run = 1;
      let window = 0;
      for (let b = 0; b < size; b++) {
        const v = pass === 0 ? at(b, a) : at(a, b);
        if (b > 0) {
          const prev = pass === 0 ? at(b - 1, a) : at(a, b - 1);
          if (v === prev) run++;
          else {
            if (run >= 5) score += run - 2;
            run = 1;
          }
        }
        window = ((window << 1) | v) & 0x7ff;
        if (b >= 10 && (window === 0b10111010000 || window === 0b00001011101)) score += 40;
      }
      if (run >= 5) score += run - 2;
    }
  }
  // 2: 2 × 2 blocks of one colour
  for (let y = 0; y < size - 1; y++)
    for (let x = 0; x < size - 1; x++) {
      const v = at(x, y);
      if (v === at(x + 1, y) && v === at(x, y + 1) && v === at(x + 1, y + 1)) score += 3;
    }
  // 4: how far the share of dark modules is from half, in steps of 5 %
  let dark = 0;
  for (const m of modules) dark += m;
  score += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
  return score;
}

/** Lay final codewords into a version's matrix under one mask, and write the format bits. */
export function buildMatrix(codewords: Uint8Array, version: number, mask: number): Uint8Array {
  const { size, modules, fn } = functionPatterns(version);
  const path = dataPath(size, fn);
  for (let i = 0; i < path.length; i++) {
    const at = path[i] as number;
    // remainder bits past the last codeword are 0 before masking
    const bit = i < codewords.length * 8 ? ((codewords[i >>> 3] as number) >>> (7 - (i & 7))) & 1 : 0;
    const x = at % size;
    const y = (at - x) / size;
    modules[at] = bit ^ (maskAt(mask, x, y) ? 1 : 0);
  }
  writeFormat(modules, size, mask);
  return modules;
}

export interface EncodeOptions {
  /** Never go below this version (a steadier size when cycling through several codes). */
  minVersion?: number;
  maxVersion?: number;
  /** Force one mask instead of choosing by penalty (tests). */
  mask?: number;
}

/** Encode bytes as a QR code at level M. Throws RangeError when they do not fit `maxVersion`. */
export function encodeBytes(bytes: Uint8Array, opts: EncodeOptions = {}): QrCode {
  const version = versionFor(bytes.length, opts.minVersion ?? MIN_VERSION, opts.maxVersion ?? MAX_VERSION);
  if (!version) throw new RangeError(`${bytes.length} bytes are too many for one QR code`);
  const codewords = interleave(dataStream(bytes, version), version);
  const size = sizeOf(version);
  if (opts.mask !== undefined) return { version, size, mask: opts.mask, modules: buildMatrix(codewords, version, opts.mask) };
  let best: QrCode | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask++) {
    const modules = buildMatrix(codewords, version, mask);
    const score = penalty(modules, size);
    if (score < bestScore) {
      bestScore = score;
      best = { version, size, mask, modules };
    }
  }
  return best as QrCode;
}

/** Encode text (as UTF-8) as a QR code at level M. */
export function encodeText(text: string, opts: EncodeOptions = {}): QrCode {
  return encodeBytes(new TextEncoder().encode(text), opts);
}

/** One SVG path that draws every dark module as a unit square, offset by the quiet zone. */
export function svgPath(code: QrCode, quiet = 4): string {
  const { size, modules } = code;
  let d = "";
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (!modules[y * size + x]) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < size && modules[y * size + x + run]) run++;
      d += `M${x + quiet} ${y + quiet}h${run}v1h-${run}z`;
      x += run;
    }
  }
  return d;
}
