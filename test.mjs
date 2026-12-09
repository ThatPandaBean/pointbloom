// run: node test.mjs
import assert from 'node:assert';
import { autoReach } from './depthcut.js';
const split = Uint8Array.from({ length: 1000 }, (_, i) => (i < 300 ? i % 12 : 70 + (i % 150)));
const reach = autoReach(split);
assert(split.every(d => (d > 255 - reach) === d >= 70), 'backdrop dropped, everything in front kept');
assert.equal(autoReach(Uint8Array.from({ length: 2560 }, (_, i) => i % 256)), 0, 'a smooth ramp has no gap');
assert.equal(autoReach(new Uint8Array(100).fill(90)), 0, 'a flat map has no gap');
console.log('ok');
