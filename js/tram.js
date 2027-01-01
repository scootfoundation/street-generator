// The light rail vehicle and stop furniture, modelled in code. 33 m long, 2.65 m wide, low floor, in five articulated parts.
// Yellow and navy livery, after the official visualisations. z runs along the vehicle, x across it.
import * as T from 'three';
import { Bld } from './geoms.js';
import { wrap } from './textures.js';
import { TRAM } from './lightrail.js';
const b = () => new Bld(), HW = TRAM.w / 2, DARK = '#14181b', NAVY = '#12304a', YEL = '#f2dc12', PANEL = '#d3d8da', FL = .32;
// half outline of the body, bottom to roof: [x as a share of the half width, y]
const RING = [[0, .2], [.9, .2], [.975, .3], [1, .62], [1, 1.02], [.985, 2.5], [.95, 2.86], [.84, 3.12], [.6, 3.24], [0, 3.28]];
const N = RING.length, GLASS = 4; // segment 4 (from y 1.02 to 2.5) is the window band

function shell(st, colour) { // st: [{z(y), k: width share}] ordered from the back to the front
  const parts = { body: [], glass: [] }, full = [...RING, ...RING.slice(1, -1).reverse().map(([x, y]) => [-x, y])], n = full.length, at = (s, j) => { const [x, y] = full[j % n]; return [x * HW * s.k, y > 2.9 ? y - (1 - s.k) * .25 : y, s.z(y)] }, seg = j => j < N - 1 ? j : 2 * N - 3 - j;
  const quad = (A, B, C, D, g) => parts[g].push([A, B, C], [A, C, D]);
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < n; j++) quad(at(st[i], j), at(st[i], j + 1), at(st[i + 1], j + 1), at(st[i + 1], j), seg(j) === GLASS ? 'glass' : 'body');
  for (const [s, f] of [[st[0], -1], [st.at(-1), 1]]) for (let j = 0; j < N - 1; j++) { const a = at(s, j), c = at(s, j + 1), m = ([x, y, z]) => [-x, y, z]; f > 0 ? quad(a, c, m(c), m(a), j === GLASS ? 'glass' : 'body') : quad(m(a), m(c), c, a, j === GLASS && s.cab ? 'glass' : 'body') }
  const geo = l => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l.flat(2), 3)); smooth(g); return g }, G = geo(parts.body), B = b(), P = G.attributes.position, Q = G.attributes.normal;
  for (let i = 0; i < P.count; i += 3) { // painted face by face: yellow frame round the windscreen and along the roof edge, navy above the windows
    const m = A => [0, 1, 2].map(k => (A.array[i * 3 + k] + A.array[i * 3 + 3 + k] + A.array[i * 3 + 6 + k]) / 3), [x, y, z] = m(P), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P.array.slice(i * 3, i * 3 + 9), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Q.array.slice(i * 3, i * 3 + 9), 3));
    const nose = st.at(-1).cab && z > 2.55, c = nose ? y > 2.5 && z > 3 ? NAVY : YEL : y < 1.1 ? PANEL : y < 2.84 ? NAVY : y < 3.25 && Math.abs(x) > .7 ? YEL : '#c9cecf'; B.add(g, c) }
  return [B, geo(parts.glass)];
}
// rounded shading where neighbouring faces meet at less than about 45 degrees, sharp edges elsewhere
function smooth(g) {
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, by = new Map(), key = i => [0, 1, 2].map(k => Math.round(p.array[i * 3 + k] * 500)).join(), at = i => new T.Vector3().fromBufferAttribute(n, i), face = []; for (let i = 0; i < p.count; i++) { face.push(at(i)); const k = key(i); by.has(k) ? by.get(k).push(i) : by.set(k, [i]) }
  for (const l of by.values()) for (const i of l) { const s = new T.Vector3(); for (const j of l) if (face[j].dot(face[i]) > .7) s.add(face[j]); s.normalize(); n.setXYZ(i, s.x, s.y, s.z) }
}
const flat = z => () => z, join = (X, B) => { const o = X.p.length / 3; for (const k of 'pncu') for (const v of B[k]) X[k].push(v); for (const v of B.i) X.i.push(v + o) };
function fit(X, G, z0, z1, doors, side = [-1, 1]) { // things fixed to both sides between z0 and z1
  for (const s of side) {
    X.box(s * (HW + .004), .36, (z0 + z1) / 2, .012, .16, z1 - z0, '#8d9599'); X.box(s * (HW + .004), 2.62, (z0 + z1) / 2, .02, .2, z1 - z0, NAVY);
    for (const d of doors) { G.box(s * (HW + .006), FL + 1.14, d, .02, 2.16, 1.42, '#fff'); for (const z of [-.73, 0, .73]) X.box(s * (HW + .018), FL + 1.12, d + z, .02, 2.2, z ? .07 : .035, z ? NAVY : '#2a2f32'); X.box(s * (HW + .018), FL + 2.24, d, .02, .09, 1.5, NAVY); X.box(s * (HW + .02), FL + .04, d, .03, .08, 1.4, '#e0b43a') }
    for (let z = z0 + 1.1; z < z1 - .5; z += 1.55) if (!doors.some(d => Math.abs(d - z) < 1)) X.box(s * (HW + .002), 1.76, z, .012, 1.46, .05, '#0c0f11');
  }
}
const roof = (X, z, l, h = .34) => { X.box(0, 3.24 + h / 2, z, 1.7, h, l, '#cfd3d2'); for (const s of [-1, 1]) X.box(s * .87, 3.24 + h / 2, z, .03, h * .6, l * .86, '#8f9695') };
function bogie(X, z) { for (const s of [-1, 1]) for (const e of [-.9, .9]) X.add(new T.CylinderGeometry(.3, .3, .1, 18), '#26292b', new T.Matrix4().makeRotationZ(Math.PI / 2).setPosition(s * .75, .3, z + e)); X.box(0, .32, z, 1.3, .22, 2.3, '#17191b') }

