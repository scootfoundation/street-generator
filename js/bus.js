// The electric bus. The body is one smooth solid: where a side outline, a plan outline and a front outline overlap, with
// rounded edges. Windows, lights, trim, panel gaps and lettering are flat outlines laid onto that solid.
// Axes: x right, y up, z forward, metres, wheels on y = 0. Outlines are [z, y] from the side, [x, z] from above
// and [x, y] from the back or front; only the x > 0 half is given where a shape is symmetrical.
import { GLYPH } from './glyphs.js';
import * as T from 'three';
import { place } from './figures.js';

/* ---- outlines ---- */
const spline = (p, n = 8, closed = false) => { // smooth curve through points; a point marked with a third value stays sharp
  const o = [], L = p.length, at = i => closed ? p[(i + L) % L] : p[Math.max(0, Math.min(L - 1, i))];
  for (let i = 0; i < (closed ? L : L - 1); i++) { const b = at(i), c = at(i + 1), a = b[2] ? b : at(i - 1), d = c[2] ? c : at(i + 2), l = (u, v) => Math.max(1e-4, Math.hypot(u[0] - v[0], u[1] - v[1]) ** .5), t1 = l(a, b), t2 = l(b, c), t3 = l(c, d);
    for (let k = 0; k < n; k++) { const t = k / n, q = [0, 1].map(j => { const m1 = t2 * ((b[j] - a[j]) / t1 - (c[j] - a[j]) / (t1 + t2) + (c[j] - b[j]) / t2), m2 = t2 * ((c[j] - b[j]) / t2 - (d[j] - b[j]) / (t2 + t3) + (d[j] - c[j]) / t3), A = a === b ? c[j] - b[j] : m1, B = d === c ? c[j] - b[j] : m2; return (2 * t ** 3 - 3 * t * t + 1) * b[j] + (t ** 3 - 2 * t * t + t) * A + (3 * t * t - 2 * t ** 3) * c[j] + (t ** 3 - t * t) * B }); o.push(q) } }
  if (!closed) o.push(p.at(-1).slice(0, 2)); return o;
};
const mirror = p => [...p, ...p.slice().reverse().filter(q => q[0] > 1e-6).map(([x, y]) => [-x, y])];
/** signed distance to a closed outline, stored on a 2 cm grid */
function field(poly, pad = .5, h = .02) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) } x0 -= pad; y0 -= pad; const w = Math.ceil((x1 + pad - x0) / h) + 2, H = Math.ceil((y1 + pad - y0) / h) + 2, D = new Float32Array(w * H), n = poly.length;
  const B = .16; D.fill(B); // exact only within B of the line, which is all the rounding needs
  for (let k = 0; k < n; k++) { const [ax, ay] = poly[k], [bx, by] = poly[(k + 1) % n], ex = bx - ax, ey = by - ay, l = ex * ex + ey * ey || 1, c = (v, o, m) => Math.max(0, Math.min(m, Math.round((v - o) / h))); for (let j = c(Math.min(ay, by) - B, y0, H - 1), j1 = c(Math.max(ay, by) + B, y0, H - 1); j <= j1; j++) for (let i = c(Math.min(ax, bx) - B, x0, w - 1), i1 = c(Math.max(ax, bx) + B, x0, w - 1); i <= i1; i++) { const x = x0 + i * h - ax, y = y0 + j * h - ay, t = Math.max(0, Math.min(1, (x * ex + y * ey) / l)), d = Math.hypot(x - ex * t, y - ey * t); if (d < D[j * w + i]) D[j * w + i] = d } }
  for (let j = 0; j < H; j++) { const y = y0 + j * h, X = []; for (let k = 0; k < n; k++) { const [ax, ay] = poly[k], [bx, by] = poly[(k + 1) % n]; if ((ay > y) !== (by > y)) X.push(ax + (y - ay) * (bx - ax) / (by - ay)) } X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - x0) / h)); i < w && x0 + i * h < X[k + 1]; i++) D[j * w + i] *= -1 }
  return (x, y) => { const u = Math.max(0, Math.min(w - 1.001, (x - x0) / h)), v = Math.max(0, Math.min(H - 1.001, (y - y0) / h)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * w + i; return (D[o] * (1 - a) + D[o + 1] * a) * (1 - b) + (D[o + w] * (1 - a) + D[o + w + 1] * a) * b };
}
const smax = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k * .25 }, step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) };

