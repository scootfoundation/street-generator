// Nothing in an old street is perfectly straight or level. These say how far off it is at a place, from position alone, so Today and
// Proposed agree and nothing else moves. It should be felt, not seen: centimetres on a building, about a degree on a pole. No renderer in here.
import { hash } from './noise.js';
const ease = t => t * t * (3 - 2 * t);
const LOTS = 1024, rows = [], row = k => rows[k] ||= Float32Array.from({ length: LOTS }, (_, n) => hash(n * .731 + k * 3.7, k * 1.9 + .3) * 2 - 1);
/** a smooth wander between -1 and 1 along a line; k (a whole number) picks a different one */
export const wander = (u, k = 0) => { const r = row(k), i = Math.floor(u), f = ease(u - i), a = r[i & LOTS - 1]; return a + (r[i + 1 & LOTS - 1] - a) * f };
/** how far something standing at x, z leans: metres sideways in x and z for each metre of height. deg: the most it may lean */
export const lean = (x, z, deg = 1) => { const a = hash(Math.round(x * 4) * .37, Math.round(z * 4) * .53) * 6.283, d = Math.tan(deg * Math.PI / 180) * hash(Math.round(z * 4) * .29, Math.round(x * 4) * .41); return [Math.cos(a) * d, Math.sin(a) * d] };
/** lean the placed object whose matrix is the 16 numbers at k. Its foot stays where it is */
export function tilt(m, k, [lx, lz]) { for (let j = 0; j < 12; j += 4) { const y = m[k + j + 1]; m[k + j] += lx * y; m[k + j + 2] += lz * y } }
/** things fixed in the ground, and the most each leans, in degrees. Signals stay upright, as their signs are placed separately */
export const LEAN = { powerpole: 1.5, lamp: .7, lampnz: .5, signpost: 1.2, post: 1.6, hydrant: 1.5, mailbox: 1, cabinet: .8, kiosk: .4, tallsign: .6 };
export function leanAll(o) { for (const k in LEAN) { const q = o.inst[k]; if (q) for (let i = 0; i < q.m.length; i += 16) tilt(q.m, i, lean(q.m[i + 12], q.m[i + 14], LEAN[k])) } }

/**
 * A building that has moved a little over the years. Everything fn adds to o follows one slow up-and-down wave above the shopfronts, so parapets,
 * sills, gutters and verandahs waver together and stay joined. Long pieces are cut first, or they would stay straight. much: metres at most.
 */
export function aged(o, fn, x, z, much = .03) {
  const M = {}, I = {}; for (const k in o.mesh) M[k] = [o.mesh[k].p.length, o.mesh[k].i.length]; for (const k in o.inst) I[k] = o.inst[k].cell.length; fn();
  const a = much * (.35 + .65 * hash(x * .17, z * .23)), ph = hash(x * .31, z * .11) * 50, by = (x, y, z) => { if (y < 2.3) return 0; const u = x + z * .83 + ph; return a * ease(Math.min(1, (y - 2.3) / 1.2)) * (wander(u / 8 + y * .02, 1) * .75 + wander(u / 4.2 + y * .05, 2) * .25) }, LONG = 4; // a box starts at its back face and is centred along its front
  for (const k in o.mesh) { const q = o.mesh[k], [p0, i0] = M[k] || [0, 0], P = q.p; if (/^signs/.test(k)) { for (let i = p0; i < P.length; i += 12) { const d = by((P[i] + P[i + 6]) / 2, P[i + 1], (P[i + 2] + P[i + 8]) / 2); for (let j = 1; j < 12; j += 3) P[i + j] += d } continue } // a sign board stays flat
    if (k === 'trim') { const out = [], mids = new Map(), far = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2, mid = (a, b) => { const id = a < b ? a * 4194304 + b : b * 4194304 + a; if (mids.has(id)) return mids.get(id); const n = P.length / 3; for (const [v, s] of [[q.p, 3], [q.n, 3], [q.uv, 2], [q.c, 3]]) for (let j = 0; j < s; j++) v.push((v[a * s + j] + v[b * s + j]) / 2); mids.set(id, n); return n };
      const cut = (a, b, c, d) => { const e = [far(a, b), far(b, c), far(c, a)], w = e[0] >= e[1] && e[0] >= e[2] ? 0 : e[1] >= e[2] ? 1 : 2; if (e[w] < 42 || d > 7 || P[a * 3 + 1] < 2.3) return out.push(a, b, c); /* 6.5 m: shorter cuts double the triangles */ const t = [a, b, c], [p, r, s] = [t[w], t[(w + 1) % 3], t[(w + 2) % 3]], n = mid(p, r); cut(p, n, s, d + 1); cut(n, r, s, d + 1) };
      const T = q.i.splice(i0); for (let i = 0; i < T.length; i += 3) cut(T[i], T[i + 1], T[i + 2], 0); for (const v of out) q.i.push(v) }
    for (let i = p0; i < P.length; i += 3) P[i + 1] += by(P[i], P[i + 1], P[i + 2]) }
  for (const k in o.inst) { const q = o.inst[k], n0 = I[k] || 0, n1 = q.cell.length; for (let i = n0; i < n1; i++) { const e = i * 16, m = q.m; if (m[e + 13] + Math.abs(m[e + 5]) < 2.3) continue;
      const l = [0, 8].map(j => Math.hypot(m[e + j], m[e + j + 2])), j = l[0] >= l[1] ? 0 : 8, L = l[j / 8]; if (k !== 'box' || L < LONG) { m[e + 13] += by(m[e + 12], m[e + 13], m[e + 14]); continue }
      const n = Math.ceil(L / LONG), ax = [m[e + j], m[e + j + 2]], c = [m[e + 12], m[e + 14]], y = m[e + 13], from = j ? 0 : -.5, at = t => [c[0] + ax[0] * (t + from), c[1] + ax[1] * (t + from)], col = q.c.slice(i * 3, i * 3 + 3), base = m.slice(e, e + 16);
      for (let t = 0; t < n; t++) { const A = at(t / n), B = at((t + 1) / n), ya = by(A[0], y, A[1]), yb = by(B[0], y, B[1]), R = base.slice(); for (const g of [0, 1, 2]) R[j + g] /= n; R[j + 1] += yb - ya; if (j) { R[12] = A[0]; R[14] = A[1]; R[13] = y + ya } else { R[12] = (A[0] + B[0]) / 2; R[14] = (A[1] + B[1]) / 2; R[13] = y + (ya + yb) / 2 } if (t) o.put(k, R, col, q.cell[i]); else for (let g = 0; g < 16; g++) m[e + g] = R[g] } } }
}
