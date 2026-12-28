/**
 * Pure-JS QR Code generator (Model 2, Byte Mode, EC Level M).
 * Zero external dependencies — generates real, scannable QR codes offline.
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

// Version specs for EC Level M: [totalDataCodewords, ecPerBlock, blocksG1, dataG1, blocksG2, dataG2, alignCenters]
const VERSION_M = {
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
};

function selectVersion(byteLen) {
  for (let v = 1; v <= 10; v += 1) {
    const countBits = v <= 9 ? 8 : 16;
    const capBits = VERSION_M[v][0] * 8;
    if (4 + countBits + byteLen * 8 <= capBits) return v;
  }
  return 10;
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
  const byteCount = bits.length / 8;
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

function formatBits(mask) {
  // EC Level M = 00
  const data = (0b00 << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function applyFormat(mat, mask) {
  const size = mat.length;
  const bits = formatBits(mask);
  for (let i = 0; i <= 5; i += 1) mat[8][i] = (bits >> i) & 1;
  mat[8][7] = (bits >> 6) & 1;
  mat[8][8] = (bits >> 7) & 1;
  mat[7][8] = (bits >> 8) & 1;
  for (let i = 9; i < 15; i += 1) mat[14 - i][8] = (bits >> i) & 1;
  for (let i = 0; i < 8; i += 1) mat[size - 1 - i][8] = (bits >> i) & 1;
  for (let i = 8; i < 15; i += 1) mat[8][size - 15 + i] = (bits >> i) & 1;
  mat[size - 8][8] = 1;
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

  // Map data bit coordinates in zigzag order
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

  // Use mask 0, 2, 4, 6 heuristic (fast + clean patterns)
  let bestMat = null;
  let bestScore = Infinity;

  for (let m = 0; m < masks.length; m += 1) {
    const mat = base.map((row) => new Int8Array(row));
    for (let i = 0; i < dataCoords.length; i += 1) {
      const [r, c] = dataCoords[i];
      mat[r][c] = bitAt(i) ^ (masks[m](r, c) ? 1 : 0);
    }
    applyFormat(mat, m);

    let score = 0;
    for (let r = 0; r < size; r += 1) {
      let run = 1;
      for (let c = 1; c < size; c += 1) {
        if (mat[r][c] === mat[r][c - 1]) {
          run += 1;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else run = 1;
      }
    }
    if (score < bestScore) {
      bestScore = score;
      bestMat = mat;
    }
  }

  return bestMat;
}

export function renderQrToCanvas(canvas, text, {
  size = 280,
  fg = "#2b121b",
  bg = "#fffaf6",
  showHeart = true,
  marginModules = 3,
} = {}) {
  if (!canvas) return false;
  const mat = encodeQrMatrix(text);
  const count = mat.length;
  const totalModules = count + marginModules * 2;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const cell = size / totalModules;
  ctx.fillStyle = fg;
  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (mat[r][c] === 1) {
        const x = (c + marginModules) * cell;
        const y = (r + marginModules) * cell;
        ctx.fillRect(x, y, Math.ceil(cell), Math.ceil(cell));
      }
    }
  }

  if (showHeart) {
    const badgeSize = size * 0.14;
    const cx = size / 2;
    const cy = size / 2;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, cy, badgeSize * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#b8324c";
    const s = badgeSize * 0.036;
    ctx.save();
    ctx.translate(cx, cy - s * 1.5);
    ctx.beginPath();
    ctx.moveTo(0, 6 * s);
    ctx.bezierCurveTo(-12 * s, -4 * s, -12 * s, -14 * s, 0, -6 * s);
    ctx.bezierCurveTo(12 * s, -14 * s, 12 * s, -4 * s, 0, 6 * s);
    ctx.fill();
    ctx.restore();
  }
  return true;
}

export function downloadQrPng(text, filename = "our-little-world-qr.png", title = "Scan to open our little world") {
  const card = document.createElement("canvas");
  card.width = 1200;
  card.height = 1480;
  const ctx = card.getContext("2d");
  if (!ctx) return;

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
  ctx.fillText("OUR LITTLE WORLD", card.width / 2, 160);

  ctx.fillStyle = "#2b121b";
  ctx.font = 'italic 54px Georgia, serif';
  ctx.fillText(title.slice(0, 36), card.width / 2, 236);

  // QR matrix
  const qrSize = 820;
  const qrCanvas = document.createElement("canvas");
  renderQrToCanvas(qrCanvas, text, { size: qrSize, fg: "#2b121b", bg: "#fffaf6", showHeart: true });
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
}
