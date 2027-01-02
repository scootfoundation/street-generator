// The light rail vehicle and stop furniture, modelled in code. 33 m long, 2.65 m wide, low floor, in five articulated parts.
// Yellow, black and white livery, after the official visualisations. z runs along the vehicle, x across it.
import * as T from 'three';
import { Bld } from './geoms.js';
import { wrap } from './textures.js';
import { TRAM, nextTrams } from './lightrail.js';
import { place } from './figures.js';
const b = () => new Bld(), HW = TRAM.w / 2, BLACK = '#14130f', YEL = '#e8d012', PANEL = '#d5d9d8', ROOF = '#b9bebd', SEAL = '#0c0b0a', FL = .34;
const curve = l => y => { let i = 1; while (i < l.length - 1 && y > l[i][0]) i++; const [a, p] = l[i - 1], [c, q] = l[i]; return p + (q - p) * Math.max(0, Math.min(1, (y - a) / (c - a))) };
/* The skin is a grid: rows are heights, columns are upright lines along the vehicle and round its nose. Each cell is
   paint, rubber or glass, so every edge between them is exact. */
const ROWS = [.22, .3, .38, .55, .74, .9, 1.02, 1.14, 1.17, 1.6, 2, 2.36, 2.39, 2.55, 2.72, 2.84, 2.95, 3.04, 3.11, 3.16, 3.19, 3.2];
const slim = curve([[.22, .965], [.3, .985], [.55, 1], [2.55, 1], [2.72, .993], [2.84, .972], [2.95, .93], [3.04, .86], [3.11, .76], [3.16, .62], [3.19, .4], [3.2, 0]]); // share of the full half width at height y
const front = curve([[.22, 4], [.3, 4.06], [.55, 4.13], [.9, 4.19], [1.17, 4.17], [2.39, 3.87], [2.72, 3.75], [2.84, 3.67], [2.95, 3.57], [3.04, 3.44], [3.11, 3.28], [3.16, 3.05], [3.19, 2.75], [3.2, 2.5]]); // how far forward the nose reaches
const inner = curve([[.22, .76], [1.14, .86], [2.39, 1], [3.2, 1.02]]), outer = curve([[.22, .84], [1.14, .98], [1.8, 1.09], [2.39, 1.18], [2.72, 1.2], [3.2, 1.2]]); // the yellow frame round the windscreen
const bow = (x, y) => front(y) - .17 * x * x, roofed = y => Math.min(1, slim(y) / .97);
const corner = y => { const x = outer(y) * roofed(y); return [x, bow(x, y) - .07 * roofed(y)] };
const facet = t => y => { const [x, z] = corner(y), X = HW * slim(y), e = 2.45, mz = z - .45, u = 1 - t; return [u * u * x + 2 * u * t * (x + (X - x) * .72) + t * t * X, u * u * z + 2 * u * t * mz + t * t * e] };
const upright = z => y => [HW * slim(y), z];
const zone = { // what fills a cell, by kind of column and height
  screen: y => y < .3 ? SEAL : y > .74 && y < .9 ? BLACK : y < 1.14 ? YEL : y < 1.17 ? SEAL : y < 2.36 ? 0 : BLACK,
  seal: y => y < 1.14 ? y < .3 ? SEAL : YEL : SEAL,
  frame: y => y < .3 ? SEAL : YEL,
  cheek: y => y < .3 ? '#3b3f41' : y < 1.02 ? PANEL : y < 1.14 ? SEAL : y < 2.36 ? 0 : y < 2.72 ? BLACK : y < 3.11 ? YEL : ROOF,
  cheekseal: y => y < .3 ? '#3b3f41' : y < 1.02 ? PANEL : y < 2.72 ? SEAL : y < 3.11 ? YEL : ROOF,
  win: y => y < .3 ? '#3b3f41' : y < 1.14 ? PANEL : y < 1.17 ? SEAL : y < 2.36 ? 0 : y < 2.39 ? SEAL : y < 2.72 ? BLACK : y < 3.11 ? YEL : ROOF,
  post: y => y < .3 ? '#3b3f41' : y < 1.14 ? PANEL : y < 2.72 ? BLACK : y < 3.11 ? YEL : ROOF,
  gap: y => y < 2.72 ? SEAL : y < 3.11 ? '#8f8110' : '#7b807f',
  door: y => y < .38 ? '#2a2d2f' : y < .9 ? YEL : y < 2.36 ? 0 : y < 2.72 ? BLACK : y < 3.11 ? YEL : ROOF,
  jamb: y => y < .38 ? '#2a2d2f' : y < 2.39 ? YEL : y < 2.72 ? BLACK : y < 3.11 ? YEL : ROOF
};
/** upright lines from the back to the front between z0 and z1, with the doors centred on `doors`; returns [[line, kind of the cell after it], ...] */
function along(z0, z1, doors) { const o = [], add = (z, k) => o.push([upright(z), k]), D = doors.map(d => [d - .71, d + .71]).sort((a, c) => a[0] - c[0]); let z = z0; const wall = e => { const l = e - z; if (l < .3) { if (l > .01) add(z, 'post'); z = e; return } const n = Math.max(1, Math.round(l / 1.5)), w = l / n; for (let i = 0; i < n; i++) { const a = z + i * w; add(a, i ? 'post' : 'post'); add(a + .05, 'win'); add(a + w - .05, 'post'); if (i < n - 1) { add(a + w - .006, 'gap'); z += 0 } } z = e };
  for (const [a, c] of D) { wall(a); add(a, 'gap'); add(a + .012, 'jamb'); add(a + .07, 'door'); add((a + c) / 2 - .035, 'jamb'); add((a + c) / 2 - .004, 'gap'); add((a + c) / 2 + .004, 'jamb'); add((a + c) / 2 + .035, 'door'); add(c - .07, 'jamb'); add(c - .012, 'gap'); z = c } wall(z1); o.push([upright(z1), null]); return o }
