// Fine metalwork: fire escapes, balconies, lamp posts and signals. Each name_lo is the same thing seen from a distance.
// Fire escape and balcony parts: x along the wall, y up, z out from it; platform 3.4 m wide and 1 m deep, stair 2.3 m along and 3 m up.
import * as T from 'three';
import { Bld } from './geoms.js';
import { lit, DIM } from './signals.js';
const b = () => new Bld(), V = (...a) => new T.Vector3(...a), at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), W = '#fff';

/** a round bar along points, tapering from r0 to r1 */
export function bar(B, pts, r0, r1, col, sides = 8, steps = 0) {
  const c = new T.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), n = steps || (pts.length > 2 ? 18 : 1), fr = c.computeFrenetFrames(n), p = [], N = [], ix = [];
  for (let i = 0; i <= n; i++) { const o = c.getPointAt(i / n), r = r0 + (r1 - r0) * i / n; for (let k = 0; k <= sides; k++) { const a = k / sides * 2 * Math.PI, d = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); N.push(d.x, d.y, d.z); p.push(o.x + d.x * r, o.y + d.y * r, o.z + d.z * r); if (i && k) { const q = i * (sides + 1) + k; ix.push(q, q - 1, q - sides - 2, q, q - sides - 2, q - sides - 1) } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(ix); return B.add(g, col);
}
const ring = (B, x, y, z, r, turn, t = .006) => B.add(new T.TorusGeometry(r, t, 3, 10), W, new T.Matrix4().makeRotationY(turn ? Math.PI / 2 : 0).setPosition(x, y, z));

/** railing along x or z from a to b at a fixed offset: two flat top bars with rings between, thin square pickets */
function rail(B, a, e, off, along, { gap = .115, rings = 1, h = .95, t = .011, lo } = {}) {
  const P = (u, y) => along === 'x' ? [u, y, off] : [off, y, u], bx = (u, y, l, hh, w) => { const q = P(u, y); along === 'x' ? B.box(q[0], q[1], q[2], l, hh, w, W) : B.box(q[0], q[1], q[2], w, hh, l, W) }, m = (a + e) / 2, l = Math.abs(e - a), n = Math.max(1, Math.round(l / gap));
  bx(m, h, l + .02, .014, .034); bx(m, h - .13, l, .012, .012); bx(m, .09, l, .012, .014); for (let k = 0; k <= n; k++) bx(a + (e - a) * k / n, (h - .05) / 2 + .02, t, h - .13, t); if (rings && !lo) for (let k = 0; k < n; k++) { const q = P(a + (e - a) * (k + .5) / n, h - .066); ring(B, q[0], q[1], q[2], .046, along === 'z') }
}
function platform(lo) {
  const B = b(), w = 1.7; for (const z of [.03, .99]) B.box(0, -.02, z, 3.4, .055, .012, W); for (const x of [-w, -.57, .57, w]) B.box(x, -.02, .5, .012, .055, .98, W);
  if (lo) { for (let k = 0; k < 7; k++) B.box(0, 0, .1 + k * .135, 3.4, .01, .07, W); rail(B, -w, w, .985, 'x', { gap: .26, t: .018, lo }); for (const s of [-1, 1]) rail(B, .05, .96, s * w, 'z', { gap: .3, t: .018, lo }); return B.geo() }
  for (let k = 0; k < 15; k++) B.box(0, .008, .05 + k * .065, 3.4, .007, .034, W); // floor of flat slats with gaps
  rail(B, -w, w, .985, 'x'); for (const s of [-1, 1]) { rail(B, .05, .96, s * w, 'z'); B.box(s * w, .5, .985, .028, 1.02, .028, W).add(new T.SphereGeometry(.03, 8, 6), W, at(s * w, 1.035, .985)) }
  for (const x of [-w + .02, -.57, .57, w - .02]) { bar(B, [[x, -.05, .95], [x, -.2, .62], [x, -.45, .28], [x, -.82, .03]], .011, .011, W, 5, 8); ring(B, x, -.17, .2, .085, 1, .007); B.box(x, -.42, .012, .03, .85, .012, W) } return B.geo(); // scrolled brackets
}
function stair(lo) {
  const B = b(), l = Math.hypot(2.3, 3), a = Math.atan2(3, 2.3), n = 13; for (const z of [-.24, .24]) { B.box(0, 1.5, z, l, .1, .01, W, 0, 0, a); bar(B, [[-1.15, .82, z], [1.15, 3.82, z]], .013, .013, W, lo ? 3 : 6); if (!lo) bar(B, [[-1.15, .42, z], [1.15, 3.42, z]], .007, .007, W, 4); for (let k = 0; k < (lo ? 3 : 6); k++) { const t = k / (lo ? 2 : 5); B.box(-1.15 + t * 2.3, .41 + t * 3, z, .014, .82, .014, W) } }
  for (let k = 1; k < n; k++) for (const d of lo ? [0] : [-.06, 0, .06]) B.box(-1.15 + k * 2.3 / n + d, k * 3 / n, 0, lo ? .16 : .045, .012, .47, W); return B.geo();
}
function ladder() { const B = b(); for (const x of [-.2, .2]) bar(B, [[x, 0, 0], [x, 4, 0]], .014, .014, W, 6); for (let y = .2; y < 4; y += .3) B.tube([-.2, y, 0], [.2, y, 0], .009, W, 5); for (const y of [.5, 2, 3.5]) for (const x of [-.2, .2]) B.box(x, y, -.05, .02, .02, .1, W); return B.geo() }
function balcony(lo) { // concrete slab with a dark metal railing
  const B = b(), c = '#3c3f42'; B.box(0, -.02, .66, 3.2, .16, 1.32, '#dcd9d2').box(0, -.105, 1.28, 3.2, .02, .03, '#b5b2ab'); const n = lo ? 14 : 30, bx = (x, y, z, w, h, d) => B.box(x, y, z, w, h, d, c);
  bx(0, 1.1, 1.27, 3.14, .035, .05); bx(0, .14, 1.27, 3.14, .025, .025); for (let k = 0; k <= n; k++) bx(-1.55 + k * 3.1 / n, .62, 1.27, .014, .95, .014); for (const s of [-1, 1]) { bx(s * 1.55, 1.1, .64, .05, .035, 1.28); bx(s * 1.55, .14, .64, .025, .025, 1.28); for (let k = 0; k < n / 2.4; k++) bx(s * 1.55, .62, .06 + k * 1.2 / (n / 2.4), .014, .95, .014); bx(s * 1.55, .58, 1.27, .045, 1.05, .045) } return B.geo();
}