/** the solid: f(x, y, z) < 0 inside */
const solids = new Map();
function solid(c) {
  if (solids.has(c.side)) return solids.get(c.side); const S = field(spline(c.side, 6, true)), P = field(mirror(spline(c.plan, 8))), F = field(mirror(spline(c.front, 8)));
  const f = (x, y, z) => { const a = Math.abs(x), up = step(c.belt, c.belt + .35, y), tail = 1 + c.taper * up * step(-.3, -c.l / 2, z) + (c.nose || 0) * up * step(.2, 1.3, z); let w = a * tail; for (const q of c.ax) { const d = Math.hypot(z - q, y - c.r); w -= .018 * Math.exp(-(((d - c.r - .05) / .09) ** 2)) * step(.5, .8, a) } // arches swell a little
    return smax(smax(S(z, y + c.crown * a * a), F(w, y), c.round || .09), P(w, z), .1) }; solids.set(c.side, f); return f;
}

/* ---- meshes ---- */
class Mesh { p = []; n = []; c = []; u = []; i = []; vert(p, n, c) { this.p.push(...p); this.n.push(...n); this.c.push(...c); this.u.push(0, 0); return this.p.length / 3 - 1 }
  add(g, col, m) { g = g.clone(); if (m) g.applyMatrix4(m); const o = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, c = new T.Color(col).toArray(); for (let i = 0; i < P.count; i++) this.vert([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], c); const ix = g.index?.array || [...Array(P.count).keys()]; for (const k of ix) this.i.push(o + k); return this }
  box(x, y, z, a, b, c, col, rx = 0, ry = 0, rz = 0) { return this.add(new T.BoxGeometry(a, b, c), col, new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z)) }
  geo() { const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.setIndex(this.i); if (this.places) g.userData.places = this.places; return g } }