const nose = () => { const o = [], k = [0, .018, .2, .4, .6, .8, .975, 1]; k.slice().reverse().forEach((t, i) => o.push([facet(t), t === .018 || t === 1 ? 'cheekseal' : 'cheek'])); o.at(-1)[1] = 'frame'; // from the side round to the middle of the face
  for (const t of [.3, .65, .9]) o.push([y => { const [x, z] = corner(y), a = inner(y) * roofed(y), c = bow(a, y); const q = 1 - t; return [a + (x - a) * q, c + (z - c) * q ** 2.2] }, 'frame']); o.push([y => { const a = inner(y) * roofed(y); return [a, bow(a, y)] }, 'seal']); for (const t of [.965, .7, .4, 0]) o.push([y => { const a = inner(y) * roofed(y) * t; return [a, bow(a, y)] }, 'screen']); return o };
const grain = (x, y, z) => { const s = Math.sin(x * 12.7 + y * 31.1 + z * 7.3) * 4375.5; return s - Math.floor(s) };
function skin(cols) { // both sides at once, shaded smoothly across cells
  const P = [], tag = [], tri = (a, c, d, t) => { const e = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-4; if (e(a, c) || e(c, d) || e(a, d)) return; P.push(...a, ...c, ...d); tag.push(t) }; for (let i = 0; i < cols.length - 1; i++) for (let j = 0; j < ROWS.length - 1; j++) { const [f, k] = cols[i], g = cols[i + 1][0], y0 = ROWS[j], y1 = ROWS[j + 1], t = zone[k]((y0 + y1) / 2), arch = (x, y, z) => [x, z > 2.45 ? y - .07 * x * x * Math.min(1, Math.max(0, (y - 2) / .7)) * Math.min(1, (z - 2.45) / .9) * (slim(y) > .9 ? 1 : 0) : y, z], at = (h, y, s) => { const [x, z] = h(y); return arch(x * s, y, z) };
    for (const s of [1, -1]) { const a = at(f, y0, s), c = at(g, y0, s), d = at(g, y1, s), e = at(f, y1, s); if (s > 0) { tri(a, d, c, t); tri(a, e, d, t) } else { tri(a, c, d, t); tri(a, d, e, t) } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); smooth(g); const N = g.attributes.normal.array, B = b(), G = b(), K = b(), c = new T.Color(), dust = new T.Color('#6d6455');
  tag.forEach((t, i) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P.slice(i * 9, i * 9 + 9), 3)); q.setAttribute('normal', new T.Float32BufferAttribute(N.slice(i * 9, i * 9 + 9), 3)); const o = B.c.length, dark = t === BLACK || t === SEAL; (dark ? K : t ? B : G).add(q, t || '#fff'); if (t && !dark) for (let k = 0; k < 3; k++) { const [x, y, z] = P.slice(i * 9 + k * 3, i * 9 + k * 3 + 3), m = Math.max(0, 1 - (y - .22) / .75) ** 1.6 * (.26 + .16 * grain(x, 0, Math.round(z * 3))) + (y > 3.05 ? .16 : 0); c.fromArray(B.c, o + k * 3).lerp(dust, m).toArray(B.c, o + k * 3) } }); return [B, G, K] } // satin black is kept apart, so it does not mirror the blue of the sky; road dirt low down, dust on the roof
