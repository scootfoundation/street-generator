// The footpath as years of digging and repair leave it: slabs a few millimetres out of level and of different ages, trenches that run from
// the building out into the road, service covers in their own cut-outs, and the marks sprayed by people about to dig. All by position along
// the street, so Today and Proposed agree wherever the footpath is unchanged. No renderer in here.
import { hash } from './noise.js';
import { WEAR } from './matter.js';
const UP = [0, 1, 0], S = 1.5; // slabs are 1.5 m, on the joints of the footpath picture
/** a piece of surface with its own height at each corner (mm above the footpath) and sides down to it */
export function piece(o, mat, W, s0, s1, x0, x1, mm, col, uv = [0, 0]) {
  const y = mm.map(v => .15 + v / 1000), c = [[s0, x0], [s0, x1], [s1, x1], [s1, x0]], p = c.map(([s, x], i) => W(s, x, y[i]));
  o.quad(mat, ...p, UP, c.flatMap(([s, x]) => [x + uv[0], s + uv[1]]), col);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a = W(...c[i], .149), b = W(...c[j], .149), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; o.quad(mat, a, b, p[j], p[i], [(a[2] - b[2]) / l, 0, (b[0] - a[0]) / l], [0, 0, .02, 0, .02, .02, 0, .02], col.map(v => v * .7)) }
}
/** trenches from buildings out to the main in the road: about one in 50 m on each side */
const trench = (side, k) => { const h = n => hash(k * 2.7 + n * 3.9, side * 5.7 + n); return h(1) > .7 * WEAR ? null : { s: (k + h(2)) * 37, w: .5 + h(3) * .25, h } };
const dug = (s0, s1, side) => { for (let k = Math.floor(s0 / 37) - 1; k * 37 < s1 + 1; k++) { const t = trench(side, k); if (t && t.s + t.w / 2 > s0 && t.s - t.w / 2 < s1) return true } return false };
/** service covers: about every 18 m on each side. Given as the half sizes of their cut-outs */
const lids = (s0, s1, bl) => { const r = []; for (const side of [-1, 1]) for (let k = Math.floor(s0 / 11) - 1; k * 11 < s1; k++) { const h = n => hash(k * 1.9 + n * 5.3, side * 3.1 + n); if (h(1) > .62) continue; const s = (k + h(2)) * 11, x = side * (bl - .5 - h(3) * 2.6), big = h(4) < .4; if (!dug(s - .6, s + .6, side)) r.push({ s, x, big, w: big ? .74 : .36, l: big ? .98 : .36 }) } return r };
/** paved(s, x): is it plain footpath there? W(s, x, y): point in the scene */
export function slabs(o, { s0, s1, bl, W, paved }) {
  const n = Math.ceil(bl / S), L = lids(s0, s1, bl), cover = new Set(); for (const q of L) for (const a of [-1, 1]) for (const b of [-1, 1]) cover.add(Math.floor((q.s + a * q.l / 2) / S) + ',' + Math.floor((q.x + b * q.w / 2) / S)); for (let j = Math.floor(s0 / S); j * S < s1; j++) for (let i = -n; i < n; i++) {
    const h = k => hash(i * 2.3 + k * 9.1, j * 1.7 + k), kind = h(1); if (kind > .4 * WEAR) continue; const a = j * S, x = i * S, e = .012; if (cover.has(j + ',' + i) /* these lie flat */ || dug(a, a + S, i < 0 ? -1 : 1) || ![[a + e, x + e], [a + S - e, x + e], [a + e, x + S - e], [a + S - e, x + S - e]].every(q => paved(...q))) continue;
    const fresh = kind < .07 * WEAR, t = fresh ? 1.08 + h(2) * .1 : .8 + h(2) * .24, w = (h(3) - .5) * .03, mm = [4, 5, 6, 7].map(k => 2.6 + h(k) * (fresh ? 1 : 4.4)); // new slabs are paler and lie true
    piece(o, 'slab', W, a + e, a + S - e, x + e, x + S - e, mm, [t * (1 + w), t, t * (1 - w)], [S * (1 + h(8) * 3 | 0), S * (1 + h(9) * 3 | 0)]);
  }
}
export function services(o, { s0, s1, bl, W, paved, nz, sealed, layout, bare }) {
  const lid = (cell, s, x, w, l, y = .1525) => o.quad('service', W(s - l / 2, x - w / 2, y), W(s - l / 2, x + w / 2, y), W(s + l / 2, x + w / 2, y), W(s + l / 2, x - w / 2, y), UP, [[0, 0], [1, 0], [1, 1], [0, 1]].flatMap(([u, v]) => [((cell % 4) + .01 + u * .98) / 4, 1 - ((cell >> 2) + .99 - v * .98) / 2]));
  const all = (s, x, w, l, f) => [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]].every(([a, b]) => f(s + a * l / 2, x + b * w / 2));
  for (const q of lids(s0, s1, bl)) if (all(q.s, q.x, .9, 1.1, paved)) lid(q.big ? 0 : 1, q.s, q.x, q.w, q.l);
  for (const side of [-1, 1]) {
    for (let k = Math.floor(s0 / 37); k * 37 < s1; k++) { const t0 = trench(side, k); if (!t0) continue; const { s, w, h } = t0; // a trench from a building out to the main in the road
      let a = null, b = null; for (let x = bl - .06; x > 0; x -= .02) { if (paved(s - w / 2, side * x) && paved(s + w / 2, side * x)) { a ??= x; b = x } else if (a != null) break } if (a == null || a - b < 1) continue;
      const tar = sealed || nz && h(4) < .35, t = tar ? .95 + h(5) * .3 : 1.1 + h(5) * .12, X = [side * a, side * b].sort((p, q) => p - q); for (let i = 0, n = Math.ceil((X[1] - X[0]) / 1.5); i < n; i++) piece(o, tar ? 'repair' : 'slab', W, s - w / 2, s + w / 2, X[0] + (X[1] - X[0]) * i / n, X[0] + (X[1] - X[0]) * (i + 1) / n, [5.6, 5.6, 5.6, 5.6], [t, t, t * 1.01]);
      const r0 = b - (nz ? .5 : .2), r1 = r0 - 2 - h(6) * 2.5; let c = r0, d = null; for (let x = r0; x > r1; x -= .1) { if (!bare(s - w / 2, side * x) || !bare(s + w / 2, side * x)) { if (d == null) continue; break } if (d == null) c = x; d = x } const g = .42 + h(7) * .14; if (d != null && c - d > .8) { const Y = [side * c, side * d].sort((p, q) => p - q), e = (h(9) - .5) * .5, [e0, e1] = side > 0 ? [e, 0] : [0, -e]; /* the far end is never cut square */ o.quad('repair', W(s - w / 2, Y[0] + Math.max(0, e0), .0008), W(s - w / 2, Y[1] - Math.max(0, e1), .0008), W(s + w / 2, Y[1] - Math.max(0, -e1), .0008), W(s + w / 2, Y[0] + Math.max(0, -e0), .0008), UP, [Y[0], s - w / 2, Y[1], s - w / 2, Y[1], s + w / 2, Y[0], s + w / 2], [g, g, g * 1.02]) }
    }
    for (let k = Math.floor(s0 / 31); k * 31 < s1; k++) { const h = n => hash(k * 3.3 + n * 4.7, side * 7.9 + n); if (h(1) > .5 * WEAR) continue; const s = (k + h(2)) * 31, cell = 2 + (h(3) * 6 | 0), road = h(4) < .5; // sprayed marks, a few on each street
      for (let x = road ? bl - 4 : bl - .7 - h(5) * 1.5; x > bl - 9; x -= .4) if (all(s, side * x, .8, 1.3, road ? bare : paved)) { lid(cell, s, side * x, .7, 1.15, road ? .0085 : .1582); break } }
  }
}
