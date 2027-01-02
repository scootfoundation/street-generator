// Everything a kerb goes round, in one piece of street between two breaks: footways, islands and planted strips, with their kerbs.
import { FOLDS } from '../ramps.js';
import { gutterLeaves } from '../strewn.js';
import { platforms } from '../lightrail.js';

const RAD = 1.8; // the round of a kerb at a corner
/** how far an island is set back from a junction */
export const ISL = 6.6;

/** returns the runs of raised strips, and which strips were too short to build */
export function raised(c) {
  const { R, SURF, T, akl, at, c0, c1, corner, dip, folds, grid, kerb, neat, rows, sa, sb, strew, tools } = c;
  // raised blocks
  const bare = new Set(),
    blocks = [];
  T.forEach((q, i) => {
    if (!q.h) return;
    const l = blocks.at(-1);
    l && l.b === i - 1 ? (l.b = i) : blocks.push({ a: i, b: i });
  });
  for (const B of blocks) {
    const lk = B.a > 0,
      rk = B.b < T.length - 1,
      sd = !lk ? -1 : !rk ? 1 : 0,
      past = c => c?.shut && !sd && /^[gc]med$/.test(T[B.a].t), // a median that runs on past a small side street
      j0 = c0 && !past(c0) && corner(c0, sd, 1),
      j1 = c1 && !past(c1) && corner(c1, sd, -1),
      isl = lk && rk ? ISL : 0,
      ends = s => {
        const A = at(s);
        return [A[B.a].x0, A[B.b].x1];
      };
    const drop = (x, s) => {
      const [a, b] = ends(s),
        r = Math.min(RAD, (b - a) / (lk && rk ? 2 : 1)),
        d = Math.min(lk ? x - a : 1e9, rk ? b - x : 1e9);
      return d >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - Math.max(0, d)) ** 2));
    };
    const stop = isl && T[B.a].t === 'plat' && platforms(R).find(p => p.a === sa && p.isle),
      [w0, w1] = stop ? stop.ways : []; // where people come up from a crossing the stop draws its own ramp, and the island starts under the platform
    const e0 = w0 ? () => w0.s + 0.3 : j0 ? x => sa + isl + drop(x, sa + isl) : null,
      e1 = w1 ? () => w1.s - 0.3 : j1 ? x => sb - isl - drop(x, sb - isl) : null;
    B.s0 = w0 ? w0.s + 0.3 : j0 ? sa + isl : sa;
    B.s1 = w1 ? w1.s - 0.3 : j1 ? sb - isl : sb;
    if (B.s1 - B.s0 < (j0 && j1 && isl ? 6 : j0 || j1 ? 2 : 0.05)) {
      for (let i = B.a; i <= B.b; i++) bare.add(i);
      (R.bare ||= []).push({ sa, sb, a: B.a, b: B.b });
      continue;
    } // too short to build: road surface, so nothing may stand here
    // lateral sample positions (as offsets from the kerbs, dense on the corner radius)
    const arcs = [];
    for (let k = 0; k <= 7; k++) arcs.push(RAD * (1 - Math.cos(((k / 7) * Math.PI) / 2)));
    const cuts = [...arcs];
    for (const [c, s] of [
      [j0 && sd && c0, sa],
      [j1 && sd && c1, sb],
    ])
      if (c) {
        const off = sd * (dip.kerb(c, sd) - ends(s)[sd < 0 ? 1 : 0]);
        cuts.push(...FOLDS.map(f => Math.max(0, f + off)));
      }
    for (let i = B.a; i <= B.b; i++) {
      const q = T[i];
      if (q.w < 0.03 && at(sa)[i].w < 0.03 && at(sb)[i].w < 0.03) continue;
      const xs = s => {
        const A = at(s),
          r = A[i],
          [a, b] = ends(s),
          k = [r.x0, r.x1];
        if (j0 || j1)
          for (const d of cuts) {
            if (lk) k.push(Math.min(r.x1, Math.max(r.x0, a + d)));
            else k.push(r.x0);
            if (rk) k.push(Math.min(r.x1, Math.max(r.x0, b - d)));
            else k.push(r.x1);
          }
        return k.sort((a, b) => a - b);
      };
      const rr = new Set(rows);
      if (j0) for (const d of arcs) rr.add(B.s0 + d);
      if (j1) for (const d of arcs) rr.add(B.s1 - d);
      grid(
        SURF[q.t],
        [...rr].sort((a, b) => a - b),
        xs,
        q.t === 'green' ? 0.13 : 0.15,
        null,
        e0,
        e1,
      );
    }
    const round = s => {
        const [a, b] = ends(s);
        return Math.min(RAD, (b - a) / (lk && rk ? 2 : 1));
      },
      g0 = B.s0 + (e0 ? round(B.s0) : 0),
      g1 = B.s1 - (e1 ? round(B.s1) : 0),
      edge = (k, r) =>
        [...new Set([...rows, g0, g1])]
          .filter(
            s => s >= g0 - 1e-6 && s <= g1 + 1e-6,
          ) /* straight kerb starts where the rounded end stops, however narrow the strip */
          .sort((a, b) => a - b)
          .map(s => [s, ends(s)[k]]);
    const cap = (sE, e) => {
      const [a, b] = ends(sE),
        r = Math.min(RAD, (b - a) / (lk && rk ? 2 : 1)),
        x = [];
      if (lk) for (let k = 0; k <= 8; k++) x.push(a + r * (1 - Math.cos(((k / 8) * Math.PI) / 2)));
      else x.push(a);
      const c = sE === B.s0 ? c0 : c1;
      if (sd)
        x.push(
          ...(sd > 0 ? folds(a + r, b, dip.kerb(c, 1), 1) : folds(a, b - r, dip.kerb(c, -1), -1).reverse()),
        );
      if (rk) for (let k = 8; k >= 0; k--) x.push(b - r * (1 - Math.cos(((k / 8) * Math.PI) / 2)));
      else x.push(b);
      return x.map(v => [e(v), v]);
    };
    for (const [k, road, t] of [
      [0, -1, lk && T[B.a - 1]],
      [1, 1, rk && T[B.b + 1]],
    ])
      if (t && /lane|park|bus|bike|buf/.test(t.t))
        gutterLeaves(
          strew,
          g0,
          g1,
          s => ends(s)[k],
          road,
          (akl ? 0.3 : 0.45) * (neat ? 0.6 : 1),
          akl ? 0.3 : 0,
        );
    tools.channel = B.a === 0 || B.b === T.length - 1;
    if (lk) kerb(edge(0), 0.15);
    if (rk) kerb(edge(1).reverse(), 0.15);
    if (e1) kerb(cap(B.s1, e1), 0.15);
    else {
      const [a, b] = ends(B.s1);
      kerb(
        [
          [B.s1, a],
          [B.s1, b],
        ],
        0.15,
        -0.02,
        0,
      );
    }
    if (e0) kerb(cap(B.s0, e0).reverse(), 0.15);
    else {
      const [a, b] = ends(B.s0);
      kerb(
        [
          [B.s0, b],
          [B.s0, a],
        ],
        0.15,
        -0.02,
        0,
      );
    }
    tools.channel = true;
    // kerb around planting beds
    for (let i = B.a; i <= B.b; i++)
      if (T[i].t === 'green') {
        const f = s => s >= B.s0 + 0.3 && s <= B.s1 - 0.3,
          rs = [B.s0 + (isl ? 2 : 0.3), ...rows, B.s1 - (isl ? 2 : 0.3)].filter(f).sort((a, b) => a - b);
        if (i > B.a)
          kerb(
            rs.map(s => [s, at(s)[i].x0]),
            0.2,
            0.1,
            0.12,
          );
        if (i < B.b) kerb(rs.map(s => [s, at(s)[i].x1]).reverse(), 0.2, 0.1, 0.12);
      }
  }
  return { blocks, bare };
}