// rounded shading where neighbouring faces meet at less than about 45 degrees, sharp edges elsewhere
function smooth(g) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, by = new Map(), key = i => [0, 1, 2].map(k => Math.round(p.array[i * 3 + k] * 500)).join(), at = i => new T.Vector3().fromBufferAttribute(n, i), face = []; for (let i = 0; i < p.count; i++) { face.push(at(i)); const k = key(i); by.has(k) ? by.get(k).push(i) : by.set(k, [i]) }
  for (const l of by.values()) for (const i of l) { const s = new T.Vector3(); for (const j of l) if (face[j].dot(face[i]) > .7) s.add(face[j]); s.normalize(); n.setXYZ(i, s.x, s.y, s.z) }
}
const join = (X, B) => { const o = X.p.length / 3; for (const k of 'pncu') for (const v of B[k]) X[k].push(v); for (const v of B.i) X.i.push(v + o) };
function bogie(X, z) { for (const s of [-1, 1]) for (const e of [-.9, .9]) X.add(new T.CylinderGeometry(.3, .3, .1, 18), '#26292b', new T.Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * .75, .3, z + e)); X.box(0, .3, z, 1.3, .2, 2.3, '#17191b') }
/** low equipment boxes on the roof, set in from the edge */
const roof = (X, z, l, h = .2) => { X.add(new T.ExtrudeGeometry(new T.Shape([[-.72, 0], [.72, 0], [.68, h * .7], [.58, h], [-.58, h], [-.68, h * .7]].map(p => new T.Vector2(...p))), { depth: l, bevelEnabled: false }), '#aab0af', new T.Matrix4().makeTranslation(0, 3.14, z - l / 2)); for (const s of [-1, 1]) for (let k = -l / 2 + .25; k < l / 2 - .1; k += .3) X.box(s * .703, 3.14 + h * .38, z + k, .03, h * .34, .2, '#5f6667', 0, 0, s * -.05) };
const SEAT = '#1f3fa8';
/** floor, ceiling, inside walls, seats in pairs facing along the tram, poles and a few passengers between z0 and z1, leaving the doorways clear */
function inside(X, z0, z1, doors) { const l = z1 - z0, m = (z0 + z1) / 2, w = HW - .06; X.box(0, FL, m, w * 2, .04, l, '#5b6063'); X.box(0, 2.5, m, w * 2 - .1, .03, l, '#dfe2e1'); for (const s of [-1, 1]) X.box(s * .45, 2.478, m, .12, .015, l * .96, '#f5f2df'); const walls = (a, c) => { if (c - a < .2) return; for (const s of [-1, 1]) X.box(s * w, .76, (a + c) / 2, .03, .8, c - a, '#c4c9c9') }; let e = z0; for (const d of doors) { walls(e, d - .72); e = d + .72 } walls(e, z1);
  for (let z = z0 + .5; z < z1 - .35; z += .86) { if (doors.some(d => Math.abs(d - z) < 1.02)) continue; for (const s of [-1, 1]) for (const q of [.53, .99]) { const x = s * q; X.box(x, FL + .45, z, .42, .07, .42, SEAT); X.box(x, FL + .82, z - .21, .42, .72, .06, SEAT, -.12); X.box(x, FL + 1.2, z - .265, .3, .08, .045, '#e8d012', -.12); X.box(x, FL + .22, z, .05, .42, .3, '#8b9194'); place(X, x, FL, z - .04, 1, .34) } X.tube([.3, FL, z - .24], [.3, 2.5, z - .24], .016, YEL, 6) }
  for (const d of doors) { for (const s of [-1, 1]) for (const k of [-.8, .8]) X.tube([s * .95, FL, d + k], [s * .95, 2.5, d + k], .017, YEL, 6); place(X, .25, FL + .02, d, 0, .66, 1.4) } for (const s of [-1, 1]) X.tube([s * .5, 2.05, z0 + .1], [s * .5, 2.05, z1 - .1], .014, YEL, 5) }
