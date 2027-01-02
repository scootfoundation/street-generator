// What every Auckland building is made with: its colours, and kit(), which puts walls, mouldings and objects on the faces of one plot.
import { SIGHT } from '../shops.js';
import { SETS } from '../signs.js';
import { PROFILE, block, moulding, panel, sweep } from '../solids.js';

export const hex = h => {
  const n = parseInt(h.slice(1), 16),
    f = v => {
      v /= 255;
      return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
  return [f(n >> 16), f((n >> 8) & 255), f(n & 255)];
};
export const H = a => a.map(hex),
  pick = (r, a) => a[Math.min(a.length - 1, (r() * a.length) | 0)];
export const PLASTER = H([
    '#ece5d3',
    '#e3d6b8',
    '#d9c7a4',
    '#f1eee6',
    '#c9d3cb',
    '#b9c6cc',
    '#e5c9a8',
    '#d7a98c',
    '#8fa59b',
    '#a9473a',
    '#3f5a63',
    '#dcb25a',
    '#e9dfe0',
    '#5c6367',
    '#c8cfd6',
  ]),
  BRICK = H(['#935644', '#84493a', '#9a6049', '#7a4a3c']),
  CREAM = H(['#efe8d8', '#e6dcc4', '#f4f1ea']),
  IRON = H(['#8d9496', '#9aa1a3', '#7a3b33', '#56605d', '#6a7478', '#b3b6b4', '#48584f']);
export const SIGN = H([
    '#a8231d',
    '#1f4d3a',
    '#1b2f55',
    '#d9a520',
    '#222222',
    '#f1ece0',
    '#0f6b72',
    '#c2542a',
    '#6a2547',
    '#f3d34a',
  ]),
  VFAS = H(['#eeeae0', '#2a2c2e', '#5b1f1c', '#1f3b35', '#d8d2c2', '#33475a']),
  TILE = hex('#a8532f'),
  DARK = hex('#23262a'),
  WHITE = [0.86, 0.86, 0.83];
export const BOARD = H(['#f2efe6', '#e7e3d5', '#dfe5e3', '#cdd8d6', '#e9dcc0', '#b9c4bd']);

export const RUST = [0.2, 0.088, 0.038],
  hash2 = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  noise2 = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j,
      u = a * a * (3 - 2 * a),
      w = b * b * (3 - 2 * b);
    return (
      (hash2(i, j) * (1 - u) + hash2(i + 1, j) * u) * (1 - w) +
      (hash2(i, j + 1) * (1 - u) + hash2(i + 1, j + 1) * u) * w
    );
  };
