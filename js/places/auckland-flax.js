// Where the native plants stand in Auckland's street beds and planters. The plants are modelled in auckland-flax-props.js. Decided by
// position alone. No renderer in here.
// From looking at Quay Street and Karangahape Road: clumps of flax in the middle with a glossy ground cover at their feet,
// stretches of rengarenga and softer mountain flax, and now and then a stand of oioi reeds. Hardly a flower.
import { hash } from '../noise.js';

const tint = (a, b) => [0.9 + hash(a, b) * 0.22, 0.92 + hash(a + 3, b) * 0.16, 0.85 + hash(a, b + 3) * 0.25];

/** plants the bed from a to b along the street, h either side of x(s), with its soil at height y. W: street to world */
export function nativeBed(o, W, a, b, x, h, y, big = 1) {
  const put = (k, s, off, size, high = size) => {
    const p = W(s, x(s) + off, y);
    const turn = hash(p[0] * 3.1, p[2] * 2.7) * 6.3;
    o.at('plant_' + k, p[0], p[1], p[2], Math.sin(turn), Math.cos(turn), [size * big, high * big, size * big], tint(p[0], p[2]));
  };
  const u = (s, j, k) => hash(s * 5.3 + k * 7.1, j * 3.7 + x(s) * 0.9);
  // the tall ones stand far enough in that their leaves only just reach over the edge
  const room = h - 0.34;
  const rows = room > 0.55 ? Math.round(room / 0.42) + 1 : 1;
  const STEP = 0.7;
  for (let s = a + 0.42; s < b - 0.35; s += STEP)
    for (let j = 0; j < rows; j++) {
      const off = rows > 1 ? (j / (rows - 1) - 0.5) * 2 * room : 0;
      const q = s + (j % 2) * STEP * 0.5 + (u(s, j, 1) - 0.5) * 0.24;
      if (q > b - 0.3) continue;
      const drift = Math.sin(q * 0.62 + x(s)) + 0.6 * Math.sin(q * 0.27 + off * 1.1 + 2);
      const r = u(s, j, 2);
      const size = 0.82 + u(s, j, 3) * 0.34;
      const kind = r < 0.12 ? 'flaxlow' : drift > -0.15 ? 'flax' : drift > -0.75 ? 'flaxlow' : drift > -1.15 ? 'rengarenga' : 'oioi';
      put(kind, q, off + (u(s, j, 4) - 0.5) * (rows > 1 ? 0.16 : 0.4), size, size * (0.88 + u(s, j, 5) * 0.24));
      if (kind === 'oioi') put('oioi', q + 0.34, off + (u(s, j, 6) - 0.5) * 0.3, size * 0.9);
    }
  // ground cover along both sides and in the gaps, with rengarenga breaking up the edge
  const lanes = [-1, 1].map(g => g * (h - 0.24));
  if (rows > 2) lanes.push(0);
  for (const off of lanes)
    for (let s = a + 0.28; s < b - 0.22; s += 0.58) {
      const r = u(s, off * 3, 7);
      const low = off && r < 0.16;
      put(low ? 'rengarenga' : 'creeper', s + (r - 0.5) * 0.2, off, low ? 0.72 : 0.72 + u(s, off, 8) * 0.34, low ? 0.72 : 0.8 + u(s, off, 9) * 0.5);
    }
}

/** how high a plant stands in a pot on the footpath: its leaves bend down to just above this, so they lie over the pot's rim */
export const IN_POT = 0.76;

/** what fills a planter box, end to end, for the i-th along the street: [plant, size] */
export const boxful = i =>
  [
    [['creeper', 0.8], ['flaxlow', 0.9], ['creeper', 0.85], ['flaxlow', 1], ['creeper', 0.75]],
    [['rengarenga', 0.8], ['creeper', 0.8], ['flax', 0.66], ['creeper', 0.8], ['rengarenga', 0.85]],
    [['creeper', 0.8], ['oioi', 0.75], ['flaxlow', 0.85], ['oioi', 0.8], ['creeper', 0.8]],
  ][i % 3];
