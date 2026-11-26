// Reading a QR matrix back into bytes: the inverse of encode.ts for a clean, exactly sampled symbol.
// This is for tests (a round trip of the data and error-correction layout), not for the camera: a
// photographed code is found and sampled by the device's own BarcodeDetector (see scan.ts).
// It does its own arithmetic where that is cheap (the GF(256) product, the BCH check of the format
// bits, the syndromes), so a slip in the encoder's tables is not silently mirrored here.
import { blockPlan, dataPath, formatPositions, functionPatterns, maskAt, totalCodewords } from "./encode";

/** GF(256) product by shift-and-add (no tables), reduced by 0x11d. */
function mul(a: number, b: number): number {
  let out = 0;
  for (let x = a, y = b; y > 0; y >>>= 1) {
    if (y & 1) out ^= x;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  return out;
}

/** The syndromes of one block (data then EC): all zero when the block is a valid Reed-Solomon codeword. */
export function syndromes(block: Uint8Array, ec: number): number[] {
  const out: number[] = [];
  let root = 1;
  for (let i = 0; i < ec; i++) {
    let s = 0;
    for (const c of block) s = mul(s, root) ^ c;
    out.push(s);
    root = mul(root, 2);
  }
  return out;
}

/** True when 15 bits (after removing the 101010000010010 mask) are divisible by the format generator 10100110111. */
function bchOk(unmasked: number): boolean {
  let rem = unmasked;
  for (let i = 14; i >= 10; i--) if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
  return rem === 0;
}

export interface ReadResult {
  version: number;
  level: "L" | "M" | "Q" | "H";
  mask: number;
  bytes: Uint8Array;
  /** Every block had zero syndromes. */
  clean: boolean;
}

/** Read a clean matrix (row-major, 1 = dark, no quiet zone). Throws when it is not a valid byte-mode symbol. */
export function readMatrix(modules: Uint8Array, size: number): ReadResult {
  const version = (size - 17) / 4;
  if (!Number.isInteger(version) || version < 1 || version > 40 || modules.length !== size * size) throw new Error("not a QR size");
  // format information, both copies
  const copies = [0, 0];
  formatPositions(size).forEach(([a, b], i) => {
    copies[0] = (copies[0] as number) | ((modules[a[1] * size + a[0]] as number) << i);
    copies[1] = (copies[1] as number) | ((modules[b[1] * size + b[0]] as number) << i);
  });
  if (copies[0] !== copies[1]) throw new Error("the two copies of the format information differ");
  const format = (copies[0] as number) ^ 0x5412;
  if (!bchOk(format)) throw new Error("format information fails its check");
  const level = (["M", "L", "H", "Q"] as const)[format >>> 13] as ReadResult["level"];
  const mask = (format >>> 10) & 7;
  if (level !== "M") throw new Error(`level ${level} is not read here`);
  if (!modules[(size - 8) * size + 8]) throw new Error("the dark module is light");

  // the codewords, unmasked, in zigzag order
  const { fn } = functionPatterns(version);
  const path = dataPath(size, fn);
  const total = totalCodewords(version);
  const codewords = new Uint8Array(total);
  for (let i = 0; i < total * 8; i++) {
    const at = path[i] as number;
    const x = at % size;
    const bit = (modules[at] as number) ^ (maskAt(mask, x, (at - x) / size) ? 1 : 0);
    if (bit) codewords[i >>> 3] = (codewords[i >>> 3] as number) | (0x80 >>> (i & 7));
  }

  // undo the interleaving
  const plan = blockPlan(version);
  const blocks = plan.data.map((len) => new Uint8Array(len + plan.ec));
  let k = 0;
  const longest = Math.max(...plan.data);
  for (let i = 0; i < longest; i++)
    plan.data.forEach((len, b) => {
      if (i < len) (blocks[b] as Uint8Array)[i] = codewords[k++] as number;
    });
  for (let i = 0; i < plan.ec; i++)
    plan.data.forEach((len, b) => {
      (blocks[b] as Uint8Array)[len + i] = codewords[k++] as number;
    });
  const clean = blocks.every((b) => syndromes(b, plan.ec).every((s) => s === 0));

  // the bit stream: mode 0100, the length, the bytes
  const data = new Uint8Array(plan.data.reduce((a, b) => a + b, 0));
  let at = 0;
  plan.data.forEach((len, b) => {
    data.set((blocks[b] as Uint8Array).subarray(0, len), at);
    at += len;
  });
  let bit = 0;
  const take = (width: number): number => {
    let v = 0;
    for (let i = 0; i < width; i++, bit++) v = (v << 1) | (((data[bit >>> 3] as number) >>> (7 - (bit & 7))) & 1);
    return v;
  };
  if (take(4) !== 0b0100) throw new Error("not byte mode");
  const n = take(version < 10 ? 8 : 16);
  const bytes = new Uint8Array(n);
  for (let i = 0; i < n; i++) bytes[i] = take(8);
  return { version, level, mask, bytes, clean };
}