/** a flat rounded strip lying on the face of the nose */
const onFace = (X, y, x0, x1, h, col, lift = .008) => { const p = [], n = 7, r = h / 2, O = []; for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + i / n * Math.PI; O.push([x0 + r + Math.cos(a) * r, y + Math.sin(a) * r]) } for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; O.push([x1 - r + Math.cos(a) * r, y + Math.sin(a) * r]) } const v = ([x, h]) => [x, h, bow(x, h) + lift], c = v([(x0 + x1) / 2, y]); O.forEach((q, i) => p.push(...c, ...v(q), ...v(O[(i + 1) % O.length]))); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); X.add(g, col) };

function cab() { // centred on z 0, 8.4 long, nose towards +z
  const L = 4.1, doors = [1.45], X = b(), S = b(), side = along(-L, 2.45, doors); side.pop(); const [p, g, k] = skin([...side, ...nose()]); join(S, k); inside(S, -L + .05, 2.2, doors, 11); roof(X, -1.4, 3.8); bogie(X, -2.6);
  for (const s of [-1, 1]) { onFace(X, .82, s > 0 ? .42 : -.8, s > 0 ? .8 : -.42, .125, '#3a3f42', .005); for (const q of [.53, .66]) onFace(X, .82, s * q - .055, s * q + .055, .1, '#f6f8f6', .012); onFace(X, .82, s * .76 - .035, s * .76 + .035, .07, '#b21d18', .012);
    X.tube([s * 1.2, 2.62, 2.9], [s * 1.47, 2.56, 3.02], .018, BLACK, 6); X.box(s * 1.47, 2.44, 3.02, .1, .26, .07, BLACK); X.box(s * (HW + .002), .78, 2.3, .01, .1, .05, '#4a5052') }
  X.box(0, .22, 3.3, 1.2, .12, .8, '#17191b'); // under the nose
  { const a = [.05, 1.2, bow(0, 1.2) + .03], c = [-.42, 1.86, bow(.42, 1.86) + .035]; X.tube(a, c, .012, SEAL, 5); X.tube([.11, 1.2, a[2]], [-.36, 1.84, c[2]], .008, SEAL, 5); X.tube([-.42, 1.45, bow(.42, 1.45) + .02], [-.42, 2.25, bow(.42, 2.25) + .02], .01, SEAL, 5) } // wiper
  S.box(0, FL, 3.05, 1.9, .04, 1.7, '#3c4144'); S.box(0, .95, 3.5, 1.5, .5, .5, '#26292b'); S.box(0, 1.22, 3.42, 1.3, .05, .42, '#1a1d1f', .25); for (const x of [-.42, .42]) S.box(x, 1.32, 3.44, .3, .2, .03, '#1c2124', -.4).box(x, 1.325, 3.422, .26, .16, .004, '#7fb7d6', -.4); S.box(0, 2.5, 2.8, 2, .03, 1.3, '#cdd1d0'); // desk and screens
  S.box(-.78, 1.4, 2.28, .62, 2.1, .05, '#c9cecd'); S.box(.88, 1.4, 2.28, .4, 2.1, .05, '#c9cecd'); S.box(.1, 2.3, 2.28, 1.3, .36, .05, '#c9cecd'); S.box(0, .9, 2.62, .46, .1, .44, '#2a2f38'); S.box(0, 1.25, 2.4, .46, .66, .09, '#2a2f38'); place(S, 0, .47, 2.66); // wall behind the driver, with its doorway
  for (const k of [0, 1]) ring(X, -L - .02 - k * .05, k ? .97 : .93, '#1b1d1f'); const D = b(); D.add(new T.PlaneGeometry(1.15, .24), '#fff', new T.Matrix4().makeRotationX(-.32).setPosition(0, 2.57, bow(0, 2.57) + .02)); for (const s of [-1, 1]) D.add(new T.PlaneGeometry(.8, .15), '#fff', new T.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s * (HW - .035), 2.25, -.1)); return [{ g: p.geo(), m: 'trampaint' }, { g: X.geo(), m: 'gloss' }, { g: S.geo(), m: 'plain' }, { g: D.geo(), m: 'tramdest' }, { g: g.geo(), m: 'trampane' }];
}
/** one fold of the rubber bellows between two parts */
const ring = (X, z, k, col) => { const Y = [.26, .6, 2.6, 2.84, 3.04, 3.14, 3.19]; for (const e of [-1, 1]) for (let i = 0; i < Y.length - 1; i++) { const q = y => [e * HW * slim(y) * k, y * (y > 2 ? .99 : 1), z]; X.tube(q(Y[i]), q(Y[i + 1]), .035, col, 5) } X.tube([-HW * .37, 3.16, z], [HW * .37, 3.16, z], .035, col, 5); X.tube([-HW * .9, .27, z], [HW * .9, .27, z], .035, col, 5) };
function mid(len, doors, extra) { const h = len / 2, X = b(), S = b(), [p, g, k] = skin(along(-h + .17, h - .17, doors)); join(S, k); inside(S, -h + .05, h - .05, doors); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) ring(X, s * (h - .01 - k * .05), k % 2 ? .97 : .93, k % 2 ? '#25282a' : '#141617'); extra?.(X); return [{ g: p.geo(), m: 'trampaint' }, { g: X.geo(), m: 'gloss' }, { g: S.geo(), m: 'plain' }, { g: g.geo(), m: 'trampane' }] }
const panto = X => { bogie(X, 0); roof(X, -1.5, 2, .2); const y = 3.2; X.box(0, y + .05, .6, 1.1, .08, 1.4, '#3a3f42'); for (const s of [-1, 1]) { X.tube([s * .4, y + .1, .1], [s * .2, y + 1.15, 1.3], .026, '#55595c', 6); X.tube([s * .2, y + 1.15, 1.3], [s * .5, 5.52, .35], .018, '#55595c', 6) } X.box(0, 5.55, .35, 1.6, .035, .05, '#33373a'); X.box(0, 5.55, .15, 1.6, .035, .05, '#33373a') };