function cab() { // centred on z 0, 8.4 long, nose towards +z
  const L = 4.2, S = [{ z: flat(-L + .1), k: 1 }, { z: flat(1.9), k: 1 }], nose = [[.0, 1], [.3, .985], [.55, .945], [.76, .87], [.9, .77], [1, .66]];
  for (const [t, k] of nose) S.push({ k, cab: 1, z: y => { const f = L - Math.max(0, y - 1) * .5 - Math.max(0, .62 - y) * .22 - (y > 2.7 ? (y - 2.7) * 1.1 : 0); return 2 + (f - 2) * t } }); const X = b(), G = b(), [p, g] = shell(S); join(X, p); G.add(g, '#fff');
  for (const s of [-1, 1]) X.box(s * (HW + .006), 1.76, 2.2, .03, 1.5, .5, YEL);
  fit(X, G, -L + .1, 1.9, [-.2]); roof(X, -1.6, 3.6); bogie(X, -2.6);
  for (const s of [-1, 1]) { X.box(s * .62, .84, 3.98, .42, .13, .22, '#f6f8f6', 0, s * .32); X.box(s * .62, .66, 4.03, .4, .05, .2, '#b21d18', 0, s * .32); X.box(s * (HW + .14), 2.35, 2.2, .2, .32, .1, DARK) }
  X.box(0, .52, 4.02, 1.55, .34, .2, YEL); X.box(0, .76, 3.97, 1.7, .2, .2, DARK); X.box(0, .3, 3.9, 1.5, .18, .3, '#1a1d1f'); X.box(0, 1.5, 3.84, .03, .75, .04, '#08090a', .48);
  const D = b(); D.add(new T.PlaneGeometry(1.2, .28), '#fff', new T.Matrix4().makeRotationX(-.46).setPosition(0, 2.4, 3.56)); return [{ g: G.geo(), m: 'vglass' }, { g: X.geo(), m: 'gloss' }, { g: D.geo(), m: 'tramdest' }];
}
function mid(len, doors, extra) { const h = len / 2, X = b(), G = b(), [p, g] = shell([{ z: flat(-h + .2), k: 1 }, { z: flat(h - .2), k: 1 }]); join(X, p); G.add(g, '#fff'); fit(X, G, -h + .2, h - .2, doors); for (const s of [-1, 1]) { X.box(0, 1.72, s * (h - .1), TRAM.w - .3, 2.75, .34, '#1b1e20'); for (const k of [-.07, .07]) X.box(0, 1.72, s * (h - .1) + k, TRAM.w - .2, 2.85, .05, '#2a2e30') } extra?.(X); return [{ g: G.geo(), m: 'vglass' }, { g: X.geo(), m: 'gloss' }] }
const panto = X => { bogie(X, 0); roof(X, -1.5, 2, .3); const y = 3.3; X.box(0, y + .05, .6, 1.2, .1, 1.5, '#3a3f42'); for (const s of [-1, 1]) { X.tube([s * .4, y + .1, .1], [s * .2, y + 1.1, 1.3], .03, '#55595c', 5); X.tube([s * .2, y + 1.1, 1.3], [s * .5, 5.52, .35], .024, '#55595c', 5) } X.box(0, 5.55, .35, 1.6, .05, .3, '#33373a') };

