// Parts fixed to building fronts. x along the wall, y up, z out from it. Windows and lintels are 1 wide and stretched to fit,
// so sizes across them are fractions of the opening. Each name_lo is the same thing seen from a distance.
import * as T from 'three';
import { Bld } from './geoms.js';
const b = () => new Bld(), W = '#fff', at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
const slab = (pts, depth, z = 0) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))), g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, z); return g };

/** sliding sash window: outer frame, upper sash in front, lower sash set back. n panes across. */
function sash(n) {
  const B = b(), j = .075 / n ** .5, e = .034; for (const s of [-1, 1]) B.box(s * (.5 - j / 2), .5, .045, j, 1, .11, W); B.box(0, 1 - e / 2, .045, 1, e, .11, W).box(0, e / 2, .055, 1, e, .15, W);
  for (let k = 0; k < n; k++) { const w = (1 - 2 * j) / n, c = -.5 + j + w * (k + .5), t = .042, fr = (y0, y1, z) => { for (const s of [-1, 1]) B.box(c + s * (w / 2 - t / 2), (y0 + y1) / 2, z, t, y1 - y0, .035, W); for (const y of [y0 + .013, y1 - .013]) B.box(c, y, z, w, .026, .035, W) }; fr(.5, 1 - e, .066); fr(e, .526, .036); if (k) B.box(c - w / 2, .5, .05, .05, 1, .12, W) } return B.geo();
}
const flat = (n, rail) => { const B = b(), q = (x, y, w, h) => B.add(new T.PlaneGeometry(w, h), W, at(x, y, .07)); q(0, .025, 1, .05); q(0, .975, 1, .05); for (let k = 0; k <= n; k++) q(-.465 + k / n * .93, .5, .07, 1); if (rail) q(0, .51, 1, .04); return B.geo() };
/** stone lintel with splayed ends and a raised keystone */
function lintel(lo) { const B = b(); B.add(slab([[-.56, 0], [.56, 0], [.64, .27], [-.64, .27]], .07), W); if (lo) return B.geo(); B.add(slab([[-.085, -.03], [.085, -.03], [.13, .36], [-.13, .36]], .13), W).box(0, .385, .075, .3, .05, .16, W); for (const s of [-1, 1]) B.add(slab([[s * .3, .27], [s * .64, .27], [s * .64, .33], [s * .36, .33]], .1), W); return B.geo() }
/** moulded hood on two small brackets */
function hood(lo) { const B = b(); B.box(0, .12, .035, 1.16, .24, .07, W).box(0, .3, .12, 1.36, .07, .24, W); if (lo) return B.geo(); B.box(0, .245, .09, 1.26, .05, .18, W).box(0, .355, .1, 1.3, .045, .2, W); for (const s of [-1, 1]) B.add(slab([[0, .22], [.16, .22], [.15, .12], [.08, .04], [.05, -.16], [0, -.2]], .11), W, new T.Matrix4().makeRotationY(-Math.PI / 2).setPosition(s * .57 + .055, 0, 0)); return B.geo() }
/** one 0.62 m length of cornice: a scrolled bracket and the row of dentils beside it. 1 high and 1 deep, stretched to fit */
function corbel() { const B = b(); B.add(slab([[0, 1], [1, 1], [1, .84], [.9, .7], [.72, .66], [.5, .52], [.36, .3], [.3, .1], [.18, 0], [0, 0]], .15), W, new T.Matrix4().makeRotationY(-Math.PI / 2).setPosition(.075, 0, 0)); for (const x of [-.24, -.14, .14, .24]) B.box(x, .84, .17, .06, .2, .34, W); return B.geo() }
/** window air conditioner, tipped back a little to drain, with folding panels either side */
function cooler(lo) {
  const B = b(), c = '#ebe8df', d = '#6f716d', a = .035; if (lo) return B.box(0, .22, .2, .6, .4, .5, c).box(0, .22, .46, .5, .3, .01, d).geo(); const q = new T.Matrix4().makeRotationX(a), bx = (x, y, z, w, h, l, col) => B.add(new T.BoxGeometry(w, h, l), col, q.clone().multiply(at(x, y, z)));
  bx(0, .22, .18, .6, .39, .5, c); bx(0, .22, .432, .54, .33, .012, '#3a3c3a'); for (let k = 0; k < 11; k++) bx(0, .075 + k * .029, .442, .54, .009, .014, '#b9b7ae'); for (const x of [-.27, 0, .27]) bx(x, .22, .447, .012, .33, .014, c); for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) bx(s * .3, .31 - k * .032, .28, .006, .012, .22, d); B.box(s * .385, .22, .05, .17, .4, .02, '#d9d6cb'); for (const k of [0, 1, 2]) B.box(s * (.335 + k * .05), .22, .064, .008, .4, .012, '#bdbab0'); B.tube([s * .22, .02, .36], [s * .22, -.28, .03], .01, '#55585a', 4) } bx(0, .418, .18, .61, .006, .36, '#dbd8ce'); B.box(0, .445, .05, .94, .05, .04, '#d9d6cb'); return B.geo();
}
/** sloping canvas with a scalloped front edge on a light frame */
function awning() {
  const B = b(), P = [[.02, .8], [.45, .6], [.88, .33], [1.24, .06]]; for (let i = 0; i < 3; i++) { const [z0, y0] = P[i], [z1, y1] = P[i + 1]; B.box(0, (y0 + y1) / 2, (z0 + z1) / 2, 1, .014, Math.hypot(z1 - z0, y1 - y0) + .006, W, Math.atan2(y0 - y1, z1 - z0)) }
  const s = [[-.5, 0], [.5, 0]], n = 14; for (let k = 0; k < n; k++) for (let i = 0; i <= 4; i++) s.push([.5 - (k + i / 4) / n, -.17 - .05 * Math.sin(i / 4 * Math.PI)]); B.add(slab(s, .012), W, at(0, .06, 1.235)); for (const e of [-.495, .495]) { B.tube([e, .05, 1.23], [e, .05, .02], .012, '#9a9a96', 5).tube([e, .05, .62], [e, .5, .6], .01, '#9a9a96', 4); B.add(slab([[-.02, .8], [-.45, .6], [-.88, .33], [-1.24, .06], [-1.24, .0], [-.9, .24], [-.45, .5], [-.02, .7]], .008), W, new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(e - .004, 0, 0)) } return B.geo();
}
export const facade = () => { const o = g => [{ g, m: 'tint' }]; return { win: o(sash(1)), win_lo: o(flat(1, 1)), win2: o(sash(3)), win2_lo: o(flat(3)), lintel: o(lintel()), lintel_lo: o(lintel(1)), hood: o(hood()), hood_lo: o(hood(1)), corbel: o(corbel()), ac: o(cooler()), ac_lo: o(cooler(1)), awning: o(awning()) } };