const WHITE = [1, 1, 1], lin = h => new T.Color(h).toArray();
/** builder for one car: body, then outlines laid on it */
export function make(c) {
  const f = solid(c), e = .012, out = { paint: new Mesh(), vglass: new Mesh(), vpane: new Mesh(), busglass: new Mesh(), gloss: new Mesh(), plain: new Mesh() }, L = c.l / 2;
  const nrm = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), d = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, d) || 1; return [a / l, b / l, d / l] };
  const hit = (o, d, far) => { let a = 0, b = far; o = o.slice(); for (let i = 0; i < 25 && f(o[0], o[1], o[2]) > -.002; i++) { if (Math.abs(d[0]) < .9) o[0] *= .985; else o[1] += (c.core - o[1]) * .03; if (i === 24) return null } // an outline that runs past the edge stops at the edge
    const g = m => f(o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m); let fa = -1, fb = 1; for (let i = 0; i < 8; i++) { const m = (a + b) / 2, v = g(m); v < 0 ? (a = m, fa = v) : (b = m, fb = v) } a += (b - a) * (fa / (fa - fb)); return [o[0] + d[0] * a, o[1] + d[1] * a, o[2] + d[2] * a] };
  // an outline seen from one side, laid on the body
  const view = { side: s => ([z, y]) => [[0, y, z], [s, 0, 0]], back: () => ([x, y]) => [[x, y, -L + .7], [0, 0, -1]], cab: () => ([x, y]) => [[x, y, 0], [0, 0, -1]], /* the back of a pickup's cab, ahead of the bed */ front: () => ([x, y]) => [[x, y, L - .8], [0, 0, 1]], top: () => ([x, z]) => [[x, .75, z], [0, 1, 0]], // corners are seen turning round the car: [angle from straight back or ahead in radians, y]
    tail: s => ([t, y]) => [[0, y, -L + .8], [s * Math.sin(t), 0, -Math.cos(t)]], nose: s => ([t, y]) => [[0, y, L - .8], [s * Math.sin(t), 0, Math.cos(t)]] };
  const lay = (v, s, poly, m, col, lift = .004, holes = []) => { const V2 = poly.map(p => new T.Vector2(p[0], p[1])); if (T.ShapeUtils.area(V2) < 0) V2.reverse(); const H = holes.map(h => { const q = h.map(p => new T.Vector2(p[0], p[1])); return T.ShapeUtils.area(q) > 0 ? q.reverse() : q }); let P = [...V2, ...H.flat()].map(p => [p.x, p.y]), F = T.ShapeUtils.triangulateShape(V2, H); const cut = v === 'side' && c.cut && !(c.bend && poly.some(p => p[0] > L - c.bend)) ? c.cut : c.lo ? .4 : .13; // c.bend: how far back the nose curves, where long flat pieces would sink in
    for (let pass = 0; pass < 7; pass++) { const key = new Map(), half = (a, b) => { if (Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) < cut) return -1; const k = a < b ? a + '_' + b : b + '_' + a; if (!key.has(k)) { key.set(k, P.length); P.push([(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2]) } return key.get(k) }, N = []; let any = false;
      for (const [a, b, d] of F) { const x = half(a, b), y = half(b, d), z = half(d, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (n) any = true; if (n === 3) N.push([a, x, z], [x, b, y], [z, y, d], [x, y, z]); else if (!n) N.push([a, b, d]); else { const r = [a]; if (x >= 0) r.push(x); r.push(b); if (y >= 0) r.push(y); r.push(d); if (z >= 0) r.push(z); const st = x >= 0 ? 1 : y >= 0 ? (r.indexOf(y)) : r.indexOf(z); for (let i = 1; i < r.length - 1; i++) N.push([r[st], r[(st + i) % r.length], r[(st + i + 1) % r.length]]) } } F = N; if (!any) break }
    const to = out[m], C = col ? lin(col) : WHITE, w = view[v](s), id = P.map(p => { const [o, d] = w(p), q = hit(o, d, 3); if (!q) return -1; const n = nrm(...q); return to.vert(q.map((x, i) => x + n[i] * lift), n, C) });
    for (const [a, b, d] of F) { const t = [id[a], id[b], id[d]]; if (t.includes(-1)) continue; const q = t.map(i => to.p.slice(i * 3, i * 3 + 3)), N = to.n.slice(t[0] * 3, t[0] * 3 + 3), g = new T.Vector3(...q[1]).sub(new T.Vector3(...q[0])).cross(new T.Vector3(...q[2]).sub(new T.Vector3(...q[0]))); g.dot(new T.Vector3(...N)) < 0 ? to.i.push(t[0], t[2], t[1]) : to.i.push(...t) } };
  // window openings: outlines cut right through the body, [which way they face, outline]
  const cuts = [], FACE = { side: s => [([x, y, z]) => [z, y], ([a]) => a * s > .25], top: () => [([x, y, z]) => [x, z], ([, b], p) => b > .2 && p[1] > c.belt - .15], back: () => [([x, y, z]) => [x, y], ([, , d], p) => d < -.2 && p[1] > c.belt - .15], front: () => [([x, y, z]) => [x, y], ([, , d]) => d > .3] };
  FACE.cab = FACE.back;
  const hull = p => { const q = p.map(v => v.slice(0, 2)).sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), go = l => { const h = []; for (const v of l) { while (h.length > 1 && x(h.at(-2), h.at(-1), v) <= 1e-9) h.pop(); h.push(v) } h.pop(); return h }; return [...go(q), ...go(q.slice().reverse())] }; // anticlockwise
  const open = (v, s, pane) => { let h = hull(pane); h = h.filter((p, i) => { const q = h[(i + h.length - 1) % h.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .012 }); const [flat, faces] = FACE[v](s); cuts.push({ flat, faces, h: grow(h, .01), x0: Math.min(...h.map(p => p[0])) - .02, x1: Math.max(...h.map(p => p[0])) + .02, y0: Math.min(...h.map(p => p[1])) - .02, y1: Math.max(...h.map(p => p[1])) + .02 }) };
  const subtract = (b, { flat, faces, h, x0, x1, y0, y1 }) => { const F = b.map(flat); if (F.every(p => p[0] < x0) || F.every(p => p[0] > x1) || F.every(p => p[1] < y0) || F.every(p => p[1] > y1)) return [b]; const m = [0, 1, 2].map(i => b.reduce((a, p) => a + p[i], 0) / b.length); if (!faces(nrm(...m), m)) return [b];
    const o = []; let rest = b; for (let i = 0; i < h.length && rest.length > 2; i++) { const a = h[i], e = h[(i + 1) % h.length], g = p => { const q = flat(p); return (e[0] - a[0]) * (q[1] - a[1]) - (e[1] - a[1]) * (q[0] - a[0]) }, inn = [], off = []; rest.forEach((p, j) => { const q = rest[(j + 1) % rest.length], gp = g(p), gq = g(q); (gp >= 0 ? inn : off).push(p); if (gp * gq < 0) { const w = gp / (gp - gq), x = p.map((v, k) => v + (q[k] - v) * w); inn.push(x); off.push(x) } }); if (off.length > 2) o.push(off); rest = inn } return rest.length > 2 ? o : [b] };
  // body: rays fan out from a line down the middle of the car, closed by a half sphere of rays at each end
  const shell = (lining = 0) => { const cy = c.core, E = L - .75, mid = Math.round(2 * E / (c.lo ? .3 : lining ? .22 : c.seg || .09)), cap = c.lo || lining ? 5 : 11, A = c.lo || lining ? 24 : c.rays || 44, rows = []; for (let k = 0; k <= cap; k++) rows.push([E, Math.PI / 2 * (1 - k / cap)]); for (let k = 1; k < mid; k++) rows.push([E - 2 * E * k / mid, 0]); for (let k = 0; k <= cap; k++) rows.push([-E, -Math.PI / 2 * k / cap]);
    const V = rows.map(([z, t]) => { const r = []; for (let k = 0; k < A; k++) { const a = k / A * 2 * Math.PI, d = [Math.cos(t) * Math.sin(a), Math.cos(t) * Math.cos(a), Math.sin(t)], p = hit([0, cy, z], d, 2.3); r.push(p) } return r }), R = c.r + .055, M = out[lining ? 'plain' : c.mat || 'paint'], skin = lining ? lin(c.lining || '#26272a') : c.col ? lin(c.col) : WHITE, tri = (a, b, d) => { // trim the wheel openings cleanly
      let poly = [a, b, d]; for (const q of c.ax) { if (!poly.length) return; const g = p => Math.abs(p[0]) < .45 ? 1 : Math.hypot(p[2] - q, p[1] - c.r) - R, o = []; for (let i = 0; i < poly.length; i++) { const s = poly[i], t = poly[(i + 1) % poly.length], gs = g(s), gt = g(t); if (gs >= 0) o.push(s); if (gs * gt < 0) { const w = gs / (gs - gt); o.push([0, 1, 2].map(j => s[j] + (t[j] - s[j]) * w)) } } poly = o }
      let bits = [poly]; if (poly.length && !c.lo) for (const q of cuts) bits = bits.flatMap(b => subtract(b, q)); for (const b of bits) { const id = b.map(p => { const k = p.map(v => Math.round(v * 2e4)).join(); return ids.get(k) ?? (ids.set(k, lining ? (q => M.vert(p.map((v, i) => v - q[i] * lining), q.map(v => -v), skin))(nrm(...p)) : M.vert(p, nrm(...p), skin)), ids.get(k)) }); for (let i = 1; i < id.length - 1; i++) if (id[0] !== id[i] && id[i] !== id[i + 1] && id[0] !== id[i + 1]) lining ? M.i.push(id[0], id[i + 1], id[i]) : M.i.push(id[0], id[i], id[i + 1]) } }, ids = new Map();
    for (let i = 0; i < V.length - 1; i++) for (let k = 0; k < A; k++) { const q = (k + 1) % A, a = V[i][k], b = V[i][q], d = V[i + 1][k], g = V[i + 1][q]; const off = (p, q) => Math.abs(f((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2)); // split each panel along the line that lies closer to the body, so edges running across it stay smooth
      if (off(a, g) < off(b, d) - 1e-6) { tri(a, b, g); tri(a, g, d) } else { tri(a, b, d); tri(b, g, d) } } };
  /** a window: a dark rubber edge, glass, and an opening behind it (from a distance, dark glass on the body) */
  const glaze = (v, s, pane, edge, glass = 'vpane') => { if (edge) lay(v, s, edge, 'plain', TRIM, .006, c.lo ? [] : [pane]); lay(v, s, pane, c.lo ? 'vglass' : glass, c.lo ? 0 : c.tint, .01); if (!c.lo) open(v, s, pane) };
  const sides = (poly, ...a) => { lay('side', 1, poly, ...a); lay('side', -1, poly, ...a) }, corner = (v, poly, ...a) => { lay(v, 1, poly, ...a); lay(v, -1, poly, ...a) }, pair = (v, poly, ...a) => { lay(v, 1, poly, ...a); lay(v, 1, poly.map(([x, y]) => [-x, y]), ...a) }, half = (v, poly, ...a) => lay(v, 1, mirror(poly), ...a);
  const ribbon = (pts, w) => { const a = [], b = []; pts.forEach((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1; a.push([p[0] - dy / l * w / 2, p[1] + dx / l * w / 2]); b.push([p[0] + dy / l * w / 2, p[1] - dx / l * w / 2]) }); return [...a, ...b.reverse()] };
  const fillet = (p, r) => p.flatMap((b, i) => { const a = p[(i + p.length - 1) % p.length], d = p[(i + 1) % p.length], go = q => { const l = Math.hypot(q[0] - b[0], q[1] - b[1]), k = Math.min(r, l * .45) / l; return [b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k] }, s = go(a), e = go(d); return [0, .25, .5, .75, 1].map(t => [0, 1].map(j => (1 - t) ** 2 * s[j] + 2 * t * (1 - t) * b[j] + t * t * e[j])) });
  return { f, hit, out, lay, glaze, shell, sides, corner, pair, half, ribbon, fillet, L, lo: c.lo, hw: c.w / 2 };
}

/* ---- wheels ---- */
function wheel(X, G, x, z, r, spokes, lo, rim = '#9ba0a4') {
  const s = Math.sign(x), w = .2, q = new T.Matrix4().makeRotationZ(-s * Math.PI / 2).setPosition(x, r, z), lathe = (pts, col, to = X) => to.add(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), lo ? 12 : 30), col, q), h = w / 2, R = r * .69;
  lathe([[R, -h + .02], [r * .93, -h], [r, -h + .03], [r, h - .035], [r * .965, h - .008], [r * .86, h], [R + .008, h - .012]], '#141516'); lathe([[R + .01, h - .012], [R, h - .004], [R - .022, h - .016], [R - .03, h - .07]], rim, G); lathe([[R, h - .09], [.02, h - .085]], '#1b1d1f');
  if (lo) { lathe([[R - .03, h - .05], [.001, h - .05]], '#75797c'); return } for (let k = 0; k < spokes; k++) { const a = k / spokes * 2 * Math.PI, b = new T.BoxGeometry(.05, .03, R - .05); b.translate(0, h - .034, R / 2 + .012); b.rotateY(a); b.applyMatrix4(q); G.add(b, rim) } lathe([[.075, h - .03], [.07, h - .01], [.001, h - .006]], rim, G);
}