/** the design to use for a sign at p: the one asked for if no copy of it is in sight, or else the next such, or else the one whose nearest copy is furthest off */
export function unlike(o, kind, i, p) {
  const l = SETS.akl[kind].length,
    S = (o.signed ||= []),
    d = Array(l).fill(SIGHT);
  for (const q of S) if (q.kind === kind) d[q.i] = Math.min(d[q.i], Math.hypot(q.x - p[0], q.z - p[2]));
  i = ((i % l) + l) % l;
  let b = i;
  for (let k = 1; k < l; k++) if (d[(i + k) % l] > d[b]) b = (i + k) % l;
  S.push({ kind, i: b, x: p[0], z: p[2] });
  return b;
}
export function kit(o, O, U, N, w, d, k = 0, far = 0) {
  // k = how far the side walls lean along the street per metre of depth, where a side street is not square
  const D = [-N[0] + U[0] * k, -N[1] + U[1] * k],
    m = Math.hypot(1, k);
  const face = (ox, oz, ux, uz, nx, nz) => ({ ox, oz, ux, uz, nx, nz }),
    at = (a, b) => [O[0] + U[0] * a + D[0] * b, O[1] + U[1] * a + D[1] * b],
    pr = at(w, 0),
    pl = at(0, d),
    pb = at(w, d);
  const F = face(O[0], O[1], U[0], U[1], N[0], N[1]),
    R = face(pr[0], pr[1], D[0], D[1], D[1] / -m, D[0] / m),
    L = face(pl[0], pl[1], -D[0], -D[1], D[1] / m, D[0] / -m),
    B = face(pb[0], pb[1], -U[0], -U[1], -N[0], -N[1]);
  const P = (f, u, v, n = 0) => [f.ox + f.ux * u + f.nx * n, v, f.oz + f.uz * u + f.nz * n];
  const quad = (m, f, u0, v0, u1, v1, n, c) => {
    if (u1 - u0 > 0.005 && v1 - v0 > 0.005)
      o.quad(
        m,
        P(f, u0, v0, n),
        P(f, u1, v0, n),
        P(f, u1, v1, n),
        P(f, u0, v1, n),
        [f.nx, 0, f.nz],
        [u0 + uo, v0, u1 + uo, v0, u1 + uo, v1, u0 + uo, v1],
        c,
      );
  };
  const inst = (k, f, u, v, n, su = 1, sv = 1, sn = 1, c = [1, 1, 1], cell = 0) => {
    const p = P(f, u, v, n);
    o.put(
      k,
      [f.ux * su, 0, f.uz * su, 0, 0, sv, 0, 0, f.nx * sn, 0, f.nz * sn, 0, p[0], p[1], p[2], 1],
      c,
      cell,
    );
  };
  const uo = Math.abs(O[0] * 1.37 + O[1] * 2.11) % 7,
    box = (f, u, v, n, su, sv, sn, c) =>
      far || Math.min(su, sv, sn) < 0.045
        ? inst('box', f, u, v, n, su, sv, sn, c)
        : block(o, 'trim', f, u, v, n, su, sv, sn, c, 0.014, uo); // thin or distant parts stay plain
  const mould = (f, u0, u1, v, n, prof, c, opt) =>
      moulding(o, 'trim', f, u0, u1, v, n, PROFILE[prof], c, { uo, ...opt }),
    rim = (f, pts, n, prof, c, opt) => sweep(o, 'trim', f, pts, n, PROFILE[prof], c, { uo, ...opt }),
    gable = (m, f, pts, n0, n1, c) => panel(o, m, f, pts, n0, n1, c, uo);
  const reveal = (m, f, u0, v0, u1, v1, dp, c) => {
    const n = [f.nx, 0, f.nz],
      a = (u, v, z) => P(f, u, v, z),
      q = (A, B, C, D, nn, l, h) =>
        o.quad(
          m,
          A,
          B,
          C,
          D,
          nn,
          [0, 0, l, 0, l, h, 0, h],
          c.map(v => v * 0.92),
        );
    q(a(u0, v0, 0), a(u1, v0, 0), a(u1, v0, -dp), a(u0, v0, -dp), [0, 1, 0], u1 - u0, dp);
    q(a(u0, v1, -dp), a(u1, v1, -dp), a(u1, v1, 0), a(u0, v1, 0), [0, -1, 0], u1 - u0, dp);
    q(a(u0, v0, 0), a(u0, v0, -dp), a(u0, v1, -dp), a(u0, v1, 0), [f.ux, 0, f.uz], dp, v1 - v0);
    q(a(u1, v0, -dp), a(u1, v0, 0), a(u1, v1, 0), a(u1, v1, -dp), [-f.ux, 0, -f.uz], dp, v1 - v0);
  };
  /** ribs and boards on it run straight down. Sloping surface from corner points in plan (a along, b back) with heights; always faces up */
  const slope = (m, pts, c) => {
    const V = pts.map(([a, b, y]) => {
        const p = at(a, b);
        return [p[0], y, p[1]];
      }),
      D = V[3] || V[2],
      e = (p, q) => [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
      A = e(V[0], V[1]),
      E = e(V[0], V[2]);
    let n = [A[1] * E[2] - A[2] * E[1], A[2] * E[0] - A[0] * E[2], A[0] * E[1] - A[1] * E[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map(v => v / l);
    let Q = [V[0], V[1], V[2], D],
      uv = pts.map(p => [p[0], p[1]]);
    uv[3] ||= uv[2];
    if (Math.abs(n[1]) < 0.995) {
      const q = Math.hypot(n[0], n[2]),
        X = n[2] / q,
        Z = -n[0] / q,
        y0 = V[0][1],
        t = q;
      uv = [V[0], V[1], V[2], D].map(p => [p[0] * X + p[2] * Z, (p[1] - y0) / t]);
    }
    if (n[1] < 0) {
      n = n.map(v => -v);
      Q = [Q[1], Q[0], Q[3], Q[2]];
      uv = [uv[1], uv[0], uv[3], uv[2]];
    }
    o.quad(m, ...Q, n, uv.flat(), c);
  };
  return { D, F, R, L, B, P, at, quad, inst, box, reveal, slope, mould, rim, gable, uo };
}
