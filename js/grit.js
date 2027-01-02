// What a street gathers by being lived in: fallen leaves, guarded tree pits, rubbish put out by the kerb, hydrants, front steps.
// Sizes in metres. Names ending _lo are lighter copies for the distance. strewn.js decides where leaves and rubbish lie.
import * as T from 'three';
import { Bld } from './geoms.js';
import { leaf } from './leaf.js';
import { canvas, noise } from './textures.js';
import { chance } from './strewn.js';
import { DIRT } from './matter.js';
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), IRON = '#1b1d1e', one = (g, m = 'plain') => [{ g, m }];
const lathe = (pts, n) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n);

/** leaves lying in a patch; spot(r) gives x, z of each. Gold, tan, brown and a few still green */
function leaves(seed, n, spot, size, plain) {
  const r = rng(seed), P = [], N = [], C = [], U = [], I = [], tones = [['#b98a1e', 5], ['#8a5a22', 5], ['#5e4020', 4], ['#c9a640', 3], ['#6d7030', 2], ['#9c4a1c', 1]].flatMap(([c, k]) => Array(k).fill(new T.Color(c)));
  for (let i = 0; i < n; i++) {
    const [x, z] = spot(r), a = r() * 6.283, l = size * (.7 + r() * .6), w = l * (.34 + r() * .2), c = Math.cos(a), s = Math.sin(a), y = .006 + r() * r() * .03, t1 = (r() - .5) * .5, t2 = (r() - .3) * .5, col = tones[r() * tones.length | 0], f = .7 + r() * .5, b = P.length / 3;
    if (!plain) {
      const { points, triangles } = leaf(l, w, r);
      for (const [u, v, h, k] of points) {
        P.push(x + u * c - v * s, y + h, z + u * s + v * c);
        N.push((r() - .5) * .3, 1, (r() - .5) * .3);
        C.push(col.r * f * k, col.g * f * k, col.b * f * k);
        U.push(0, 0);
      }
      for (const t of triangles) I.push(b + t);
      continue;
    }
    for (const [u, v, h] of [[-l, 0, 0], [0, -w, t1], [l, 0, t2], [0, w, .25]]) { P.push(x + u * c - v * s, y + Math.max(0, h) * l * .55, z + u * s + v * c); N.push((r() - .5) * .3, 1, (r() - .5) * .3); C.push(col.r * f, col.g * f, col.b * f); U.push(0, 0) }
    I.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const g = new T.BufferGeometry(); for (const [k, v, m] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(v, m)); g.setIndex(I); return g;
}
/** along a kerb: +x points into the road, thick against the kerb and thinning out; 3 m long */
const gutter = lo => leaves(91, lo ? 70 : 300, r => { const z = (r() + r() - 1) * 1.7, q = r(); return [.03 + (q < .8 ? r() * r() * .34 : r() * r() * 1.3), z] }, lo ? .085 : .045, lo);
/** loose, within 1.5 m */
const scatter = lo => leaves(37, lo ? 12 : 38, r => { const a = r() * 6.283, d = .25 + Math.sqrt(r()) * 1.3; return [Math.cos(a) * d, Math.sin(a) * d] }, lo ? .075 : .05, lo);

/** low iron guard round a tree pit 1.5 m square, open towards the kerb (+x) */
function guard(lo) {
  const B = new Bld(), h = .36, e = .74, n = lo ? 6 : 12, sides = [[[e, -e], [-e, -e]], [[-e, -e], [-e, e]], [[-e, e], [e, e]]];
  for (const [[x0, z0], [x1, z1]] of sides) { const p = (t, y) => [x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t];
    for (const y of [.09, h]) B.tube(p(0, y), p(1, y), .011, IRON, 4);
    for (let i = 0; i < n; i++) { B.tube(p(i / n, 0), p(i / n, h), .007, IRON, 3); if (!lo) { let q = p(i / n, h); for (let k = 1; k <= 4; k++) { const w = p((i + k / 4) / n, h + Math.sin(k / 4 * Math.PI) * .075); B.tube(q, w, .0065, IRON, 3); q = w } } }
    for (const t of [0, 1]) { B.tube(p(t, 0), p(t, .5), .017, IRON, 6); if (!lo) B.add(new T.SphereGeometry(.026, 8, 6), IRON, at(...p(t, .51))) } }
  return B.geo();
}
/** full rubbish bags with tied necks, and flattened boxes leaning on them */
function bags(lo, seed, list) {
  const B = new Bld(), r = rng(seed), nu = lo ? 8 : 16, nv = lo ? 5 : 11;
  for (const [x, z, R, H, col] of list) { const g = new T.SphereGeometry(1, nu, nv), p = g.attributes.position, a0 = r() * 6, lean = (r() - .5) * .25;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(Z, X), up = (Y + 1) / 2, fold = 1 + .045 * Math.sin(a * 9 + a0 + Y * 3) * (.3 + up) + .03 * Math.sin(a * 5 + Y * 9 + a0) + .07 * Math.sin(a * 3 - a0 + Y * 4), neck = up > .8 ? 1 - (up - .8) * 2.2 : 1, wide = Math.hypot(X, Z), slump = up < .5 && wide > .01 ? wide ** .35 / wide * (1.04 + .08 * Math.sin(a * 2 + a0)) : 1, q = R * fold * neck * slump * (up > .5 ? 1 - (up - .5) * .22 : 1); p.setXYZ(i, X * q + lean * up * R, Math.max(0, up ** 1.25 * H), Z * q) }
    g.computeVertexNormals(); B.add(g, col, at(x, 0, z)); if (!lo) for (let k = 0; k < 5; k++) { const a = k * 1.256 + a0; B.tube([x + lean * R, H * .96, z], [x + lean * R + Math.cos(a) * .07, H + .09 + (k % 2) * .03, z + Math.sin(a) * .07], .012, col, 4, .022) } }
  return B;
}
const BLACK = '#17181b', heap = [[0, 0, .33, .56, BLACK], [.12, .62, .3, .5, BLACK], [-.1, -.6, .31, .52, '#1d2024'], [-.38, .3, .27, .44, BLACK], [.34, -.28, .25, .38, '#d9dcd8']], pair = [[0, .1, .32, .52, '#1a1c1f'], [.08, -.5, .27, .42, BLACK]];
function rubbish(lo, list, seed, boxes) { const B = bags(lo, seed, list), K = '#a67f53'; if (boxes) { B.box(-.02, .34, 1.06, .62, .66, .05, K, -.22).box(.05, .28, 1.14, .5, .54, .04, '#b48f63', -.26); if (!lo) B.box(.3, .15, 1.45, .42, .3, .34, K, 0, .3).box(.3, .302, 1.45, .06, .004, .35, '#d8c79f', 0, .3) } return B.geo() }

