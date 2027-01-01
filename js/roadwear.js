// What years of traffic and digging leave on a road: repair patches, sealed cracks and manholes. Everything is placed by its
// position along the street, never by what is built there, so Today and Proposed show the same road wherever it is unchanged.
import { hash } from './noise.js';
import { WEAR } from './matter.js';
const TAR = [.022, .022, .024];
/** open(s, x): is bare asphalt there? W(s, x, y): point in the scene. amount: see WEAR in matter.js */
export function roadWear(o, { s0, s1, bl, open, W, decal, amount = WEAR }) {
  const UP = [0, 1, 0], clear = (a, b, c, d) => { for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) if (!open(a + (b - a) * i / 4, c + (d - c) * j / 2)) return false; return true };
  const ribbon = (pts, y = .002) => { const m = o.m('tar'); let b = m.p.length / 3; pts.forEach(([s, x, w], i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ns = -(q[1] - p[1]) / l * w / 2, nx = (q[0] - p[0]) / l * w / 2; for (const e of [-1, 1]) { m.p.push(...W(s + ns * e, x + nx * e, y)); m.n.push(0, 1, 0); m.uv.push(x + nx * e, s + ns * e); m.c.push(...TAR) } if (i) { m.i.push(b + i * 2 - 2, b + i * 2 - 1, b + i * 2 + 1, b + i * 2 - 2, b + i * 2 + 1, b + i * 2) } }) };
  for (let k = Math.floor(s0 / 6.5); k * 6.5 < s1; k++) { const h = n => hash(k * 1.37 + n * 7.1, n * 3.3 + .5), s = (k + h(1)) * 6.5, x = (h(2) * 2 - 1) * (bl - 1);
    if (h(3) < .42 * amount) { // a patch: squarish, a trench along the street, or one across a lane
      const t = h(4), len = t < .45 ? 1.4 + h(5) * 2.6 : t < .75 ? 6 + h(5) * 9 : .6 + h(5) * .5, w = t < .45 ? 1 + h(6) * 1.5 : t < .75 ? .55 + h(6) * .5 : 2 + h(6) * 1.4, a = s, b = s + len, c = x - w / 2, d = x + w / 2;
      if (clear(a - .1, b + .1, c - .1, d + .1)) { const g = h(7) < .6 ? .58 + h(8) * .2 : 1.16 + h(8) * .18, n = Math.ceil(len / 2), u = h(9) * 8; for (let i = 0; i < n; i++) { const e = a + len * i / n, f = a + len * (i + 1) / n; o.quad('repair', W(e, c, .0005), W(e, d, .0005), W(f, d, .0005), W(f, c, .0005), UP, [c + u, e, d + u, e, d + u, f, c + u, f], [g, g, g * 1.02]) }
        if (h(10) < .6) { const j = i => .03 + hash(k + i * 1.7, 4) * .025; for (const [p, q, r, v] of [[a, c, b, c], [b, c, b, d], [b, d, a, d], [a, d, a, c]]) { const n = Math.max(2, Math.ceil(Math.hypot(r - p, v - q) / .5)); ribbon(Array.from({ length: n + 1 }, (_, i) => [p + (r - p) * i / n, q + (v - q) * i / n + (Math.abs(r - p) > .01 ? (j(i) - .042) * .5 : 0), j(i)])) } } }
    }
    for (let c = 0; c < 2; c++) if (h(20 + c) < .5 * amount) { // a crack wanders along the lane or across it, and is often sealed with tar
      let p = (k + h(22 + c)) * 6.5, q = (h(24 + c) * 2 - 1) * (bl - .6), a = h(26 + c) < .62 ? 0 : Math.PI / 2; const a0 = a, w = h(28 + c) < .5 ? .034 : .014, n = 12 + h(30 + c) * 34 | 0, P = []; for (let i = 0; i < n && open(p, q); i++) { const e = Math.min(1, i / 4, (n - 1 - i) / 4); P.push([p, q, w * (.35 + .65 * e) * (.7 + hash(i * 1.9, k + c) * .6)]); a += (hash(i * 2.3 + c * 9, k * 1.1) - .5) * 1.5 + (a0 - a) * .28; p += Math.cos(a) * .2; q += Math.sin(a) * .2 } if (P.length > 5) ribbon(P);
    }
    if (h(40) < .2 && clear(s - .6, s + .6, x - .5, x + .5)) decal(4, s, x, .76, .76, 1);
  }
}
