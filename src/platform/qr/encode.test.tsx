import { describe, expect, it } from "vitest";
import {
  alignmentCentres,
  blockPlan,
  buildMatrix,
  byteCapacity,
  dataCodewords,
  dataPath,
  dataStream,
  encodeBytes,
  encodeText,
  formatBits,
  formatPositions,
  functionPatterns,
  gfExp,
  gfMul,
  interleave,
  maskAt,
  penalty,
  rawDataModules,
  rsGenerator,
  rsRemainder,
  sizeOf,
  svgPath,
  totalCodewords,
  versionBits,
  versionFor,
} from "./encode";
import { readMatrix, syndromes } from "./readMatrix";

const bits = (n: number, width: number): string => n.toString(2).padStart(width, "0");
const utf8 = (s: string): Uint8Array => new TextEncoder().encode(s);
const rows = (modules: Uint8Array, size: number): string[] =>
  Array.from({ length: size }, (_, y) => Array.from(modules.subarray(y * size, (y + 1) * size), (m) => (m ? "#" : ".")).join(""));

describe("capacity tables (level M)", () => {
  it("total codewords per version match the standard", () => {
    const known: Record<number, number> = {
      1: 26,
      2: 44,
      3: 70,
      4: 100,
      5: 134,
      6: 172,
      7: 196,
      8: 242,
      9: 292,
      10: 346,
      20: 1085,
      40: 3706,
    };
    for (const [v, n] of Object.entries(known)) expect(totalCodewords(Number(v)), `version ${v}`).toBe(n);
  });
  it("data codewords and byte capacity match the published table", () => {
    const data: Record<number, number> = { 1: 16, 2: 28, 3: 44, 4: 64, 5: 86, 6: 108, 7: 124, 8: 154, 9: 182, 10: 216, 20: 669, 40: 2334 };
    const bytes: Record<number, number> = { 1: 14, 2: 26, 3: 42, 4: 62, 5: 84, 6: 106, 7: 122, 8: 152, 9: 180, 10: 213, 20: 666, 40: 2331 };
    for (const [v, n] of Object.entries(data)) expect(dataCodewords(Number(v)), `version ${v}`).toBe(n);
    for (const [v, n] of Object.entries(bytes)) expect(byteCapacity(Number(v)), `version ${v}`).toBe(n);
  });
  it("every version: blocks add up, and capacity only grows", () => {
    for (let v = 1; v <= 40; v++) {
      const plan = blockPlan(v);
      expect(plan.data.reduce((a, b) => a + b, 0)).toBe(dataCodewords(v));
      expect(plan.data.reduce((a, b) => a + b, 0) + plan.ec * plan.data.length).toBe(totalCodewords(v));
      expect(Math.max(...plan.data) - Math.min(...plan.data)).toBeLessThanOrEqual(1);
      expect([...plan.data]).toEqual([...plan.data].sort((a, b) => a - b)); // short blocks first
      if (v > 1) expect(byteCapacity(v)).toBeGreaterThan(byteCapacity(v - 1));
    }
    // 5-M is two blocks of 43; 10-M is four of 43 and one of 44; 15-M is five of 41 and five of 42
    expect(blockPlan(5)).toEqual({ ec: 24, data: [43, 43] });
    expect(blockPlan(10)).toEqual({ ec: 26, data: [43, 43, 43, 43, 44] });
    expect(blockPlan(15)).toEqual({ ec: 24, data: [41, 41, 41, 41, 41, 42, 42, 42, 42, 42] });
  });
  it("picks the smallest version that fits", () => {
    expect(versionFor(14)).toBe(1);
    expect(versionFor(15)).toBe(2);
    expect(versionFor(213)).toBe(10);
    expect(versionFor(214)).toBe(11);
    expect(versionFor(2331)).toBe(40);
    expect(versionFor(2332)).toBe(0);
    expect(versionFor(3, 5)).toBe(5);
  });
});

