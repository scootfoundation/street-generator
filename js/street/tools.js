// What every part of a street is laid and placed with. s runs along the street, x across it from the middle, y up, all in metres.
// The parts get these as one object, c, and take out what they need.
import { AKL, AKL_SURF, aklTree } from '../places/auckland.js';
import { MWAY_SURF } from '../places/auckland-motorway-types.js';
import { ART_SURF } from '../places/auckland-arterial.js';
import { FOLDS, dropped } from '../ramps.js';
import { SHARED_SURF } from './shared.js';
import { RAIL_SURF } from '../lightrail.js';
import { armOf } from '../model.js';
import { builtNew } from '../built.js';
import { drains, gutter } from '../edges.js';
import { planDrives } from './driveways.js';

export function makeTools(o, R, rnd) {
  const { path, L, cross, bl, layout, breaks, st } = R,
    W = (s, x, y) => {
      const p = path.pos(s, x);
      return [p[0], y, p[1]];
    };
  /** does the street on side sd start at this end (e) of junction c? */
  const corner = (c, sd, e) => {
    if (!sd) return true;
    const a = armOf(c, sd);
    return !!a && Math.abs(a.o + e * a.hw - e * c.hw) < 0.05;
  };
  /** is s inside a junction, or within m metres of one? */
  const near = (s, m) => cross.some(c => Math.abs(s - c.s) < c.hw + m),
    UP = [0, 1, 0],
    FAR = R.geo ? 0.03 : 95, // how far side streets run: in a real place, those beyond the building line come from the map
    akl = R.where.nzKit,
    nz = R.where.nz,
    kcol = akl ? AKL.kerb : undefined;
  R.drives = planDrives(R);
  const dip = (R.dip = dropped(R)),
    folds = (a, b, k, e) =>
      FOLDS.map(f => k + e * f).filter(v => v > Math.min(a, b) + 0.02 && v < Math.max(a, b) - 0.02); // dropped kerbs, and where surfaces need points to follow them
  /** the way the street runs at s, as [x, z] in the world */
  const dir = (s, d = 1) => {
    const f = path.at(s);
    return [f.tx * d, f.tz * d];
  };
  /** put object k down, facing along the street, d = -1 to face back */
  const place = (k, s, x, y, d, sc, col, cell) => {
    const p = W(s, x, y),
      f = dir(s, d);
    o.at(k, p[0], p[1], p[2], f[0], f[1], sc, col, cell);
  };
  const neat = R.ver === 'after',
    ny = R.where.newYork,
    strew = (k, s, x, road, len, h = 1, y = 0.004, col = [1, 1, 1]) => {
      const p = W(s, x, y),
        f = dir(s, -road);
      o.at(k, p[0], p[1], p[2], f[0], f[1], [1, h, len], col);
    }; // local +x points to the road
  /** put object k down, facing across the street: to the right when d is 1 */
  const placeSide = (k, s, x, y, d, sc, col, cell) => {
    const p = W(s, x, y),
      f = dir(s, d);
    o.at(k, p[0], p[1], p[2], -f[1], f[0], sc, col, cell);
  };
  /** stand or seat somebody, turned by the angle a from the way the street runs. Nobody goes inside a junction */
  const person = (s, x, y, a, pose, seat = 0, loose) => {
    const p = W(s, x, y),
      q = path.nearest(p[0], p[2]);
    if (near(q.s, 0.15)) return;
    if (R.geo && Math.abs(q.x) < bl + 0.3) {
      const A = layout(q.s),
        i = A.findIndex(l => q.x >= l.x0 && q.x < l.x1),
        l = A[i];
      if (!l?.h || (!A[i - 1]?.h && q.x < l.x0 + 0.12) || (!A[i + 1]?.h && q.x > l.x1 - 0.12)) return;
    }
    const f = dir(s),
      h = Math.atan2(f[0], f[1]) + a;
    o.people.push({ x: p[0], y: p[1], z: p[2], a: h, pose, seat, loose, r: rnd() });
  };

  // a flat strip between two lateral edges, each row at a given s
  function grid(mat, rows, xs, y, col, sEnd0, sEnd1) {
    // xs(s) -> lateral positions; sEnd clamp per lateral position
    const m = o.m(mat),
      b = m.p.length / 3,
      n = xs(rows[0]).length;
    rows.forEach(r => {
      const X = xs(r);
      for (let j = 0; j < n; j++) {
        let s = r;
        if (sEnd0) s = Math.max(s, sEnd0(X[j]));
        if (sEnd1) s = Math.min(s, sEnd1(X[j]));
        const x = xs(s)[j],
          p = path.pos(s, x);
        m.p.push(p[0], y, p[1]);
        m.n.push(0, 1, 0);
        m.uv.push(x, s);
        m.c.push(...(col || [1, 1, 1]));
      }
    });
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < n - 1; j++) {
        const a = b + i * n + j;
        m.i.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
  }
  const SURF = {
    foot: 'flags',
    furn: 'pavers',
    plaza: 'plaza',
    green: 'soil',
    stop: 'flags',
    dine: 'wood',
    med: 'conc',
    berm: 'turf',
    bike: 'bike',
    bus: 'bus',
    lane: 'asphalt',
    park: 'asphalt',
    buf: 'asphalt',
    ...RAIL_SURF,
    ...AKL_SURF,
    ...ART_SURF,
    ...MWAY_SURF,
    ...SHARED_SURF,
  };
  const built = builtNew(R, SURF);
  /** is there grass behind the kerb at s, x? */
  const turfAt = (s, x) =>
    layout(s).some(
      q => q.h && SURF[q.t] === 'turf' && Math.min(Math.abs(q.x0 - x), Math.abs(q.x1 - x)) < 0.05,
    );
  // kerb: stone top plus vertical face along a polyline of [s,x]; the raised side is on the right
  function kerb(pts, y1, y0 = -0.02, wd = 0.17, mat = 'kerb') {
    const P = pts.map(q => path.pos(q[0], q[1])),
      N = P.map((p, i) => {
        const a = P[Math.max(0, i - 1)],
          b = P[Math.min(P.length - 1, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      });
    if (wd && y0 < 0 && mat === 'kerb') {
      // a street kerb, not the edging of a bed
      gutter(o, P, N, y1, {
        channel: akl && tools.channel,
        narrow: !tools.channel,
        built: built.kerb(...pts[pts.length >> 1]),
        grass: turfAt(...pts[pts.length >> 1]),
      });
      for (const { s, side } of drains(
        Math.min(...pts.map(q => q[0])) + 1,
        Math.max(...pts.map(q => q[0])) - 1,
      ))
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1],
            b = pts[i];
          if ((a[0] - s) * (b[0] - s) > 0 || Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]) * 4) continue;
          const x = a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]),
            r = b[0] > a[0] ? 1 : -1;
          /* footway on the outer side */ if (x * side > 0 && x > 0 === r > 0)
            decal(6, s, x - side * 0.19, 0.36, 0.62, 1);
          break;
        }
    }
    let u = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i],
        b = P[i + 1],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-4) continue;
      const n = N[i],
        n2 = N[i + 1],
        t = y1 + 0.004;
      const A = [a[0], t, a[1]],
        B = [b[0], t, b[1]],
        A2 = [a[0] + n[0] * wd, t, a[1] + n[1] * wd],
        B2 = [b[0] + n2[0] * wd, t, b[1] + n2[1] * wd];
      if (wd)
        o.quad(mat, A, A2, B2, B, UP, [0, u, wd, u, wd, u + l, 0, u + l], mat === 'kerb' ? kcol : undefined);
      o.quad(
        mat,
        [a[0], y0, a[1]],
        A,
        B,
        [b[0], y0, b[1]],
        [-n[0], 0, -n[1]],
        [0, u, 0.17, u, 0.17, u + l, 0, u + l],
        mat === 'kerb' ? kcol : undefined,
      );
      u += l;
    }
  }
  /** does the cross section change between a and b? */
  const shifts = (a, b) => (R.zones.some(z => z.m - z.h < b - 0.01 && z.m + z.h > a + 0.01) ? 1 : 0),
    line = (mat, s0, s1, x, w, y = 0.006, col, turn) => {
      const n = Math.max(1, Math.ceil((s1 - s0) / (shifts(s0, s1) ? 0.8 : 4))),
        rows = [];
      for (let i = 0; i <= n; i++) rows.push(s0 + ((s1 - s0) * i) / n);
      const fx = typeof x === 'function' ? x : () => x;
      const uv = o.m(mat).uv,
        n0 = uv.length;
      grid(mat, rows, s => [fx(s) - w / 2, fx(s) + w / 2], y, col);
      if (turn)
        for (let i = n0; i < uv.length; i += 2) {
          uv[i] = uv[i + 1];
          uv[i + 1] = i % 4 ? w : 0;
        }
    };
  /** a picture from the sheet of road markings, covers and patches, w wide and l long */
  const decal = (cell, s, x, w, l, d) => {
    const p = path.pos(s, x),
      [fx, fz] = dir(s, d),
      rx = -fz,
      rz = fx,
      c = (a, b) => [
        p[0] + (rx * a * w) / 2 + (fx * b * l) / 2,
        0.012,
        p[1] + (rz * a * w) / 2 + (fz * b * l) / 2,
      ],
      u = (cell % 4) / 4,
      v = 1 - (cell >> 2) / 2;
    o.quad('decal', c(-1, -1), c(1, -1), c(1, 1), c(-1, 1), UP, [
      u,
      v - 0.5,
      u + 0.25,
      v - 0.5,
      u + 0.25,
      v,
      u,
      v,
    ]);
  };

  /** a street tree of a kind the place plants */
  const tree = (s, x, y, big = 1) => {
    if (nz) return aklTree(o, rnd, W(s, x, y), y, big);
    const k = rnd(),
      h = (0.68 + rnd() * 0.18) * big * (k >= 0.9 ? 1.5 : 1),
      sc = [h * 0.84, h, h * 0.84],
      a = rnd() * 6.3,
      p = W(s, x, y);
    o.at(
      k < 0.4 ? 'locustA' : k < 0.7 ? 'locustB' : k < 0.9 ? 'oakA' : 'young',
      p[0],
      p[1],
      p[2],
      Math.sin(a),
      Math.cos(a),
      sc,
      [0.86 + rnd() * 0.28, 0.92 + rnd() * 0.16, 0.8 + rnd() * 0.3],
    );
  };
  const plantAt = (m, s, x, y, t = 1, h = t) => {
    const p = W(s, x, y),
      a = rnd() * 6.3,
      z = t * (0.8 + rnd() * 0.45);
    o.at(
      m,
      p[0],
      p[1],
      p[2],
      Math.sin(a),
      Math.cos(a),
      [z, h * (0.75 + rnd() * 0.5), z],
      [0.85 + rnd() * 0.35, 0.88 + rnd() * 0.24, 0.8 + rnd() * 0.35],
    );
  };
  const lampAt = (s, x, side) =>
    placeSide(nz ? 'lampnz' : 'lamp', s, x, 0.15, side > 0 ? -1 : 1, R.area.quiet ? 0.68 : 1);
  const tools = {
    FAR,
    L,
    R,
    SURF,
    UP,
    W,
    akl,
    bl,
    breaks,
    built,
    corner,
    cross,
    decal,
    dip,
    dir,
    folds,
    grid,
    kcol,
    kerb,
    lampAt,
    layout,
    line,
    near,
    neat,
    ny,
    nz,
    o,
    path,
    person,
    place,
    placeSide,
    plantAt,
    rnd,
    shifts,
    st,
    strew,
    tree,

    channel: true, // does the kerb being laid have a channel at its foot? Footways do, separators between lanes don't
  };
  return tools;
}
