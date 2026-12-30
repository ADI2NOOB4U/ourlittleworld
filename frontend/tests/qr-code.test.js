import test from "node:test";
import assert from "node:assert/strict";
import { encodeQrMatrix, formatBits, versionBits, VERSION_M, QR_MAX_BYTES } from "../js/qr-code.js";

// Independent ISO/IEC 18004 QR Decoder & Verifier
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function gfEvalPoly(poly, x) {
  let y = poly[0];
  for (let i = 1; i < poly.length; i += 1) {
    y = gfMul(y, x) ^ poly[i];
  }
  return y;
}

function verifyReedSolomonSyndromes(blockPlusEc, ecLen) {
  for (let i = 0; i < ecLen; i += 1) {
    const syn = gfEvalPoly(blockPlusEc, GF_EXP[i]);
    assert.equal(syn, 0, `Non-zero Reed-Solomon syndrome at root alpha^${i}`);
  }
}

function bchDecodeFormat(word) {
  const unmasked = word ^ 0x5412;
  let rem = unmasked;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  assert.equal(rem, 0, `Invalid BCH format syndrome for 0x${word.toString(16)}`);
  const ecLevel = (unmasked >> 13) & 0b11;
  const mask = (unmasked >> 10) & 0b111;
  return { ecLevel, mask };
}

function bchDecodeVersion(word) {
  let rem = word;
  for (let i = 17; i >= 12; i -= 1) {
    if ((rem >> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  assert.equal(rem, 0, `Invalid BCH version syndrome for 0x${word.toString(16)}`);
  return word >> 12;
}

export function decodeIsoQrMatrix(mat) {
  const size = mat.length;
  const version = (size - 17) / 4;
  assert.equal(Number.isInteger(version) && version >= 1 && version <= 15, true, `Invalid QR size ${size}`);

  // 1. Verify finder corners and dark module
  assert.equal(mat[0][0], 1);
  assert.equal(mat[6][6], 1);
  assert.equal(mat[0][size - 1], 1);
  assert.equal(mat[size - 1][0], 1);
  assert.equal(mat[size - 8][8], 1, "Fixed dark module at (4V+9, 8) missing");

  // 2. Read BOTH format copies in official ISO MSB->LSB order
  const tlCoords = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  let fmtTL = 0;
  let fmtBR = 0;
  for (let k = 0; k < 15; k += 1) {
    const [r, c] = tlCoords[k];
    fmtTL = (fmtTL << 1) | mat[r][c];
    const bit2 = k < 7 ? mat[size - 1 - k][8] : mat[8][size - 15 + k];
    fmtBR = (fmtBR << 1) | bit2;
  }
  assert.equal(fmtTL, fmtBR, "Redundant format info copies disagree");
  const { ecLevel, mask } = bchDecodeFormat(fmtTL);
  assert.equal(ecLevel, 0b00, "Expected EC Level M (00)");

  // 3. Verify BOTH version info blocks for Version >= 7
  if (version >= 7) {
    let verTR = 0;
    let verBL = 0;
    for (let k = 0; k < 18; k += 1) {
      const r = Math.floor(k / 3);
      const c = (k % 3) + (size - 11);
      verTR |= (mat[r][c] & 1) << k;
      verBL |= (mat[c][r] & 1) << k;
    }
    assert.equal(verTR, verBL, "Version info copies disagree");
    assert.equal(bchDecodeVersion(verTR), version, "Version info mismatch");
  }

  // 4. Mark all function cells cleanly to extract zigzag data stream
  const fn = Array.from({ length: size }, () => new Uint8Array(size));
  const markRect = (r0, c0, r1, c1) => {
    for (let r = Math.max(0, r0); r <= Math.min(size - 1, r1); r += 1) {
      for (let c = Math.max(0, c0); c <= Math.min(size - 1, c1); c += 1) fn[r][c] = 1;
    }
  };
  markRect(0, 0, 7, 7);
  markRect(0, size - 8, 7, size - 1);
  markRect(size - 8, 0, size - 1, 7);
  for (let i = 8; i < size - 8; i += 1) { fn[6][i] = 1; fn[i][6] = 1; }
  for (const r of VERSION_M[version][6]) {
    for (const c of VERSION_M[version][6]) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      markRect(r - 2, c - 2, r + 2, c + 2);
    }
  }
  for (let i = 0; i <= 8; i += 1) { fn[8][i] = 1; fn[i][8] = 1; }
  for (let i = size - 8; i < size; i += 1) { fn[8][i] = 1; fn[i][8] = 1; }
  if (version >= 7) {
    markRect(0, size - 11, 5, size - 9);
    markRect(size - 11, 0, size - 9, 5);
  }

  const maskFns = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];
  const maskFn = maskFns[mask];

  const bits = [];
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let i = 0; i < size; i += 1) {
      const r = up ? size - 1 - i : i;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = col - dx;
        if (!fn[r][c]) {
          bits.push(mat[r][c] ^ (maskFn(r, c) ? 1 : 0));
        }
      }
    }
    up = !up;
  }

  const [totalData, ecPerBlock, b1, d1, b2, d2] = VERSION_M[version];
  const totalCodewords = totalData + (b1 + b2) * ecPerBlock;
  const codewords = new Uint8Array(totalCodewords);
  for (let i = 0; i < totalCodewords; i += 1) {
    let byte = 0;
    for (let b = 0; b < 8; b += 1) byte = (byte << 1) | bits[i * 8 + b];
    codewords[i] = byte;
  }

  // 5. De-interleave data & EC blocks and verify EVERY Reed-Solomon block syndrome === 0
  const blocks = [];
  for (let i = 0; i < b1; i += 1) blocks.push({ data: new Uint8Array(d1), ec: new Uint8Array(ecPerBlock) });
  for (let i = 0; i < b2; i += 1) blocks.push({ data: new Uint8Array(d2), ec: new Uint8Array(ecPerBlock) });

  let cursor = 0;
  const maxD = Math.max(d1, d2);
  for (let i = 0; i < maxD; i += 1) {
    for (const blk of blocks) {
      if (i < blk.data.length) blk.data[i] = codewords[cursor++];
    }
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const blk of blocks) blk.ec[i] = codewords[cursor++];
  }

  const streamBits = [];
  for (const blk of blocks) {
    const full = new Uint8Array(blk.data.length + blk.ec.length);
    full.set(blk.data);
    full.set(blk.ec, blk.data.length);
    verifyReedSolomonSyndromes(full, ecPerBlock);
    for (const byte of blk.data) {
      for (let b = 7; b >= 0; b -= 1) streamBits.push((byte >> b) & 1);
    }
  }

  const readBits = (pos, n) => {
    let v = 0;
    for (let i = 0; i < n; i += 1) v = (v << 1) | streamBits[pos + i];
    return v;
  };
  const mode = readBits(0, 4);
  assert.equal(mode, 0b0100, "Expected Byte mode (0100)");
  const countBits = version <= 9 ? 8 : 16;
  const len = readBits(4, countBits);
  const out = new Uint8Array(len);
  let bitPos = 4 + countBits;
  for (let i = 0; i < len; i += 1) {
    out[i] = readBits(bitPos, 8);
    bitPos += 8;
  }
  return { version, text: new TextDecoder().decode(out) };
}

