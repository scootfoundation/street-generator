// Turns a resolved street into a renderer-neutral scene: merged surface meshes by material,
// plus lists of placed objects (instances) by name. No renderer in here.
import { furnish } from './places/auckland-seats.js';
import { kerbLine, through } from './places/auckland-road.js';
import { clutter, kerbBins } from './places/auckland-clutter.js';
import { localMarks, patches, raisedTable, sealed, sealFootpaths } from './places/auckland-marks.js';
import { TYPES, rng, armOf, resolve } from './model.js';
import { builtNew } from './built.js';
import { roadWear } from './roadwear.js';
import { aged, leanAll } from './offtrue.js';
import { slabs, services } from './footway.js';
import { gutter, seam, join, drains } from './edges.js';
import { dropped, dropKerbs, FOLDS, RUN } from './ramps.js';
import { building, backdrop } from './buildings.js';
import { namePlates } from './signs.js';
import { liftAll, makeGround } from './ground.js';
import { city } from './real/city.js';
import { siteOf, skyline } from './real/landmarks.js';
import { surveyed } from './around/survey.js';
import { drift } from './drift.js';
import { nativeBed, IN_POT } from './places/auckland-flax.js';
import { stock } from './shops.js';
import { atTables } from './tables.js';
import { inUse } from './inuse.js';
import { company } from './people.js';
import { cutAtRails } from './rail-gap.js';
import { chance, gutterLeaves } from './strewn.js';
import { restock } from './fleet.js';
import { ownRoll, standing } from './same.js';
import { RAIL_SURF, RAIL_STRIPS, platforms } from './lightrail.js';
import {
  AKL,
  AKL_SURF,
  AKL_STRIPS,
  aklTree,
  sideTree,
  kerbTree,
  lampSpot,
  aklPick,
  aklBuild,
  aklBackdrop,
  AKL_LOTS,
  aklBed,
} from './places/auckland.js';
import { signalSigns, streetSigns, sidePoles, poleColour, WIRES } from './places/auckland-signage.js';

const STRIPS = { ...RAIL_STRIPS, ...AKL_STRIPS }; // objects on strip types that live in their own files