describe("Reed-Solomon over GF(256)", () => {
  it("the field: α⁸ = 29, α²⁵ = 3, α²⁵⁵ = 1, and products agree with shift-and-add", () => {
    expect(gfExp(8)).toBe(29);
    expect(gfExp(25)).toBe(3);
    expect(gfExp(255)).toBe(1);
    expect(gfMul(2, 128)).toBe(29);
    expect(gfMul(0, 77)).toBe(0);
    for (let a = 1; a < 256; a += 7) for (let b = 1; b < 256; b += 11) expect(gfMul(gfMul(a, b), 1)).toBe(gfMul(b, a));
  });
  it("generator polynomials: the published exponents for 7 and 10 codewords", () => {
    const exps = (n: number) => Array.from(rsGenerator(n), (c) => Array.from({ length: 255 }, (_, e) => gfExp(e)).indexOf(c));
    expect(exps(7)).toEqual([87, 229, 146, 149, 238, 102, 21]);
    expect(exps(10)).toEqual([251, 67, 46, 61, 118, 70, 64, 94, 32, 45]);
  });
  it('"HELLO WORLD" at 1-M: the ten error-correction codewords', () => {
    const data = Uint8Array.from([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]);
    expect(Array.from(rsRemainder(data, 10))).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });
  it('"01234567" at 1-M (the worked example of the standard): the ten error-correction codewords', () => {
    const data = Uint8Array.from([0x10, 0x20, 0x0c, 0x56, 0x61, 0x80, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11]);
    expect(Array.from(rsRemainder(data, 10))).toEqual([0xa5, 0x24, 0xd4, 0xc1, 0xed, 0x36, 0xc7, 0x87, 0x2c, 0x55]);
  });
  it("data followed by its remainder has zero syndromes, and one wrong byte does not", () => {
    for (const ec of [10, 16, 18, 22, 24, 26, 28, 30]) {
      const data = Uint8Array.from({ length: 40 }, (_, i) => (i * 37 + ec) & 0xff);
      const block = Uint8Array.from([...data, ...rsRemainder(data, ec)]);
      expect(syndromes(block, ec).every((s) => s === 0)).toBe(true);
      block[3] = (block[3] as number) ^ 0x40;
      expect(syndromes(block, ec).some((s) => s !== 0)).toBe(true);
    }
  });
});

describe("format and version information", () => {
  it("the eight format words of level M", () => {
    expect(Array.from({ length: 8 }, (_, m) => bits(formatBits(m), 15))).toEqual([
      "101010000010010",
      "101000100100101",
      "101111001111100",
      "101101101001011",
      "100010111111001",
      "100000011001110",
      "100111110010111",
      "100101010100000",
    ]);
  });
  it("version words: 7, 8 and 40", () => {
    expect(bits(versionBits(7), 18)).toBe("000111110010010100");
    expect(bits(versionBits(8), 18)).toBe("001000010110111100");
    expect(bits(versionBits(40), 18)).toBe("101000110001101001");
  });
  it("format bits sit around the top-left finder and are split between the other two", () => {
    const pos = formatPositions(21);
    // first copy: bit 14 (most significant) at the left of row 8, running right then up column 8
    expect(pos.map((p) => p[0])).toEqual([
      [8, 0],
      [8, 1],
      [8, 2],
      [8, 3],
      [8, 4],
      [8, 5],
      [8, 7],
      [8, 8],
      [7, 8],
      [5, 8],
      [4, 8],
      [3, 8],
      [2, 8],
      [1, 8],
      [0, 8],
    ]);
    // second copy: bits 0-7 leftwards from the right end of row 8, bits 8-14 down column 8 to the bottom
    expect(pos[0]?.[1]).toEqual([20, 8]);
    expect(pos[7]?.[1]).toEqual([13, 8]);
    expect(pos[8]?.[1]).toEqual([8, 14]);
    expect(pos[14]?.[1]).toEqual([8, 20]);
    const all = new Set(pos.flat().map(([x, y]) => `${x},${y}`));
    expect(all.size).toBe(30);
    expect(all.has("8,13")).toBe(false); // the always-dark module is not a format bit
  });
});

