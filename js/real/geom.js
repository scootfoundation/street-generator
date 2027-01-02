// Polygon helpers for real places: join, cut and widen shapes, then turn them into triangles. Metres in, metres out.
import C from '../../vendor/clipper.js';
import earcut from '../../vendor/earcut.js';
const K = 200, up = r => r.map(p => ({ X: Math.round(p[0] * K), Y: Math.round(p[1] * K) })), dn = r => r.map(p => [p.X / K, p.Y / K]);
const NZ = C.PolyFillType.pftNonZero;
export const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2 };
export const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c };
/** lines: [{p, w}] to one joined area, w metres wide */
export function ribbons(lines) {
  const by = new Map(), all = []; for (const l of lines) { if (l.p.length < 2) continue; const k = Math.round(l.w * 10); (by.get(k) || by.set(k, []).get(k)).push(up(l.p)) }
  for (const [k, P] of by) { const o = new C.ClipperOffset(2, .08 * K), s = []; o.AddPaths(P, C.JoinType.jtRound, C.EndType.etOpenRound); o.Execute(s, k / 20 * K); all.push(...s) }
  return join(all);
}
function run(type, a, b = []) { const c = new C.Clipper(), s = []; c.AddPaths(a, C.PolyType.ptSubject, true); if (b.length) c.AddPaths(b, C.PolyType.ptClip, true); c.Execute(type, s, NZ, NZ); return s }
const join = a => run(C.ClipType.ctUnion, a);
export const poly = rings => join(rings.map(r => { const q = up(r); return C.Clipper.Orientation(q) ? q : q.reverse() }));
export const plus = (...a) => join(a.flat());
export const minus = (a, ...b) => run(C.ClipType.ctDifference, a, b.flat());
export const grow = (a, d) => { const o = new C.ClipperOffset(2, .06 * K), s = []; o.AddPaths(a, C.JoinType.jtRound, C.EndType.etClosedPolygon); o.Execute(s, d * K); return s };
export const rings = a => dn2(a); const dn2 = a => a.map(dn);
/** triangles of an area: {p: [[x,z]..], i: [..]}; no edge longer than max, so the surface can follow hills */
export function tris(a, max = 14) {
  const P = [], I = [], key = new Map(), t = new C.PolyTree(), c = new C.Clipper(); c.AddPaths(a, C.PolyType.ptSubject, true); c.Execute(C.ClipType.ctUnion, t, NZ, NZ);
  const vx = p => { const k = p[0].toFixed(3) + ',' + p[1].toFixed(3); let i = key.get(k); if (i === undefined) { key.set(k, i = P.length); P.push(p) } return i };
  const split = (A, B, D, n) => { const q = [A, B, D], l = [[0, 1], [1, 2], [2, 0]].map(([i, j]) => Math.hypot(P[q[i]][0] - P[q[j]][0], P[q[i]][1] - P[q[j]][1])), m = Math.max(...l); if (m <= max || n > 14) return void I.push(A, B, D); const e = l.indexOf(m), i = q[e], j = q[(e + 1) % 3], k = q[(e + 2) % 3], v = vx([(P[i][0] + P[j][0]) / 2, (P[i][1] + P[j][1]) / 2]); split(i, v, k, n + 1); split(v, j, k, n + 1) };
  for (const e of C.JS.PolyTreeToExPolygons(t)) { const flat = [], holes = []; for (const p of dn(e.outer)) flat.push(...p); for (const h of e.holes) { holes.push(flat.length / 2); for (const p of dn(h)) flat.push(...p) } const ix = earcut(flat, holes); for (let i = 0; i < ix.length; i += 3) { const v = [0, 1, 2].map(j => vx([flat[ix[i + j] * 2], flat[ix[i + j] * 2 + 1]])); split(...v, 0) } }
  return { p: P, i: I };
}
/** smallest box round a ring: centre, size, angle of its long side from +x */
export function box(r, least = .5) { // least: sides shorter than this set no direction, unless the whole outline is made of them, as a round tank can be
  let b = null; for (let i = 0; i < r.length; i++) { const a = r[i], q = r[(i + 1) % r.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < least) continue; const c = (q[0] - a[0]) / l, s = (q[1] - a[1]) / l; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of r) { const u = p[0] * c + p[1] * s, v = -p[0] * s + p[1] * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v) } const A = (x1 - x0) * (y1 - y0); if (!b || A < b.A - .01) b = { A, c, s, x0, x1, y0, y1 } }
  if (!b) return least > .01 ? box(r, .01) : null; const u = (b.x0 + b.x1) / 2, v = (b.y0 + b.y1) / 2; return { x: u * b.c - v * b.s, z: u * b.s + v * b.c, w: b.x1 - b.x0, d: b.y1 - b.y0, c: b.c, s: b.s, A: b.A };
}
/** drop points that do not change a line by more than e metres */
export function thin(P, e) { if (P.length < 3) return P.slice(); const a = P[0], b = P.at(-1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); let m = 0, k = 0; for (let i = 1; i < P.length - 1; i++) { const p = P[i], d = l < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / l; if (d > m) { m = d; k = i } } return m > e ? [...thin(P.slice(0, k + 1), e).slice(0, -1), ...thin(P.slice(k), e)] : [a, b] }
