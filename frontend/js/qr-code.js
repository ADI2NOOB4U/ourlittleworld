/**
 * Pure-JS QR Code generator (Model 2, Byte Mode, EC Level M, Versions 1..15).
 * ISO/IEC 18004 compliant — zero external dependencies.
 * Never encodes passcodes; intended strictly for published recipient URLs.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function polyMul(p, q) {
  const res = new Uint8Array(p.length + q.length - 1);
  for (let i = 0; i < p.length; i += 1) {
    for (let j = 0; j < q.length; j += 1) {
      res[i + j] ^= gfMul(p[i], q[j]);
    }
  }
  return res;
}

function rsGenerator(degree) {
  let g = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    g = polyMul(g, new Uint8Array([1, GF_EXP[i]]));
  }
  return g;
}

function rsEncode(data, ecLen) {
  const gen = rsGenerator(ecLen);
  const buf = new Uint8Array(data.length + ecLen);
  buf.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const coef = buf[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        buf[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return buf.slice(data.length);
}

// ISO/IEC 18004 EC Level M (Versions 1..15):
// [totalDataCodewords, ecPerBlock, blocksG1, dataG1, blocksG2, dataG2, alignCenters]
export const VERSION_M = {
  1: [16, 10, 1, 16, 0, 0, []],
  2: [28, 16, 1, 28, 0, 0, [6, 18]],
  3: [44, 26, 1, 44, 0, 0, [6, 22]],
  4: [64, 18, 2, 32, 0, 0, [6, 26]],
  5: [86, 24, 2, 43, 0, 0, [6, 30]],
  6: [108, 16, 4, 27, 0, 0, [6, 34]],
  7: [124, 18, 4, 31, 0, 0, [6, 22, 38]],
  8: [154, 22, 2, 38, 2, 39, [6, 24, 42]],
  9: [182, 22, 3, 36, 2, 37, [6, 26, 46]],
  10: [216, 26, 4, 43, 1, 44, [6, 28, 50]],
  11: [254, 30, 1, 50, 4, 51, [6, 30, 54]],
  12: [290, 22, 6, 36, 2, 37, [6, 32, 58]],
  13: [334, 22, 8, 37, 1, 38, [6, 34, 62]],
  14: [365, 24, 4, 40, 5, 41, [6, 26, 46, 66]],
  15: [415, 24, 5, 41, 5, 42, [6, 26, 48, 70]],
};

export const QR_MAX_BYTES = 412;

export function getQrByteLength(text) {
  return new TextEncoder().encode(String(text || "")).length;
}

function selectVersion(byteLen) {
  for (let v = 1; v <= 15; v += 1) {
    const countBits = v <= 9 ? 8 : 16;
    const capBits = VERSION_M[v][0] * 8;
    if (4 + countBits + byteLen * 8 <= capBits) return v;
  }
  const err = new Error(`QR content (${byteLen} bytes) exceeds scannable QR capacity (${QR_MAX_BYTES} bytes).`);
  err.code = "QR_TEXT_TOO_LONG";
  throw err;
}

function buildCodewords(bytes, version) {
  const [totalData, ecPerBlock, b1, d1, b2, d2] = VERSION_M[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = totalData * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(totalData);
  const byteCount = Math.min(totalData, Math.floor(bits.length / 8));
  for (let i = 0; i < byteCount; i += 1) {
    let val = 0;
    for (let j = 0; j < 8; j += 1) val = (val << 1) | bits[i * 8 + j];
    data[i] = val;
  }
  const pads = [0xec, 0x11];
  for (let i = byteCount; i < totalData; i += 1) data[i] = pads[(i - byteCount) % 2];

  const blocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < b1; i += 1) {
    const blk = data.slice(offset, offset + d1);
    blocks.push(blk);
    ecBlocks.push(rsEncode(blk, ecPerBlock));
    offset += d1;
  }
  for (let i = 0; i < b2; i += 1) {
    const blk = data.slice(offset, offset + d2);
    blocks.push(blk);
    ecBlocks.push(rsEncode(blk, ecPerBlock));
    offset += d2;
  }

  const out = [];
  const maxDataLen = Math.max(d1, d2);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of blocks) if (i < blk.length) out.push(blk[i]);
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const ec of ecBlocks) out.push(ec[i]);
  }
  return out;
}

function makeMatrix(size) {
  return Array.from({ length: size }, () => new Int8Array(size).fill(-1));
}

function placeFinder(mat, row, col) {
  for (let r = -1; r <= 7; r += 1) {
    for (let c = -1; c <= 7; c += 1) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || cc < 0 || rr >= mat.length || cc >= mat.length) continue;
      const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      const onBorder = r === 0 || r === 6 || c === 0 || c === 6;
      const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      mat[rr][cc] = inOuter && (onBorder || inCenter) ? 1 : 0;
    }
  }
}

function placeAlignment(mat, centerR, centerC) {
  for (let r = -2; r <= 2; r += 1) {
    for (let c = -2; c <= 2; c += 1) {
      const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
      mat[centerR + r][centerC + c] = dark ? 1 : 0;
    }
  }
}

export function formatBits(mask) {
  // EC Level M = 00
  const data = (0b00 << 3) | (mask & 0b111);
  let rem = data << 10;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

export function versionBits(version) {
  let rem = version << 12;
  for (let i = 17; i >= 12; i -= 1) {
    if ((rem >> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function applyFormat(mat, mask) {
  // ISO/IEC 18004 Section 7.9 / Figure 19: MSB (bit 14) at (8,0) & (size-1,8) -> LSB (bit 0) at (0,8) & (8,size-1)
  const size = mat.length;
  const bits = formatBits(mask);
  const topLeftCoords = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  for (let k = 0; k < 15; k += 1) {
    const bit = (bits >> (14 - k)) & 1;
    const [r, c] = topLeftCoords[k];
    mat[r][c] = bit;
    if (k < 7) {
      mat[size - 1 - k][8] = bit;
    } else {
      mat[8][size - 15 + k] = bit;
    }
  }
  mat[size - 8][8] = 1;
}

function applyVersionInfo(mat, version) {
  if (version < 7) return;
  const size = mat.length;
  const bits = versionBits(version);
  for (let k = 0; k < 18; k += 1) {
    const bit = (bits >> k) & 1;
    const r = Math.floor(k / 3);
    const c = (k % 3) + (size - 11);
    mat[r][c] = bit;
    mat[c][r] = bit;
  }
}

function computePenalty(mat) {
  const n = mat.length;
  let score = 0;

  // Rule 1: adjacent modules in row/col with same color
  for (let r = 0; r < n; r += 1) {
    let runR = 1;
    let runC = 1;
    for (let c = 1; c < n; c += 1) {
      if (mat[r][c] === mat[r][c - 1]) {
        runR += 1;
        if (runR === 5) score += 3;
        else if (runR > 5) score += 1;
      } else runR = 1;
      if (mat[c][r] === mat[c - 1][r]) {
        runC += 1;
        if (runC === 5) score += 3;
        else if (runC > 5) score += 1;
      } else runC = 1;
    }
  }

  // Rule 2: 2x2 same-color blocks
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = mat[r][c];
      if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  // Rule 4: dark ratio balance
  let dark = 0;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) dark += mat[r][c] === 1 ? 1 : 0;
  }
  const pct = (dark * 100) / (n * n);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

export function encodeQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text || ""));
  const version = selectVersion(bytes.length);
  const size = 17 + 4 * version;
  const codewords = buildCodewords(bytes, version);

  const base = makeMatrix(size);
  placeFinder(base, 0, 0);
  placeFinder(base, 0, size - 7);
  placeFinder(base, size - 7, 0);

  const align = VERSION_M[version][6];
  for (const r of align) {
    for (const c of align) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      placeAlignment(base, r, c);
    }
  }

  for (let i = 8; i < size - 8; i += 1) {
    base[6][i] = i % 2 === 0 ? 1 : 0;
    base[i][6] = i % 2 === 0 ? 1 : 0;
  }

  // Reserve format info cells
  for (let i = 0; i <= 8; i += 1) {
    if (base[8][i] === -1) base[8][i] = 0;
    if (base[i][8] === -1) base[i][8] = 0;
  }
  for (let i = size - 8; i < size; i += 1) {
    if (base[8][i] === -1) base[8][i] = 0;
    if (base[i][8] === -1) base[i][8] = 0;
  }
  base[size - 8][8] = 1;

  // Reserve and place Version Information blocks (Versions >= 7) before mapping data bits
  applyVersionInfo(base, version);

  const dataCoords = [];
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1;
    for (let i = 0; i < size; i += 1) {
      const r = up ? size - 1 - i : i;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = col - dx;
        if (base[r][c] === -1) dataCoords.push([r, c]);
      }
    }
    up = !up;
  }

  const bitAt = (idx) => {
    const byteIdx = idx >> 3;
    if (byteIdx >= codewords.length) return 0;
    return (codewords[byteIdx] >> (7 - (idx & 7))) & 1;
  };

  const masks = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  let bestMat = null;
  let bestScore = Infinity;

  for (let m = 0; m < masks.length; m += 1) {
    const mat = base.map((row) => new Int8Array(row));
    for (let i = 0; i < dataCoords.length; i += 1) {
      const [r, c] = dataCoords[i];
      mat[r][c] = bitAt(i) ^ (masks[m](r, c) ? 1 : 0);
    }
    applyFormat(mat, m);

    const score = computePenalty(mat);
    if (score < bestScore) {
      bestScore = score;
      bestMat = mat;
    }
  }

  return bestMat;
}

export function renderQrToCanvas(canvas, text, {
  size = 280,
  fg = "#1a0910",
  bg = "#ffffff",
  marginModules = 4,
} = {}) {
  if (!canvas) return false;
  let mat;
  try {
    mat = encodeQrMatrix(text);
  } catch {
    return false;
  }

  const count = mat.length;
  const totalModules = count + marginModules * 2;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const pxSize = Math.round(size * dpr);
  const modulePx = Math.max(2, Math.floor(pxSize / totalModules));
  const drawnSize = modulePx * totalModules;
  const offset = Math.floor((pxSize - drawnSize) / 2);

  canvas.width = pxSize;
  canvas.height = pxSize;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, pxSize, pxSize);

  ctx.fillStyle = fg;
  for (let r = 0; r < count; r += 1) {
    const y = offset + (r + marginModules) * modulePx;
    for (let c = 0; c < count; c += 1) {
      if (mat[r][c] === 1) {
        const x = offset + (c + marginModules) * modulePx;
        ctx.fillRect(x, y, modulePx, modulePx);
      }
    }
  }
  return true;
}

export function downloadQrPng(text, filename = "our-little-world-qr.png", title = "Scan to open our little world") {
  const card = document.createElement("canvas");
  card.width = 1200;
  card.height = 1480;
  const ctx = card.getContext("2d");
  if (!ctx) return false;

  // Ivory keepsake card background
  ctx.fillStyle = "#fffaf6";
  ctx.fillRect(0, 0, card.width, card.height);
  ctx.strokeStyle = "#8a2036";
  ctx.lineWidth = 8;
  ctx.strokeRect(48, 48, card.width - 96, card.height - 96);
  ctx.strokeStyle = "#c8a27a";
  ctx.lineWidth = 2;
  ctx.strokeRect(68, 68, card.width - 136, card.height - 136);

  // Header
  ctx.fillStyle = "#8a2036";
  ctx.font = '600 26px "DM Sans", Arial, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("OUR LITTLE WORLD ♥", card.width / 2, 160);

  ctx.fillStyle = "#2b121b";
  ctx.font = 'italic 54px Georgia, serif';
  ctx.fillText(String(title || "Our Little World").slice(0, 36), card.width / 2, 236);

  // High-contrast crisp QR matrix without center occlusion
  const qrSize = 820;
  const qrCanvas = document.createElement("canvas");
  const ok = renderQrToCanvas(qrCanvas, text, { size: qrSize, fg: "#1a0910", bg: "#ffffff", marginModules: 4 });
  if (!ok) return false;
  ctx.drawImage(qrCanvas, (card.width - qrSize) / 2, 310, qrSize, qrSize);

  // Footer
  ctx.fillStyle = "#5b4340";
  ctx.font = '500 30px Georgia, serif';
  ctx.fillText("Scan with your phone camera to open", card.width / 2, 1210);
  ctx.fillStyle = "#8c706a";
  ctx.font = '400 24px "DM Sans", Arial, sans-serif';
  ctx.fillText("No account required · Passcode kept private", card.width / 2, 1270);

  const link = document.createElement("a");
  link.download = filename;
  link.href = card.toDataURL("image/png");
  link.click();
  return true;
}