const hex = h => {
  const n = parseInt(h.slice(1), 16),
    f = v => {
      v /= 255;
      return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
  return [f(n >> 16), f((n >> 8) & 255), f(n & 255)];
};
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
export { hex };
const CARS = [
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
const GREY = [0.5, 0.5, 0.5]; // darker setts where a side street is shared
const SHED = ['#e8643c', '#2a7f9e', '#f2f0ea', '#e3b23c', '#3d6b4f'];

export function generate(R) {
  const o = new Out();
  o.G = R.ground ??= makeGround(R);
  const { path, L, cross, bl, layout, breaks, st } = R,
    rnd = rng(st.seed * 31 + 5),
    W = (s, x, y) => {
      const p = path.pos(s, x);
      return [p[0], y, p[1]];
    };
  const corner = (c, sd, e) => {
    if (!sd) return true;
    const a = armOf(c, sd);
    return !!a && Math.abs(a.o + e * a.hw - e * c.hw) < 0.05;
  }; // does this side's street start at this end of the junction?
  const near = (s, m) => cross.some(c => Math.abs(s - c.s) < c.hw + m),
    UP = [0, 1, 0],
    RAD = 1.8,
    ISL = 6.6,
    akl = st.place === 'auckland',
    nz = akl && (!R.geo || R.geo.cc === 'nz'),
    kcol = akl ? AKL.kerb : undefined;
  const dip = (R.dip = dropped(R)),
    folds = (a, b, k, e) =>
      FOLDS.map(f => k + e * f).filter(v => v > Math.min(a, b) + 0.02 && v < Math.max(a, b) - 0.02); // dropped kerbs, and where surfaces need points to follow them
  const dir = (s, d = 1) => {
    const f = path.at(s);
    return [f.tx * d, f.tz * d];
  };
  const place = (k, s, x, y, d, sc, col, cell) => {
    const p = W(s, x, y),
      f = dir(s, d);
    o.at(k, p[0], p[1], p[2], f[0], f[1], sc, col, cell);
  };
  const neat = R.ver === 'after',
    ny = !akl && !R.geo,
    strew = (k, s, x, road, len, h = 1, y = 0.004, col = [1, 1, 1]) => {
      const p = W(s, x, y),
        f = dir(s, -road);
      o.at(k, p[0], p[1], p[2], f[0], f[1], [1, h, len], col);
    }; // local +x points to the road
  const placeSide = (k, s, x, y, d, sc, col, cell) => {
    const p = W(s, x, y),
      f = dir(s, d);
    o.at(k, p[0], p[1], p[2], -f[1], f[0], sc, col, cell);
  }; // +z faces right when d=1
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
    bike: 'bike',
    bus: 'bus',
    lane: 'asphalt',
    park: 'asphalt',
    buf: 'asphalt',
    ...RAIL_SURF,
    ...AKL_SURF,
  };
  const built = builtNew(R, SURF);
  let chan = true; // separators between lanes have no channel, footways do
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
        channel: akl && chan,
        narrow: !chan,
        built: built.kerb(...pts[pts.length >> 1]),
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

  /* ---- base ground ---- */
  const S0 = -R.ext[0],
    S1 = L + R.ext[1],
    allRows = [];
  for (let s = S0; s < S1; s += 2) allRows.push(s); // close enough to follow a slope, or patches laid on the road sink into it
  allRows.push(S1);
  grid('asphalt', allRows, () => Array.from({ length: 9 }, (_, i) => bl * (i / 4 - 1)), -0.015);

  if (akl) localMarks(o, R, W, line);

  /* ---- strips between junctions ---- */
  roadWear(o, {
    s0: S0,
    s1: S1,
    bl,
    W,
    decal,
    open(s, x) {
      if (Math.abs(x) > bl - 0.3) return false;
      const q = layout(s).find(l => x >= l.x0 + 0.12 && x <= l.x1 - 0.12);
      return !!q && !q.h && (SURF[q.t] === 'asphalt' || (near(s, 0) && !/bike|bus|track|plat/.test(q.t)));
    },
  });
  {
    const paved = (s, x) => {
      if (Math.abs(x) > bl - 0.05 || near(s, 2.2)) return false;
      if (near(s, 6.2)) {
        const p = path.pos(s, x);
        if (dip(p[0], p[1])) return false;
      }
      const A = layout(s),
        i = A.findIndex(l => x >= l.x0 && x < l.x1),
        q = A[i];
      return (
        !!q &&
        SURF[q.t] === 'flags' &&
        q.t === 'foot' &&
        x - q.x0 > (A[i - 1]?.h || !i ? 0 : 0.2) &&
        q.x1 - x > (A[i + 1]?.h || i === A.length - 1 ? 0 : 0.2)
      );
    };
    (sealed(R) ? patches : slabs)(o, { s0: S0, s1: S1, bl, W, paved });
    services(o, {
      s0: S0,
      s1: S1,
      bl,
      W,
      paved,
      nz: akl,
      sealed: sealed(R),
      layout,
      bare: (s, x) => {
        const q = layout(s).find(l => x >= l.x0 + 0.12 && x <= l.x1 - 0.12);
        return !!q && !q.h && !near(s, 7) && SURF[q.t] === 'asphalt';
      },
    });
  }
  for (let bi = 0; bi < breaks.length - 1; bi++) {
    const sa = breaks[bi],
      sb = breaks[bi + 1],
      mid = (sa + sb) / 2,
      cr = cross.find(c => Math.abs(mid - c.s) < c.hw),
      T = layout(mid),
      eps = 1e-3;
    const at = s => layout(Math.min(sb - eps, Math.max(sa + eps, s)));
    const rows = [];
    {
      const n = Math.max(1, Math.ceil((sb - sa) / (shifts(sa, sb) ? 1 : 3)));
      for (let i = 0; i <= n; i++) rows.push(sa + ((sb - sa) * i) / n);
    }
    const wear = (q0, q1, i, at) => {
      const n = Math.max(1, Math.ceil((q1 - q0) / 4)),
        m = o.m('wear'),
        b = m.p.length / 3;
      for (let k = 0; k <= n; k++) {
        const s = q0 + ((q1 - q0) * k) / n,
          r = at(s)[i];
        for (const u of [0, 1]) {
          const p = path.pos(s, u ? r.x1 : r.x0);
          m.p.push(p[0], 0.003, p[1]);
          m.n.push(0, 1, 0);
          m.uv.push(u, s + i * 5);
          m.c.push(1, 1, 1);
        }
      }
      for (let k = 0; k < n; k++) {
        const a = b + k * 2;
        m.i.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    };
    T.forEach((q, i) => {
      if (/lane|bus/.test(q.t) && q.w > 2) {
        wear(sa, sb, i, at);
      }
    });
    const lay = (q, n) =>
      join(
        o,
        q.map(([s, x]) => {
          const p = path.pos(s, x);
          return [p[0], p[1]];
        }),
        q.map(([s, x]) => {
          const [a, b] = n(s),
            p = path.pos(s, x),
            e = path.pos(s + a, x + b),
            l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1;
          return [(e[0] - p[0]) / l, (e[1] - p[1]) / l];
        }),
      );
    {
      // where setts at road level meet asphalt: along both sides, and across an end
      const set = q => !!q && (q.t === 'track' || q.level || (!!cr && q.t === 'plat')),
        road = q =>
          !!q &&
          !set(q) &&
          (cr
            ? !/bike/.test(q.t) || !q.h
            : !q.h &&
              /asphalt|bus|bike/.test(SURF[q.t])); /* islands stop at a junction, where the road takes over */
      T.forEach((q, i) => {
        if (set(q))
          for (const d of [-1, 1])
            if (road(T[i + d]) && q.w > 0.3 && T[i + d].w > 0.3)
              lay(
                rows.map(s => [s, d < 0 ? at(s)[i].x0 : at(s)[i].x1]),
                () => [0, -d],
              );
      });
      for (const [s, d] of [
        [sa, 1],
        [sb, -1],
      ]) {
        const out = s - d * 0.05;
        if (out < S0 || out > S1) continue;
        const near_ = layout(out);
        T.forEach((q, i) => {
          const r = at(s)[i];
          if (!set(q) || r.x1 - r.x0 < 0.3) return;
          const m = (r.x0 + r.x1) / 2,
            n = near_.find(l => m >= l.x0 && m < l.x1),
            x = cross.find(c => Math.abs(out - c.s) < c.hw);
          if (road(n) || (n?.h && x && n.t !== 'plat'))
            lay(
              [
                [s, r.x0],
                [s, r.x1],
              ],
              () => [d, 0],
            );
        });
      }
    }
    if (cr && akl) through({ T, at, sa, sb, line });
    if (cr) {
      T.forEach((q, i) => {
        if (q.t === 'plat')
          grid(
            'track',
            rows,
            s => {
              const r = at(s)[i];
              return [r.x0, r.x1];
            },
            0,
          );
        if (q.t === 'track') {
          grid(
            'track',
            rows,
            s => {
              const r = at(s)[i];
              return [r.x0, r.x1];
            },
            0,
          );
          const c = { at, i, line, sa, sb, T, W, o, near: () => true };
          STRIPS.trackbed(c);
          STRIPS.track(c);
        }
        if (q.t === 'bike') {
          grid(
            built.surf(q, mid),
            rows,
            s => {
              const r = at(s)[i];
              return [r.x0, r.x1];
            },
            0,
          );
          const r = at(mid)[i];
          for (let s = sa + 1.4; s < sb - 1; s += 2.6)
            decal(3, s, (r.x0 + r.x1) / 2, Math.min(1.7, r.w * 0.8), 1.3, q.d);
        }
      });
      continue;
    }
    const c0 = cross.find(c => Math.abs(sa - c.s - c.hw) < 0.05),
      c1 = cross.find(c => Math.abs(sb - c.s + c.hw) < 0.05);
    {
      // an island is set back from a junction, and the road runs round its end
      const lone = i => {
        let a = i,
          b = i;
        while (a > 0 && T[a - 1].h) a--;
        while (b < T.length - 1 && T[b + 1].h) b++;
        return T[i]?.h && T[i].t !== 'plat' && a > 0 && b < T.length - 1;
      };
      T.forEach((q, i) => {
        if (q.t === 'track')
          for (const d of [-1, 1])
            if (lone(i + d)) {
              const x = s => (d < 0 ? at(s)[i].x0 : at(s)[i].x1),
                all = sb - sa < (c0 && c1 ? 2 * ISL + 6 : c0 || c1 ? ISL + 2 : 0);
              for (const [on, a, b] of all
                ? [[1, sa, sb]]
                : [
                    [c0, sa, sa + ISL],
                    [c1, sb - ISL, sb],
                  ])
                if (on)
                  lay(
                    [a, ...rows.filter(s => s > a + 0.01 && s < b - 0.01), b].map(s => [s, x(s)]),
                    () => [0, -d],
                  );
            }
      });
    }
    {
      const more = [...(c0 ? folds(sa, sb, sa, 1) : []), ...(c1 ? folds(sa, sb, sb, -1) : [])].filter(
        v => !rows.some(r => Math.abs(r - v) < 0.01),
      );
      if (more.length) {
        rows.push(...more);
        rows.sort((a, b) => a - b);
      }
    }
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
        j0 = c0 && corner(c0, sd, 1),
        j1 = c1 && corner(c1, sd, -1),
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
      chan = B.a === 0 || B.b === T.length - 1;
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
      chan = true;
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
        STRIPS.trackbed({ at, i, line, sa, sb });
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
        if (k.includes('flush'));
        else if (k === 'lane,peak')
          // the painted median draws its own edges
          kerbLine(line, R, x, sa, sb, q.d);
        else if ((k === 'lane,lane' && !opp) || k === 'bike,bike') {
          for (let s = Math.ceil(M0 / 12) * 12; s < M1; s += 12) {
            const a = Math.max(M0, s),
              b = Math.min(M1, s + (k === 'bike,bike' ? 1.5 : 3));
            if (b > a) line(k === 'bike,bike' ? 'yellow' : 'white', a, b, x, 0.12);
          }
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

    /* ---- what stands on each strip ---- */
    let isle = false;
    const loop = (g, ph, f, m = 5) => {
      if (isle) m = Math.max(m, ISL + 1.8);
      for (let s = Math.ceil((sa - ph) / g) * g + ph; s < sb; s += g)
        if (!near(s, m)) f(s, Math.round((s - ph) / g));
    };
    const tree = (s, x, y, big = 1) => {
      if (akl && (!R.geo || R.geo.cc === 'nz')) return aklTree(o, rnd, W(s, x, y), y, big);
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
    const lampAt = (s, x, side) => placeSide(nz ? 'lampnz' : 'lamp', s, x, 0.15, side > 0 ? -1 : 1);
    T.forEach((q, i) => {
      const r = s => at(s)[i],
        X = (s, f = 0.5) => {
          const a = r(s);
          return a.x0 + (a.x1 - a.x0) * f;
        },
        side = q.x0 + q.x1 > 0 ? 1 : -1;
      if (q.w < 0.7 || q.level || bare.has(i)) return;
      isle = blocks.some(B => i >= B.a && i <= B.b && B.a > 0 && B.b < T.length - 1);
      const inner = side > 0 ? 0 : 1; // the edge nearest the carriageway
      if (q.t === 'furn') {
        loop(
          8,
          2,
          (s, k) => {
            const x = X(s),
              h = Math.min(0.75, r(s).w / 2 - 0.25);
            if (h < 0.3) return;
            grid('soil', [s - 0.75, s + 0.75], () => [x - h, x + h], 0.158);
            tree(s, x, 0.14);
            if (ny && chance(k, side, 21) < 0.7) strew('treeguard', s, x, -side, 1, 1, 0.155);
            if (chance(k, side, 22) < (neat ? 0.15 : 0.3)) strew('leafspot', s + 0.3, x, -side, 0.8, 1, 0.16);
          },
          7,
        );
        loop(
          8,
          6,
          (s, k) => {
            const x = X(s),
              m = ((k % 4) + 4) % 4;
            if (rnd() < 0.3 && !near(s + 2, 6.8))
              placeSide(['hydrant', 'mailbox', 'cabinet'][(rnd() * 3) | 0], s + 2, x, 0.15, side);
            if (m === 0) {
              placeSide('bench', s, x, 0.15, side);
              if (rnd() < 0.6)
                person(s + 0.4, x, 0.15, side > 0 ? (Math.PI / 2) * -1 : Math.PI / 2, 'sit', 1);
            } else if (m === 1) {
              for (let j = 0; j < 3; j++) {
                placeSide('rack', s - 1 + j, x, 0.15, 1);
                if (rnd() < 0.75)
                  placeSide(
                    'bike',
                    s - 0.85 + j,
                    x,
                    0.15,
                    rnd() < 0.5 ? 1 : -1,
                    1,
                    hex(CARS[(rnd() * 10) | 0]),
                  );
              }
            } else if (m === 2) placeSide('planter', s, x, 0.15, side);
            else if (rnd() < 0.5) placeSide('bin', s, x, 0.15, side);
            else if (ny && !neat && chance(k, side, 27) < 0.3)
              strew(chance(k, side, 23) < 0.5 ? 'rubbish' : 'rubbish2', s, x, -side, 1, 1, 0.15);
          },
          6.8,
        );
      }
      if (q.t === 'plaza') {
        loop(13.5, 4, (s, k) => tree(s, X(s, inner ? 0.2 : 0.8), 0.15, 0.9), 9);
        loop(
          4.5,
          1,
          (s, k) => {
            const m = ((k % 6) + 6) % 6,
              x = X(s, 0.5);
            if (m === 2 && r(s).w > 3) {
              placeSide('canopy', s, x, 0.15, 1, [1, 1, 1], undefined, k & 3);
              for (const a of [-1, 1]) person(s + a * 0.7, x + 0.3 * a, 0.15, a > 0 ? 3.1 : 0, 'talk');
              placeSide('stall', s + 0.6, x, 0.15, side);
              return;
            }
            if (m === 5) {
              for (let j = 0; j < 4; j++) {
                const z = s - 1.5 + j * 0.9;
                placeSide('rack', z, x, 0.15, 1);
                for (const e of [-0.16, 0.16])
                  if (rnd() < 0.6)
                    placeSide('bike', z + e, x, 0.15, e > 0 ? 1 : -1, 1, hex(CARS[(rnd() * 10) | 0]));
              }
              return;
            }
            const n = r(s).w > 3.4 ? 2 : 1;
            for (let j = 0; j < n; j++) {
              const xx = X(s, n > 1 ? 0.28 + j * 0.44 : 0.5),
                z = s + (!j ? 0 : near(s + 1.6, 5.4) ? -1.2 : 1.6);
              placeSide('cafe', z, xx, 0.15, rnd() < 0.5 ? 1 : -1, 1);
              if (rnd() < 0.45) placeSide('brolly', z, xx, 0.15, 1, 1, hex(SHED[(rnd() * 5) | 0]));
              for (const a of [-1, 1])
                if (rnd() < st.busy)
                  person(z, xx + a * 0.84, 0.15, a > 0 ? Math.PI / 2 : -Math.PI / 2, 'sit', 2);
            }
          },
          6,
        );
        loop(
          3,
          1.5,
          (s, k) => {
            if (k % 3) placeSide('planter', s, X(s, inner ? 0.92 : 0.08), 0.15, side);
          },
          7,
        );
      }
      if (q.t === 'green') {
        const wd = r(mid).w,
          n = Math.max(1, Math.round(wd / 0.5));
        if (nz) loop(4, 2, s => nativeBed(o, W, s - 2, s + 2, X, wd / 2 - 0.08, 0.1), 7);
        else
          loop(
            0.5,
            0.2,
            s => {
              for (let j = 0; j < n; j++) {
                const f = (j + 0.5) / n,
                  e = Math.abs(f - 0.5) * 2,
                  [m, t, h] = drift(s, f * wd + i * 9, n > 2 ? e : 0.5, rnd());
                plantAt(
                  m,
                  s + (rnd() - 0.5) * 0.3,
                  X(s, 0.5 + (f - 0.5) * 0.9) + (rnd() - 0.5) * 0.2,
                  0.1,
                  t,
                  h,
                );
              }
            },
            7,
          );
        loop(7.6, 3, s => tree(s, X(s), 0.1, 0.95), 5.5);
      }
      if (q.t === 'foot') {
        const B = f => X(s0, side > 0 ? 1 - f : f);
        let s0 = 0;
        const edge = i === 0 || i === T.length - 1;
        if (edge) {
          loop(
            7.5,
            2.5,
            s => {
              s0 = s;
              const z = rnd();
              if (z < 0.34) {
                placeSide('pot', s, B(0.1), 0.15, 1);
                plantAt(
                  rnd() < 0.6
                    ? nz
                      ? 'plant_flaxlow'
                      : 'plant_shrub'
                    : nz
                      ? 'plant_rengarenga'
                      : 'plant_grass',
                  s,
                  B(0.1),
                  nz ? IN_POT : 0.58,
                  1.05,
                  nz ? 1.1 : 1.3,
                );
              } else if (z < 0.46) placeSide('board', s, B(0.2), 0.15, 1);
              else if (z < 0.6) {
                const cx = side * (bl - 1.15);
                placeSide('cafe', s, cx, 0.15, 1, 0.95);
                for (const a of [-1, 1])
                  if (rnd() < st.busy)
                    person(s, cx + a * 0.8, 0.15, a > 0 ? Math.PI / 2 : -Math.PI / 2, 'sit', 2);
              }
            },
            6,
          );
          loop(
            5.2,
            1,
            s => {
              s0 = s;
              if (rnd() > st.busy) return;
              const w = r(s).w,
                f = 0.25 + rnd() * Math.max(0, Math.min(0.57, 1 - 0.85 / w - 0.25)),
                n = rnd() < 0.3 ? 1 : rnd() < 0.7 ? 2 : 3,
                a0 = rnd() * 6.3;
              for (let j = 0; j < n; j++) {
                const a = a0 + (j / n) * 6.283;
                person(
                  s + Math.cos(a) * 0.6,
                  B(f) + Math.sin(a) * 0.6,
                  0.15,
                  Math.atan2(-Math.sin(a), -Math.cos(a)),
                  n > 1 ? 'talk' : 'idle',
                  0,
                  1,
                );
              }
            },
            7,
          );
        }
      }
      if (q.t === 'park')
        loop(
          5.9,
          1,
          (s, k) => {
            if (rnd() < 0.88)
              place(
                rnd() < 0.42 ? 'hybrid' : rnd() < 0.35 ? 'sedan' : rnd() < 0.75 ? 'suv' : 'van', // restock() decides which it is
                s,
                X(s) + (rnd() - 0.5) * 0.15,
                0,
                q.d,
                1,
                hex(CARS[(rnd() * 10) | 0]),
              );
          },
          8.5,
        );
      if (q.t === 'buf') loop(3, 0, s => place('post', s, X(s), 0, 1), 7);
      if (q.t === 'stop')
        loop(
          26,
          9,
          s => {
            placeSide('shelter', s, X(s, inner ? 0.3 : 0.7), 0.15, -side);
            for (let j = 0; j < 4; j++)
              person(
                s - 3 + rnd() * 8,
                X(s, 0.3 + rnd() * 0.4),
                0.15,
                (side * Math.PI) / 2 + (rnd() - 0.5) * 1.5,
                ['look', 'phone', 'idle', 'text'][j],
              );
            if (!near(s + 11, 8)) tree(s + 11, X(s), 0.15, 0.8);
            if (!near(s + 7, 8.5)) placeSide('bench', s + 7, X(s), 0.15, -side);
          },
          12,
        );
      if (q.t === 'dine')
        loop(
          7.2,
          2,
          (s, k) => {
            if (((k % 5) + 5) % 5 === 4) {
              placeSide('planter', s - 1.5, X(s), 0.15, side);
              placeSide('planter', s, X(s), 0.15, side);
              placeSide('planter', s + 1.5, X(s), 0.15, side);
              return;
            }
            place('dineshed', s, X(s), 0.15, 1, [Math.min(1.25, r(s).w / 2.6), 1, 1]);
            for (const z of [-2, 0, 2]) {
              placeSide('cafe', s + z, X(s), 0.15, 1, 0.92);
              for (const a of [-1, 1])
                if (rnd() < st.busy)
                  person(s + z, X(s) + a * 0.78, 0.15, a > 0 ? Math.PI / 2 : -Math.PI / 2, 'sit', 2);
            }
          },
          8,
        );
      STRIPS[q.t]?.({
        bed: (a, b, x, h, big) => aklBed({ o, W, grid, rnd }, a, b, x, h, big),
        o,
        R,
        st,
        path,
        T,
        q,
        i,
        sa,
        sb,
        c0,
        c1,
        mid,
        at,
        W,
        near,
        rnd,
        loop,
        grid,
        line,
        place,
        placeSide,
        person,
        tree,
        hexCar: v => hex(CARS[(v * 10) | 0]),
      });
      if (q.t === 'med' && r(mid).w > 1.2) loop(12, 5, s => placeSide('planter', s, X(s), 0.15, 1), 9);
    });
    isle = false;
    for (const side of [-1, 1]) {
      // street lights, always present
      const E = s => {
        const A = at(s),
          B = side < 0 ? blocks[0] : blocks.at(-1);
        if (!B || (side < 0 ? B.a !== 0 : B.b !== A.length - 1)) return null;
        return side < 0 ? A[B.b].x1 - 0.55 : A[B.a].x0 + 0.55;
      };
      const lit = [
        [c0, sa + 1.2],
        [c1, sb - 1.2],
      ]
        .filter(([c]) => c && !c.minor)
        .map(q => q[1]); // at a junction the signal poles carry the light
      loop(
        34,
        side < 0 ? (akl ? 31 : 6) : 23,
        s => {
          const x = E(s);
          if (x == null || lit.some(l => Math.abs(l - s) <= 12)) return;
          const clear = akl ? lampSpot(o, (q, out) => W(q, (E(q) ?? x) - side * out, 0), s) : s;
          lampAt(clear, E(clear) ?? x, side);
        },
        5.4,
      );
      if (c0 || c1)
        for (const [c, s, d] of [
          [c0, sa + 1.2, 1],
          [c1, sb - 1.2, -1],
        ])
          if (c && !c.minor) {
            const edge = E(s),
              x = edge == null ? null : edge + side * 0.35; // far enough back for its base plate to clear the kerb
            if (x != null) {
              const face = side < 0 ? 1 : -1,
                arm = side * d > 0, // on the near side of the junction for traffic on this side of the road
                over = arm && !T.some(q => /^(track|plat)/.test(q.t)), // a mast arm would foul the tram wires
                p = W(s, x, 0.15);
              const pole = akl ? (over ? AKL.signal : 'signalnz0') : 'signal';
              placeSide(pole, s, x, 0.15, face, 1, akl ? poleColour(p[0], p[2], nz) : undefined);
              if (!akl) placeSide('siglamp', s, x, 0.15, face);
              else if (arm) placeSide('siglampnz', s, x, 0.15, face);
              else {
                const s9 = s + d * 9, // the other two corners are lit by a column of their own
                  x9 = E(s9);
                if (x9 != null && s9 > sa && s9 < sb) lampAt(s9, x9, side);
              }
              place(akl ? 'signalpednz' : 'signalped', s, x, 0.15, -d); // faces the people crossing the side street
              if (nz) signalSigns(o, R, c, s, x, side, d, arm);
              else if (!R.geo) {
                const e = dir(s, face);
                namePlates(o, p, e, [-e[1], e[0]], R.cross.indexOf(c));
              }
              const s8 = s + d * 7.4,
                x8 = E(s8);
              if (x8 != null && !akl) placeSide('bin', s8, x8 + side * 0.25, 0.15, side);
            }
          }
      if (akl && T.some(q => q.t === 'plat'))
        loop(
          10.5,
          side < 0 ? 4 : 8,
          s => {
            const x = E(s);
            if (x == null || (st.lots === 'valley' && side > 0 && s > 164 && s < 184)) return; // the opening view looks along here
            if (!kerbTree(o, W(s, x - side * 0.1, 0.14))) return;
            grid(
              'soil',
              [s - 0.6, s + 0.6],
              () => [x - 0.42, x + 0.24].map(v => (side < 0 ? 2 * x - v : v)).sort((a, b) => a - b),
              0.158,
            );
            strew('leafspot', s + 0.3, x, -side, 0.7, 1, 0.16);
          },
          8,
        );
      if (
        !R.geo &&
        !T.some(q => q.t === 'peak' || q.t === 'plat' || (q.t === 'furn' && q.x0 > 0 === side > 0)) &&
        blocks.length
      )
        loop(
          17,
          3,
          s => {
            const x = E(s);
            if (x != null && !T.some(q => /plaza|green|dine/.test(q.t) && q.x0 > 0 === side > 0)) {
              if (ny) {
                grid('soil', [s - 0.7, s + 0.7], () => [x - 0.5, x + 0.5], 0.158);
                if (chance(s, side, 24) < 0.6) strew('treeguard', s, x, -side, 0.93, 1, 0.155);
                if (chance(s, side, 25) < (neat ? 0 : 0.12))
                  strew(chance(s, side, 26) < 0.5 ? 'rubbish' : 'rubbish2', s + 3.4, x, -side, 1, 1, 0.15);
              }
              tree(s, x, 0.14, 0.8);
            }
          },
          8,
        );
    }
  }

  /* ---- junctions, crossings and side streets ---- */
  const FAR = R.geo ? 0.03 : 95; // in a real place the side streets beyond the building line come from the map
  // paint goes first where wheels run over it: 0.8 m either side of the middle of each lane
  const wheels = (l, x) =>
      l.some(q => /lane|bus/.test(q.t) && Math.abs(Math.abs(x - (q.x0 + q.x1) / 2) - 0.8) < 0.36),
    across = (rows, a, b, l) => {
      for (let x = a, e; x < b - 0.01; x = e) {
        const old = wheels(l, x + 0.01);
        e = x + 0.1;
        while (e < b && wheels(l, e + 0.01) === old) e += 0.1;
        e = Math.min(e, b);
        const x0 = x,
          x1 = e;
        grid(old ? 'white_old' : 'white', rows, () => [x0, x1], 0.007);
      }
    };
  for (const c of cross) {
    const before = layout(c.s - c.hw - 0.05),
      after = layout(c.s + c.hw + 0.05),
      kl = l => {
        let a = -bl,
          b = bl,
          i = 0;
        while (i < l.length && l[i].h) a = l[i++].x1;
        i = l.length - 1;
        while (i >= 0 && l[i].h) b = l[i--].x0;
        return [a, b];
      };
    if (!c.minor)
      for (const [l, d] of [
        [before, -1],
        [after, 1],
      ]) {
        const [a, b] = kl(l),
          s0 = c.s + d * (c.hw + 1.9),
          s1 = s0 + d * 3.2;
        if (akl)
          for (const e of [s0, s1])
            across([e - 0.1, e + 0.1], a + 0.36, b - 0.36, l) /* stops at the gutter */;
        else
          for (let x = a + 0.5; x < b - 0.3; x += 1.05) {
            const s = [Math.min(s0, s1), Math.max(s0, s1)];
            grid(wheels(l, x + 0.24) ? 'white_old' : 'white', s, () => [x, x + 0.48], 0.007);
          }
        for (const q of l)
          if (/lane|bus|peak/.test(q.t) && q.d === -d)
            across(
              [Math.min(s1 + d * 1.1, s1 + d * 1.5), Math.max(s1 + d * 1.1, s1 + d * 1.5)],
              q.x0 + 0.1,
              q.x1 - 0.1,
              l,
            );
        for (const [x0, x1] of [
          [a - 0.85, a - 0.2],
          [b + 0.2, b + 0.85],
        ])
          grid(
            akl ? AKL.tactile : 'tactile',
            [Math.min(s0, s1) + 0.5, Math.max(s0, s1) - 0.5],
            () => [x0, x1],
            0.158,
          );
      }
    const P = (s, x, y) => W(c.s + s, x, y),
      f = path.at(c.s);
    if (!c.ghost)
      for (const sd of [-1, 1])
        for (const e of [-1, 1]) {
          // life on the corners
          const ends = layout(c.s + e * (c.hw + 3)),
            room = Math.min(3.6, (sd < 0 ? ends[0] : ends.at(-1)).w - 1.9),
            G = (u, x) => [c.s + e * (c.hw + u), sd * (bl - x)];
          const used = [];
          for (let i = 0; i < 2 + st.busy * 3; i++) {
            let s,
              x,
              t = 0;
            do [s, x] = G(0.95 + rnd() * 8.5, 0.6 + rnd() * room);
            while (used.some(q => Math.hypot(q[0] - s, q[1] - x) < 2.1) && t++ < 14);
            if (t > 14) continue;
            used.push([s, x]);
            const n = rnd() < 0.45 ? 2 : 1,
              a0 = rnd() * 6.3;
            for (let j = 0; j < n; j++) {
              const a = a0 + j * 3.1416;
              person(
                s + Math.cos(a) * 0.45 * (n - 1),
                x + Math.sin(a) * 0.45 * (n - 1),
                0.15,
                n > 1 ? Math.atan2(-Math.sin(a), -Math.cos(a)) : rnd() * 6.3,
                n > 1 ? 'talk' : 'idle',
                0,
                1,
              );
            }
          }
          if (akl) continue;
          if (R.geo) {
            const A = layout(c.s + e * (c.hw + 7)),
              l = sd < 0 ? A : A.slice().reverse();
            let w = 0;
            for (const q of l) {
              if (!q.h) break;
              w += q.w;
            }
            if (w < 4.9) continue;
          } // no room for street furniture on a narrow footway
          const it = rnd(),
            [s, x] = G(6.6, 3.4);
          if (it < 0.34) placeSide('kiosk', s, x, 0.15, sd);
          else if (it < 0.67) placeSide('mailbox', s, x, 0.15, -sd);
          else placeSide('cabinet', s, x, 0.15, -sd);
          const [s2, x2] = G(7.6, 3.9);
          placeSide('hydrant', s2, x2, 0.15, -sd);
        }
    // footway where the junction is longer than the street on this side, or there is no street on this side
    for (const side of [-1, 1]) {
      const A = armOf(c, side),
        q0 = Math.abs(kl(before)[side < 0 ? 0 : 1]),
        q1 = Math.abs(kl(after)[side < 0 ? 0 : 1]),
        a = c.s - c.hw,
        b = c.s + c.hw,
        K = s => q0 + (q1 - q0) * Math.min(1, Math.max(0, (s - a) / (b - a)));
      for (const [s0, s1, hi, lo] of A
        ? [
            [a, c.s + A.o - A.hw, 1, 0],
            [c.s + A.o + A.hw, b, 0, 1],
          ]
        : [[a, b, 0, 0]]) {
        if (s1 - s0 < 0.05) continue;
        const R0 = Math.min(RAD, s1 - s0),
          drop = (x, s) => {
            const u = Math.abs(x) - K(s);
            return u >= R0 ? 0 : R0 - Math.sqrt(Math.max(0, R0 * R0 - (R0 - Math.max(0, u)) ** 2));
          },
          us = [...Array(9).keys()].map(i => R0 * (1 - Math.cos(((i / 8) * Math.PI) / 2)));
        const rows = [];
        for (let i = 0; i <= 12; i++) rows.push(s0 + ((s1 - s0) * i) / 12);
        for (const v of [lo && s0 + RUN, hi && s1 - RUN]) if (v && v > s0 && v < s1) rows.push(v);
        rows.sort((p, q) => p - q);
        grid(
          'flags',
          rows,
          s => {
            const v = [
              ...us.map(u => K(s) + u),
              ...FOLDS.map(f => Math.max(K(s), Math.min(bl, Math.abs(dip.kerb(c, side)) + f))),
              bl,
            ].sort((p, q) => p - q);
            return side < 0 ? v.map(x => -x).reverse() : v;
          },
          0.15,
          null,
          lo ? x => s0 + drop(x, s0) : null,
          hi ? x => s1 - drop(x, s1) : null,
        );
        const e0 = s0 + (lo ? R0 : 0),
          e1 = s1 - (hi ? R0 : 0),
          mid = [];
        for (let i = 0; i <= 6; i++) {
          const s = e0 + ((e1 - e0) * i) / 6;
          mid.push([s, side * K(s)]);
        }
        const arc = (s, d) => [
          ...us.map(u => [s + d * (R0 - Math.sqrt(Math.max(0, R0 * R0 - (R0 - u) ** 2))), side * (K(s) + u)]),
          ...folds(K(s) + R0, bl, Math.abs(dip.kerb(c, side)), 1).map(x => [s, side * x]),
          [s, side * bl],
        ];
        const line = [...(lo ? arc(s0, 1).reverse() : []), ...mid, ...(hi ? arc(s1, -1) : [])];
        kerb(side < 0 ? line.reverse() : line, 0.15);
      }
    }
    for (const side of [-1, 1]) {
      const A = armOf(c, side);
      if (!A) continue;
      const hw = c.hw,
        P = (s, x, y) => W(c.s + A.o + s * A.m + A.k * Math.max(0, Math.abs(x) - bl), x, y),
        C = { hw: A.hw / A.m, fw: 4.2 },
        sk = Math.atan(A.k) * side;
      const k = Math[side < 0 ? 'max' : 'min'](kl(before)[side < 0 ? 0 : 1], kl(after)[side < 0 ? 0 : 1]),
        x0 = side * (bl - 0.5),
        x1 = side * (bl + FAR),
        lo = Math.min(x0, x1),
        hi = Math.max(x0, x1);
      const lat = [];
      for (let i = 0; i <= 12; i++) lat.push(lo + ((hi - lo) * i) / 12);
      lat.push(side * bl /* a skewed street bends here */, ...folds(lo, hi, k, side));
      lat.sort((p, q) => p - q);
      const flat = (mat, s0, s1, xs, y, col) => {
        for (let i = 0; i < xs.length - 1; i++)
          o.quad(
            mat,
            P(s0, xs[i], y),
            P(s0, xs[i + 1], y),
            P(s1, xs[i + 1], y),
            P(s1, xs[i], y),
            UP,
            [xs[i], s0, xs[i + 1], s0, xs[i + 1], s1, xs[i], s1],
            col,
          );
      };
      const soft = !akl && [before, after].some(A => A.some(q => q.t === 'plaza' && q.x0 > 0 === side > 0));
      flat(soft ? 'plaza' : 'asphalt', -C.hw - 0.3, C.hw + 0.3, lat, -0.012, soft ? GREY : undefined);
      if (soft) {
        const a = Math.min(k, side * bl),
          z = Math.max(k, side * bl),
          xs = [];
        for (let i = 0; i <= 4; i++) xs.push(a + ((z - a) * i) / 4);
        flat('plaza', -C.hw, C.hw, xs, -0.004, GREY);
      }
      if (soft)
        for (let u = 7; u < FAR - 4; u += 6.5) {
          const e = ((u / 6.5) | 0) % 2 ? 1 : -1,
            q = P(e * (C.hw - 1.3), side * (bl + u), 0),
            t = P(-e * (C.hw - 1.6), side * (bl + u), 0);
          for (const d of [-0.9, 0.9]) {
            const z = P(e * (C.hw - 1.3), side * (bl + u + d), 0);
            o.at('planter', z[0], 0, z[2], f.tx, f.tz);
          }
          o.at('cafe', t[0], 0, t[2], f.tx, f.tz);
          if (rnd() < 0.5) o.at('brolly', t[0], 0, t[2], f.tx, f.tz, 1, hex(SHED[(rnd() * 5) | 0]));
        }
      for (const e of [-1, 1]) {
        const a = e * C.hw,
          b = e * (C.hw + C.fw);
        {
          const m = e * (C.hw + RUN / A.m);
          flat('flags', Math.min(a, m), Math.max(a, m), lat, 0.15);
          flat('flags', Math.min(m, b), Math.max(m, b), lat, 0.15);
        }
        const ln =
          e > 0
            ? lat.map(x => [c.s + A.o + a * A.m + A.k * Math.max(0, Math.abs(x) - bl), x]).reverse()
            : lat.map(x => [c.s + A.o + a * A.m + A.k * Math.max(0, Math.abs(x) - bl), x]);
        kerb(ln, 0.15);
      }
      // crossing over the side street, in line with the footway
      const cx = k + side * 1.9;
      if (c.minor) {
        for (let s = -C.hw + 0.3; s < -0.3; s += 0.9)
          flat(
            'white',
            side < 0 ? s : -s - 0.5,
            side < 0 ? s + 0.5 : -s,
            [k + side * 0.5 - 0.15, k + side * 0.5 + 0.15],
            0.007,
          );
      } else if (akl)
        for (const e of [cx, cx + side * 3.2])
          flat('white', -C.hw + 0.36, C.hw - 0.36, [e - 0.1, e + 0.1], 0.007);
      else
        for (let s = -C.hw + 0.45; s < C.hw - 0.4; s += 1.05)
          flat(
            Math.abs(Math.abs(Math.abs(s + 0.24) - C.hw / 2) - 0.8) < 0.36 ? 'white_old' : 'white',
            s,
            s + 0.48,
            [Math.min(cx, cx + side * 3.2), Math.max(cx, cx + side * 3.2)],
            0.007,
          );
      for (const e of [-1, 1])
        flat(
          akl ? AKL.tactile : 'tactile',
          e > 0 ? C.hw + 0.2 : -C.hw - 0.85,
          e > 0 ? C.hw + 0.85 : -C.hw - 0.2,
          [Math.min(cx, cx + side * 3.2) + 0.5, side * bl, Math.max(cx, cx + side * 3.2) - 0.5].filter(
            (x, i, A) => i !== 1 || (x > A[0] && x < A[2]),
          ),
          0.158,
        );
      const sx = side * bl + side * 3;
      const roll = ownRoll(c, side); // not the street's own numbers: a side street is the same whatever is designed here
      for (let u = 6; u < FAR - 6; u += 6)
        for (const e of [-1, 1]) {
          const own = roll(u, e);
          if (own() < 0.8 && !soft) {
            const late = akl && u < 13,
              p = P(e * (C.hw - 1.15), side * (bl + u), 0);
            const car = own() < 0.5 ? 'hybrid' : own() < 0.4 ? 'sedan' : 'suv',
              col = hex(CARS[(own() * 10) | 0]);
            if (!late) o.at(car, p[0], 0, p[2], -f.tz + f.tx * A.k * side, f.tx + f.tz * A.k * side, 1, col);
          } // none parked up against the stop line
        }
      if (akl && !R.geo) {
        // centre line, and a line to stop or give way at on the left half
        const at = c.minor ? k + side * 1.2 : cx + side * 4.6,
          run = (s0, s1, a, b) => flat('white', s0, s1, [Math.min(a, b), Math.max(a, b)], 0.007);
        if (!c.minor) {
          const w = C.hw - 0.25;
          run(side > 0 ? -w : 0.1, side > 0 ? -0.1 : w, at, at + side * 0.3);
        }
        run(-0.06, 0.06, at, at + side * 12);
        for (let u = 19; u < FAR - 3; u += 10) run(-0.06, 0.06, at + side * u, at + side * (u + 3));
      }
      if (akl) raisedTable(o, R, c, side, { flat, P, hw: C.hw, bl });
      if (nz && c.minor && !R.geo) kerbBins(o, P, C, side, bl, c.s);
      if (nz) sidePoles(o, P, C, side, bl, FAR, WIRES);
      for (let u = 9; u < FAR; u += 9)
        for (const e of [-1, 1]) {
          const p = P(e * (C.hw + 0.9), side * (bl + u), 0.15),
            own = roll(u, e * 2),
            a = own() * 6,
            k = own(),
            t = nz ? sideTree(R.cross.indexOf(c), side) : k < 0.5 ? 'locustA' : 'oakA',
            h = (0.5 + own() * 0.2) * (nz ? 1.6 : 1);
          if (!akl || R.geo || u > 20)
            o.at(t, p[0], 0.15, p[2], Math.sin(a), Math.cos(a), h, nz ? [1, 1, 1] : [0.9, 1, 0.9]);
        } // corner shops have signs and a verandah along here
    }
  }

  /* ---- buildings ---- */
  const pickB = (cfg, r, corner) =>
      /^akl/.test(cfg.mix) ? aklPick(cfg, r, corner) : building.pick(cfg, r, corner),
    buildB = (o, a) => {
      const f = () => (a.q.akl ? aklBuild(o, a) : building(o, a));
      a.q.style === 'yard'
        ? f()
        : o.seat(
            a.q.akl ? a : { ...a, k: 0, much: /modern|post/.test(a.q.k) ? 0.006 : 0.03 },
            f,
            a.q.k === 'villa',
          );
    };
  const B = st.build,
    DEP = 22,
    walkway = standing(R, R.ver === 'after' ? resolve(st, 'before') : R);
  R.sky = skyline(R);
  if (R.geo) city(o, R);
  else
    for (const side of [-1, 1]) {
      const cfg = B[side < 0 ? 'L' : 'R'],
        sides = cross.filter(c => armOf(c, side)),
        edges = [
          S0,
          ...sides.flatMap(c => {
            const A = armOf(c, side);
            return [c.s + A.o - A.hw - A.fw, c.s + A.o + A.hw + A.fw];
          }),
          S1,
        ];
      for (let e = 0; e < edges.length; e += 2) {
        const a = edges[e],
          b = edges[e + 1];
        if (b - a < 7) continue;
        const br = rng(st.seed * 97 + e * 13 + (side > 0 ? 7 : 0));
        const ca = e > 0,
          cb = e < edges.length - 2,
          Aa = ca && armOf(sides[e / 2 - 1], side),
          Ab = cb && armOf(sides[e / 2], side),
          skew = s => {
            const fa = Aa ? Aa.k : 0,
              fb = Ab ? Ab.k : 0;
            return Aa && Ab
              ? fa + ((fb - fa) * (s - a)) / (b - a)
              : Aa
                ? fa * Math.max(0, 1 - (s - a) / 70)
                : Ab
                  ? fb * Math.max(0, 1 - (b - s) / 70)
                  : 0;
          };
        let s = a,
          E = b;
        const lots = [],
          tail = [];
        // a known stretch: its own buildings where they stand, open ground between them, and the usual mix beyond
        const J = akl && AKL_LOTS[st.lots] && cross.find(c => !c.ghost && !c.minor),
          mapped = J && surveyed(siteOf(st));
        if (J) {
          const A = armOf(J, side),
            all = AKL_LOTS[st.lots][side < 0 ? 'L' : 'R'],
            o0 = J.s + J.arms[1].o,
            fix = all.map(q => ({ ...q, s: q.a + o0, e: q.b + o0 })).filter(q => q.s > a - 4 && q.e < b + 4),
            gap = (p, q) => {
              if (q - p > 0.1) lots.push({ akl: 1, k: 'shops', style: 'yard', w: q - p, s: p, e: q });
            };
          if (fix.length) {
            const lo = all[0].a + o0,
              hi = all.at(-1).b + o0,
              f0 = fix[0],
              f1 = fix.at(-1);
            if (f0.s - a < 2.5) f0.s = a;
            if (b - f1.e < 2.5) f1.e = b;
            fix.forEach((q, i) => {
              if (i && q.s - fix[i - 1].e < 1.6) q.s = fix[i - 1].e;
            });
            let t = a;
            if (f0.s - a > 2.5 && a < lo - 30 && !mapped) {
              E = f0.s;
              while (E - t > 5) {
                const q = pickB(cfg, br, false);
                let w = E - t - q.w < 6 ? Math.min(34, E - t) : q.w;
                lots.push({ ...q, s: t, e: t + w });
                t += w;
              }
            }
            fix.forEach((q, i) => {
              if (i || a >= lo - 30) gap(t, q.s);
              lots.push({ ...q, w: q.e - q.s });
              t = q.e;
            });
            s = t;
            E = b;
            if (b <= hi + 30 || mapped) {
              if (b <= hi + 30) gap(s, b);
              s = b;
            }
          }
        }
        if (J && mapped && s === a) s = E; // past the shops the real houses stand here, drawn with the neighbourhood
        while (E - s > 5) {
          const q = pickB(cfg, br, s === a && ca);
          let w = q.w;
          if (E - s - w < 6) w = E - s;
          w = Math.min(w, 34);
          lots.push({ ...q, s, e: s + w });
          s += w;
        }
        lots.push(...tail);
        lots.forEach((q, i) => {
          const left = side < 0,
            sO = left ? q.s : q.e,
            sE = left ? q.e : q.s,
            p = path.pos(sO, side * bl),
            r = path.pos(sE, side * bl),
            w = Math.hypot(r[0] - p[0], r[1] - p[1]),
            U = [(r[0] - p[0]) / w, (r[1] - p[1]) / w],
            N = [-U[1], U[0]];
          const first = i === 0 && ca,
            last = i === lots.length - 1 && cb;
          buildB(o, {
            O: p,
            U,
            N,
            w,
            d: DEP,
            q,
            k: skew(first ? q.s : last ? q.e : (q.s + q.e) / 2) * (left ? 1 : -1),
            rnd: rng((br() * 1e6) | 0),
            openL: left ? first : last,
            openR: left ? last : first,
            far: q.s < -60 || q.s > L + 60,
            walk: akl
              ? Math.min(
                  ...[q.s, (q.s + q.e) / 2, q.e].map(s => walkway(Math.max(0.1, Math.min(L - 0.1, s)), left)),
                )
              : undefined,
          });
        });
        // rows of houses along the side streets
        if (!st.lots)
          for (const [on, c0, sg, A] of [
            [ca, a, 1, Aa],
            [cb, b, -1, Ab],
          ])
            if (on) {
              const cs = x => c0 + A.k * (Math.abs(x) - bl);
              let u = DEP + 1;
              while (u < FAR - 8) {
                const q = pickB(
                    {
                      mix: /^akl/.test(cfg.mix)
                        ? 'aklvilla'
                        : cfg.mix === 'tower' || cfg.mix === 'avenue'
                          ? 'walkup'
                          : cfg.mix,
                      min: 3,
                      max: Math.min(7, cfg.max),
                    },
                    br,
                  ),
                  w = q.w,
                  x = side * (bl + u),
                  x2 = side * (bl + u + w),
                  flip = sg > 0 === side > 0,
                  p = path.pos(cs(flip ? x2 : x), flip ? x2 : x),
                  r = path.pos(cs(flip ? x : x2), flip ? x : x2),
                  U = [(r[0] - p[0]) / w / A.m, (r[1] - p[1]) / w / A.m],
                  N = [-U[1], U[0]];
                buildB(o, {
                  O: p,
                  U,
                  N,
                  w,
                  d: 15,
                  q: { ...q, shop: false },
                  rnd: rng((br() * 1e6) | 0),
                  far: true,
                });
                u += w;
              }
            }
      }
    }
  if (R.geo) for (const k of ['lantern', 'tallsign']) delete o.inst[k]; // these belong to Dominion Road
  if (akl) for (const k of AKL.absent) delete o.inst[k]; // American street furniture
  if (!R.geo) (akl ? aklBackdrop : backdrop)(o, R, rng(st.seed * 17 + 3));
  stock(o);
  if (nz) streetSigns(o, R);
  if (nz) clutter(o, R);
  if (nz) furnish(o, R);
  inUse(o, R);
  atTables(o);
  company(o, R);
  if (o.plots)
    o.people = o.people.filter(
      q =>
        !o.plots.some(({ O, U, D, w, d }) => {
          const x = q.x - O[0],
            z = q.z - O[1],
            k = U[0] * D[1] - U[1] * D[0],
            a = (x * D[1] - z * D[0]) / k,
            b = (U[0] * z - U[1] * x) / k;
          return a > -0.2 && a < w + 0.2 && b > -0.2 && b < d;
        }),
    ); // none inside a shop or its base
  leanAll(o);
  if (sealed(R)) sealFootpaths(o);
  dropKerbs(dip, o);
  if (o.G) liftAll(o.G, o);
  restock(o, R);
  cutAtRails(o);
  return o;
}
