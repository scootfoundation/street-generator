// Slip lanes: lanes that leave a big road before the lights and curve round to the left, behind a triangular island. Each is cut through
// the footpath and grass that are already there, which leaves the island; then it gets kerbs, a zebra crossing and a give way line.
// The lines come from the map (geo.roads with slip set). In metres. No renderer in here.
import { armOf } from '../model.js';
import { inside, minus, poly, ribbons, rings, tris } from '../real/geom.js';

import { SLIP as WIDE } from '../real/side-roads.js';

const DARK = [0.3, 0.31, 0.32];
export const RAISED =
  /^(flags|pavers|lawn|conc|plaza|soil|slab|service|repair|footseal|bluestone|granite|tactileY?|edge|kerb|decal|aklpaint)$/;
const UP = [0, 1, 0];
const UPRIGHT = 0.25; // upright faces are cut to pieces this long and then kept or dropped whole, where the edge of a lane crosses them

/** the slip lanes of street R, as polygons in the scene, worked out once: { lanes: [{ p, cut }], at(x, z) } or null */
export function slips(R) {
  if (R.slips !== undefined) return R.slips;
  const near = (R.geo?.roads || []).filter(r => r.slip && r.p.some(p => within(R, ...p)));
  if (!near.length) return (R.slips = null);
  const road = poly([carriageway(R)]),
    lanes = near
      .map(r => ({
        p: r.p,
        ramp: r.slip > 1,
        cut: rings(minus(ribbons([{ p: r.p, w: WIDE }]), road)).filter(q => q.length > 2),
      }))
      .filter(l => l.cut.length);
  for (const l of lanes) l.box = bounds(l.cut.flat());
  const at = (x, z) =>
    lanes.some(
      l => x > l.box[0] && x < l.box[2] && z > l.box[1] && z < l.box[3] && l.cut.some(r => inside(r, x, z)),
    );
  return (R.slips = lanes.length ? { lanes, at } : null);
}
export const bounds = P => {
  const x = P.map(p => p[0]),
    z = P.map(p => p[1]);
  return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)];
};
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
function within(R, x, z) {
  const q = R.path.nearest(x, z);
  return Math.abs(q.x) < R.bl && q.s > -R.ext[0] + 5 && q.s < R.L + R.ext[1] - 5;
}
/** where the road's own kerbs are at s */
function kerbs(R, s) {
  const A = R.layout(s),
    a = A.find(q => !q.h),
    b = A.findLast(q => !q.h);
  return a ? [a.x0, b.x1] : [0, 0];
}
/** the road between its outer kerbs, a little inside them so that a slip lane meets it without a sliver of kerb */
function carriageway(R) {
  const L = [],
    Q = [];
  for (let s = -R.ext[0]; s <= R.L + R.ext[1]; s += 2) {
    const [a, b] = kerbs(R, s);
    L.push(R.path.pos(s, a + 0.5));
    Q.push(R.path.pos(s, b - 0.5));
  }
  return [...L, ...Q.reverse()];
}
/** is this spot footpath, grass or an island beside the road, and not a side street? */
function raisedAt(R, x, z) {
  const q = R.path.nearest(x, z);
  if (Math.abs(q.x) > R.bl) return false;
  const [a, b] = kerbs(R, q.s);
  if (q.x > a && q.x < b) return false;
  return !R.cross.some(c => {
    const A = armOf(c, q.x < 0 ? -1 : 1);
    return A && Math.abs(q.s - c.s - A.o) < A.hw;
  });
}

/** cuts the slip lanes of street R out of scene o. Everything that stands on the footpath must be in place by now */
export function slipLanes(o, R) {
  const S = slips(R);
  if (!S) return;
  for (const l of S.lanes) for (const k in o.mesh) if (RAISED.test(k)) cut(o.mesh[k], l);
  for (const l of S.lanes) {
    const mid = !l.ramp && crossing(R, l, S),
      ways = mid ? [1, -1].map(e => way(o, R, S, mid, e)).filter(Boolean) : [];
    for (const w of ways) {
      for (const k in o.mesh) if (RAISED.test(k)) cut(o.mesh[k], w);
      pave(o, w);
    }
    edges(o, R, l, S, ways);
    if (mid) paint(o, l, mid);
  }
  clear(o, S);
}

