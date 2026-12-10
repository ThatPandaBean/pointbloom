// run: node test.mjs
import assert from 'node:assert';
import { autoReach } from './depthcut.js';
const split = Uint8Array.from({ length: 1000 }, (_, i) => (i < 300 ? i % 12 : 70 + (i % 150)));
const reach = autoReach(split);
assert(split.every(d => (d > 255 - reach) === d >= 70), 'backdrop dropped, everything in front kept');
assert.equal(autoReach(Uint8Array.from({ length: 2560 }, (_, i) => i % 256)), 0, 'a smooth ramp has no gap');
assert.equal(autoReach(new Uint8Array(100).fill(90)), 0, 'a flat map has no gap');

// GIF: the LZW coder must decode back to what went in, including past a full 4096-entry table
import { lzw, makeGif, toKeys } from './gif.js';
function unlzw(bytes) {
  let pos = 0, bits = 0, held = 0, size = 9, next = 258, table = [], out = [], prev = null;
  const reset = () => { table = Array.from({ length: 256 }, (_, i) => [i]); next = 258; size = 9; prev = null; };
  reset();
  for (;;) {
    while (held < size) { if (pos >= bytes.length) return out; bits |= bytes[pos++] << held; held += 8; }
    const code = bits & ((1 << size) - 1); bits >>>= size; held -= size;
    if (code === 256) { reset(); continue; }
    if (code === 257) return out;
    const entry = table[code] ?? [...prev, prev[0]];
    for (const v of entry) out.push(v);
    if (prev) { table[next++] = [...prev, entry[0]]; if (next === 1 << size && size < 12) size++; }
    prev = entry;
  }
}
let state = 12345;
const noise = () => (state = (state * 1103515245 + 12345) >>> 0) / 2 ** 32;
const pixels = Uint8Array.from({ length: 60000 }, (_, i) => (i % 97 < 40 ? i % 13 : Math.floor(noise() * 256)));
assert.deepEqual(unlzw(lzw(pixels)), [...pixels], 'LZW round trip');
const rgba = new Uint8ClampedArray(4 * 64 * 48).map((_, i) => i % 4 === 3 ? 255 : (i * 7) % 256);
const gif = new Uint8Array(await makeGif([toKeys(rgba), toKeys(rgba)], 64, 48, [7, 6]).arrayBuffer());
assert.equal(String.fromCharCode(...gif.slice(0, 6)), 'GIF89a');
assert.equal(gif.at(-1), 0x3B, 'ends with the trailer');
assert.equal(gif.filter((v, i) => v === 0x21 && gif[i + 1] === 0xF9 && gif[i + 2] === 4).length >= 2, true, 'two frames');
console.log('ok');
