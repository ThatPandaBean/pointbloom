// A small GIF writer: one shared 256-color palette (median cut), LZW compression, loops forever.
// Frames come in as arrays of 15-bit colors (5 bits per channel): see toKeys. Colors are rounded to 5 bits, so dark gradients band a little.

export function toKeys(rgba) {
  const keys = new Uint16Array(rgba.length / 4);
  for (let i = 0, k = 0; i < rgba.length; i += 4, k++) keys[k] = (rgba[i] >> 3) << 10 | (rgba[i + 1] >> 3) << 5 | rgba[i + 2] >> 3;
  return keys;
}

const widen = v => v << 3 | v >> 2;                       // 5 bits back to 8

function makePalette(frames) {
  const count = new Uint32Array(32768);
  for (const f of frames) for (let i = 0; i < f.length; i += 3) count[f[i]]++;   // every third pixel is enough
  const colors = [];
  for (let key = 0; key < 32768; key++) if (count[key]) colors.push({ n: count[key], c: [key >> 10, key >> 5 & 31, key & 31] });
  const boxes = [colors];
  while (boxes.length < 256) {                            // split the box holding the most pixels, across its widest color channel
    let at = -1, most = 0;
    boxes.forEach((b, i) => { if (b.length > 1) { const n = b.reduce((s, c) => s + c.n, 0); if (n > most) { most = n; at = i; } } });
    if (at < 0) break;
    const box = boxes[at];
    const spread = [0, 1, 2].map(ch => Math.max(...box.map(c => c.c[ch])) - Math.min(...box.map(c => c.c[ch])));
    const ch = spread.indexOf(Math.max(...spread));
    box.sort((a, b) => a.c[ch] - b.c[ch]);
    let seen = 0, cut = 0;
    while (cut < box.length - 1 && seen < most / 2) seen += box[cut++].n;
    boxes.splice(at, 1, box.slice(0, cut), box.slice(cut));
  }
  const palette = boxes.map(b => {
    const n = b.reduce((s, c) => s + c.n, 0);
    return [0, 1, 2].map(ch => widen(Math.round(b.reduce((s, c) => s + c.c[ch] * c.n, 0) / n)));
  });
  while (palette.length < 256) palette.push([0, 0, 0]);
  return palette;
}

// palette index nearest to each of the 32768 possible colors
function nearestTable(palette) {
  const table = new Uint8Array(32768);
  for (let key = 0; key < 32768; key++) {
    const r = widen(key >> 10), g = widen(key >> 5 & 31), b = widen(key & 31);
    let best = 0, least = Infinity;
    for (let i = 0; i < 256; i++) {
      const d = (palette[i][0] - r) ** 2 + (palette[i][1] - g) ** 2 + (palette[i][2] - b) ** 2;
      if (d < least) { least = d; best = i; }
    }
    table[key] = best;
  }
  return table;
}

// GIF flavor of LZW with 8-bit symbols; returns the packed bytes (before the 255-byte block framing)
export function lzw(indices) {
  const out = new Uint8Array(Math.ceil(indices.length * 1.6) + 1024);
  let pos = 0, bits = 0, held = 0, size = 9, next = 258, table = new Map();
  const emit = code => {
    bits |= code << held; held += size;
    while (held >= 8) { out[pos++] = bits & 255; bits >>>= 8; held -= 8; }
  };
  emit(256);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const c = indices[i], key = prefix * 256 + c, hit = table.get(key);
    if (hit !== undefined) { prefix = hit; continue; }
    emit(prefix);
    if (next === 4096) { emit(256); table = new Map(); next = 258; size = 9; }
    else { if (next >= 1 << size) size++; table.set(key, next++); }
    prefix = c;
  }
  emit(prefix); emit(257);
  if (held) out[pos++] = bits & 255;
  return out.subarray(0, pos);
}

// frames: array of Uint16Array from toKeys; delays: hundredths of a second per frame
export function makeGif(frames, w, h, delays) {
  const palette = makePalette(frames), table = nearestTable(palette);
  const word = n => [n & 255, n >> 8 & 255], text = s => [...s].map(c => c.charCodeAt(0));
  const parts = [Uint8Array.from([
    ...text('GIF89a'), ...word(w), ...word(h), 0xF7, 0, 0, ...palette.flat(),
    0x21, 0xFF, 0x0B, ...text('NETSCAPE2.0'), 3, 1, 0, 0, 0,          // repeat forever
  ])];
  frames.forEach((f, n) => {
    const indices = new Uint8Array(f.length);
    for (let i = 0; i < f.length; i++) indices[i] = table[f[i]];
    const data = lzw(indices), blocks = new Uint8Array(data.length + Math.ceil(data.length / 255) + 1);
    let at = 0;
    for (let i = 0; i < data.length; i += 255) {
      const part = data.subarray(i, i + 255);
      blocks[at++] = part.length; blocks.set(part, at); at += part.length;
    }
    parts.push(Uint8Array.from([0x21, 0xF9, 4, 4, ...word(delays[n]), 0, 0, 0x2C, 0, 0, 0, 0, ...word(w), ...word(h), 0, 8]), blocks);
  });
  parts.push(Uint8Array.of(0x3B));
  return new Blob(parts, { type: 'image/gif' });
}