function hydrant(lo) { // black barrel, silver bonnet and caps
  const B = new Bld(), n = lo ? 8 : 20, k = '#22262a', s = '#a9adab', cap = (x, y, z, ax, r, l) => { const m = new T.Matrix4(); ax === 'x' ? m.makeRotationZ(Math.PI / 2) : m.makeRotationX(Math.PI / 2); B.add(new T.CylinderGeometry(r, r, l, lo ? 6 : 14), s, m.setPosition(x, y, z)); if (!lo) B.add(new T.CylinderGeometry(r * .3, r * .3, l + .05, 5), s, m) };
  B.add(lathe([[0, 0], [.19, 0], [.19, .035], [.13, .045], [.118, .09], [.112, .36], [.13, .39], [.135, .5], [.118, .54], [.15, .55], [.15, .585], [.12, .59]], n), k); B.add(lathe([[.14, .588], [.135, .63], [.11, .69], [.065, .73], [.03, .745], [.03, .79], [0, .79]], n), s);
  cap(.16, .46, 0, 'x', .058, .09); cap(-.16, .46, 0, 'x', .058, .09); cap(0, .44, .17, 'z', .08, .09); if (!lo) for (let i = 0; i < 8; i++) { const a = i * .785; B.add(new T.CylinderGeometry(.012, .012, .03, 6), '#4a4e50', at(Math.cos(a) * .165, .05, Math.sin(a) * .165)).add(new T.CylinderGeometry(.009, .009, .05, 6), '#4a4e50', at(Math.cos(a) * .138, .568, Math.sin(a) * .138)) } return B.geo();
}

