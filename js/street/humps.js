// Speed humps, raised tables, cushions and the rubber bumps of car parks, where the map has them: on the street itself, the streets
// round it and the lanes of car parks. Each follows the road it lies on, and everything painted on it follows its rise. No renderer.
import { hex } from './out.js';

const LIFT = 0.02, // above the road, over what is painted there
  FAR = 190, // metres from the street
  BLACK = hex('#1b1c1d'),
  YELLOW = hex('#c9a23a'),
  RED = hex('#7d4a3e');
/** [half its length, height, half the length of its level top] */
const SHAPE = {
  hump: [1.9, 0.085, 0],
  table: [3.4, 0.09, 2.1],
  cushion: [1.35, 0.075, 0.75],
  bump: [0.21, 0.055, 0.04],
};

const rise = ([half, high, flat], u) => {
  const a = Math.abs(u);
  return a >= half
    ? 0
    : a <= flat
      ? high
      : (high * (1 + Math.cos((Math.PI * (a - flat)) / (half - flat)))) / 2;
};
/** a band of surface over a hump. rows: [u along the road, v0, v1 across it], in order. edge: how much of each side slopes down to the road */
function band(o, mat, q, kind, rows, { lift = LIFT, edge = 0, col = [1, 1, 1] } = {}) {
  const m = o.m(mat),
    b = m.p.length / 3,
    S = SHAPE[kind],
    n = edge ? 4 : 2;
  for (const [u, v0, v1] of rows) {
    const V = edge
        ? [
            [v0, 0],
            [v0 + edge, 1],
            [v1 - edge, 1],
            [v1, 0],
          ]
        : [
            [v0, 1],
            [v1, 1],
          ],
      slope = (rise(S, u + 0.02) - rise(S, u - 0.02)) / 0.04,
      l = Math.hypot(1, slope);
    for (const [v, k] of V) {
      const x = q.x + q.c * u - q.s * v,
        z = q.z + q.s * u + q.c * v;
      // its rim goes down into the road, or light shows under it
      const rim = lift === LIFT && (!k || Math.abs(u) > S[0] - 0.001);
      m.p.push(x, rim ? -0.02 : lift + rise(S, u) * k, z);
      m.n.push((-slope * q.c) / l, 1 / l, (-slope * q.s) / l);
      m.uv.push(x, z);
      m.c.push(...col);
    }
  }
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = b + i * n + j;
      m.i.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** one of them. q: { x, z, c, s }, its middle and the way the road runs. v0, v1: from side to side. zebra: stripes on a table people cross at */
function lay(o, q, kind, v0, v1, { zebra, oneway } = {}) {
  const [half, , flat] = SHAPE[kind];
  if (kind === 'bump') {
    const n = Math.max(2, Math.round((v1 - v0) / 0.5)),
      w = (v1 - v0) / n;
    for (let i = 0; i < n; i++)
      band(
        o,
        'trim',
        q,
        kind,
        steps(-half, half, 6).map(u => [u, v0 + i * w, v0 + (i + 1) * w]),
        { edge: 0, col: i % 2 ? YELLOW : BLACK },
      );
    return;
  }
  if (kind === 'cushion') {
    const n = Math.max(1, Math.round((v1 - v0) / 3.2)),
      w = (v1 - v0) / n;
    for (let i = 0; i < n; i++) {
      const m = v0 + (i + 0.5) * w;
      band(
        o,
        'asphalt',
        q,
        kind,
        steps(-half, half, 10).map(u => [u, m - 0.9, m + 0.9]),
        { edge: 0.3, col: RED.map(v => v * 3.2) },
      );
    }
    return;
  }
  band(
    o,
    'asphalt',
    q,
    kind,
    steps(-half, half, 16).map(u => [u, v0, v1]),
    { edge: 0.35, col: kind === 'table' ? [1.35, 1.05, 0.98] : [0.82, 0.82, 0.82] },
  );
  // white teeth on the way up, for the side each driver comes from. People here drive on the left
  const mid = (v0 + v1) / 2;
  for (const e of [-1, 1]) {
    const [a, b] = oneway ? [v0 + 0.5, v1 - 0.5] : e > 0 ? [mid + 0.25, v1 - 0.5] : [v0 + 0.5, mid - 0.25],
      n = Math.max(1, Math.floor((b - a) / 0.95)),
      w = (b - a) / n;
    if (b - a < 0.8) continue;
    if (oneway && e < 0) continue;
    const way = oneway ? -oneway : q.left ? e : -e; // the end of the hump they come to first
    for (let i = 0; i < n; i++) {
      const c = a + (i + 0.5) * w,
        foot = way * (half - 0.08),
        tip = way * (flat + 0.12);
      const rows = steps(0, 1, 7).map(k => [foot + (tip - foot) * k, c - 0.33 * (1 - k), c + 0.33 * (1 - k)]);
      band(o, 'white', q, kind, rows[0][0] < rows[7][0] ? rows : rows.reverse(), { lift: LIFT + 0.006 });
    }
  }
  if (zebra && kind === 'table') {
    const n = Math.max(2, Math.round((v1 - v0 - 0.8) / 1.2)),
      w = (v1 - v0 - 0.8) / n;
    for (let i = 0; i < n; i++)
      band(
        o,
        'white',
        q,
        kind,
        [
          [-1.5, v0 + 0.4 + i * w, v0 + 0.4 + (i + 0.5) * w],
          [1.5, v0 + 0.4 + i * w, v0 + 0.4 + (i + 0.5) * w],
        ],
        { lift: LIFT + 0.006 },
      );
  }
}

/** the road x, z lies on: { x, z, c, s, w, r }, or nothing if it is on none */
function onRoad(roads, x, z) {
  let best = null,
    least = 2.5;
  for (const r of roads)
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1],
        dx = r.p[i][0] - a[0],
        dz = r.p[i][1] - a[1],
        l = Math.hypot(dx, dz);
      if (l < 0.3) continue;
      const k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l))),
        px = a[0] + dx * k,
        pz = a[1] + dz * k,
        d = Math.hypot(px - x, pz - z);
      if (d < least) ((least = d), (best = { x: px, z: pz, c: dx / l, s: dz / l, w: r.w, r }));
    }
  return best;
}

