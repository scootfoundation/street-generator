// The plain parts stores, petrol stations and drive-throughs are put together from. s: { o } at least, the scene. f: a face
// { ox, oz, ux, uz, nx, nz, W } as in js/solids.js: u along the wall, v up, n out from it. No renderer in here.
import { block } from '../solids.js';
import { addSign } from '../signs.js';
import { hex } from '../street/out.js';

const FRAME = hex('#2a2e31'),
  METAL = hex('#6d7376');

/** the four upright faces of a box lying at x, z: w along c, s and d across. Long face first */
export function facesOf({ x, z, c, s, w, d }) {
  const at = (ux, uz, W, D) => ({ ox: x - (ux * W) / 2 - (uz * D) / 2, oz: z - (uz * W) / 2 + (ux * D) / 2, ux, uz, nx: -uz, nz: ux, W });
  return [at(c, s, w, d), at(s, -c, d, w), at(-c, -s, w, d), at(-s, c, d, w)];
}
export const P = (f, u, v, n = 0) => [f.ox + f.ux * u + f.nx * n, v, f.oz + f.uz * u + f.nz * n];
/** a flat piece of wall. across: its ribs run along the wall, not up it */
export function sheet(s, mat, f, u0, v0, u1, v1, n, c, across) {
  if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;
  const uv = across ? [v0, u0, v0, u1, v1, u1, v1, u0] : [u0, v0, u1, v0, u1, v1, u0, v1];
  s.o.quad(mat, P(f, u0, v0, n), P(f, u1, v0, n), P(f, u1, v1, n), P(f, u0, v1, n), [f.nx, 0, f.nz], uv, c);
}
/** a level piece, seen from above, or from below with down */
export function level(s, mat, f, u0, u1, n0, n1, y, c, down) {
  const a = [P(f, u0, y, n1), P(f, u1, y, n1), P(f, u1, y, n0), P(f, u0, y, n0)],
    uv = [u0, n1, u1, n1, u1, n0, u0, n0];
  if (down) s.o.quad(mat, a[3], a[2], a[1], a[0], [0, -1, 0], [u0, n0, u1, n0, u1, n1, u0, n1], c);
  else s.o.quad(mat, ...a, [0, 1, 0], uv, c);
}
export const solid = (s, f, u, v, n, su, sv, sn, c, mat = 'trim') => block(s.o, mat, f, u, v, n, su, sv, sn, c, 0.02);
/** a thin bar: one shape used again for every frame */
export function bar(s, f, u, v, n, su, sv, sn, c = FRAME) {
  const p = P(f, u, v, n);
  s.o.put('box', [f.ux * su, 0, f.uz * su, 0, 0, sv, 0, 0, f.nx * sn, 0, f.nz * sn, 0, ...p, 1], c);
}
/** a board w metres wide with its middle at u, v */
export function sign(s, f, i, u, v, n, w) {
  solid(s, f, u, v - w * 0.0703 - 0.04, n, w + 0.08, w * 0.1406 + 0.08, 0.06, METAL);
  addSign(s.o, 'retail', 'long', i, P(f, u, v, n + 0.11), [f.ux, 0, f.uz], [f.nx, 0, f.nz], w, w * 0.1406, 0.05);
}