/** front steps up to a raised door, with solid cheeks and iron railings. The wall is at z = 0 and the steps run out along +z */
function stoop(lo) {
  const B = new Bld(), I = new Bld(), N = 6, H = 1.02, rise = H / N, go = .29, top = 1, w = 1.5, out = top + go * (N - 1), rail = [];
  for (let k = 0; k < N; k++) { const d = top + go * (N - 1 - k), y = rise * (k + 1); B.box(0, y - rise / 2, d / 2, w, rise, d, '#f4f4f4'); if (!lo) B.box(0, y - .022, d / 2 + .018, w + .02, .044, d, '#fff') }
  const line = z => z <= top ? H : H - (z - top) / go * rise; for (const s of [-1, 1]) { const x = s * (w / 2 + .08); for (let k = 0; k < N; k++) { const d = top + go * (N - 1 - k), y = rise * (k + 1); B.box(x, (y + .08) / 2, d / 2 + .05, .16, y + .08, d + .1, '#e6e6e6') }
    const y = z => line(z) + .92, n = lo ? 5 : 13; I.tube([x, y(.06), .06], [x, y(top), top], .018, IRON, 5); I.tube([x, y(top), top], [x, y(out), out], .018, IRON, 5); I.tube([x, line(.06) + .18, .06], [x, line(top) + .18, top], .009, IRON, 4); I.tube([x, line(top) + .18, top], [x, line(out) + .18, out], .009, IRON, 4);
    for (let i = 0; i <= n; i++) { const z = .06 + (out - .06) * i / n; I.tube([x, line(z) + .05, z], [x, y(z), z], i === n ? .03 : .008, IRON, i === n ? 7 : 4) } if (!lo) I.add(new T.SphereGeometry(.055, 12, 8), IRON, at(x, y(out) + .05, out)) }
  const D = new Bld(); D.box(0, H + 1.08, .03, 1.02, 2.16, .06, '#3a2018'); if (!lo) for (const s of [-1, 1]) for (const [y, h] of [[.5, .62], [1.35, .8]]) D.box(s * .24, H + y, .064, .34, h, .014, '#4d2b20').box(s * .24, H + y, .07, .26, h - .1, .012, '#32190f'); D.box(.06, H + 1, .08, .03, .03, .05, '#b99745'); B.box(0, H + 2.3, .05, 1.5, .22, .2, '#fff').box(-.63, H + 1.1, .04, .2, 2.2, .1, '#fff').box(.63, H + 1.1, .04, .2, 2.2, .1, '#fff').box(0, H + 2.46, .1, 1.75, .1, .34, '#fff');
  return [{ g: B.geo(), m: 'tint' }, { g: I.geo(), m: 'gloss' }, { g: D.geo(), m: 'plain' }];
}
/** a weed in a joint: a tuft of blades, some gone dry, over a few flat leaves */
function weed() {
  const r = rng(53), P = [], N = [], C = [], U = [], I = [], blade = (a, l, w, up, x, z, c) => { const ca = Math.cos(a), sa = Math.sin(a), b = P.length / 3, k = new T.Color(c).multiplyScalar(.8 + r() * .4); for (const [t, s] of [[0, -1], [0, 1], [.55, -.8], [.55, .8], [1, 0]]) { const d = l * t * (1 - up * .55), y = l * up * Math.sin(Math.min(1, t * 1.15) * 1.57) - t * t * l * (1 - up) * .1; P.push(x + ca * d - sa * s * w, Math.max(.003, y), z + sa * d + ca * s * w); N.push(ca * .3, 1, sa * .3); const q = .55 + t * .6; C.push(k.r * q, k.g * q, k.b * q); U.push(0, 0) } I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4) };
  for (let i = 0; i < 22; i++) blade(r() * 6.283, .06 + r() * .11, .0035, .5 + r() * .45, (r() - .5) * .05, (r() - .5) * .14, r() < .25 ? '#a39457' : '#5c7434'); for (let i = 0; i < 9; i++) blade(i * 2.4, .05 + r() * .04, .012, .16 + r() * .15, 0, .05, '#4c6a2e');
  const g = new T.BufferGeometry(); for (const [k, v, m] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(v, m)); g.setIndex(I); return g;
}
/* ---- where things meet the ground ---- */
const STAND = /^(lamp|lampnz|signpost|signal|signalnz0?|signalmid(side)?|post|bin(nz)?|wheelie|mailbox|hydrant|kiosk|cabinet(nz\d?)?|planter|bench|rack|board|powerpole|pot|tramsign|tramtkt|stopbutton|dock|treeguard|rubbish2?|stoop|goods_\w+)$/, FIRM = /^(lamp|lampnz|signpost|signal|signalnz0?|signalmid(side)?|post|mailbox|hydrant|kiosk|cabinet(nz\d?)?|powerpole|tramsign|tramtkt|stoop)$/, feet = new WeakMap();
/** the patch of ground a model stands on: middle and half-size across x and z, from its lowest 12 cm */
const foot = P => { if (!feet.has(P)) { const b = [9, -9, 9, -9]; for (const { g } of P) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < .12) { const x = a.getX(i), z = a.getZ(i); b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z) } } feet.set(P, b[1] > b[0] ? [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[1] - b[0]) / 2, (b[3] - b[2]) / 2] : null) } return feet.get(P) };
/** soil the ground under everything that stands on it, with a weed at some of the fixed ones. I: what is placed where; add(kind, matrix, colour) */
export function settle(I, props, add, neat = false) { // neat: a street only a few years old
  for (const k of Object.keys(I)) { const F = STAND.test(k) && props[k] && foot(props[k]); if (!F) continue; const m = I[k].m, [cx, cz, hx, hz] = F;
    for (let i = 0; i < m.length; i += 16) { const M = m.slice(i, i + 16), on = (x, z, y) => [M[12] + M[0] * x + M[8] * z, M[13] + y, M[14] + M[2] * x + M[10] * z], a = chance(M[12], M[14], 61), t = a < .5 ? 1 : -1, w = .1 + .12 * chance(M[12], M[14], 62), X = (hx + w) * 2 * t, Z = (hz + w) * 2 * t, d = .85 + .15 * chance(M[12], M[14], 63);
      if (!neat) add('grime', [M[0] * X, 0, M[2] * X, 0, 0, 1, 0, 0, M[8] * Z, 0, M[10] * Z, 0, ...on(cx, cz, .004), 1], [d, d, d]);
      if (!neat && FIRM.test(k) && chance(M[12], M[14], 64) < .1) { const s = chance(M[12], M[14], 65) < .5 ? 1 : -1, z = (chance(M[12], M[14], 66) - .5) * 1.4 * hz; const q = .7 + .6 * chance(M[12], M[14], 67); add('weed', [q, 0, 0, 0, 0, q, 0, 0, 0, 0, q, 0, ...on(cx + s * hx, cz + z, 0), 1], [1, 1, 1]) } } }
}
/** soft ragged dirt: darkest under the object, breaking up towards the edge */
export function gritMats({ M }) {
  const S = 256, A = noise(S, 7, 3), B = noise(S, 24, 8), D = noise(S, 80, 5), c = canvas(S, S, x => { const d = x.createImageData(S, S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = Math.abs(i / S - .5) * 2, v = Math.abs(j / S - .5) * 2, n = j * S + i, e = 1 - (u ** 4 + v ** 4) ** .25, k = Math.max(0, Math.min(1, (e - .02) * 2.1 + (A[n] - .5) * 1.1 + (B[n] - .5) * .7 - .08)), fade = Math.min(1, e * 9); d.data.set([58, 54, 49, 255 * .76 * k * Math.max(0, fade) * (.72 + .28 * D[n])], n * 4) } x.putImageData(d, 0, 0) }), map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  M.grime = new T.MeshStandardMaterial({ map, transparent: true, opacity: .15 + DIRT, roughness: .95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false });
}
const patch = () => { const g = new T.PlaneGeometry(1, 1); return g.rotateX(-Math.PI / 2) };
export const grit = () => ({ grime: one(patch(), 'grime'), weed: one(weed(), 'foliage'), leafline: one(gutter(), 'foliage'), leafline_lo: one(gutter(1), 'foliage'), leafspot: one(scatter(), 'foliage'), leafspot_lo: one(scatter(1), 'foliage'), treeguard: one(guard(), 'gloss'), treeguard_lo: one(guard(1), 'gloss'),
  rubbish: one(rubbish(0, heap, 5, 1), 'gloss'), rubbish_lo: one(rubbish(1, heap, 5, 1), 'gloss'), rubbish2: one(rubbish(0, pair, 9), 'gloss'), rubbish2_lo: one(rubbish(1, pair, 9), 'gloss'), hydrant: one(hydrant(), 'gloss'), hydrant_lo: one(hydrant(1), 'gloss'), stoop: stoop(), stoop_lo: stoop(1) });
