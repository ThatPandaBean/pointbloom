// The subject model can miss parts (leaves, back flowers). When the depth map has an empty gap
// between a far backdrop and everything else, everything in front of the gap belongs to the picture.
// Returns the slider value "reach": pixels with depth > 255 - reach are kept. 0 = no clear gap.
export function autoReach(depth) {
  const count = new Array(256).fill(0);
  for (const d of depth) count[d]++;
  const upTo = [0];
  for (const n of count) upTo.push(upTo.at(-1) + n / depth.length);
  let gap = 0.025, cut = null;                      // a 16-level window must hold under 2.5% of pixels
  for (let t = 8; t < 248; t++) {
    const inside = upTo[t + 8] - upTo[t - 8];
    if (inside < gap && upTo[t - 8] >= 0.1 && 1 - upTo[t + 8] >= 0.1) { gap = inside; cut = t; }
  }
  return cut === null ? 0 : 255 - cut;
}