test("formatBits and versionBits match ISO/IEC 18004 reference vectors", () => {
  // Known ISO/IEC 18004 EC-M format strings for masks 0..7
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7].map((m) => formatBits(m)),
    [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0],
  );
  // Version 7 known 18-bit BCH vector from ISO/IEC 18004 Annex D
  assert.equal(versionBits(7), 0x07c94);
});

test("encodeQrMatrix generates ISO/IEC 18004 decodable QR codes across Versions 1..15", () => {
  const cases = [
    { label: "short URL (v2)", text: "https://example.com" },
    { label: "published recipient URL (v4/v5)", text: "https://ourlittleworld.adityasam2007.workers.dev/?public=rohan-and-meera" },
    { label: "UTF-8 slug URL (v5)", text: "https://ourlittleworld.adityasam2007.workers.dev/?public=हमारे-प्यार-की-कहानी" },
    { label: "long URL needing v7 version info", text: `https://ourlittleworld.adityasam2007.workers.dev/?public=${"a".repeat(65)}` },
    { label: "v10 G1+G2 asymmetric blocks", text: `https://ourlittleworld.adityasam2007.workers.dev/?public=${"b".repeat(135)}` },
    { label: "v15 near max capacity", text: `https://ourlittleworld.adityasam2007.workers.dev/?public=${"c".repeat(340)}` },
  ];

  for (const tc of cases) {
    const mat = encodeQrMatrix(tc.text);
    const decoded = decodeIsoQrMatrix(mat);
    assert.equal(decoded.text, tc.text, `Failed round-trip decode for ${tc.label}`);
  }
});

test("encodeQrMatrix rejects over-capacity inline ?w= payloads cleanly instead of truncating", () => {
  assert.throws(
    () => encodeQrMatrix(`https://ourlittleworld.adityasam2007.workers.dev/?w=${"A".repeat(QR_MAX_BYTES + 20)}`),
    (err) => err?.code === "QR_TEXT_TOO_LONG",
  );
});