/** takes what lies higher than low above the road inside l = { cut: polygons, box: bounds(...) } out of a mesh */
export function cut(m, l, low = 0.06) {
  const { p, i } = m,
    hole = poly(l.cut),
    keep = [];
  const add = (from, w) => {
    const n = m.p.length / 3; // a new corner, part of each of the three it lies between
    for (const [v, size] of [
      [m.p, 3],
      [m.n, 3],
      [m.uv, 2],
      [m.c, 3],
    ])
      for (let j = 0; j < size; j++) v.push(from.reduce((t, c, q) => t + v[c * size + j] * w[q], 0));
    return n;
  };
  const upright = t => {
    const C = t.map(v => [p[v * 3], p[v * 3 + 2]]),
      side = [0, 1, 2].map(j => Math.hypot(C[j][0] - C[(j + 1) % 3][0], C[j][1] - C[(j + 1) % 3][1])),
      e = side.indexOf(Math.max(...side)),
      [a, b, d] = [t[e], t[(e + 1) % 3], t[(e + 2) % 3]],
      n = Math.ceil(side[e] / UPRIGHT);
    let gone = 0;
    for (let j = 0; j < n; j++) {
      const w = (j + 0.5) / n;
      if (l.cut.some(r => inside(r, ...[0, 1].map(q => C[e][q] * (1 - w) + C[(e + 1) % 3][q] * w)))) gone++;
    }
    if (!gone) keep.push(...t);
    if (!gone || gone === n) return;
    const q = add([a, b, d], [0.5, 0.5, 0]);
    upright([a, q, d]);
    upright([q, b, d]);
  };
  const all = i.length;
  let near = 0; // those near the lane are put first, the rest are copied after
  for (let k = 0; k < all; k += 3) {
    if (far(p, i, k, l.box)) continue;
    near++;
    const t = [i[k], i[k + 1], i[k + 2]],
      X = t.map(v => p[v * 3]),
      Y = t.map(v => p[v * 3 + 1]),
      Z = t.map(v => p[v * 3 + 2]);
    if (Math.max(...Y) < low || Math.min(...Y) > 0.5) {
      keep.push(...t);
      continue;
    }
    const D = (X[1] - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (Z[1] - Z[0]);
    const rise = Math.hypot(
      (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]),
      (Z[1] - Z[0]) * (Y[2] - Y[0]) - (Z[2] - Z[0]) * (Y[1] - Y[0]),
    );
    if (Math.abs(D) < Math.max(1e-5, rise)) {
      upright(t);
      continue;
    }
    const left = minus(poly([X.map((x, j) => [x, Z[j]])]), hole);
    if (!left.length) continue;
    const q = tris(left, 1e9),
      ids = q.p.map(([x, z]) => {
        const b = ((x - X[0]) * (Z[2] - Z[0]) - (X[2] - X[0]) * (z - Z[0])) / D,
          c = ((X[1] - X[0]) * (z - Z[0]) - (x - X[0]) * (Z[1] - Z[0])) / D;
        return add(t, [1 - b - c, b, c]);
      });
    for (let j = 0; j < q.i.length; j += 3) {
      const [a, b, c] = [q.i[j], q.i[j + 1], q.i[j + 2]],
        turn =
          (q.p[b][0] - q.p[a][0]) * (q.p[c][1] - q.p[a][1]) -
          (q.p[c][0] - q.p[a][0]) * (q.p[b][1] - q.p[a][1]);
      keep.push(ids[a], ...(turn > 0 === D > 0 ? [ids[b], ids[c]] : [ids[c], ids[b]]));
    }
  }
  if (!near) return;
  for (let k = 0; k < all; k += 3) if (far(p, i, k, l.box)) keep.push(i[k], i[k + 1], i[k + 2]);
  m.i = keep;
}
/** is the triangle at i[k] clear of a box seen from above? Asked of every triangle in the street, so it makes nothing */
function far(p, i, k, [x0, z0, x1, z1]) {
  const a = i[k] * 3,
    b = i[k + 1] * 3,
    c = i[k + 2] * 3;
  return (
    (p[a] < x0 && p[b] < x0 && p[c] < x0) ||
    (p[a] > x1 && p[b] > x1 && p[c] > x1) ||
    (p[a + 2] < z0 && p[b + 2] < z0 && p[c + 2] < z0) ||
    (p[a + 2] > z1 && p[b + 2] > z1 && p[c + 2] > z1)
  );
}

