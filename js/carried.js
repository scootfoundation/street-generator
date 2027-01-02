// What people have in their hands and on their backs: shopping, backpacks, phones, cups. One shape of each, drawn together for the whole street.
import * as T from 'three';
import { Bld } from './geoms.js';
import { POSE } from './poses.js';
import { carries } from './people.js';
const COL = { tote: [[.62, .55, .42], [.05, .07, .12], [.5, .47, .4], [.28, .04, .05], [.06, .12, .08]], paper: [[.36, .22, .11], [.38, .24, .13], [.75, .74, .71], [.05, .05, .055], [.55, .2, .24]], pack: [[.03, .035, .045], [.05, .09, .17], [.1, .1, .1], [.2, .05, .04], [.07, .11, .07]], phone: [[1, 1, 1]], cup: [[.8, .8, .78], [.5, .33, .2]], helmet: [[.75, .75, .73], [.03, .03, .035], [.5, .03, .02], [.02, .12, .35], [.03, .03, .035], [.55, .62, .05]], lead: [[.25, .02, .02], [.03, .03, .035], [.05, .1, .3]] };
/** the shapes. Bags hang from their handles, which are at 0; a backpack is placed by the middle of the back */
export function carried() {
  const P = {}, W = '#ffffff', at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), one = (B, m = 'tint') => [{ g: B.geo(), m }], soft = (w, h, d, f) => { const g = new T.BoxGeometry(w, h, d, 3, 4, 4).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = f(p.getX(i) / w * 2, p.getY(i) / h * 2, p.getZ(i) / d * 2); p.setXYZ(i, q[0] * w / 2, q[1] * h / 2, q[2] * d / 2) } g.computeVertexNormals(); return g };
  { const B = new Bld(); B.add(soft(.13, .36, .37, (x, y, z) => [x * (y > 0 ? 1 - y * .72 : 1 + y * .15) * (1 - z * z * .35), y - (1 - z * z) * .1 * (y > 0 ? y : 0), z * (1 - .1 * y * y)]), W, at(0, -.42, 0)); for (const e of [-1, 1]) { let p = null; for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI, q = [e * .018, -.26 + Math.sin(a) * .27, Math.cos(a) * .1]; if (p) B.tube(p, q, .009, W, 4); p = q } } P.tote = one(B) }
  { const B = new Bld(); B.box(0, -.34, 0, .13, .36, .28, W).box(0, -.158, 0, .1, .006, .25, '#8d8d8d').box(.066, -.32, 0, .004, .1, .13, '#9a9a9a').box(-.066, -.32, 0, .004, .1, .13, '#9a9a9a'); for (const e of [-1, 1]) B.tube([e * .05, -.16, -.06], [0, 0, -.045], .004, '#777777', 4).tube([e * .05, -.16, .06], [0, 0, .045], .004, '#777777', 4); B.tube([0, 0, -.045], [0, 0, .045], .006, '#777777', 4); P.paper = one(B) }
  { const B = new Bld(), F = (x, y, z) => [x * (1 - .16 * Math.max(0, y) ** 2 - .12 * z * z * (z < 0 ? 1 : 0)), y - .1 * x * x * Math.max(0, y), z > 0 ? z : z * (1 - .4 * y * y)];
    // the side against the back is flat and touches it; the straps follow a middling pair of shoulders, and sink a little into broad ones
    B.add(soft(.3, .46, .16, F), W, at(0, -.07, -.07));
    B.add(soft(.24, .2, .07, F), '#c8c8c8', at(0, -.16, -.165));
    B.box(0, 0, -.152, .23, .012, .012, '#555555');
    const strap = [[.09, .13, -.005], [.115, .195, .045], [.125, .207, .105], [.125, .175, .17], [.12, .09, .215], [.12, -.03, .238], [.135, -.13, .2], [.15, -.2, .1]];
    for (const e of [-1, 1]) for (let k = 1; k < strap.length; k++) {
      const [p, q] = [strap[k - 1], strap[k]].map(([x, y, z]) => [x * e, y, z]);
      B.tube(p, q, k > 5 ? .01 : .017, '#4a4a4a', 5);
    }
    P.pack = one(B) }
  { const B = new Bld(), g = new T.SphereGeometry(1, 18, 10, 0, 6.2832, 0, 1.62), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), r = 1 + .035 * Math.cos(a * 7) * (1 - p.getY(i) ** 4); p.setXYZ(i, p.getX(i) * r, p.getY(i) * r, p.getZ(i) * r) } g.computeVertexNormals(); B.add(g, W, new T.Matrix4().compose(new T.Vector3(0, -.015, .005), new T.Quaternion().setFromEuler(new T.Euler(.1, 0, 0)), new T.Vector3(.112, .125, .145))); for (let k = -2; k < 3; k++) B.box(k * .034, .098 - k * k * .006, .01, .012, .012, .15, '#1c1c1c', .1, 0, -k * .16); P.helmet = one(B) } // the vents are dark strips
  P.phone = one(new Bld().box(0, .05, .02, .068, .138, .009, '#0c0d0f', -.5).box(0, .0525, .0145, .061, .124, .004, '#b9cbe0', -.5)); P.lead = one(new Bld().tube([0, 0, 0], [0, 0, 1], .006, W, 4));
  P.cup = one(new Bld().add(new T.CylinderGeometry(.041, .03, .11, 12), W, at(0, .04, .02)).add(new T.CylinderGeometry(.039, .043, .015, 12), '#16130f', at(0, .1, .02)).add(new T.CylinderGeometry(.0415, .0365, .045, 12), '#8a6a48', at(0, .045, .0203))); return P;
}
const M = new T.Matrix4(), fract = v => v - Math.floor(v);
/** frames for somebody standing or sitting still: [first, second, how far between] */
export const poseOf = s => { const P = POSE[s.pose]; if (!P) return [14, 14, 0]; if (s.pose === 'talk') return [[12, 12, 0], [13, 13, 0], [12, 14, .5], [13, 15, .5], [12, 13, .5], [13, 14, .25]][s.r * 6 | 0]; if (s.pose === 'idle') return [14, 15, Math.round(s.r * 4) / 4]; const f = P[0] + (P[1] > 1 && s.r > .5 ? 1 : 0); return [f, f, 0] };
/** decide what everybody carries, and make the shapes for it */
export function heldBy(view, all) {
  const H = {}, n = {}; for (const q of all) { if (q.in) continue; if (q.v) { if (view.S.st.drive === 'left' || fract(q.r * 41.3) < .6) { q.carry = [['helmet', 0, COL.helmet[fract(q.r * 131.7) * 6 | 0]]]; n.helmet = (n.helmet || 0) + 1 } continue } const s = q.st, r = fract(q.r * 57.31), L = []; if (s) { if (s.pose === 'phone' || s.pose === 'text') L.push(['phone', 1]); else if (s.pose === 'cup') L.push(['cup', 0]); if (s.with && !s.seat) L.push([s.with, s.pose === 'cup' ? 1 : 0]) } else if (q.w?.k !== 'chair' && q.w?.k !== 'pram') { if (fract(q.r * 23.7) < .13 && !q.w?.k) { q.hand = 'phone'; L.push(['phone', 1]) } const b = carries(r * .8); if (b) L.push([b, 0]); if (q.w?.k === 'dog') L.push(['lead', 1]) }
    if (L.length) { q.carry = L.map(([k, side]) => [k, side, COL[k][fract(q.r * 131.7) * COL[k].length | 0]]); for (const [k] of L) n[k] = (n[k] || 0) + 1 } }
  for (const k in n) H[k] = { n: 0, im: view.props[k].map(p => view.mkInst(p.g, view.M[p.m], n[k], null, new Float32Array(n[k] * 3).fill(1))) }; for (const k of ['phone', 'cup']) for (const im of H[k]?.im || []) im.castShadow = false; return H;
}
export const emptyHands = H => { for (const k in H) H[k].n = 0 };
/** put what someone carries at their hand, or on their back, in the pose they are in */
export function hold(H, set, carry, J, f0, f1, mx, x, y, z, fx, fz, s) {
  for (const [k, side, col] of carry) { const q = H[k]; if (k === 'lead') { const a = J[f0].hand[1], b = J[f1].hand[1], p = a.map((v, i) => (v + (b[i] - v) * mx) * s), d = [-.5 - p[0], .6 - p[1], .69 - p[2]], l = Math.hypot(...d), w = (u, v) => [fz * u + fx * v, -fx * u + fz * v], [X, Z] = w(p[0], p[2]), [dx, dz] = w(d[0], d[2]), h = Math.hypot(dx, dz); // from the hand to the collar; see where view3d puts the dog
      M.set(dz / h, -dx * d[1] / (h * l), dx, x + X, 0, h / l, d[1], y + p[1], -dx / h, -dz * d[1] / (h * l), dz, z + Z, 0, 0, 0, 1); for (const im of q.im) { im.setMatrixAt(q.n, M); im.instanceColor?.array.set(col, q.n * 3) } q.n++; continue }
    const a = k === 'helmet' ? J[f0].head : k === 'pack' ? J[f0].back : J[f0].hand[side], b = k === 'helmet' ? J[f1].head : k === 'pack' ? J[f1].back : J[f1].hand[side], p = a.map((v, i) => (v + (b[i] - v) * mx) * s); set(q.im, q.n, x + fz * p[0] + fx * p[2], y + p[1], z - fx * p[0] + fz * p[2], fx, fz, 1, 1); for (const im of q.im) if (im.instanceColor) im.instanceColor.array.set(col, q.n * 3); q.n++ }
}
export const fullHands = (H, send) => { for (const k in H) for (const im of H[k].im) { im.count = H[k].n; im.visible = H[k].n > 0; send(im.instanceMatrix, H[k].n); if (im.instanceColor) send(im.instanceColor, H[k].n) } };
