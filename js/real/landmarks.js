// The skyline: well-known tall buildings in their mapped shapes, standing where they really are. The shapes come
// from OpenStreetMap by way of tools/make-landmarks.py and are kept in assets/landmarks, one file per 5 degree square.
import { getFile } from '../keep-trying.js';
import earcut from '../../vendor/earcut.js';
import { placeOf } from './store.js';
import { whereIs } from '../where.js';
import { box, inside } from './geom.js';
import { ownModel, drawOwn } from '../landmarks/own.js';
const SIDE = 5, FAR = 20000, MOST = 330, kx = lat => 111320 * Math.cos(lat * Math.PI / 180), KZ = 110540, got = new Map(), coming = new Map();
/** Dominion Road at Valley Road, where the Auckland street has its origin */
const AKL = { lat: -36.876, lon: 174.75102 };
const lin = h => { const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return [f(n >> 16), f(n >> 8 & 255), f(n & 255)] };

/** the point on Earth a street is drawn round, or null for an invented one */
export const siteOf = st => st.real ? placeOf(st) && atKey(st.real) : whereIs(st).auckland ? AKL : null;
const atKey = k => { const [lat, lon] = String(k).split(',').map(Number); return isFinite(lat) && isFinite(lon) ? { lat, lon } : null }; // places are filed under their position
const name = a => a.lat.toFixed(4) + ',' + a.lon.toFixed(4);
/** landmarks round a site if they have been fetched: [{ n, x, z, d, h, e, parts }], metres east and south; undefined before that */
export const known = a => a ? got.get(name(a)) : [];
/** fetch what can be seen from a site; never fails, as a street without its skyline is still a street */
export function fetchLandmarks(a, get) { const k = name(a); if (!coming.has(k)) coming.set(k, gather(a, get).finally(() => coming.delete(k))); return coming.get(k) } // asked twice at once, fetched once
async function gather(a, get = f => getFile('assets/landmarks/' + f, r => r.json(), [400, 1500])) {
  const k = name(a); if (got.has(k)) return got.get(k); let list = []; try {
    const have = new Set(await get('index.json')), dy = FAR / KZ, dx = FAR / kx(a.lat), want = new Set(); for (const y of [-dy, dy]) for (const x of [-dx, dx]) { const lon = ((a.lon + x + 540) % 360 + 360) % 360 - 180, f = Math.floor((a.lat + y) / SIDE) * SIDE + '_' + Math.floor(lon / SIDE) * SIDE; if (have.has(f)) want.add(f) }
    for (const c of await Promise.all([...want].map(f => get(f + '.json')))) for (const [n, lat, lon, h, e, s, parts] of c) { let o = lon - a.lon; if (o > 180) o -= 360; if (o < -180) o += 360; const x = o * kx(a.lat), z = (a.lat - lat) * KZ, d = Math.hypot(x, z); if (d < FAR && h > d * .012) list.push({ n, x, z, d, h, e, s, parts, own: ownModel(n, lat, lon) }) }
    list = list.sort((p, q) => q.h / q.d * (1 + Math.log2(q.s)) - p.h / p.d * (1 + Math.log2(p.s))).slice(0, MOST);
  } catch (e) { console.warn('no skyline', e); return [] } got.set(k, list); return list;
}

/** the landmarks to draw for a street: everything far off, and near ones that stand clear of the street and have map data to replace */
export function skyline(R) {
  const l = known(siteOf(R.st)) || []; if (!l.length) return []; const { path, bl, L, ext, geo } = R;
  if (!geo && R.st.lots !== 'valley') { // an invented Auckland street: the city stands off its far end, as it does on Dominion Road
    const a = path.at(L), b = Math.atan2(a.tx, -a.tz) - .27, c = Math.cos(b), s = Math.sin(b); return l.filter(q => q.d > 1500).map(q => ({ ...q, x: a.x + q.x * c - q.z * s, z: a.z + q.x * s + q.z * c, turn: b })) }
  return l.filter(q => q.d > 900 || q.parts.every(p => { const r = ring(p[8]); return r.every(([x, z]) => { const n = path.nearest(x + q.x, z + q.z); return Math.abs(n.x) > bl + .5 || n.s < -ext[0] || n.s > L + ext[1] }) }));
}
const ring = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i] / 10, a[i + 1] / 10]); return r };
/** is this spot taken by a landmark? Used to leave out the plain building there */
export const taken = (sky, x, z) => sky.some(q => q.d < 900 && q.parts.some(p => p[0] < 120 && inside(ring(p[8]), x - q.x, z - q.z)));