/** kerbs along both sides of lane l, wherever there is something raised beside it */
function edges(o, R, l, S, ways) {
  for (const r of l.cut)
    for (let i = 0; i < r.length; i++) {
      const a = r[i],
        b = r[(i + 1) % r.length],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(d / 1);
      if (d < 0.02) continue;
      let N = [(b[1] - a[1]) / d, -(b[0] - a[0]) / d];
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (l.cut.some(q => inside(q, m[0] + N[0] * 0.03, m[1] + N[1] * 0.03))) N = [-N[0], -N[1]]; // away from the lane
      for (let k = 0; k < n; k++) {
        const P = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n],
          Q = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n],
          c = [(P[0] + Q[0]) / 2 + N[0] * 0.25, (P[1] + Q[1]) / 2 + N[1] * 0.25];
        if (!raisedAt(R, ...c) || S.at(...c) || ways.some(w => w.cut.some(q => inside(q, ...c)))) continue;
        const v = (p, y, e = 0) => [p[0] + N[0] * e, y, p[1] + N[1] * e],
          s = d / n;
        face(
          o,
          [v(P, -0.02), v(Q, -0.02), v(Q, 0.155), v(P, 0.155)],
          [-N[0], 0, -N[1]],
          [0, 0, 0, s, 0.17, s, 0.17, 0],
        );
        face(o, [v(P, 0.155), v(Q, 0.155), v(Q, 0.155, 0.17), v(P, 0.155, 0.17)], UP, [
          0,
          0,
          0,
          s,
          0.17,
          s,
          0.17,
          0,
        ]);
      }
    }
}
/** a piece of kerb, wound so that it is seen from the side n points to */
export function face(o, v, n, uv, col = DARK) {
  const e = (p, q) => [0, 1, 2].map(j => q[j] - p[j]),
    A = e(v[0], v[2]),
    B = e(v[1], v[3]);
  const up =
    (A[1] * B[2] - A[2] * B[1]) * n[0] +
    (A[2] * B[0] - A[0] * B[2]) * n[1] +
    (A[0] * B[1] - A[1] * B[0]) * n[2];
  if (up < 0) {
    v = v.toReversed();
    uv = [3, 2, 1, 0].flatMap(j => [uv[j * 2], uv[j * 2 + 1]]);
  }
  o.quad('kerb', ...v, n, uv, col);
}

/** where lane l is crossed: half way along the part with something raised on both sides, { x, z, t: its direction, end: where to give way } */
function crossing(R, l, S) {
  const step = 0.5,
    line = [];
  for (let i = 1; i < l.p.length; i++) {
    const a = l.p[i - 1],
      b = l.p[i],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let u = 0; u < d; u += step)
      line.push({
        x: a[0] + ((b[0] - a[0]) * u) / d,
        z: a[1] + ((b[1] - a[1]) * u) / d,
        t: [(b[0] - a[0]) / d, (b[1] - a[1]) / d],
      });
  }
  const side = (q, e) => [q.x - q.t[1] * e * (WIDE / 2 + 0.5), q.z + q.t[0] * e * (WIDE / 2 + 0.5)],
    both = line.filter(q => S.at(q.x, q.z) && raisedAt(R, ...side(q, 1)) && raisedAt(R, ...side(q, -1)));
  return both.length < 12 ? null : { ...both[both.length >> 1], end: both.at(-2) };
}

/** the zebra crossing, and a line to give way at before the end of the lane */
function paint(o, l, mid) {
  const bar = (q, across, long, wide) => {
    const c = (a, b) => {
      const u = (a * long) / 2,
        w = across + (b * wide) / 2;
      return [q.x + q.t[0] * u - q.t[1] * w, 0.004, q.z + q.t[1] * u + q.t[0] * w];
    };
    o.quad('white', c(-1, 1), c(1, 1), c(1, -1), c(-1, -1), UP, [0, 0, long, 0, long, wide, 0, wide]);
  };
  for (let w = -WIDE / 2 + 0.55; w < WIDE / 2 - 0.3; w += 1.15) bar(mid, w, 3, 0.58);
  for (let w = -WIDE / 2 + 0.5; w < WIDE / 2 - 0.2; w += 0.9) bar(mid.end, w, 0.3, 0.5);
}

