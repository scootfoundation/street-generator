// The ramps between the floors of a parking building: one straight flight above another along an outside wall, where they show through
// the openings, each coming up through a hole in the floor above with a low wall round it. No renderer.
import { inside, poly } from '../real/geom.js';
import { P, solid } from '../retail/pieces.js';
import { corners } from './build.js';

const LONG = 19, // a climb of 1 in 6 for a floor of 3 m
  WIDE = 5.4,
  THICK = 0.32,
  ROOM = 5; // to turn on to it at each end

/**
 * Where they go: { x, z, c, s, l, w, keep }, or nothing if the building is too small. main: the front cars go in at, which they keep
 * away from, from there `faces` is every side. ring: the floor. keep: the outline no car may stand in
 */
export function rampPlace(ring, faces, main) {
  let best = null,
    most = 0;
  for (const f of faces) {
    if (f.W < LONG + ROOM * 2 + 1) continue;
    const beside = f !== main && Math.abs(f.nx * main.nx + f.nz * main.nz) < 0.5,
      score = f.W * (f === main ? 0.2 : beside ? 1.2 : 1) * (/wall/.test(f.sees || '') ? 0.6 : 1);
    if (score <= most) continue;
    for (const u of [0.5, 0.4, 0.6]) {
      const m = P(f, f.W * u, 0, -WIDE / 2 - 0.75),
        q = { x: m[0], z: m[2], c: f.ux, s: f.uz, l: LONG, w: WIDE },
        keep = corners({ ...q, l: LONG + ROOM * 2, w: WIDE + 0.3 }),
        // and a lane to come round by
        past = corners({ ...q, x: q.x - f.nx * 6, z: q.z - f.nz * 6, l: LONG + ROOM * 2 });
      if (![...keep, ...past].every(p => inside(ring, ...p))) continue;
      ((best = { ...q, keep }), (most = score));
      break;
    }
  }
  return best;
}
/** the hole they leave in every floor but the lowest, as an area for geom.js */
export const rampHole = q => poly([corners(q)]);

/** a flight from each floor to the next, from floor k0 up to k1. high: metres between floors, wall: height of the low walls. Inside Out.fixed */
export function floorRamps(o, q, k0, k1, { high, wall, slab, col, under }) {
  const s = { o },
    f = { ox: q.x - (q.c * q.l) / 2, oz: q.z - (q.s * q.l) / 2, ux: q.c, uz: q.s, nx: -q.s, nz: q.c, W: q.l },
    h = q.w / 2,
    tall = Math.hypot(q.l, high),
    up = [(-q.c * high) / tall, q.l / tall, (-q.s * high) / tall];
  for (let k = k0; k < k1; k++) {
    const y = k * high + 0.03,
      at = (u, n, d = 0) => P(f, u, y + (high * u) / q.l + d, n),
      face = (mat, a, b, c, d, n, w, t, tint) => o.quad(mat, a, b, c, d, n, [0, 0, w, 0, w, t, 0, t], tint);
    face('conc', at(0, h), at(q.l, h), at(q.l, -h), at(0, -h), up, q.l, q.w, [0.8, 0.8, 0.8]);
    face('conc', at(0, -h, -THICK), at(q.l, -h, -THICK), at(q.l, h, -THICK), at(0, h, -THICK), up.map(v => -v), q.l, q.w, under);
    for (const e of [-1, 1]) {
      // a low wall on each side that climbs with it, seen from both sides
      const n = e * (h - 0.08);
      for (const [v, d] of [[n + 0.08, 1], [n - 0.08, -1]]) {
        const A = [at(0, v, -THICK), at(q.l, v, -THICK), at(q.l, v, 0.85), at(0, v, 0.85)];
        face('precast_fresh', ...(d > 0 ? A : [A[1], A[0], A[3], A[2]]), [f.nx * d, 0, f.nz * d], q.l, 1.17, col);
      }
      face('precast_fresh', at(0, n + 0.08, 0.85), at(q.l, n + 0.08, 0.85), at(q.l, n - 0.08, 0.85), at(0, n - 0.08, 0.85), up, q.l, 0.16, col);
      // and round the hole it comes up through
      solid(s, f, q.l / 2, (k + 1) * high - slab, e * (h + 0.09) - 0.09, q.l, slab + wall, 0.18, col, 'precast_fresh');
    }
    solid(s, { ox: f.ox, oz: f.oz, ux: f.nx, uz: f.nz, nx: -f.ux, nz: -f.uz }, 0, (k + 1) * high - slab, 0, q.w + 0.36, slab + wall, 0.18, col, 'precast_fresh');
  }
}
