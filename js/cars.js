// Cars. The body is one smooth solid: where a side outline, a plan outline and a front outline overlap, with
// rounded edges. Windows, lights, trim, panel gaps and lettering are flat outlines laid onto that solid.
// Axes: x right, y up, z forward, metres, wheels on y = 0. Outlines are [z, y] from the side, [x, z] from above
// and [x, y] from the back or front; only the x > 0 half is given where a shape is symmetrical.
import * as T from 'three';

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
  for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) { const x = x0 + i * h, y = y0 + j * h; let d = 1e9, s = 1; for (let k = 0; k < n; k++) { const [ax, ay] = poly[k], [bx, by] = poly[(k + 1) % n], ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), qx = x - ax - ex * t, qy = y - ay - ey * t; d = Math.min(d, qx * qx + qy * qy); if ((ay > y) !== (by > y) && x < ax + (y - ay) * ex / ey) s = -s } D[j * w + i] = s * Math.sqrt(d) }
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
  geo() { const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g } }

const WHITE = [1, 1, 1], lin = h => new T.Color(h).toArray();
/** builder for one car: body, then outlines laid on it */
function make(c) {
  const f = solid(c), e = .012, out = { paint: new Mesh(), vglass: new Mesh(), gloss: new Mesh(), plain: new Mesh() }, L = c.l / 2;
  const nrm = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), d = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, d) || 1; return [a / l, b / l, d / l] };
  const hit = (o, d, far) => { let a = 0, b = far; o = o.slice(); for (let i = 0; i < 25 && f(o[0], o[1], o[2]) > -.002; i++) { if (Math.abs(d[0]) < .9) o[0] *= .985; else o[1] += (c.core - o[1]) * .03; if (i === 24) return null } // an outline that runs past the edge stops at the edge
    const g = m => f(o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m); let fa = -1, fb = 1; for (let i = 0; i < 11; i++) { const m = (a + b) / 2, v = g(m); v < 0 ? (a = m, fa = v) : (b = m, fb = v) } a += (b - a) * (fa / (fa - fb)); return [o[0] + d[0] * a, o[1] + d[1] * a, o[2] + d[2] * a] };
  // body: rays fan out from a line down the middle of the car, closed by a half sphere of rays at each end
  { const cy = c.core, E = L - .75, mid = Math.round(2 * E / (c.lo ? .3 : .09)), cap = c.lo ? 5 : 11, A = c.lo ? 20 : 44, rows = []; for (let k = 0; k <= cap; k++) rows.push([E, Math.PI / 2 * (1 - k / cap)]); for (let k = 1; k < mid; k++) rows.push([E - 2 * E * k / mid, 0]); for (let k = 0; k <= cap; k++) rows.push([-E, -Math.PI / 2 * k / cap]);
    const V = rows.map(([z, t]) => { const r = []; for (let k = 0; k < A; k++) { const a = k / A * 2 * Math.PI, d = [Math.cos(t) * Math.sin(a), Math.cos(t) * Math.cos(a), Math.sin(t)], p = hit([0, cy, z], d, 1.6); r.push(p) } return r }), R = c.r + .055, M = out.paint, tri = (a, b, d) => { // trim the wheel openings cleanly
      let poly = [a, b, d]; for (const q of c.ax) { if (!poly.length) return; const g = p => Math.abs(p[0]) < .45 ? 1 : Math.hypot(p[2] - q, p[1] - c.r) - R, o = []; for (let i = 0; i < poly.length; i++) { const s = poly[i], t = poly[(i + 1) % poly.length], gs = g(s), gt = g(t); if (gs >= 0) o.push(s); if (gs * gt < 0) { const w = gs / (gs - gt); o.push([0, 1, 2].map(j => s[j] + (t[j] - s[j]) * w)) } } poly = o }
      const id = poly.map(p => { const k = p.map(v => Math.round(v * 2e4)).join(); return ids.get(k) ?? (ids.set(k, M.vert(p, nrm(...p), WHITE)), ids.get(k)) }); for (let i = 1; i < id.length - 1; i++) if (id[0] !== id[i] && id[i] !== id[i + 1] && id[0] !== id[i + 1]) M.i.push(id[0], id[i], id[i + 1]) }, ids = new Map();
    for (let i = 0; i < V.length - 1; i++) for (let k = 0; k < A; k++) { const q = (k + 1) % A, a = V[i][k], b = V[i][q], d = V[i + 1][k], g = V[i + 1][q]; tri(a, b, d); tri(b, g, d) } }
  // an outline seen from one side, laid on the body
  const view = { side: s => ([z, y]) => [[0, y, z], [s, 0, 0]], back: () => ([x, y]) => [[x, y, -L + .7], [0, 0, -1]], front: () => ([x, y]) => [[x, y, L - .8], [0, 0, 1]], top: () => ([x, z]) => [[x, .75, z], [0, 1, 0]], // corners are seen turning round the car: [angle from straight back or ahead in radians, y]
    tail: s => ([t, y]) => [[0, y, -L + .8], [s * Math.sin(t), 0, -Math.cos(t)]], nose: s => ([t, y]) => [[0, y, L - .8], [s * Math.sin(t), 0, Math.cos(t)]] };
  const lay = (v, s, poly, m, col, lift = .004) => { const V2 = poly.map(p => new T.Vector2(p[0], p[1])); if (T.ShapeUtils.area(V2) < 0) V2.reverse(); let P = V2.map(p => [p.x, p.y]), F = T.ShapeUtils.triangulateShape(V2, []); const cut = c.lo ? .4 : .13;
    for (let pass = 0; pass < 7; pass++) { const key = new Map(), half = (a, b) => { if (Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) < cut) return -1; const k = a < b ? a + '_' + b : b + '_' + a; if (!key.has(k)) { key.set(k, P.length); P.push([(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2]) } return key.get(k) }, N = []; let any = false;
      for (const [a, b, d] of F) { const x = half(a, b), y = half(b, d), z = half(d, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (n) any = true; if (n === 3) N.push([a, x, z], [x, b, y], [z, y, d], [x, y, z]); else if (!n) N.push([a, b, d]); else { const r = [a]; if (x >= 0) r.push(x); r.push(b); if (y >= 0) r.push(y); r.push(d); if (z >= 0) r.push(z); const st = x >= 0 ? 1 : y >= 0 ? (r.indexOf(y)) : r.indexOf(z); for (let i = 1; i < r.length - 1; i++) N.push([r[st], r[(st + i) % r.length], r[(st + i + 1) % r.length]]) } } F = N; if (!any) break }
    const to = out[m], C = col ? lin(col) : WHITE, w = view[v](s), id = P.map(p => { const [o, d] = w(p), q = hit(o, d, 2.2); if (!q) return -1; const n = nrm(...q); return to.vert(q.map((x, i) => x + n[i] * lift), n, C) });
    for (const [a, b, d] of F) { const t = [id[a], id[b], id[d]]; if (t.includes(-1)) continue; const q = t.map(i => to.p.slice(i * 3, i * 3 + 3)), N = to.n.slice(t[0] * 3, t[0] * 3 + 3), g = new T.Vector3(...q[1]).sub(new T.Vector3(...q[0])).cross(new T.Vector3(...q[2]).sub(new T.Vector3(...q[0]))); g.dot(new T.Vector3(...N)) < 0 ? to.i.push(t[0], t[2], t[1]) : to.i.push(...t) } };
  const sides = (poly, ...a) => { lay('side', 1, poly, ...a); lay('side', -1, poly, ...a) }, corner = (v, poly, ...a) => { lay(v, 1, poly, ...a); lay(v, -1, poly, ...a) }, pair = (v, poly, ...a) => { lay(v, 1, poly, ...a); lay(v, 1, poly.map(([x, y]) => [-x, y]), ...a) }, half = (v, poly, ...a) => lay(v, 1, mirror(poly), ...a);
  const ribbon = (pts, w) => { const a = [], b = []; pts.forEach((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1; a.push([p[0] - dy / l * w / 2, p[1] + dx / l * w / 2]); b.push([p[0] + dy / l * w / 2, p[1] - dx / l * w / 2]) }); return [...a, ...b.reverse()] };
  const fillet = (p, r) => p.flatMap((b, i) => { const a = p[(i + p.length - 1) % p.length], d = p[(i + 1) % p.length], go = q => { const l = Math.hypot(q[0] - b[0], q[1] - b[1]), k = Math.min(r, l * .45) / l; return [b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k] }, s = go(a), e = go(d); return [0, .25, .5, .75, 1].map(t => [0, 1].map(j => (1 - t) ** 2 * s[j] + 2 * t * (1 - t) * b[j] + t * t * e[j])) });
  return { f, hit, out, lay, sides, corner, pair, half, ribbon, fillet, L };
}