const PATH = 2.4, // how wide the way to a crossing is
  NECK = 1, // where an island is too narrow for that, at least this
  RAMP = 1.2, // and how long its dropped kerb
  FAR = 24; // nobody lays a path longer than this to a crossing
const TURNS = [...Array(29)].map((_, i) => ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 24); // straight on first
/**
 * the way from side e of a crossing to the nearest paving: a dropped kerb straight on, then over the grass whichever way is shortest.
 * { cut: its pieces, box, legs: [{ spot(along, across), a: direction, n: length }] }
 */
function way(o, R, S, mid, e) {
  const of = ground(o, mid),
    lawn = of(['lawn', 'soil']),
    paved = of(['flags', 'footseal', 'bluestone', 'granite', 'pavers', 'conc', 'slab', 'plaza']),
    leg = (f, a, n) => ({
      a,
      n,
      spot: (u, w = 0) => [f[0] + a[0] * u - a[1] * w, f[1] + a[1] * u + a[0] * w],
    }),
    free = q => lawn(...q) || paved(...q),
    grass = (x, z) => lawn(x, z) > paved(x, z), // one often lies over the other
    row = (g, u, wide = PATH) => [-1, 0, 1].map(w => g.spot(u, (w * wide) / 2));
  const a = [-mid.t[1] * e, mid.t[0] * e],
    ramp = leg([mid.x + a[0] * (WIDE / 2 - 0.02), mid.z + a[1] * (WIDE / 2 - 0.02)], a, RAMP + PATH / 2);
  if (!row(ramp, RAMP).every(free) || !free(ramp.spot(ramp.n))) return null;
  let best = null;
  if (row(ramp, ramp.n).some(q => grass(...q)))
    for (const t of TURNS) {
      const g = leg(
        ramp.spot(RAMP + PATH / 2),
        [a[0] * Math.cos(t) - a[1] * Math.sin(t), a[1] * Math.cos(t) + a[0] * Math.sin(t)],
        FAR,
      );
      for (let u = 0.2; u < (best?.n ?? FAR) - 0.3; u += 0.2) {
        if (!free(g.spot(u)) || (grass(...g.spot(u)) && !row(g, u, NECK).every(free))) break;
        if (grass(...g.spot(u)) || !free(g.spot(u + 0.4))) continue;
        best = { ...g, n: u + 0.4 };
        break;
      }
      if (best && t === TURNS[0]) break;
    }
  const legs = best ? [ramp, best] : [ramp],
    cut = legs.map((g, i) =>
      [
        [i ? 0 : -0.1, -1],
        [g.n, -1],
        [g.n, 1],
        [i ? 0 : -0.1, 1],
      ].map(([u, w]) => g.spot(u, (w * PATH) / 2)),
    );
  const all = poly(cut),
    B = bounds(cut.flat()),
    up = poly([...lawn.all(), ...paved.all()].filter(t => overlap(bounds(t), B))),
    on = minus(all, minus(all, up, poly([cut[0]]))); // no wider than the island
  return { cut: rings(on), box: B, legs };
}
const CELL = 2;
/** what is raised near q: of(mats)(x, z) says how high those surfaces are at a spot, 0 if none of them is there */
export function ground(o, q) {
  return mats => {
    const cells = new Map(),
      F = FAR + 4,
      cell = v => Math.floor(v / CELL),
      here = [q.x - F, q.z - F, q.x + F, q.z + F];
    for (const k of mats) {
      const m = o.mesh[k];
      for (let n = 0; n < (m?.i.length || 0); n += 3) {
        if (far(m.p, m.i, n, here)) continue;
        const v = [0, 1, 2].map(j => m.i[n + j] * 3);
        if (v.some(j => m.p[j + 1] < 0.1 || m.p[j + 1] > 0.3)) continue;
        const t = v.map(j => [m.p[j], m.p[j + 2]]),
          y = Math.max(...v.map(j => m.p[j + 1])),
          b = bounds(t);
        for (let x = cell(Math.max(b[0], q.x - F)); x <= cell(Math.min(b[2], q.x + F)); x++)
          for (let z = cell(Math.max(b[1], q.z - F)); z <= cell(Math.min(b[3], q.z + F)); z++) {
            const key = x + ',' + z;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push({ t, y });
          }
      }
    }
    const at = (x, z) =>
      (cells.get(cell(x) + ',' + cell(z)) || []).reduce(
        (h, q) => (q.y > h && inside(q.t, x, z) ? q.y : h),
        0,
      );
    at.all = () => [...new Set([...cells.values()].flat().map(q => q.t))];
    return at;
  };
}
/** the paving of a way: a ramp up from the road with yellow domes on it, then level */
function pave(o, { cut, legs: [{ spot, a }] }) {
  const at = (u, w, y) => {
      const [x, z] = spot(u, w);
      return [x, y, z];
    },
    h = PATH / 2,
    level = 0.15,
    low = 0.008;
  const slab = (mat, u0, u1, y0, y1, w) => {
    const N = Math.hypot(u1 - u0, y1 - y0),
      s = -(y1 - y0) / N;
    o.quad(
      mat,
      at(u0, w, y0),
      at(u1, w, y1),
      at(u1, -w, y1),
      at(u0, -w, y0),
      [a[0] * s, (u1 - u0) / N, a[1] * s],
      [0, 0, u1 - u0, 0, u1 - u0, w * 2, 0, w * 2],
    );
  };
  slab('flags', 0, RAMP, low, level, h);
  const back = [at(-1, -h - 1), at(RAMP, -h - 1), at(RAMP, h + 1), at(-1, h + 1)].map(v => [v[0], v[2]]),
    q = tris(minus(poly(cut), poly([back])), 1.5),
    m = o.mesh.flags,
    first = m.p.length / 3;
  for (const [x, z] of q.p) {
    m.p.push(x, level, z);
    m.n.push(...UP);
    m.uv.push(x, z);
    m.c.push(1, 1, 1);
  }
  for (let i = 0; i < q.i.length; i += 3) {
    const t = q.i.slice(i, i + 3),
      [A, B, C] = t.map(j => q.p[j]),
      up = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) > 0;
    m.i.push(...(up ? t : t.toReversed()).map(j => j + first));
  }
  const up = u => low + ((level - low) * u) / RAMP + 0.005;
  slab('tactileY', 0.3, 0.9, up(0.3), up(0.9), h - 0.05);
  for (const e of [1, -1])
    face(
      o,
      [at(0, h * e, 0), at(RAMP, h * e, 0), at(RAMP, h * e, 0.153), at(0, h * e, 0.153)],
      [a[1] * e, 0, -a[0] * e],
      [0, 0, 0, RAMP, 0.15, RAMP, 0.15, 0],
    );
}