/** everything of this file that is near the street. tools: js/street/tools.js */
export function speedHumps(o, R, { layout }) {
  const { geo, path, L, ext, bl, cross } = R,
    done = [],
    mounds = []; // on the street itself, where cars drive over them
  for (const { at, k, zebra } of geo?.calm || []) {
    const p = path.nearest(...at);
    if (p.d > FAR || done.some(d => Math.hypot(d[0] - at[0], d[1] - at[1]) < 2.5)) continue;
    const mine = p.s > -ext[0] && p.s < L + ext[1] && Math.abs(p.x) < bl + 0.5;
    if (!mine) {
      const q = onRoad(
        geo.roads.filter(r => r.k === 'car' || r.k === 'svc'),
        ...at,
      );
      if (!q || q.r.over || q.r.bridge) continue;
      // not half on the street that is being designed
      if (
        [-1, 1].some(e => {
          const n = path.nearest(q.x + q.c * e * 3.5, q.z + q.s * e * 3.5);
          return Math.abs(n.x) < bl + 0.3 && n.s > -ext[0] && n.s < L + ext[1];
        })
      )
        continue;
      done.push(at);
      const half = q.w / 2 - 0.1;
      lay(o, { ...q, left: R.st.drive === 'left' }, k, -half, half, { zebra, oneway: q.r.one });
      continue;
    }
    // crossings on the street itself are drawn with its markings, at the level of the road
    if (zebra !== undefined || cross.some(c => Math.abs(c.s - p.s) < c.hw + 5)) continue;
    done.push(at);
    const t = path.at(p.s);
    for (const [x0, x1] of driven(layout(p.s))) {
      const [x, z] = path.pos(p.s, (x0 + x1) / 2),
        half = (x1 - x0) / 2 - 0.08;
      mounds.push({ x, z, c: t.tx, s: t.tz, half, S: SHAPE[k] });
      lay(o, { x, z, c: t.tx, s: t.tz, left: R.st.drive === 'left' }, k, -half, half, {});
    }
  }
  if (!mounds.length) return;
  const under = R.rise;
  R.rise = (x, z) => {
    let y = under ? under(x, z) : 0;
    for (const q of mounds) {
      const dx = x - q.x,
        dz = z - q.z;
      if (Math.abs(dz * q.c - dx * q.s) < q.half) y += rise(q.S, dx * q.c + dz * q.s);
    }
    return y;
  };
}
/** the parts of a cross section people drive on, as [x0, x1] */
function driven(strips) {
  const out = [];
  for (const q of strips) {
    if (q.h || !/^(lane|bus|bike|turn|med_paint)/.test(q.t)) continue;
    const last = out.at(-1);
    if (last && Math.abs(last[1] - q.x0) < 0.05) last[1] = q.x1;
    else out.push([q.x0, q.x1]);
  }
  return out.filter(([a, b]) => b - a > 2.2);
}