/* ---- wheels ---- */
function wheel(X, G, x, z, r, spokes, lo, rim = '#b9bdc0') {
  const s = Math.sign(x), w = .2, q = new T.Matrix4().makeRotationZ(-s * Math.PI / 2).setPosition(x, r, z), lathe = (pts, col, to = X) => to.add(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), lo ? 12 : 30), col, q), h = w / 2, R = r * .69;
  lathe([[R, -h + .02], [r * .93, -h], [r, -h + .03], [r, h - .035], [r * .965, h - .008], [r * .86, h], [R + .008, h - .012]], '#141516'); lathe([[R + .01, h - .012], [R, h - .004], [R - .022, h - .016], [R - .03, h - .07]], rim, G); lathe([[R, h - .09], [.02, h - .085]], '#1b1d1f');
  if (lo) { lathe([[R - .03, h - .05], [.001, h - .05]], '#75797c'); return } for (let k = 0; k < spokes; k++) { const a = k / spokes * 2 * Math.PI, b = new T.BoxGeometry(.05, .03, R - .05); b.translate(0, h - .034, R / 2 + .012); b.rotateY(a); b.applyMatrix4(q); G.add(b, rim) } lathe([[.075, h - .03], [.07, h - .01], [.001, h - .006]], rim, G);
}
/* letters as strokes on a 4 wide, 6 high cell */
const GLYPH = { N: [[0, 0, 0, 6], [0, 6, 4, 0], [4, 0, 4, 6]], Y: [[0, 6, 2, 3], [4, 6, 2, 3], [2, 3, 2, 0]], C: [[4, 6, 0, 6], [0, 6, 0, 0], [0, 0, 4, 0]], T: [[0, 6, 4, 6], [2, 6, 2, 0]], A: [[0, 0, 2, 6], [2, 6, 4, 0], [1, 2, 3, 2]], X: [[0, 0, 4, 6], [0, 6, 4, 0]], I: [[2, 0, 2, 6]] };