/** lettering on both sides, reading the right way round */
export function word(k, t, z0, y0, h, w, col = '#131417') { for (const s of [1, -1]) [...t].forEach((ch, i) => { for (const [a, b, d, e] of GLYPH[ch] || []) { const u = h / 6, at = (x, y) => [z0 - s * ((i * 5.6 + x - (t.length * 5.6 - 1.6) / 2) * u), y0 + y * u]; k.lay('side', s, k.ribbon([at(a, b), at(d, e)], w), 'plain', col, .006) } }) }

const RED = '#740a08', TRIM = '#121416', LINE = '#08090a', HEAD = '#f1f4f4', PLATE = '#e9e2c4';
export function finish(k, c) { // body, wheels, wells, underside, plates
  k.shell();
  const { out: { gloss: G, plain: X } } = k, hw = c.w / 2; for (const s of [-1, 1]) for (const z of c.ax) { (c.wheel || wheel)(X, G, s * (hw - .125), z, c.r, c.spokes || 5, c.lo); const w = new T.CylinderGeometry(c.r + .057, c.r + .057, .3, 20, 1, true, .06, Math.PI - .12); w.index.array.reverse(); { const n = w.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] *= -1 } w.rotateZ(Math.PI / 2); X.add(w, '#0a0b0c', new T.Matrix4().makeTranslation(s * (hw - .2), c.r, z)); X.add(new T.CircleGeometry(c.r + .057, 20, -.15, Math.PI + .3), '#0a0b0c', new T.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * (hw - .34), c.r, z)) }
  X.box(0, .2, 0, hw * 1.5, .06, c.l * .82, '#0b0c0d');
}
export const done = k => Object.entries(k.out).filter(([, m]) => m.i.length).map(([m, g]) => ({ g: g.geo(), m }));

