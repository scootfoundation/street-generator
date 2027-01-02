// The scene a street is turned into: merged surface meshes by material, plus lists of placed objects by name. No renderer in here.
import { aged } from '../offtrue.js';
import { seam } from '../edges.js';

/** '#rrggbb' as the three numbers a renderer wants */
export const hex = h => {
  const n = parseInt(h.slice(1), 16),
    f = v => {
      v /= 255;
      return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
  return [f(n >> 16), f((n >> 8) & 255), f(n & 255)];
};
export const CARS = [
  '#d8d9d8',
  '#1c1d20',
  '#7c8186',
  '#b9bdc0',
  '#33415c',
  '#7d1f22',
  '#e9e8e4',
  '#40464a',
  '#5c7d99',
  '#22302a',
];
export const GREY = [0.5, 0.5, 0.5]; // darker setts where a side street is shared
export const SHED = ['#e8643c', '#2a7f9e', '#f2f0ea', '#e3b23c', '#3d6b4f'];

export class Out {
  mesh = {};
  inst = {};
  people = [];
  boxes = [];
  G = null;
  /** things drawn inside fn keep one floor level, h, instead of following the slope */
  fixed(h, fn) {
    const G = this.G;
    if (!G) return fn();
    const a = {},
      b = {},
      n = this.people.length;
    for (const k in this.mesh) a[k] = this.mesh[k].p.length;
    for (const k in this.inst) b[k] = this.inst[k].cell.length;
    fn();
    for (const k in this.mesh) {
      const p = this.mesh[k].p;
      for (let i = a[k] || 0; i < p.length; i += 3) p[i + 1] += h - G.H(p[i], p[i + 2]);
    }
    for (const k in this.inst) {
      const q = this.inst[k];
      q.fix ||= new Map();
      for (let i = b[k] || 0; i < q.cell.length; i++) q.fix.set(i, h);
    }
    for (const p of this.people.slice(n)) p.y += h - G.H(p.x, p.z);
  }
  /** a building: level with the ground at its front (or its middle), on a base that runs down to the low side */
  seat({ O, U, N, w, d, k = 0, openL, openR, much, q }, build, mid) {
    // k: how far the side walls lean along the street per metre of depth; the base follows them
    const sp = (q?.akl && !mid && (openL || openR) && q.sp) || 0,
      sR = openR ? sp : 0,
      sL = openR ? 0 : sp; // a corner cut off at an angle has its base cut too
    if (!mid)
      for (const [a, b, n] of [
        [[sL, 0], [w - sR, 0], N],
        ...(openR ? [[[w, sR], [w, d], U]] : []),
        ...(openL
          ? [
              [
                [0, d],
                [0, sL],
                [-U[0], -U[1]],
              ],
            ]
          : []),
      ]) {
        const P = [a, b].map(([x, z]) => [
          O[0] + U[0] * (x + z * k) - N[0] * z,
          O[1] + U[1] * (x + z * k) - N[1] * z,
        ]);
        seam(this, P, [n, n], 0.156, 'grime', 0.7);
      } // dirt gathers on the footway along the foot of a wall
    const fn = () => aged(this, build, O[0], O[1], much),
      G = this.G;
    if (!G) return fn();
    const lean = mid ? 0 : k,
      top = mid ? 0.02 : 0.15,
      at = (a, b) => [O[0] + U[0] * (a + b * lean) - N[0] * b, O[1] + U[1] * (a + b * lean) - N[1] * b],
      C = [at(0, 0), at(w, 0), at(w, d), at(0, d)],
      h = C.map(p => G.H(...p)),
      y = mid ? (h[0] + h[1] + h[2] + h[3]) / 4 : (h[0] + h[1]) / 2,
      lo = Math.min(...h) - y - 0.3;
    const E = !sp
      ? C
      : openR
        ? [C[0], at(w - sp, 0), at(w, sp), C[2], C[3]]
        : [at(sp, 0), C[1], C[2], C[3], at(0, sp)];
    this.floor = y;
    this.fixed(y, () => {
      fn();
      E.forEach((a, i) => {
        const b = E[(i + 1) % E.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        this.quad(
          'plaster',
          [a[0], lo, a[1]],
          [b[0], lo, b[1]],
          [b[0], top, b[1]],
          [a[0], top, a[1]],
          [(a[1] - b[1]) / l, 0, (b[0] - a[0]) / l],
          [0, lo, l, lo, l, top, 0, top],
          [0.34, 0.33, 0.31],
        );
      });
    });
  }
  m(k) {
    return (this.mesh[k] ||= { p: [], n: [], uv: [], c: [], i: [] });
  }
  /** quad a b c d counter-clockwise seen from the front */
  /** col: one colour, or one for each corner */
  quad(k, a, b, c, d, n, uv, col = [1, 1, 1]) {
    const m = this.m(k),
      o = m.p.length / 3;
    m.p.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) {
      m.n.push(...n);
      m.c.push(...(col[0].length ? col[i] : col));
    }
    m.uv.push(...uv);
    m.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  put(k, mat, col = [1, 1, 1], cell = 0) {
    const q = (this.inst[k] ||= { m: [], c: [], cell: [] });
    q.m.push(...mat);
    q.c.push(...col);
    q.cell.push(cell);
  }
  /** place on the ground: heading (fx,fz) is the object's +z axis */
  at(k, x, y, z, fx = 0, fz = 1, sc = 1, col, cell) {
    const [sx, sy, sz] = typeof sc === 'number' ? [sc, sc, sc] : sc;
    this.put(k, [fz * sx, 0, -fx * sx, 0, 0, sy, 0, 0, fx * sz, 0, fz * sz, 0, x, y, z, 1], col, cell);
  }
}