const RED = '#8e1512', TRIM = '#121416', LINE = '#08090a', HEAD = '#f1f4f4', CHROME = '#c9cdd0', PLATE = '#e9e2c4';
function finish(k, c) { // wheels, wells, underside, plates
  const { out: { gloss: G, plain: X } } = k, hw = c.w / 2; for (const s of [-1, 1]) for (const z of c.ax) { wheel(X, G, s * (hw - .125), z, c.r, c.spokes || 5, c.lo); const w = new T.CylinderGeometry(c.r + .057, c.r + .057, .3, 20, 1, true, .06, Math.PI - .12); w.index.array.reverse(); { const n = w.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] *= -1 } w.rotateZ(Math.PI / 2); X.add(w, '#0a0b0c', new T.Matrix4().makeTranslation(s * (hw - .2), c.r, z)); X.add(new T.CircleGeometry(c.r + .057, 20, -.15, Math.PI + .3), '#0a0b0c', new T.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * (hw - .34), c.r, z)) }
  X.box(0, .2, 0, hw * 1.5, .06, c.l * .82, '#0b0c0d');
}
const done = k => Object.entries(k.out).filter(([, m]) => m.i.length).map(([m, g]) => ({ g: g.geo(), m }));

/* ---- a five-door hybrid hatchback with a split rear window ---- */
const HATCH = { l: 4.46, w: 1.75, r: .318, ax: [1.33, -1.37], belt: .93, taper: .13, nose: .03, crown: .07, core: .68, round: .1,
  side: [[1.95, .2], [2.14, .27], [2.22, .42], [2.225, .56], [2.16, .68], [1.98, .8], [1.6, .925], [1.12, 1.045], [.62, 1.275], [.2, 1.43], [-.15, 1.49], [-.5, 1.49], [-1, 1.435], [-1.5, 1.315], [-1.86, 1.195, 1], [-1.9, 1.15, 1], [-2.02, .97], [-2.1, .86], [-2.19, .76], [-2.225, .6], [-2.215, .42], [-2.13, .27], [-1.95, .2], [0, .19]],
  plan: [[0, 2.23], [.3, 2.215], [.55, 2.14], [.74, 1.96], [.845, 1.6], [.873, 1.1], [.875, 0], [.873, -1.2], [.85, -1.7], [.79, -2.03], [.6, -2.17], [.3, -2.22], [0, -2.23]],
  front: [[0, .1], [.7, .1], [.8, .2], [.855, .4], [.875, .6], [.868, .8], [.835, .93], [.77, 1.1], [.665, 1.34], [.6, 1.5], [.52, 1.75], [0, 1.8]] };