const glassy = { color: '#fff' };
function shelter() { // 8 m long, open to both platform edges
  const X = b(), G = b(), m = '#3b4144', c = '#a87a4a'; for (const z of [-3, 3]) { X.tube([0, 0, z], [0, 2.75, z], .075, m, 8); for (const s of [-1, 1]) X.tube([0, 2.2, z], [s * .95, 2.82, z], .035, m, 5) } X.box(0, 2.9, 0, 2.5, .1, 8, '#4a5255'); X.box(0, 2.83, 0, 2.2, .03, 7.7, c); X.box(0, 2.99, 0, 1.5, .06, 7, '#1f2e44'); for (let z = -3.2; z < 3.4; z += .8) X.box(0, 3.03, z, 1.5, .02, .03, '#8f9aa6');
  for (const z of [-1.5, 1.5]) { X.box(0, .46, z, .5, .06, 2, c); for (const e of [-.8, .8]) X.box(0, .22, z + e, .36, .44, .06, m) } G.box(0, 1.35, 0, .03, 1.9, 5.6, '#fff'); return [{ g: X.geo(), m: 'plain' }, { g: G.geo(), m: 'clear' }];
}
function stopsign() { const X = b(), D = b(); X.tube([0, 0, 0], [0, 3.1, 0], .05, '#3b4144', 8); X.box(0, 2.72, 0, 1, .62, .07, '#14181b'); for (const s of [-1, 1]) D.add(new T.PlaneGeometry(.92, .54), '#fff', new T.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(0, 2.72, s * .038)); return [{ g: X.geo(), m: 'plain' }, { g: D.geo(), m: 'tramtime' }] }
const ticket = () => [{ g: b().box(0, .8, 0, .42, 1.6, .3, '#1f2e44').box(0, 1.25, .155, .3, .3, .01, '#7fb7d6').box(0, 1.25, -.155, .3, .3, .01, '#7fb7d6').geo(), m: 'plain' }];

export function railProps(P) {
  P.tramCab = cab(); P.tramMid = mid(5.2, [0]); P.tramBog = mid(5.8, [], panto); P.tramshelter = shelter(); P.tramsign = stopsign(); P.tramtkt = ticket();
  const g = new T.CylinderGeometry(.5, .5, 1, 6).rotateX(Math.PI / 2).translate(0, 0, .5); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); P.rod = [{ g, m: 'tint' }];
}
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return wrap(c) };
export function railMats({ M, std, G, t }) {
  const text = (k, w, h, l) => { const m = canvas(w, h, c => { c.fillStyle = '#0b0a08'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb640'; c.textBaseline = 'middle'; for (const [s, x, y, z, al] of l) { c.font = `700 ${z}px Overpass, Arial, sans-serif`; c.textAlign = al || 'center'; c.fillText(s, x, y) } }); const old = M[k]; if (old) { old.map?.dispose(); old.map = old.emissiveMap = m; old.needsUpdate = true } else M[k] = std({ map: m, emissive: '#fff', emissiveMap: m, emissiveIntensity: .9, roughness: .4 }) };
  const fits = (s, z, w) => Math.min(z, w / Math.max(1, s.length) / .6); let shown = ''; // where trams are going: on the vehicles and the stop signs
  const signs = (a, b) => { if (shown === a + '|' + b) return; shown = a + '|' + b; text('tramdest', 512, 120, [[a.toUpperCase(), 256, 66, fits(a, 100, 490)]]); text('tramdest2', 512, 120, [[b.toUpperCase(), 256, 66, fits(b, 80, 490)]]); text('tramtime', 460, 270, [[a, 24, 70, fits(a, 62, 260), 'left'], ['2 min', 436, 70, 62, 'right'], [b, 24, 190, fits(b, 62, 260), 'left'], ['5 min', 436, 190, 62, 'right']]) };
  signs('City', 'Mt Roskill'); M.tramdest.userData.signs = signs;
  // paving between and beside the rails: dark basalt-coloured setts
  const setts = canvas(512, 512, c => { c.fillStyle = '#6d6a66'; c.fillRect(0, 0, 512, 512); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const v = 128 + r() * 34; c.fillStyle = `rgb(${v},${v - 2},${v - 6})`; c.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 32 + 1.5, 61, 29) } }); setts.repeat.set(1 / 1.8, 1 / 1.8);
  G('track', setts, '#e6e3dd', .9); const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }; G('groove', t.paintbase, '#3a3937', .9, off); M.rail = std({ color: '#aab0b3', roughness: .28, metalness: .85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); G('tactileY', t.paintbase, '#e6b436', .8, off);
}
/** instances for every part of every tram; each part follows the curve of the track by itself */
export function tramBuild(view) { { const g = view.S.geo, p = (g?.place || '').split(', ').filter(s => s && s.length < 19); view.M.tramdest.userData.signs(...(g ? [p.at(-1) || 'City', p.length > 1 ? p[0] : 'City'] : ['City', 'Mt Roskill'])) }
  view.trams = []; for (const dir of [-1, 1]) { const l = view.sim.veh.filter(v => v.k === 'tram' && v.d === dir); if (l.length) view.trams.push({ l, im: TRAM.mods.map(([k, z, d]) => ({ z, d, q: view.props[k].map(p => view.mkInst(p.g, view.M[p.m === 'tramdest' && dir < 0 ? 'tramdest2' : p.m], l.length)) })) }) } }
export function tramPlace(view, set) { for (const V of view.trams || []) for (const { z, d, q } of V.im) { V.l.forEach((v, i) => { const s = v.s + z * v.d, x = e => { const l = view.sim.lane(v, e); return l ? (l.x0 + l.x1) / 2 : v.x }, a = view.S.path.pos(s - 2, x(s - 2)), b = view.S.path.pos(s + 2, x(s + 2)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, g = v.d * d / l; set(q, i, (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, (b[0] - a[0]) * g, (b[1] - a[1]) * g, v.hid ? 0 : 1) }); for (const m of q) m.instanceMatrix.needsUpdate = true } }
