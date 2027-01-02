// Draws the surroundings. Tens of thousands of things stand there, far too many to look at one by one as the camera
// moves, so they are kept in square cells: a cell is out of view, close or far off as a whole, and its
// copies are moved as one block of memory. One draw call for each shape at each distance, however many there are.
import * as T from 'three';
import { shapes } from './shapes.js';

const CELL = 110;
const DIST = [55, 150, 400, 800]; // where each simpler version of a tree takes over
const PLAIN = 200; // and where walls lose their window frames
const SMALL = { car: 750, block: 1000 }; // not worth drawing further off than this
let S = null;

export class Flock {
  /** v: the view. list: what around() gave */
  constructor(v, list) {
    S ||= shapes();
    this.v = v;
    this.kinds = [];
    for (const k in list) {
      const { m, c } = list[k],
        n = m.length / 16,
        geo = S[k];
      if (!geo) {
        console.warn('no geometry for', k);
        continue;
      }
      const cells = new Map();
      for (let i = 0; i < n; i++) {
        const q = Math.floor(m[i * 16 + 12] / CELL) + ',' + Math.floor(m[i * 16 + 14] / CELL);
        (cells.get(q) || cells.set(q, []).get(q)).push(i);
      }
      const M = new Float32Array(n * 16),
        C = new Float32Array(n * 3),
        K = [];
      let at = 0;
      for (const l of cells.values()) {
        const b = new T.Box3(),
          p = new T.Vector3();
        l.forEach((i, j) => {
          for (let e = 0; e < 16; e++) M[(at + j) * 16 + e] = m[i * 16 + e];
          for (let e = 0; e < 3; e++) C[(at + j) * 3 + e] = c[i * 3 + e];
          const y = m[i * 16 + 13];
          b.expandByPoint(p.set(m[i * 16 + 12], y, m[i * 16 + 14]));
          b.expandByPoint(p.set(m[i * 16 + 12], y + m[i * 16 + 5] * 2, m[i * 16 + 14]));
        });
        b.expandByScalar(12);
        K.push({ a: at, n: l.length, s: b.getBoundingSphere(new T.Sphere()) });
        at += l.length;
      }
      this.kinds.push({
        k,
        M,
        C,
        cells: K,
        far: SMALL[k] || 1e9,
        im: geo.map((g, i) => {
          const q = v.mkInst(g, v.M.tint, n, null, C);
          q.userData.around = true;
          q.castShadow = i < 2;
          q.count = 0;
          q.visible = false;
          return q;
        }),
      });
    }
    this.last = '';
  }
  /** choose what is drawn. fine: above 1 for pictures, which show the better versions further out. casts(x, y, z, r): can it throw a shadow into view? */
  cull(cam, frustum, fine, casts) {
    const c = cam.position,
      more = fine > 1 ? 2.4 : 1,
      pick = this.kinds.map(K =>
        K.cells.map(q => {
          const d = Math.max(0, c.distanceTo(q.s.center) - q.s.radius * 0.5);
          if (d > K.far * more) return -1;
          // in a picture, what stands close behind the camera still shades and mirrors
          if (!(d < (fine > 1 ? 160 : 20)) && !frustum.intersectsSphere(q.s)) return casts(q.s.center.x, q.s.center.y, q.s.center.z, q.s.radius) && d < 200 ? Math.min(1, K.im.length - 1) : -1;
          return K.im.length < 2 ? 0 : K.im.length < 3 ? +(d > PLAIN * more) : DIST.reduce((n, far) => n + (d > far * more), 0);
        }),
      ),
      // which of those can throw a shadow into view. Only the two closest versions of anything do
      shade = this.kinds.map((K, i) => K.cells.map((q, j) => pick[i][j] >= 0 && pick[i][j] < 2 && (fine > 1 || casts(q.s.center.x, q.s.center.y, q.s.center.z, q.s.radius)))),
      key = pick.map((l, i) => l.map((n, j) => n + (shade[i][j] ? 's' : '')).join('')).join('|');
    if (key === this.last) return;
    this.last = key;
    this.kinds.forEach((K, i) => {
      K.im.forEach((im, lod) => {
        const A = im.instanceMatrix.array,
          B = im.instanceColor.array;
        let n = 0;
        // those that throw a shadow come first: the shadow pass draws no others
        const of = on => K.cells.filter((q, j) => pick[i][j] === lod && shade[i][j] === on),
          first = of(true);
        im.casting = first.reduce((a, q) => a + q.n, 0);
        [...first, ...of(false)].forEach(q => {
          A.set(K.M.subarray(q.a * 16, (q.a + q.n) * 16), n * 16);
          B.set(K.C.subarray(q.a * 3, (q.a + q.n) * 3), n * 3);
          n += q.n;
        });
        im.count = n;
        im.visible = n > 0;
        for (const [a, s] of [
          [im.instanceMatrix, 16],
          [im.instanceColor, 3],
        ]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, n * s);
          a.needsUpdate = true;
        }
      });
    });
  }
}