function hatch(o = {}) {
  const c = { ...HATCH, ...o }, k = make(c), { sides, corner, pair, half, ribbon, fillet } = k, sm = (p, n = 6) => spline(p, n);
  // side glass: one dark band, then panes
  const top = [[.86, 1.075], [.5, 1.255], [.16, 1.375], [-.2, 1.425], [-.6, 1.42], [-1.05, 1.355], [-1.45, 1.24], [-1.62, 1.16]], low = [[-1.6, 1.11], [-1.2, 1.045], [-.5, .985], [.2, .965], [.86, 1.02]]; sides([...sm(top), ...sm(low)], 'plain', TRIM, .006);
  sides(fillet([[.56, 1.02], [.5, 1.215], [.16, 1.345], [-.24, 1.392], [-.24, .99], [.3, .985]], .05), 'vglass', 0, .01); sides(fillet([[-.33, .995], [-.33, 1.39], [-.62, 1.385], [-1, 1.325], [-1.06, 1.05], [-.7, 1.01]], .05), 'vglass', 0, .01); sides(fillet([[-1.13, 1.065], [-1.09, 1.3], [-1.38, 1.22], [-1.52, 1.145], [-1.4, 1.1]], .03), 'vglass', 0, .01); sides(fillet([[.64, 1.035], [.6, 1.16], [.8, 1.06]], .03), 'vglass', 0, .01);
  // windscreen; rear window in two panes, divided by the spoiler
  half('top', fillet([[0, 1.1], [.69, .93], [.53, .22], [0, .27]], .05).filter(p => p[0] >= 0), 'plain', TRIM, .006); half('top', [[0, 1.05], ...fillet([[.645, .9], [.5, .27]], .0).filter((_, i) => i % 5 === 2), [0, .31]], 'vglass', 0, .01);
  half('top', [[0, -.98], [.5, -1.02], [.555, -1.1], [.6, -1.74], [.55, -1.8], [0, -1.83]], 'plain', TRIM, .006); half('top', [[0, -1.03], [.47, -1.07], [.505, -1.12], [.55, -1.71], [.51, -1.755], [0, -1.78]], 'vglass', 0, .01);
  half('back', [[0, 1.135], [.61, 1.115], [.665, 1.07], [.645, .975], [.56, .945], [0, .935]], 'plain', TRIM, .006); half('back', [[0, 1.11], [.55, 1.09], [.6, 1.06], [.585, .99], [.53, .97], [0, .96]], 'vglass', 0, .01);
  // tail lights: tall, on the corners, wrapping onto the side
  corner('tail', spline([[.72, 1.095, 1], [1, 1.085], [1.19, .99], [1.13, .84], [.98, .71], [.9, .645, 1], [.72, .655, 1], [.73, .8], [.75, .95]], 4, true), 'gloss', '#c3b1ae', .009); corner('tail', fillet([[.76, 1.075], [.99, 1.065], [1.05, .93], [.77, .92]], .03), 'gloss', RED, .013); corner('tail', fillet([[.76, .74], [.97, .74], [.89, .665], [.745, .67]], .02), 'gloss', RED, .013);
  corner('nose', spline([[.6, .66, 1], [.72, .755], [1.05, .86], [1.42, .905, 1], [1.28, .8], [1, .7], [.75, .625, 1]], 4, true), 'gloss', HEAD, .009); corner('nose', spline([[.82, .735], [.95, .785], [1.08, .775], [.97, .725]], 4, true), 'gloss', '#30363b', .013);
  // bumpers, sills and grille in dark trim
  half('back', [[0, .31], [.5, .31], [.62, .285], [.64, .22], [0, .2]], 'gloss', TRIM, .004); half('front', [[0, .47], [.62, .44], [.7, .34], [.55, .26], [0, .25]], 'gloss', TRIM, .005); half('front', [[0, .63], [.4, .625], [.44, .595], [0, .58]], 'gloss', TRIM, .005); sides([[.93, .33], [-.96, .33], [-.96, .235], [.93, .235]], 'gloss', TRIM, .005); sides(ribbon([[.86, .47], [-.9, .5]], .045), 'gloss', o.taxi ? TRIM : '#26292b', .008);
  // panel gaps
  const gap = (v, p, w = .011) => c.lo ? 0 : (v === 'side' ? sides : v === 'mid' ? (q => k.lay('top', 1, q, 'plain', LINE, .005)) : (q, ...a) => pair(v, q, ...a))(ribbon(p, w), 'plain', LINE, .005);
  gap('side', sm([[.82, 1.02], [.9, .86], [.88, .6], [.84, .34]])); gap('side', [[-.285, .98], [-.3, .7], [-.28, .34]]); gap('side', sm([[-1.1, 1.05], [-1.0, .84], [-.93, .66], [-.98, .5]])); gap('side', [[.82, .36], [-.92, .36]], .008); gap('side', sm([[1.98, .73], [1.9, .6], [1.72, .5]])); gap('side', sm([[-1.78, .62], [-2.0, .63], [-2.17, .64]])); gap('top', sm([[.73, 1.02], [.76, 1.45], [.64, 1.95]])); gap('back', [[.02, .645], [.64, .645], [.68, .7]]); gap('back', [[.675, .66], [.665, .9]]); gap('top', [[.585, .15], [.575, -.9]], .016);
  sides(ribbon(sm([[.8, .83], [-.3, .855], [-1.6, .9]]), .01), 'plain', '#55595b', .004); // the crease along the doors
  for (const z of [-.14, -.98]) { sides(fillet([[z, .9], [z - .17, .905], [z - .17, .865], [z, .86]], .015), 'paint', 0, .018); sides(ribbon([[z, .852], [z - .17, .857]], .012), 'plain', LINE, .004) }
  half('back', fillet([[.001, .79], [.17, .79], [.17, .68], [.001, .68]], .0).filter((_, i) => i % 5 === 2), 'gloss', PLATE, .012); k.lay('back', 1, [[-.12, .755], [.12, .755], [.12, .712], [-.12, .712]], 'plain', '#31343a', .014); half('back', [[0, .825], [.26, .822], [.26, .805], [0, .805]], 'gloss', CHROME, .012); half('front', [[0, .53], [.16, .53], [.16, .43], [0, .43]], 'gloss', PLATE, .012);
  const { paint: P, gloss: G, plain: X } = k.out; // spoiler, mirrors, aerial, wipers
  { const pts = [], n = 20, sec = [[-.045, 0], [.02, .034], [.07, .022], [.06, -.012], [-.02, -.022]]; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, x = u * .655, z = -1.845 + .06 * u * u, y = 1.205 - .075 * x * x - .03 * u ** 8; pts.push(sec.map(([a, b]) => [x, y + b, z - a])) } const g = new T.BufferGeometry(), p = [], ix = []; pts.forEach(r => r.forEach(q => p.push(...q))); const m = sec.length; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; ix.push(a, b, a + m, b, b + m, a + m) } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); P.add(g, '#ffffff'); G.box(0, 1.186, -1.915, .3, .014, .012, RED) }
  for (const s of [-1, 1]) { P.add(new T.SphereGeometry(1, 12, 9), '#ffffff', new T.Matrix4().compose(new T.Vector3(s * .945, 1.06, .7), new T.Quaternion(), new T.Vector3(.105, .07, .065))); G.box(s * .945, 1.06, .645, .165, .1, .02, '#20262a'); X.box(s * .85, 1.03, .7, .1, .035, .05, TRIM) }
  X.box(0, 1.53, -1.02, .05, .035, .15, TRIM); X.box(0, 1.03, -2.0, .36, .014, .014, LINE, 0, 0, .05); for (const s of [0, 1]) X.box(-.1 - s * .1 + s * .5, 1.09 - s * .005, .98, .6, .012, .012, LINE, 0, .08);
  if (o.taxi && !o.lo) { // roof light with its number, door lettering
    X.box(0, 1.515, -.12, .5, .05, .2, '#1b1c1e').box(0, 1.585, -.12, .58, .1, .13, '#1b1c1e'); G.box(0, 1.59, -.12, .42, .115, .15, '#f5f2e2'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) X.box(-.12 + i * .08, 1.59, -.12 + s * .077, .045, .07, .004, '#1b1c1e');
    const word = (t, z0, y0, h, w) => { for (const s of [1, -1]) [...t].forEach((ch, i) => { for (const [a, b, d, e] of GLYPH[ch] || []) { const u = h / 6, at = (x, y) => [z0 - s * ((i * 5.6 + x - (t.length * 5.6 - 1.6) / 2) * u), y0 + y * u]; k.lay('side', s, ribbon([at(a, b), at(d, e)], w), 'plain', '#131417', .006) } }) }; word('NYC', .33, .62, .15, .034); const ring = []; for (let i = 0; i < 20; i++) ring.push([-.58 + Math.cos(i * .314) * .13, .7 + Math.sin(i * .314) * .13]); sides(ring, 'plain', '#131417', .005); sides(ribbon([[-.65, .745], [-.51, .745]], .036), 'paint', 0, .008); sides(ribbon([[-.58, .745], [-.58, .62]], .036), 'paint', 0, .008);
  }
  finish(k, c); return done(k);
}
/** each car near to and, as name_lo, from a distance */
export const cars = () => { const P = {}; for (const [k, f] of Object.entries({ hybrid: o => hatch(o), taxi: o => hatch({ taxi: 1, ...o }) })) { P[k] = f({}); P[k + '_lo'] = f({ lo: 1 }) } return P };