const glassy = { color: '#fff' };
function shelter() { // 8 m long, open to both platform edges
  const X = b(), G = b(), m = '#3b4144', c = '#a87a4a'; for (const z of [-3, 3]) { X.tube([0, 0, z], [0, 2.75, z], .075, m, 8); for (const s of [-1, 1]) X.tube([0, 2.2, z], [s * .95, 2.82, z], .035, m, 5) } X.box(0, 2.9, 0, 2.5, .1, 8, '#4a5255'); X.box(0, 2.83, 0, 2.2, .03, 7.7, c); X.box(0, 2.99, 0, 1.5, .06, 7, '#1f2e44'); for (let z = -3.2; z < 3.4; z += .8) X.box(0, 3.03, z, 1.5, .02, .03, '#8f9aa6');
  for (const z of [-1.5, 1.5]) { X.box(0, .46, z, .5, .06, 2, c); for (const e of [-.8, .8]) X.box(0, .22, z + e, .36, .44, .06, m) } G.box(0, 1.35, 0, .03, 1.9, 5.6, '#fff'); return [{ g: X.geo(), m: 'plain' }, { g: G.geo(), m: 'clear' }];
}
function stopsign() { const X = b(), D = b(); X.tube([0, 0, 0], [0, 2.43, 0], .05, '#3b4144', 8); X.box(0, 2.72, 0, 1, .62, .07, '#14181b'); for (const s of [-1, 1]) D.add(new T.PlaneGeometry(.92, .54), '#fff', new T.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(0, 2.72, s * .038)); return [{ g: X.geo(), m: 'plain' }, { g: D.geo(), m: 'tramtime' }] }
const ticket = () => [{ g: b().box(0, .8, 0, .42, 1.6, .3, '#1f2e44').box(0, 1.25, .155, .3, .3, .01, '#7fb7d6').box(0, 1.25, -.155, .3, .3, .01, '#7fb7d6').geo(), m: 'plain' }];

/** the push button for people leaving the stop: a short post, the button facing those who walk towards the crossing */
const stopButton = () => { const B = b(); B.tube([0, 0, 0], [0, 1.16, 0], .038, '#e3b21c', 12); B.box(0, .012, 0, .17, .024, .17, '#4a4f51'); B.add(new T.CylinderGeometry(.044, .044, .03, 12), '#2a2d2f', new T.Matrix4().makeTranslation(0, 1.17, 0)); B.box(0, 1.02, -.06, .11, .24, .07, '#1b1d1f'); const disc = (r, c, y, z) => B.add(new T.CylinderGeometry(r, r, .012, 18).rotateX(Math.PI / 2), c, new T.Matrix4().makeTranslation(0, y, z)); disc(.04, '#e9ebea', 1.07, -.098); disc(.028, '#b9bec0', .97, -.098); return [{ g: B.geo(), m: 'plain' }] };