describe("function patterns", () => {
  it("alignment centres for versions 1, 2, 7, 14, 20, 32 and 40", () => {
    expect(alignmentCentres(1)).toEqual([]);
    expect(alignmentCentres(2)).toEqual([6, 18]);
    expect(alignmentCentres(7)).toEqual([6, 22, 38]);
    expect(alignmentCentres(14)).toEqual([6, 26, 46, 66]);
    expect(alignmentCentres(20)).toEqual([6, 34, 62, 90]);
    expect(alignmentCentres(32)).toEqual([6, 34, 60, 86, 112, 138]);
    expect(alignmentCentres(40)).toEqual([6, 30, 58, 86, 114, 142, 170]);
  });
  it("version 1 before any data: finders, separators, timing and the dark module", () => {
    const { size, modules, fn } = functionPatterns(1);
    expect(size).toBe(21);
    const r = rows(modules, size);
    expect(r.slice(0, 9)).toEqual([
      "#######.......#######",
      "#.....#.......#.....#",
      "#.###.#.......#.###.#",
      "#.###.#.......#.###.#",
      "#.###.#.......#.###.#",
      "#.....#.......#.....#",
      "#######.#.#.#.#######",
      ".....................",
      "......#..............",
    ]);
    expect(r.slice(12)).toEqual([
      "......#..............",
      "........#............",
      "#######..............",
      "#.....#..............",
      "#.###.#..............",
      "#.###.#..............",
      "#.###.#..............",
      "#.....#..............",
      "#######..............",
    ]);
    // 441 modules, 208 for data: 26 codewords exactly
    expect(fn.reduce((a, b) => a + b, 0)).toBe(441 - 208);
  });
  it("every version leaves exactly the standard's number of data modules", () => {
    for (let v = 1; v <= 40; v++) {
      const { size, fn } = functionPatterns(v);
      expect(size).toBe(sizeOf(v));
      const free = fn.length - fn.reduce((a, b) => a + b, 0);
      expect(free, `version ${v}`).toBe(rawDataModules(v));
      expect(dataPath(size, fn).length).toBe(free);
      expect(new Set(dataPath(size, fn)).size).toBe(free);
    }
  });
  it("version 7 carries its version word beside the top-right and bottom-left finders", () => {
    const { size, modules } = functionPatterns(7);
    const word = versionBits(7);
    for (let i = 0; i < 18; i++) {
      const dark = (word >>> i) & 1;
      expect(modules[Math.floor(i / 3) * size + (size - 11 + (i % 3))]).toBe(dark);
      expect(modules[(size - 11 + (i % 3)) * size + Math.floor(i / 3)]).toBe(dark);
    }
  });
  it("the zigzag starts at the bottom-right corner, goes up in pairs, and skips the timing column", () => {
    const { size, fn } = functionPatterns(1);
    const path = dataPath(size, fn).map((at) => [at % size, Math.floor(at / size)]);
    expect(path.slice(0, 6)).toEqual([
      [20, 20],
      [19, 20],
      [20, 19],
      [19, 19],
      [20, 18],
      [19, 18],
    ]);
    // the first column pair stops under the top-right finder's format row, then the next pair comes down
    expect(path[23]).toEqual([19, 9]);
    expect(path[24]).toEqual([18, 9]);
    expect(path.some(([x]) => x === 6)).toBe(false);
    expect(path[path.length - 1]).toEqual([0, 12]); // the tenth pair runs downwards
  });
});