const grow = (p, d) => { const a = Math.sign(T.ShapeUtils.area(p.map(q => new T.Vector2(...q)))), n = p.length; return p.map((b, i) => { const u = p[(i + n - 1) % n], v = p[(i + 1) % n], e = (s, t) => { const x = t[0] - s[0], y = t[1] - s[1], l = Math.hypot(x, y); return [y / l * a, -x / l * a] }, m = e(u, b), o = e(b, v), k = d / Math.max(.4, 1 + m[0] * o[0] + m[1] * o[1]); return [b[0] + (m[0] + o[0]) * k, b[1] + (m[1] + o[1]) * k] }) };
/* ---- 12 m low-floor electric bus. door: the side its doors are on, 1 for x > 0 ---- */
const BUS = { l: 12.1, w: 2.55, r: .48, ax: [3.5, -2.8], belt: 1.4, taper: 0, crown: .02, core: 1.6, round: .2, seg: .3, cut: .45, mat: 'paint', col: '#1c3170', lining: '#a9adb0',
  side: [[5.7, .3], [5.95, .38], [6.03, .6], [6.05, 1.1], [5.99, 1.6], [5.83, 2.5], [5.72, 2.92], [5.5, 3.06], [5, 3.11], [-5.6, 3.11], [-5.9, 3.05], [-6, 2.9], [-6.05, 1.5], [-6.05, .7], [-5.98, .4], [-5.8, .3], [0, .29]],
  plan: [[0, 6.05], [.6, 6.02], [1, 5.86], [1.2, 5.5], [1.27, 5], [1.275, 4], [1.275, -5.5], [1.26, -5.85], [1.15, -6], [.8, -6.05], [0, -6.05]],
  front: [[0, .12], [1.15, .12], [1.25, .32], [1.275, .7], [1.275, 1.4], [1.25, 2.4], [1.22, 2.85], [1.1, 3.25], [0, 3.35]] };