export function railProps(P) {
  P.stopbutton = stopButton();
  P.tramCab = cab(); P.tramMid = mid(5.2, [0]); P.tramBog = mid(5.8, [], x => { roof(x, 1.9, 1.3); panto(x) }); P.tramshelter = shelter(); P.tramsign = stopsign(); P.tramtkt = ticket();
  const g = new T.CylinderGeometry(.5, .5, 1, 6).rotateX(Math.PI / 2).translate(0, 0, .5); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); P.rod = [{ g, m: 'tint' }];
}
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return wrap(c) };
export function railMats({ M, std, G, t }) {
  const text = (k, w, h, l) => { const m = canvas(w, h, c => { c.fillStyle = '#0b0a08'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb640'; c.textBaseline = 'middle'; for (const [s, x, y, z, al] of l) { c.font = `700 ${z}px Overpass, Arial, sans-serif`; c.textAlign = al || 'center'; c.fillText(s, x, y) } }); const old = M[k]; if (old) { old.map?.dispose(); old.map = old.emissiveMap = m; old.needsUpdate = true } else M[k] = std({ map: m, emissive: '#fff', emissiveMap: m, emissiveIntensity: .9, roughness: .4 }) };
  const fits = (s, z, w) => Math.min(z, w / Math.max(1, s.length) / .6); let shown = '', to = [], told = ''; // where trams are going: on the vehicles and the stop signs
  const signs = (a, b) => { if (shown === a + '|' + b) return; shown = a + '|' + b; to = [a, b]; told = ''; text('tramdest', 512, 120, [[a.toUpperCase(), 256, 66, fits(a, 100, 490)]]); text('tramdest2', 512, 120, [[b.toUpperCase(), 256, 66, fits(b, 80, 490)]]); times('4 min', '4 min') };
  const times = (...w) => { if (told === w.join()) return; told = w.join(); text('tramtime', 460, 270, w.flatMap((v, i) => [[to[i], 24, 70 + i * 120, fits(to[i], 62, 260), 'left'], [v, 436, 70 + i * 120, 62, 'right']])) }; // when the next one leaves, each way
  signs('City', 'Mt Roskill'); Object.assign(M.tramdest.userData, { signs, times });
  const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }; G('groove', t.paintbase, '#3a3937', .9, off); M.rail = std({ color: '#aab0b3', roughness: .28, metalness: .85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); 
}
/** instances for every part of every tram; each part follows the curve of the track by itself */
export function tramBuild(view) { { const g = view.S.geo, p = (g?.place || '').split(', ').filter(s => s && s.length < 19); view.M.tramdest.userData.signs(...(g ? [p.at(-1) || 'City', p.length > 1 ? p[0] : 'City'] : ['City', 'Mt Roskill'])) }
  view.trams = []; for (const dir of [-1, 1]) { const l = view.sim.veh.filter(v => v.k === 'tram' && v.d === dir); if (l.length) view.trams.push({ l, im: TRAM.mods.map(([k, z, d]) => ({ z, d, P: view.props[k], at: [], q: view.props[k].map(p => view.mkInst(p.g, view.M[p.m === 'tramdest' && dir < 0 ? 'tramdest2' : p.m], l.length)) })) }) } }
export function tramPlace(view, set) { if (view.trams?.length && !view.rendering) { const c = view.cam.position; view.M.tramdest.userData.times(...nextTrams(view.sim, view.S.path.nearest(c.x, c.z).s)) } for (const V of view.trams || []) for (const { z, d, q, at } of V.im) { V.l.forEach((v, i) => { const s = v.s + z * v.d, x = e => { const l = view.sim.lane(v, e); return l ? (l.x0 + l.x1) / 2 : v.x }, a = view.S.path.pos(s - 2, x(s - 2)), b = view.S.path.pos(s + 2, x(s + 2)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, g = v.d * d / l; at[i] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) * g, (b[1] - a[1]) * g]; set(q, i, (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, (b[0] - a[0]) * g, (b[1] - a[1]) * g, v.off ? 0 : 1) }); for (const m of q) m.instanceMatrix.needsUpdate = true } }
