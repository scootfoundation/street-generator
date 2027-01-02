// One fallen leaf, lying where it landed: a pointed oval with a stem, curled up at the edges as it dries. Used in heaps by grit.js.

/** along the leaf from stem end to tip, and half its width there, both as shares of its length and width */
const EDGE = [[-0.5, 0.72], [0.1, 1], [0.58, 0.56]];

/** points and triangles of a leaf of half length l and half width w. r: random numbers. Each point is [along, across, height, shade] */
export function leaf(l, w, r) {
  const curl = 0.1 + r() * r() * 0.75; // some lie flat and a few are nearly rolled
  const bow = (r() - 0.35) * 0.5;
  const skew = (r() - 0.5) * 0.3;
  const rise = a => Math.max(0, bow) * a * a * l * 0.7 + Math.max(0, -bow) * (1 - a * a) * l * 0.5;
  const at = (a, side, wide) => [a * l, side * wide * w + skew * w * (1 - a * a), rise(a) + (side ? curl * wide * w : 0), side ? 0.82 : 1.08];
  const points = [at(-1, 0, 0), ...EDGE.map(([a, q]) => at(a, -1, q)), at(1, 0, 0), ...EDGE.map(([a, q]) => at(a, 1, q)).reverse()];
  points.push(at(0.1, 0, 0)); // the middle, which stays low while the edges lift
  points.push([-1.55 * l, skew * l * 0.5 - 0.03 * l, rise(1), 0.6], [-1.55 * l, skew * l * 0.5 + 0.03 * l, rise(1), 0.6]);
  const triangles = [];
  for (let k = 0; k < 8; k++) triangles.push(8, (k + 1) % 8, k);
  triangles.push(0, 9, 10);
  return { points, triangles };
}