/* ---- poles ---- */
const STEEL = '#a4a9ab', DARK = '#777d80', YEL = '#e0a51c', YEL2 = '#b98312';
const foot = (B, r = .2) => { B.add(new T.CylinderGeometry(r * .78, r, .5, 8), STEEL, at(0, .3, 0)).add(new T.CylinderGeometry(r * .5, r * .76, .1, 8), STEEL, at(0, .6, 0)).box(0, .03, 0, r * 2.3, .06, r * 2.3, DARK); for (const x of [-1, 1]) for (const z of [-1, 1]) B.add(new T.CylinderGeometry(.02, .02, .07, 6), '#5b6063', at(x * r * .95, .09, z * r * .95)) };
function lamp(onto) { // one slender pole that bends over the road, with a flat lamp head; onto = only the top part, which carries on up from a traffic signal's pole
  const B = b(); if (!onto) foot(B); bar(B, [...onto ? [[0, 5.5, 0], [0, 6.3, 0]] : [[0, .55, 0], [0, 3, 0], [0, 5.6, 0]], [0, 7.1, .12], [0, 8.2, .62], [0, 8.8, 1.45], [0, 9, 2.4]], onto ? .066 : .1, .038, STEEL, 10, 30); if (!onto) B.box(0, 1, .1, .1, .22, .012, DARK);
  B.add(new T.CylinderGeometry(.05, .05, .2, 10), DARK, new T.Matrix4().makeRotationX(Math.PI / 2 - .05).setPosition(0, 9, 2.45)); const h = new T.BoxGeometry(.3, .09, .72, 1, 1, 3), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / .36; p.setX(i, p.getX(i) * (1 - .25 * Math.max(0, -z))); if (p.getY(i) > 0) { p.setX(i, p.getX(i) * .7); p.setY(i, .05 - .022 * z * z) } } h.computeVertexNormals(); B.add(h, '#b3b8ba', at(0, 8.99, 2.82)).add(new T.CylinderGeometry(.035, .035, .07, 8), '#3c4043', at(0, 9.06, 2.66)).box(0, 8.935, 2.84, .2, .02, .46, '#f5f2df'); return B.geo();
}
/** three-lamp head facing along `turn` (radians round y), hung at x, y, z */
function head(B, x, y, z, turn) {
  const M = (px, py, pz, r) => new T.Matrix4().makeRotationY(turn).setPosition(x, y, z).multiply((r || new T.Matrix4()).setPosition(px, py, pz)), Rx = () => new T.Matrix4().makeRotationX(Math.PI / 2);
  for (let k = 0; k < 3; k++) { const h = .33 - k * .33; B.add(new T.BoxGeometry(.33, .315, .17), YEL, M(0, h, 0)).add(new T.BoxGeometry(.28, .28, .05), YEL2, M(0, h, -.1)).add(new T.CylinderGeometry(.135, .135, .02, 16), '#17191a', M(0, h, .088, Rx())).add(new T.SphereGeometry(.118, 14, 5, 0, 2 * Math.PI, 0, 1), DIM[k], new T.Matrix4().makeRotationY(turn).setPosition(x, y, z).multiply(new T.Matrix4().compose(V(0, h, .05), new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0)), V(1, .5, 1))));
    const v = new T.CylinderGeometry(.142, .15, .2, 14, 1, true, -Math.PI * .78, Math.PI * 1.56), inner = v.clone(); inner.index.array.reverse(); B.add(v, YEL, M(0, h, .19, new T.Matrix4().makeRotationX(Math.PI / 2).multiply(new T.Matrix4().makeRotationY(Math.PI)))); B.add(inner, '#22201a', M(0, h, .19, new T.Matrix4().makeRotationX(Math.PI / 2).multiply(new T.Matrix4().makeRotationY(Math.PI)))) }
}
function walk(B, y, turn) { // pedestrian signal on the pole
  const M = (px, py, pz) => new T.Matrix4().makeRotationY(turn).multiply(at(px, y + py, pz)), bx = (w, h, d, col, ...p) => B.add(new T.BoxGeometry(w, h, d), col, M(...p)); bx(.44, .42, .2, YEL, 0, 0, .27); bx(.48, .03, .18, YEL, 0, .215, .42); for (const s of [-1, 1]) bx(.02, .42, .14, YEL, s * .23, 0, .42); bx(.37, .35, .01, '#121314', 0, 0, .375); bx(.05, .05, .16, DARK, 0, .1, .1); bx(.05, .05, .16, DARK, 0, -.1, .1);
}
const HEADS = [...[1, -1].flatMap(d => [{ x: d * .13, y: 5.86, z: 5.55, turn: d * Math.PI / 2 }, { x: d * .32, y: 3.9, z: 0, turn: d * Math.PI / 2 }]), { x: 0, y: 3.9, z: .32, turn: 0, side: 1 }];
function signal() { // arm reaches over the carriageway (+z), held by two rods from the top of the pole
  const B = b(), arm = [[0, 5.7, 0], [0, 6.02, .9], [0, 6.3, 2.3], [0, 6.46, 4], [0, 6.5, 5.9]]; foot(B, .22); bar(B, [[0, .6, 0], [0, 7.5, 0]], .1, .062, STEEL, 10); B.add(new T.SphereGeometry(.07, 10, 6), STEEL, at(0, 7.5, 0)); bar(B, arm, .06, .03, STEEL, 8, 24); B.add(new T.CylinderGeometry(.12, .12, .3, 10), DARK, at(0, 5.72, 0));
  for (const [z, y] of [[2.3, 6.3], [4.4, 6.48]]) B.tube([0, 7.38, 0], [0, y, z], .009, '#60666a', 4); B.add(new T.CylinderGeometry(.09, .09, .05, 10), DARK, at(0, 7.38, 0));
  for (const h of HEADS) head(B, h.x, h.y, h.z, h.turn); B.tube([0, 6.5, 5.55], [0, 6.3, 5.55], .025, DARK, 6).box(0, 6.36, 5.55, .3, .03, .05, DARK); for (const y of [4.2, 3.6]) B.box(0, y, 0, .5, .03, .04, DARK).box(0, y, .14, .04, .03, .28, DARK);
  walk(B, 2.55, 0); B.box(0, 1.08, .13, .13, .24, .08, '#cfd2cf').add(new T.CylinderGeometry(.03, .03, .03, 10), '#2b2e30', new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 1.06, .18)); return B.geo();
}
function signals() { // the pole, and the pedestrian head that faces along the street, which is hung on whichever side the junction is
  const B = b(), lens = k => [new T.SphereGeometry(.121, 14, 5, 0, 2 * Math.PI, 0, 1).scale(1, .5, 1).rotateX(Math.PI / 2), 0, .33 - k * .33, .053], ped = side => [{ x: 0, y: 2.55, z: .386, turn: 0, side, us: 1 }]; walk(B, 2.55, 0); const s = [{ g: signal(), m: 'metal2' }], p = [{ g: B.geo(), m: 'metal2' }]; s.lit = lit(HEADS, lens, ped(1)); p.lit = lit([], null, ped(0)); return { signal: s, signalped: p };
}
export const ironwork = () => { const o = (g, m = 'tint') => [{ g, m }]; return { escplat: o(platform()), escplat_lo: o(platform(1)), escstair: o(stair()), escstair_lo: o(stair(1)), escladder: o(ladder()), escladder_lo: o(ladder()), balcony: o(balcony()), balcony_lo: o(balcony(1)), lamp: o(lamp(), 'metal2'), siglamp: o(lamp(1), 'metal2'), ...signals() } };
