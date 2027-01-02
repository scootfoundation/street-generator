// Strips level with the road, and the lines and symbols painted on it.
import { AKL } from '../places/auckland.js';
import { RAIL_STRIPS } from '../lightrail.js';
import { TYPES } from '../model.js';
import { turnLine } from '../places/auckland-arterial.js';
import { kerbLine } from '../places/auckland-road.js';

export function markings(c) {
  const { R, T, UP, W, akl, at, built, c0, c1, decal, grid, line, mid, o, rows, sa, sb } = c;
  // flush strips and lane markings
  T.forEach((q, i) => {
    if (q.level)
      return grid(
        'track',
        rows,
        s => {
          const r = at(s)[i];
          return [r.x0, r.x1];
        },
        0,
      );
    if (q.h) return;
    const e = s => {
      const r = at(s)[i];
      return [r.x0, r.x1];
    };
    if (q.t === 'bike' || q.t === 'bus' || q.t === 'track') grid(built.surf(q, mid), rows, e, 0);
    if (q.t === 'track') {
      RAIL_STRIPS.trackbed({ at, i, line, sa, sb });
      return;
    }
    const M0 = c0 ? sa + 6.2 : sa,
      M1 = c1 ? sb - 6.2 : sb,
      p = T[i + 1];
    if (q.t === 'buf') {
      const n = Math.floor((M1 - M0) / 1.6);
      for (let k = 0; k < n; k++) {
        const s = M0 + 0.5 + k * 1.6,
          [a, b] = e(s),
          A = W(s, a + 0.1, 0.006),
          D = W(s + 0.22, a + 0.1, 0.006),
          dx = Math.min(1, b - a);
        o.quad(
          'white',
          A,
          W(s + dx, b - 0.1, 0.006),
          W(s + dx + 0.22, b - 0.1, 0.006),
          D,
          UP,
          [0, 0, 1, 0, 1, 1, 0, 1],
        );
      }
    }
    if (p && !p.h && p.t !== 'track' && q.w > 0.3 && p.w > 0.3) {
      const x = s => e(s)[1],
        k = [q.t, p.t].sort().join(),
        opp = TYPES[q.t].dir && TYPES[p.t].dir && q.d !== p.d;
      // no bays are marked outside houses
      if (k.includes('flush') || (k === 'lane,park' && R.area.quiet));
      else if (k.includes('turn')) turnLine(line, x, M0, M1, q.t === 'turn' ? q.d : p.d, opp);
      else if (k === 'lane,peak')
        // the painted median draws its own edges
        kerbLine(line, R, x, sa, sb, q.d);
      else if ((k === 'lane,lane' && !opp) || k === 'bike,bike') {
        for (let s = Math.ceil(M0 / 12) * 12; s < M1; s += 12) {
          const a = Math.max(M0, s),
            b = Math.min(M1, s + (k === 'bike,bike' ? 1.5 : 3));
          if (b > a) line(k === 'bike,bike' ? 'yellow' : 'white', a, b, x, 0.12);
        }
      } else if (opp && R.area.quiet && T.filter(l => l.t === 'lane').length < 3) {
        // nothing is painted down the middle of a back street
      } else if (opp && akl) {
        for (let s = Math.ceil(M0 / 10) * 10; s < M1; s += 10)
          line(AKL.centre, s, Math.min(M1, s + 3), x, 0.12);
      } else if (opp && q.t !== 'park' && p.t !== 'park') {
        line('yellow', M0, M1, s => x(s) - 0.11, 0.11);
        line('yellow', M0, M1, s => x(s) + 0.11, 0.11);
      } else line('white', M0, M1, x, k.includes('bus') ? 0.2 : 0.12);
    }
    if (q.w < 1.2) return;
    const X = s => {
        const r = at(s)[i];
        return (r.x0 + r.x1) / 2;
      },
      g = q.t === 'bike' ? 24 : q.t === 'bus' ? 42 : 0;
    if (g)
      for (let s = Math.ceil((M0 + 4) / g) * g; s < M1 - 4; s += g)
        q.t === 'bike'
          ? (decal(0, s, X(s), 1, 1.9, q.d), decal(3, s + 2.3 * q.d, X(s), 1.1, 0.9, q.d))
          : decal(1, s, X(s), 2.4, 5.4, q.d);
    if (g && c1 && q.d > 0 && sb - sa > 30)
      decal(
        q.t === 'bike' ? 0 : 1,
        sb - (q.t === 'bike' ? 9 : 13),
        X(sb - 9),
        q.t === 'bike' ? 1 : 2.4,
        q.t === 'bike' ? 1.9 : 5.4,
        1,
      );
    if (q.t === 'lane' && c1 && q.d > 0 && sb - sa > 25) decal(2, sb - 13, X(sb - 13), 1, 3.4, 1);
    if (q.t === 'lane' && c0 && q.d < 0 && sb - sa > 25) decal(2, sa + 13, X(sa + 13), 1, 3.4, -1);
  });
}