describe("masks", () => {
  it("each mask's rule, on a 6 × 6 corner", () => {
    const grid = (m: number) =>
      Array.from({ length: 6 }, (_, y) => Array.from({ length: 6 }, (_, x) => (maskAt(m, x, y) ? "#" : ".")).join(""));
    expect(grid(0)).toEqual(["#.#.#.", ".#.#.#", "#.#.#.", ".#.#.#", "#.#.#.", ".#.#.#"]);
    expect(grid(1)).toEqual(["######", "......", "######", "......", "######", "......"]);
    expect(grid(2)).toEqual(["#..#..", "#..#..", "#..#..", "#..#..", "#..#..", "#..#.."]);
    expect(grid(3)).toEqual(["#..#..", "..#..#", ".#..#.", "#..#..", "..#..#", ".#..#."]);
    expect(grid(4)).toEqual(["###...", "###...", "...###", "...###", "###...", "###..."]);
    expect(grid(5)).toEqual(["######", "#.....", "#..#..", "#.#.#.", "#..#..", "#....."]);
    expect(grid(6)).toEqual(["######", "###...", "##.##.", "#.#.#.", "#.##.#", "#...##"]);
    expect(grid(7)).toEqual(["#.#.#.", "...###", "#...##", ".#.#.#", "###...", ".###.."]);
  });
  it("a mask never touches a function module, and the chosen mask has the lowest penalty", () => {
    const text = 'VYOM1:J["Rahul",19940314,725,"Bengaluru, Karnataka, IN",12.9716,77.5946,"Asia/Kolkata","rnb","IN"]';
    const code = encodeText(text);
    const codewords = interleave(dataStream(utf8(text), code.version), code.version);
    const { fn, modules: bare } = functionPatterns(code.version);
    const formats = new Set(formatPositions(code.size).flatMap(([a, b]) => [a[1] * code.size + a[0], b[1] * code.size + b[0]]));
    const scores: number[] = [];
    for (let m = 0; m < 8; m++) {
      const built = buildMatrix(codewords, code.version, m);
      for (let i = 0; i < fn.length; i++) if (fn[i] && !formats.has(i)) expect(built[i]).toBe(bare[i]);
      scores.push(penalty(built, code.size));
      expect(readMatrix(built, code.size).mask).toBe(m);
    }
    expect(new Set(scores).size).toBeGreaterThan(1);
    expect(scores[code.mask]).toBe(Math.min(...scores));
    expect(scores.indexOf(Math.min(...scores))).toBe(code.mask);
  });
  it("penalty: runs, blocks, finder look-alikes and balance", () => {
    const size = 21;
    const white = new Uint8Array(size * size);
    // all light: every row and column is one run of 21 (3 + 16 each), 400 blocks, 0 % dark
    expect(penalty(white, size)).toBe(2 * 21 * 19 + 400 * 3 + 100);
    // a chessboard has no runs and no blocks, and is balanced (221 of 441 dark)
    const chess = Uint8Array.from({ length: size * size }, (_, i) => ((i % size) + Math.floor(i / size) + 1) % 2);
    expect(penalty(chess, size)).toBe(0);
    // one finder look-alike with four light modules after it, in an otherwise chessboard row
    const one = chess.slice();
    [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0].forEach((v, x) => {
      one[x] = v;
    });
    expect(penalty(one, size) - penalty(chess, size)).toBeGreaterThanOrEqual(40);
  });
});