const WALLS = ['#a9b3b8', '#8b98a3', '#b9b3a6', '#9da7ad', '#c4c1b8', '#7d8a94', '#a39c90', '#93a3ad', '#e6e2d8', '#d8cfbd', '#dfe3e4'].map(lin), SHAFT = [[0, 1], [.12, .74], [.4, .5], [.8, .3], [.82, .14], [1, .04]];
/** shapes of one landmark into out[kind] = { p, n, uv, c, i }; kinds: w glass front with windows, b stone front with windows, g glass, m metal, c anything else */
export function shape(out, q, y0) {
  if (q.own) return drawOwn(out, q, y0);
  const co = Math.cos(q.turn || 0), si = Math.sin(q.turn || 0), W = (x, y, z) => [q.x + x * co - z * si, y0 + y, q.z + x * si + z * co], own = WALLS[Math.abs(Math.round(q.x * 7 + q.z * 3)) % WALLS.length];
  for (const [b, t, sh0, rh0, dir, mat, c0, r0, ...rest] of q.parts) {
    const across = rest.pop(), rings = rest.map(ring), R = rings[0], lo = b / 10, hi = t / 10, rh = rh0 / 10, wall = c0 ? lin(c0) : mat === 'w' || mat === 'b' ? own.map(v => Math.min(.85, v * 1.15)) : mat === 'g' ? [.2, .29, .34] : mat === 'm' ? [.5, .52, .54] : [.56, .53, .47], roof = r0 ? lin(r0) : sh0 && mat !== 'w' ? wall.map(v => v * .8) : wall.map(v => v * .62), M = k => out[k] ||= { p: [], n: [], uv: [], c: [], i: [] };
    const put = (k, V, N, U, C) => { const m = M(k), s = m.p.length / 3; V.forEach((v, j) => { m.p.push(...W(...v)); const n = N[j] || N[0]; m.n.push(n[0] * co - n[2] * si, n[1], n[0] * si + n[2] * co); m.uv.push(...(U?.[j] || [0, 0])); m.c.push(...C) }); for (let j = 2; j < V.length; j++) m.i.push(s, s + j - 1, s + j) };
    const flat = (polys, y, up, C) => { const v = [], h = []; for (const r of polys) { if (v.length) h.push(v.length / 2); for (const p of r) v.push(...p) } const ix = earcut(v, h), m = M('c'), s = m.p.length / 3; for (let j = 0; j < v.length; j += 2) { const Y = typeof y === 'function' ? y(v[j], v[j + 1]) : y; m.p.push(...W(v[j], Y, v[j + 1])); m.n.push(0, up, 0); m.uv.push(0, 0); m.c.push(...C) }
      if (typeof y === 'function' && v.length > 5) { const e = .5, g = [(y(v[0] + e, v[1]) - y(v[0] - e, v[1])), (y(v[0], v[1] + e) - y(v[0], v[1] - e))], l = Math.hypot(g[0], 1, g[1]), a = [-g[0] / l, 1 / l, -g[1] / l]; for (let j = m.n.length - v.length / 2 * 3; j < m.n.length; j += 3) { m.n[j] = a[0] * co - a[2] * si; m.n[j + 1] = a[1]; m.n[j + 2] = a[0] * si + a[2] * co } }
      for (let j = 0; j < ix.length; j += 3) { const [A, B, D] = [ix[j], ix[j + 1], ix[j + 2]], f = (v[B * 2] - v[A * 2]) * (v[D * 2 + 1] - v[A * 2 + 1]) - (v[D * 2] - v[A * 2]) * (v[B * 2 + 1] - v[A * 2 + 1]) < 0 === up > 0; m.i.push(s + A, s + (f ? B : D), s + (f ? D : B)) } };
    const edges = r => { const n = r.length, e = r.map((p, i) => { const a = r[(i + 1) % n], l = Math.hypot(a[0] - p[0], a[1] - p[1]) || 1; return { a: p, b: a, l, n: [(a[1] - p[1]) / l, -(a[0] - p[0]) / l] } }); e.forEach((f, i) => { const g = e[(i + 1) % n], k = f.n[0] * g.n[0] + f.n[1] * g.n[1]; if (k > .75) { const s = [f.n[0] + g.n[0], f.n[1] + g.n[1]], l = Math.hypot(...s); f.nb = g.na = [s[0] / l, s[1] / l] } }); return e }; // curved walls are shaded as curves
    const walls = (top, split = []) => { for (const r of rings) { let u = 0; for (const f of edges(r)) { const cuts = [0, 1]; for (const [X, Z, D] of split) { const a = f.a[0] * X + f.a[1] * Z - D, c = f.b[0] * X + f.b[1] * Z - D; if (a * c < 0) cuts.push(a / (a - c)) } cuts.sort((a, c) => a - c); const win = mat === 'w' || mat === 'b', cell = win && f.l > 1.5 ? Math.max(1, Math.round(f.l / 3.2)) / f.l : 1 / 3.2, P = t => [f.a[0] + (f.b[0] - f.a[0]) * t, f.a[1] + (f.b[1] - f.a[1]) * t], na = f.na || f.n, nb = f.nb || f.n;
      for (let i = 1; i < cuts.length; i++) { const A = P(cuts[i - 1]), B = P(cuts[i]), ya = typeof top === 'function' ? top(...A) : top, yb = typeof top === 'function' ? top(...B) : top, U = Math.round(u / 3.2), ua = U + cuts[i - 1] * f.l * cell, ub = U + cuts[i] * f.l * cell, V = y => y / 3.2, k = win && f.l < .8 ? 'c' : mat; if (ya - lo < .05 && yb - lo < .05) continue; put(k, [[B[0], lo, B[1]], [A[0], lo, A[1]], [A[0], ya, A[1]], [B[0], yb, B[1]]], [[nb[0], 0, nb[1]], [na[0], 0, na[1]], [na[0], 0, na[1]], [nb[0], 0, nb[1]]], [[ub, V(lo)], [ua, V(lo)], [ua, V(ya)], [ub, V(yb)]], wall) } u += f.l } } };
    const x0 = R.reduce((a, p) => a + p[0], 0) / R.length, z0 = R.reduce((a, p) => a + p[1], 0) / R.length, k = mat === 'w' || mat === 'b' ? 'c' : mat;
    const loft = (P, C) => { const E = edges(R), at = (p, s) => [x0 + (p[0] - x0) * s, z0 + (p[1] - z0) * s]; for (let i = 1; i < P.length; i++) { const [ya, sa] = P[i - 1], [yb, sb] = P[i]; for (const f of E) { const r = Math.max(.1, (f.a[0] + f.b[0]) / 2 * f.n[0] + (f.a[1] + f.b[1]) / 2 * f.n[1] - x0 * f.n[0] - z0 * f.n[1]), g = (sa - sb) * r, l = Math.hypot(g, yb - ya) || 1, N = n => [n[0] * (yb - ya) / l, g / l, n[1] * (yb - ya) / l], a = N(f.na || f.n), c = N(f.nb || f.n), A = at(f.a, sa), B = at(f.b, sa), D = at(f.b, sb), F = at(f.a, sb); sb < .002 ? put(k, [[B[0], ya, B[1]], [A[0], ya, A[1]], [x0, yb, z0]], [c, a, N(f.n)], null, C) : put(k, [[B[0], ya, B[1]], [A[0], ya, A[1]], [F[0], yb, F[1]], [D[0], yb, D[1]]], [c, a, a, c], null, C) } } };
    let sh = sh0, bx = null; if (sh === 'h' || sh === 'g' || sh === 'r') { bx = box(R); if (!bx) sh = ''; else if (sh === 'h') sh = Math.max(bx.w, bx.d) / Math.min(bx.w, bx.d) < 1.35 ? 'p' : 'g' }
    if (sh0 === 'L') { lattice(R, hi, dir, across, wall, r0 ? roof : null, put); continue }
    if (lo > 3) flat(rings, lo, -1, wall.map(v => v * .7)); const eave = hi - rh;
    if (sh === 'f') { const k = rh0 / 1000; loft([[lo, 1], [hi, k]], wall); flat([R.map(p => [x0 + (p[0] - x0) * k, z0 + (p[1] - z0) * k])], hi, 1, wall); continue } // round and tapering: here the roof height holds the size of its top, in thousandths
    if (sh === 't') { loft(SHAFT.map(([y, s]) => [lo + (hi - lo) * y, s]), wall); continue }
    if (sh === 'p' || sh === 'd' || sh === 'o') { if (eave > lo + .1) walls(eave); const r = []; if (sh === 'p') r.push([eave, 1], [hi, 0]); else if (sh === 'd') for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI / 2; r.push([eave + rh * Math.sin(a), i === 7 ? 0 : Math.cos(a)]) } else r.push(...[[0, 1], [.12, 1.13], [.28, 1.14], [.45, .9], [.6, .55], [.75, .24], [.88, .08], [1, 0]].map(([y, s]) => [eave + rh * y, s])); loft(r, roof); continue }
    if (sh === 's') { let a = dir * Math.PI / 180; if (dir < 0) { const e = edges(R).sort((p, q) => q.l - p.l)[0]; a = Math.atan2(e.n[0], -e.n[1]) } const X = Math.sin(a), Z = -Math.cos(a), t = R.map(p => p[0] * X + p[1] * Z), u = Math.min(...t), v = Math.max(...t) - u || 1, y = (x, z) => hi - rh * Math.min(1, Math.max(0, (x * X + z * Z - u) / v)); walls(y); const Y = (x, z) => hi - rh * (x * X + z * Z - u) / v; flat(rings, Y, 1, roof); continue }
    if (sh === 'g' || sh === 'r') { const long = bx.w >= bx.d !== !!across, X = long ? -bx.s : bx.c, Z = long ? bx.c : bx.s, half = (long ? bx.d : bx.w) / 2, D = bx.x * X + bx.z * Z, st = sh === 'g' ? [-1, 0, 1] : [-1, -.92, -.7, -.38, 0, .38, .7, .92, 1], pf = v => sh === 'g' ? 1 - Math.abs(v) : Math.sqrt(Math.max(0, 1 - v * v)), y = (x, z) => { const v = Math.min(1, Math.max(-1, (x * X + z * Z - D) / half)); let i = 1; while (i < st.length - 1 && v > st[i]) i++; const f = (v - st[i - 1]) / (st[i] - st[i - 1]); return eave + rh * (pf(st[i - 1]) * (1 - f) + pf(st[i]) * f) };
      walls(y, st.slice(1, -1).map(v => [X, Z, D + v * half])); for (let i = 1; i < st.length; i++) { const side = (P, d, e) => { const o = []; P.forEach((p, j) => { const q = P[(j + 1) % P.length], a = (p[0] * X + p[1] * Z - d) * e, c = (q[0] * X + q[1] * Z - d) * e; if (a >= 0) o.push(p); if (a * c < 0) { const f = a / (a - c); o.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]) } }); return o }, s = side(i > 1 ? side(R, D + st[i - 1] * half, 1) : R, i < st.length - 1 ? D + st[i] * half : 1e9, -1), a = pf(st[i - 1]), g = (pf(st[i]) - a) / (st[i] - st[i - 1]); if (s.length > 2) flat([s], (x, z) => eave + rh * (a + g * ((x * X + z * Z - D) / half - st[i - 1])), 1, roof) } continue }
    walls(hi); flat(rings, hi, 1, roof);
  }
}
/** an iron tower of four legs that lean together and join, as in Paris and Tokyo. P: [height, half its width there] from the ground up; platforms stand at the heights marked in the thousands of `join`, the height where the legs become one */
function lattice(P, hi, dir, mark, A, B, put) {
  const join = mark % 1000, decks = P.filter((_, i) => mark / 1000 >> i & 1);
  const a = dir * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), T = (x, y, z) => [x * c - z * s, y, x * s + z * c], wide = y => { let i = 1; while (i < P.length - 1 && y > P[i][0]) i++; const [p, q] = [P[i - 1], P[i]], f = (y - p[0]) / (q[0] - p[0]); return p[1] * (q[1] / p[1]) ** f }, leg = y => y >= join ? wide(y) * 2 : Math.max(wide(y) * .42, Math.min(wide(y) * 2, wide(y) * (.4 + 1.2 * (y / join) ** 3)));
  const hue = y => B && Math.floor(y / hi * 9) % 2 ? B : A;
  const bar = (p, q, w, C) => { const d = q.map((v, i) => v - p[i]), l = Math.hypot(...d) || 1, e = d.map(v => v / l), u = Math.abs(e[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], m = Math.hypot(...x), X = x.map(v => v / m), Y = [e[1] * X[2] - e[2] * X[1], e[2] * X[0] - e[0] * X[2], e[0] * X[1] - e[1] * X[0]], at = (b, i, j) => b.map((v, k) => v + (X[k] * i + Y[k] * j) * w / 2); for (const [i, j, g, h] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]]) { const n = X.map((v, k) => (v * (i + g) + Y[k] * (j + h)) / 2); put('m', [at(p, i, j), at(p, g, h), at(q, g, h), at(q, i, j)], [n], null, C) } };
  const slab = (y, r, h, C) => { const k = [[-r, -r], [r, -r], [r, r], [-r, r]]; k.forEach((p, i) => { const q = k[(i + 1) % 4], n = T((p[0] + q[0]) / 2 / r, 0, (p[1] + q[1]) / 2 / r); put('m', [T(q[0], y, q[1]), T(p[0], y, p[1]), T(p[0], y + h, p[1]), T(q[0], y + h, q[1])], [n], null, C) }); put('m', k.slice().reverse().map(p => T(p[0], y + h, p[1])), [[0, 1, 0]], null, C); put('m', k.map(p => T(p[0], y, p[1])), [[0, -1, 0]], null, C) };
  const Y = [0], top = P.at(-2)[0]; while (Y.at(-1) < top - 2) { const y = Y.at(-1); Y.push(Math.min(top, y + Math.max(4, Math.min(y < join ? leg(y) * .62 : wide(y) * 1.5, 16)))) }
  for (let i = 1; i < Y.length; i++) { const p = Y[i - 1], q = Y[i], one = p >= join - 1, C = hue((p + q) / 2), w = Math.max(.7, hi * .0062 * (1 - p / hi * .6)); for (const [X, Z] of one ? [[1, 1]] : [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const f = y => { const o = wide(y), n = o - leg(y); return one ? [[o, o], [-o, o], [-o, -o], [o, -o]] : [[o, o], [n, o], [n, n], [o, n]] }, a = f(p), b = f(q), v = (k, y) => T(k[0] * X, y, k[1] * Z); for (let j = 0; j < 4; j++) { const e = (j + 1) % 4; bar(v(a[j], p), v(b[j], q), w * 1.5, C); bar(v(a[j], p), v(b[e], q), w * .62, C); bar(v(a[e], p), v(b[j], q), w * .62, C); bar(v(b[j], q), v(b[e], q), w * .7, C) } } }
  for (const [y, h] of decks.map(p => [p[0], p[0] < join ? hi * .018 : hi * .024])) slab(y - h / 2, wide(y) * 1.12 + 1.5, h, B || A);
  if (!B) { const r = wide(8) - leg(8) * .8, y0 = P[1][0] * .2, y1 = P[1][0] * .86; for (let k = 0; k < 4; k++) for (let i = 0; i < 14; i++) { const g = t => { const b = t / 14 * Math.PI, u = -Math.cos(b) * r, y = y0 + Math.sin(b) * (y1 - y0), o = wide(y) * .985; return k === 0 ? T(u, y, o) : k === 1 ? T(u, y, -o) : k === 2 ? T(o, y, u) : T(-o, y, u) }; bar(g(i), g(i + 1), 2.6, A) } } // the arches between the feet
  bar([0, top, 0], [0, hi, 0], Math.max(.9, hi * .006), A);
}
/** height of a landmark's foot in the scene: real ground where it is known, and the curve of the Earth far off */
export const foot = (R, q) => { const G = R.ground; return (!G?.real ? 0 : q.d < 900 || q.e == null ? G.H(q.x, q.z) : q.e - G.zero) - q.d * q.d / 14.6e6 };
/** every landmark of a street, gathered by distance so that each group can have its own haze: [{ d, near, mesh }]. mesh[kind].f says how deep each corner sits in the haze over the roofs */
export function landmarks(R) {
  const by = new Map();
  for (const q of R.sky || []) {
    const k = q.d < 900 ? 0 : Math.ceil(Math.log2(q.d / 900) * 2);
    const g = by.get(k) || by.set(k, { d: 0, n: 0, near: !k, mesh: {} }).get(k);
    g.d += q.d;
    g.n++;
    try {
      const y = foot(R, q);
      shape(g.mesh, q, y);
      for (const k in g.mesh) {
        const m = g.mesh[k], f = m.f ||= [];
        for (let i = f.length * 3 + 1; i < m.p.length; i += 3) f.push(g.near ? 0 : Math.max(0, 1 - (m.p[i] - y) / 25) ** 2);
        while (m.g && m.g.length < m.p.length) m.g.push(0); // what it gives off after dark: only models of its own do
      }
    } catch (e) { console.warn('left out', q.n, e) }
  }
  return [...by.values()].map(g => ({ ...g, d: g.d / g.n }));
}