/** colours of our own bus */
const OURS = { back: '#152c70', skirt: '#10193a', seams: '#0d1a44', pods: '#1f3678', vents: '#142a66', grille: '#0b1534', seat: '#2c4f9e' };
export function bus(o = {}) {
  const look = OURS;
  const c = { ...BUS, ...o }, k = make(c), { sides, corner, half, pair, ribbon, fillet, lay } = k, G = 'gloss', { gloss: Q, plain: X } = k.out, D = c.door, rect = (a, y, b, z) => [[a, y], [b, y], [b, z], [a, z]];
  const holes = { 1: [], [-1]: [] }; // panes, set into one dark glazed band
  const pane = (s, a, b, y0 = 1.32, y1 = 2.58) => { const p = fillet(rect(a, y0, b, y1), .05); holes[s].push(p); k.glaze('side', s, p) };
  const doors = [[4.95, 3.9 + .2], [.62, -.72]]; for (const s of [-1, 1]) { const stops = s === D ? [[3.95, 2.35], [2.28, .72], [-.82, -2.1], [-2.17, -3.6], [-3.67, -5.4]] : [[5.38, 4.1], [4.02, 2.5], [2.43, .92], [.85, -.66], [-.73, -2.24], [-2.31, -3.82], [-3.89, -5.4]]; for (const [a, b] of stops) pane(s, a, b); if (s === D) { pane(s, 5.4, 5.02);
      for (const [a, b] of doors) { const m = (a + b) / 2, l = [[a - .05, m + .03], [m - .03, b + .05]].map(([p, q]) => fillet(rect(p, .5, q, 2.55), .06)); lay('side', s, rect(a, .36, b, 2.7), 'plain', '#0d0f12', .008, c.lo ? [] : l); for (const p of l) { holes[s].push(p); k.glaze('side', s, p) } if (!c.lo) for (const q of [m + .09, m - .09]) lay('side', s, rect(q + .015, .9, q - .015, 1.9), G, '#c9a93a', .018) } } const top = [[5.5, 1.24], [5.5, 2.66], [-5.55, 2.66], [-5.55, 1.24]]; lay('side', s, fillet(top, .12), 'plain', '#0d0f12', .005, c.lo ? [] : holes[s].map(p => p.map(([z, y]) => [z, Math.max(y, 1.26)]))) }
  // livery: sky and gold swoosh towards the back, lettering in white
  {
    const sw = (z, w, col) => sides([[z, .36], [z - w, .36], [z - w - .78, 1.23], [z - .78, 1.23]], G, col, .006); sw(-3.42, .22, '#6fb4e6'); sw(-3.72, .34, '#e59a2c'); sw(-4.14, .1, '#e9edf0'); if (!c.lo) { word(k, 'ELECTRIC', 1.8, .84, .2, .036, '#f0f3f5'); word(k, 'BUS', 1.8, .54, .2, .036, '#9fd0f2') }
    sides(rect(5.45, 2.76, -5.5, 2.79), G, '#6fb4e6', .005);
  }
  // front: one big screen with the route above it, lights, bumper
  k.glaze('front', 1, mirror([[0, 2.55], [1.06, 2.52], [1.11, 1.3], [1.02, 1.2], [0, 1.17]]), mirror([[0, 2.98], [1.02, 2.94], [1.17, 2.75], [1.19, 1.22], [1.1, 1.12], [0, 1.08]])); half('front', [[0, 2.88], [.82, 2.86], [.82, 2.66], [0, 2.67]], 'plain', '#101113', .012); 
  for (let i = 0; i < 9; i++) if (i !== 2) lay('front', 1, [[.66 - i * .15, 2.83], [.56 - i * .15, 2.83], [.56 - i * .15, 2.7], [.66 - i * .15, 2.7]], G, '#ffb52e', .016);
  if (!c.lo) for (const x of [-.55, .35]) lay('front', 1, ribbon([[x, 1.2], [x + .5, 1.42]], .025), 'plain', LINE, .02); corner('nose', fillet([[.0 + .78, .98], [1.02, 1], [1.05, .78], [.8, .74]], .03), G, HEAD, .01); corner('nose', fillet([[.82, .69], [1.02, .7], [1.02, .62], [.82, .6]], .02), G, '#e59a2c', .01); half('front', rect(0, .56, .95, .36), G, TRIM, .008); half('front', rect(0, .74, .2, .62), G, PLATE, .012);
  // back: engine grille, window, lamps
  k.glaze('back', 1, mirror([[0, 2.56], [.94, 2.56], [.94, 2.01], [0, 2.01]]), mirror([[0, 2.62], [1, 2.62], [1, 1.95], [0, 1.95]])); half('back', [[0, 1.75], [.78, 1.75], [.78, .95], [0, .95]], G, look.back, .006); if (!c.lo) for (let i = 0; i < 8; i++) half('back', rect(0, 1.69 - i * .09, .72, 1.66 - i * .09), 'plain', look.grille, .01); for (const [y, col] of [[1.62, RED], [1.38, '#e59a2c'], [1.14, RED]]) pair('back', fillet([[.95, y + .09], [1.13, y + .09], [1.13, y - .09], [.95, y - .09]], .04), G, col, .01); half('back', rect(0, .6, 1.05, .4), G, TRIM, .008); half('back', rect(0, .8, .2, .68), G, PLATE, .012);
  sides(rect(3.5 - .62, .46, -2.8 + .62, .33), G, look.skirt, .006); if (!c.lo) { for (const z of [5.2, 2.6, .8, -1.2, -3.95, -5.2]) sides(ribbon([[z, 1.22], [z, .4]], .012), 'plain', look.seams, .005); for (const z of [4.6, -1.6, -4.9]) sides(rect(z, .66, z - .09, .62), G, '#e59a2c', .01) }
  // roof: battery pod with a sloped lid and the air conditioner
  const pod = (z, l, w, h, col) => { const g = new T.BoxGeometry(w, h, l, 1, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * .86); p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * .25) } const f = g.toNonIndexed(); f.computeVertexNormals(); Q.add(f, col, new T.Matrix4().makeTranslation(0, 3.08 + h / 2, z)) }; pod(1.3, 4.6, 2, .2, look.pods); pod(-3.2, 2.8, 1.9, .28, '#c9ced1'); if (!c.lo) { for (const z of [-3.9, -3.2, -2.5]) X.add(new T.CylinderGeometry(.24, .24, .02, 18), '#2a2e31', new T.Matrix4().makeTranslation(0, 3.37, z)); for (const z of [.2, 1.3, 2.4]) X.box(0, 3.325, z, 1.7, .006, .02, look.vents); X.box(0, 3.13, 4.7, .7, .05, .7, look.pods) }
  for (const s of [-1, 1]) { X.add(new T.TubeGeometry(new T.CatmullRomCurve3([[1.12, 2.86, 5.5], [1.3, 2.9, 5.85], [1.42, 2.72, 6.02]].map(([x, y, z]) => new T.Vector3(s * x, y, z))), 8, .022, 6), '#15181c'); Q.add(new T.SphereGeometry(1, 12, 8), '#15181c', new T.Matrix4().compose(new T.Vector3(s * 1.43, 2.42, 6.02), new T.Quaternion(), new T.Vector3(.11, .28, .08))) }
  if (!c.lo) { // inside: pale lining, floor, lights, seats in pairs, poles, passengers and the driver
    k.shell(.04); X.box(0, .42, 0, 2.3, .04, 11.6, '#4b5056'); for (const s of [-1, 1]) X.box(s * .5, 2.78, 0, .12, .02, 10.5, '#f5f2df');
    for (let z = -5; z < 3.3; z += .82) for (const s of [-1, 1]) { if (s === D && doors.some(([a, b]) => z < a + .35 && z > b - .5)) continue; const y = z < -1.6 ? .95 : .85; for (const q of [.55, .98]) { X.box(s * q, y, z, .41, .09, .42, look.seat).box(s * q, y + .36, z - .22, .41, .66, .06, look.seat, -.12).box(s * q, y - .22, z, .06, .4, .3, '#777d81'); place(X, s * (q - .14), y - .42, z - .03, 1, .32, 0, .94) } X.add(new T.CylinderGeometry(.016, .016, 1.9, 6), '#e0b52c', new T.Matrix4().makeTranslation(s * .33, 1.75, z - .25)) }
    X.box(0, 1.02, 5.35, 2.2, .3, .5, '#1d1f22').box(.62, 1, 4.55, .5, .1, .48, '#26282c').box(.62, 1.36, 4.3, .5, .7, .1, '#26282c').box(.62, 1.5, 4.05, 1, 1.6, .03, '#55595d'); X.add(new T.TorusGeometry(.23, .018, 6, 20), '#101113', new T.Matrix4().makeRotationX(-1.05).setPosition(.62, 1.26, 5.02)); place(X, .62, .6, 4.58) }
  finish(k, { ...c, spokes: 10 }); return done(k);
}
/** our own bus, near to and, as name_lo, from a distance. bus has its doors on the right of the vehicle, busL on the left. The other vehicles are in carmodels.js. */
export const buses = () => ({ bus: bus({ door: -1 }), bus_lo: bus({ door: -1, lo: 1 }), busL: bus({ door: 1 }), busL_lo: bus({ door: 1, lo: 1 }) });