describe("the bit stream", () => {
  it("byte mode header, terminator and the alternating pad bytes", () => {
    expect(Array.from(dataStream(utf8("Hi"), 1))).toEqual([
      0x40, 0x24, 0x86, 0x90, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11,
    ]);
    // exactly full: 14 bytes at version 1 leave only the 4-bit terminator
    const full = dataStream(utf8("ABCDEFGHIJKLMN"), 1);
    expect(full.length).toBe(16);
    expect(full[0]).toBe(0x40);
    expect(full[1]).toBe(0xe4);
    expect(full[15]).toBe(0xe0); // low nibble of "N" (0x4e), then 0000
    // from version 10 the length field is 16 bits
    const big = dataStream(utf8("x"), 10);
    expect(Array.from(big.subarray(0, 4))).toEqual([0x40, 0x00, 0x17, 0x80]);
    expect(() => dataStream(new Uint8Array(15), 1)).toThrow(RangeError);
  });
  it("interleaving takes one codeword from each block in turn, data first", () => {
    const v = 5; // two blocks of 43 data + 24 EC
    const data = Uint8Array.from({ length: dataCodewords(v) }, (_, i) => i);
    const out = interleave(data, v);
    expect(Array.from(out.subarray(0, 6))).toEqual([0, 43, 1, 44, 2, 45]);
    const ecA = rsRemainder(data.subarray(0, 43), 24);
    const ecB = rsRemainder(data.subarray(43), 24);
    expect(Array.from(out.subarray(86, 90))).toEqual([ecA[0], ecB[0], ecA[1], ecB[1]]);
    // uneven blocks (10-M: 43,43,43,43,44): the long block's last codeword comes after the short ones end
    const d10 = Uint8Array.from({ length: dataCodewords(10) }, (_, i) => i & 0xff);
    const o10 = interleave(d10, 10);
    expect(o10[5 * 43 - 1]).toBe(4 * 43 + 42);
    expect(o10[5 * 43]).toBe(4 * 43 + 43);
    expect(o10.length).toBe(totalCodewords(10));
  });
});

describe("whole symbols", () => {
  it("round trip through the matrix reader at every version from 1 to 40, with clean Reed-Solomon blocks", () => {
    for (let v = 1; v <= 40; v++) {
      const n = byteCapacity(v);
      for (const len of v === 1 ? [0, 1, n] : [byteCapacity(v - 1) + 1, n]) {
        const bytes = Uint8Array.from({ length: len }, (_, i) => (i * 131 + v * 17 + len) & 0xff);
        const code = encodeBytes(bytes);
        expect(code.version).toBe(v);
        expect(code.size).toBe(17 + 4 * v);
        const back = readMatrix(code.modules, code.size);
        expect(back.clean, `version ${v}`).toBe(true);
        expect(back.level).toBe("M");
        expect(back.mask).toBe(code.mask);
        expect(Array.from(back.bytes)).toEqual(Array.from(bytes));
      }
    }
  });
  it("text with diacritics and Devanagari survives as UTF-8", () => {
    const text = "Jyeṣṭhā · ज्योतिष · São Paulo";
    const code = encodeText(text);
    expect(new TextDecoder().decode(readMatrix(code.modules, code.size).bytes)).toBe(text);
  });
  it("a damaged module is noticed by the syndromes", () => {
    const code = encodeText("VYOM1:test");
    const { fn } = functionPatterns(code.version);
    const hit = dataPath(code.size, fn)[40] as number;
    const bad = code.modules.slice();
    bad[hit] = (bad[hit] as number) ^ 1;
    expect(readMatrix(bad, code.size).clean).toBe(false);
  });
  it("too much for one code throws; a minimum version is honoured; a forced mask is used", () => {
    expect(() => encodeBytes(new Uint8Array(2332))).toThrow(RangeError);
    expect(() => encodeBytes(new Uint8Array(300), { maxVersion: 10 })).toThrow(RangeError);
    expect(encodeText("a", { minVersion: 6 }).version).toBe(6);
    expect(encodeText("a", { mask: 3 }).mask).toBe(3);
  });
  it("is deterministic, and the SVG path covers exactly the dark modules inside a four-module quiet zone", () => {
    const a = encodeText("VYOM1:same");
    const b = encodeText("VYOM1:same");
    expect(Array.from(a.modules)).toEqual(Array.from(b.modules));
    const d = svgPath(a);
    let dark = 0;
    for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)) {
      const [x, y, w] = [Number(m[1]), Number(m[2]), Number(m[3])];
      expect(m[4]).toBe(m[3]);
      for (let i = 0; i < w; i++) {
        expect(a.modules[(y - 4) * a.size + (x - 4 + i)]).toBe(1);
        dark++;
      }
    }
    expect(dark).toBe(a.modules.reduce((s, m) => s + m, 0));
  });
});
