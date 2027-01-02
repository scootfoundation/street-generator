// Auckland: modelled details and surface materials used by auckland.js.
import * as T from 'three';
import { Bld } from '../geoms.js';
import { wrap, scuffed } from '../textures.js';
import { poleProps } from './auckland-poles.js';
import { clutterProps } from './auckland-clutter-props.js';
import { aklBuses } from './auckland-bus.js';
import { roadsignMats } from './auckland-signart.js';
import { drawPaint } from './auckland-marks.js';
import { nikau } from './auckland-trees.js';
import { farTrees } from './auckland-far.js';
import { upperProps } from './auckland-upper-props.js';
import { islandProps } from './auckland-island-props.js';
const b = () => new Bld(), M4 = () => new T.Matrix4();
const ext = (f, d = 1) => { const s = new T.Shape(); f(s); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }) };
const half = (s, r = .5, h = 1) => { for (let k = 0; k <= 16; k++) { const a = Math.PI * (1 - k / 16); s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * h) } };
function lantern() { const B = b(), r = '#d3261c'; B.add(new T.SphereGeometry(.17, 14, 10), r, M4().makeScale(1, .86, 1).setPosition(0, -.2, 0)); for (const y of [-.05, -.35]) B.add(new T.CylinderGeometry(.08, .08, .04, 10), '#d8a73a', M4().makeTranslation(0, y, 0)); B.tube([0, 0, 0], [0, -.05, 0], .008, '#222', 4); B.tube([0, -.37, 0], [0, -.55, 0], .02, '#d8a73a', 5); return [{ g: B.geo(), m: 'plain' }] }
function norfolk() { // Norfolk pine: a straight trunk with level tiers of upswept branches
  const B = b(), H = 21; B.tube([0, 0, 0], [0, H, 0], .32, '#5b5046', 8, .05); for (let k = 0; k < 17; k++) { const y = 3 + k * 1.06, L = 4.1 * (1 - k / 18) ** .8 + .35; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + k * .5, c = Math.cos(a), s = Math.sin(a), up = .1 * L, P = t => [c * L * t, y + up * t * t * 1.6 - .12 * Math.sin(t * 3), s * L * t]; for (let j = 0; j < 4; j++) { const A = P(j / 4), D = P((j + 1) / 4); B.tube(A, D, .17 - j * .02, ['#2f4a2b', '#365432', '#2a4327'][(k + i) % 3], 5, .15 - j * .025); if (j) for (const g of [-1, 1]) { const e = (.95 - j * .17) * L * .26; B.tube(A, [A[0] - s * g * e + c * e * .7, A[1] + .12, A[2] + c * g * e + s * e * .7], .11, ['#35522f', '#3c5c36'][j % 2], 4, .05) } } } } return [{ g: B.geo(), m: 'plain' }];
}
/** a distant tree: clumps of foliage, darker inside and below, with loose sprays of leaves that break up the outline */
function crown(lobes, sprays, seed) {
  const B = b(), rn = k => { const s = Math.sin((k + seed) * 91.7) * 43758.5; return s - Math.floor(s) }, c = new T.Color(), pos = [], nor = [], col = [], uv = []; const put = (p, n, sh) => { pos.push(...p); nor.push(...n); uv.push(0, 0); col.push(c.r * sh, c.g * sh, c.b * sh) };
  lobes.forEach(([x, y, z, r], q) => {
    c.set(['#4d6b38', '#5c7a41', '#436031', '#54703a'][q % 4]); const g = new T.IcosahedronGeometry(r, 1), p = g.attributes.position, at = i => { const v = new T.Vector3().fromBufferAttribute(p, i).divideScalar(r), h = Math.sin(v.x * 7.3 + q * 2) * Math.sin(v.y * 6.1 + q) + Math.sin(v.z * 8.7 + v.x * 5 + q * 3); return v.multiplyScalar(r * (1 + .13 * h)) }, out = v => { const n = v.clone().normalize().multiplyScalar(.75).add(new T.Vector3(x * .5, (y - .8) * .5 + .2, z * .5)).normalize(); return [n.x, n.y, n.z] }, sh = v => .5 + .62 * Math.min(1, Math.max(0, (v.y + y - .3) / 1.5)) * (.62 + .38 * (v.y / r * .5 + .5));
    for (let i = 0; i < p.count; i++) { const v = at(i); put([v.x + x, v.y + y, v.z + z], out(v), sh(v)) }
    for (let k = 0, m = sprays * r / lobes.reduce((a, l) => a + l[3], 0); k < m; k++) { const a = rn(k * 3 + q * 50) * 6.283, h = rn(k * 3 + 1 + q * 50) * 1.7 - .7, e = Math.sqrt(Math.max(0, 1 - h * h)), v = new T.Vector3(Math.cos(a) * e, h, Math.sin(a) * e), R = r * (1.02 + rn(k + 9) * .16), w = .1 + rn(k * 5 + q) * .12, t = new T.Vector3(-v.z, .5 - rn(k + q), v.x).normalize().multiplyScalar(w), o = v.clone().multiplyScalar(R), n = out(o), s = sh(o) * (.85 + rn(k * 7) * .5), P = [[o.x + t.x, o.y + t.y, o.z + t.z], [o.x - t.x, o.y - t.y, o.z - t.z], [o.x * 1.06 + v.x * w * .8, o.y * 1.06 + w * .9, o.z * 1.06 + v.z * w * .8]].map(g => [g[0] + x, g[1] + y, g[2] + z]), A = P[0], u = P[1].map((g, i) => g - A[i]), f = P[2].map((g, i) => g - A[i]), d = (u[1] * f[2] - u[2] * f[1]) * v.x + (u[2] * f[0] - u[0] * f[2]) * v.y + (u[0] * f[1] - u[1] * f[0]) * v.z; for (const g of d > 0 ? P : [P[0], P[2], P[1]]) put(g, n, s) }
  });
  const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.setIndex([...Array(pos.length / 3).keys()]); B.tube([0, 0, 0], [0, .6, 0], .06, '#5d5142', 5); const t = B.geo(), m = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'uv']) m.setAttribute(k, new T.Float32BufferAttribute([...g.attributes[k].array, ...t.attributes[k].array], g.attributes[k].itemSize)); m.setIndex([...g.index.array, ...[...t.index.array].map(i => i + pos.length / 3)]); return m;
}
export function aklProps(P) {
  farTrees(P);
  upperProps(P);
  islandProps(P);
  Object.assign(P, aklBuses());
  clutterProps(P);
  const one = (g, m = 'tint') => [{ g, m }], geo = g => b().add(g, '#fff').geo(), arch = (r0, k) => geo(ext(s => { half(s); const h = new T.Path(); half(h, .5 - r0, 1 - k); s.lineTo(-.5, 0); h.closePath(); s.holes.push(h) }));
  P.plaque = [{ g: P.sign[0].g, m: 'plaque' }, { g: P.sign[1].g, m: 'tint' }]; P.lantern = lantern(); P.norfolk = norfolk(); 
  poleProps(P);
  P.nikau = nikau(); P.nikau_lo = nikau(1);
  P.archhead = one(geo(ext(s => half(s)))); P.archped = P.archhead; P.archrim = one(arch(.06, .11)); P.triped = one(geo(ext(s => { s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, 1) })));
  { const B = b(), a = Math.atan2(1, .5), l = Math.hypot(.5, 1); for (const s of [-1, 1]) B.box(s * .25, .5, .5, l, .07, 1, '#fff', 0, 0, -s * a); P.tririm = one(geo(ext(s => { s.moveTo(-.54, 0); s.lineTo(-.44, 0); s.lineTo(0, .88); s.lineTo(.44, 0); s.lineTo(.54, 0); s.lineTo(0, 1.09) }))) }
  P.finial = one(b().box(0, .05, 0, .42, .1, .42, '#fff').add(new T.CylinderGeometry(.08, .15, .16, 10), '#fff', M4().makeTranslation(0, .18, 0)).add(new T.SphereGeometry(.16, 12, 9), '#fff', M4().makeTranslation(0, .4, 0)).geo());
  { const B = b(); B.box(0, 1.7, 0, 1, 3.4, 1, '#e8e5db'); const p = (v, c = '#fff') => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v.flat(), 3)); g.computeVertexNormals(); B.add(g, c) }, e = .55, a = [-e, 3.35, -e], q = [e, 3.35, -e], c = [e, 3.35, e], d = [-e, 3.35, e], r = [0, 5.7, -.2], s = [0, 5.7, .2]; p([a, r, q]); p([c, s, d]); p([q, r, s, q, s, c]); p([d, s, r, d, r, a]); P.farhouse = one(B.geo()) }
  P.blob = one(crown([[0, 1.15, 0, .74], [.52, .86, .2, .5], [-.5, .95, -.12, .52], [-.06, .8, .52, .5], [.14, .86, -.52, .48], [.24, 1.6, .12, .46], [-.3, 1.52, .2, .42], [.02, 1.45, -.34, .44]], 130, 1)); P.farblob = one(crown([[0, 1, 0, .88], [.5, .74, .34, .58]], 60, 7));
  { const g = new T.ConeGeometry(1, 1, 48, 8, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .5, a = Math.atan2(p.getZ(i), p.getX(i)), r = (1 - y) ** 1.5 * .88 + .12 + .04 * Math.sin(a * 5) * (1 - y); p.setXYZ(i, Math.cos(a) * r, Math.min(y, .93 + .05 * Math.sin(a * 2 + 1)), Math.sin(a) * r) } g.computeVertexNormals(); P.cone = one(b().add(g, '#5f7d3f').add(new T.CircleGeometry(.16, 20).rotateX(-Math.PI / 2), '#56743a', M4().makeTranslation(0, .9, 0)).geo()) }
  P.fartower = one(geo(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0)));
}
const canvas = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return wrap(c, srgb) };
export function aklMats({ M, std, G, wall, cell, t, a }) {
  const atlas = (l, rows, px) => canvas(2048, rows * 256, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 2048, rows * 256); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; l.forEach((n, i) => { c.save(); c.translate((i % 4) * 512 + 256, (i >> 2) * 256 + 134); c.scale(px[1], 1); c.font = `700 ${px[0]}px Overpass, "Arial Narrow", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`; c.fillText(n, 0, 0, 470 / px[1]); c.restore() }) }, false);
  const years = ['1908', '1911', '1914', '1922', '1924', '1926', '1910', '1928']; M.plaque = std({ map: atlas([...years, 'BRIDGMAN BUILDING', 'WOROTA BUILDING', 'VICTORY BUILDINGS', 'PENROSE BUILDING', "OWEN'S BUILDINGS", 'AUCKLAND MEAT CO', '1907', '1912'], 4, [170, .5]), roughness: .8 }, cell(4, 1));
  roadsignMats(M, std);
  G('grass', t.paintbase, '#7f9c52', .95);
  const bl = canvas(256, 512, c => { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [s, y] of [['LANE', 130], ['BUS', 385]]) { c.save(); c.translate(128, y); c.scale(1, 1.9); c.font = '700 100px Overpass, Arial, sans-serif'; c.fillText(s, 0, 0, 240); c.restore() } scuffed(c, 256, 512) }); M.buslane = new T.MeshStandardMaterial({ map: bl, transparent: true, roughness: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  M.aklpaint = M.buslane.clone();
  M.aklpaint.map = canvas(1024, 512, c => drawPaint(c, scuffed));
}