const PLATES = /^(signs_|roadsign|metal|bills)/;
/** the triangles of a mesh less those of signs over a spot where at(x, z) */
function hung({ p, i }, at) {
  const keep = [];
  for (let k = 0; k < i.length; k += 3) {
    const t = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3];
    if (!t.every(j => p[j + 1] < 4.5 && p[j + 1] > 0.2 && at(p[j], p[j + 2])))
      keep.push(i[k], i[k + 1], i[k + 2]);
  }
  return keep;
}
/** nothing stands, and nobody, where S.at(x, z) says so. S.all: nor what lies in the road, such as covers */
export function clear(o, S) {
  const near = (x, z) => S.at(x, z) || [0.45, -0.45].some(e => S.at(x + e, z) || S.at(x, z + e));
  for (const k in o.inst) {
    const q = o.inst[k],
      n = q.cell.length,
      stay = [];
    for (let i = 0; i < n; i++)
      if (
        (!S.all && q.m[i * 16 + 13] < 0.05) ||
        q.m[i * 16 + 13] > 12 ||
        !near(q.m[i * 16 + 12], q.m[i * 16 + 14])
      )
        stay.push(i);
    if (stay.length === n) continue;
    q.m = stay.flatMap(i => q.m.slice(i * 16, i * 16 + 16));
    q.c = stay.flatMap(i => q.c.slice(i * 3, i * 3 + 3));
    q.cell = stay.map(i => q.cell[i]);
    if (q.fix) q.fix = new Map(stay.flatMap((i, j) => (q.fix.has(i) ? [[j, q.fix.get(i)]] : [])));
  }
  o.people = o.people.filter(p => !near(p.x, p.z));
  for (const k in o.mesh) if (PLATES.test(k)) o.mesh[k].i = hung(o.mesh[k], S.at); // what hung on a pole goes with it
}
