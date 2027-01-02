// Draws a car park that plan.js laid out: asphalt, kerbs, lines, planted islands, trees, lights and trolley bays. The cars
// in it are put there by parkCars in js/around/around.js, with every other parked car. No renderer.
import { hash } from '../noise.js';
import { poly, rings, tris } from '../real/geom.js';
import { corners } from './plan.js';
import { arrow, bar, family, wheelchair } from './marks.js';

const SEAL = 0.014, // just above the service lanes, which are at 0.01
  PAINT = 0.022,
  RIM = 0.15, // width of a kerbstone
  STONE = [0.5, 0.49, 0.46];
/** what grows in the islands: [low plants, trees with the size they have there], one kind of tree to a car park */
const GROWS = {
  nz: [['plant_flaxlow', 'plant_oioi', 'plant_rengarenga', 'plant_flaxlow'], [['titoki', 0.72], ['planetree', 0.7], ['pohutukawa', 0.62]]],
  other: [['plant_mound', 'plant_grass', 'plant_shrub'], [['oakA', 0.55], ['locustA', 0.6]]],
};

/**
 * o: the scene. plan: what layOut() gave. nz: New Zealand's plants and trees.
 * taken(x, z, r): true where something else already stands, such as the street being designed.
 * mouth(x, z): true along the edge where there is no kerb, as cars cross it
 * tone: how dark the asphalt is, 1 as on a road
 */
export function carpark(o, plan, { nz = true, taken = () => false, mouth = () => false, tone = 1, land } = {}) {
  const { ring, bays, isles, lamps, trolleys, arrows } = plan,
    id = hash(ring[0][0], ring[0][1]);
  flat(o, 'asphalt', land || poly([ring]), SEAL, [tone, tone, tone]);
  edging(o, ring, mouth, taken);
  lines(o, bays, taken, id > 0.72 && !plan.street);
  for (const q of bays) {
    if (q.kind && !taken(q.x, q.z, 2)) (q.kind === 'mobility' ? wheelchair : family)(o, { ...q, x: q.x - q.c * 0.9, z: q.z - q.s * 0.9 }, PAINT);
  }
  for (const q of arrows) if (!taken(q.x, q.z, 1.5)) arrow(o, q, PAINT);
  const [low, trees] = GROWS[nz ? 'nz' : 'other'],
    [kind, size] = trees[Math.floor(id * trees.length)];
  for (const q of isles) {
    if (taken(q.x, q.z, 2)) continue;
    island(o, q);
    for (let i = 0; i < 4; i++) {
      const u = (i / 3 - 0.5) * (q.l - 1.1),
        v = (hash(q.x + i, q.z) - 0.5) * (q.w - 0.9),
        a = hash(q.z, q.x + i) * 6.3,
        k = 0.7 + hash(q.x, q.z + i) * 0.4;
      o.at(low[Math.floor(id * 31 + (i % 2)) % low.length], q.x + q.c * u - q.s * v, 0.1, q.z + q.s * u + q.c * v, Math.sin(a), Math.cos(a), k);
    }
    if (q.tree) {
      const a = hash(q.x, q.z + 9) * 6.3,
        k = size * (0.8 + hash(q.x + 5, q.z) * 0.35);
      o.at(kind, q.x - q.c * 0.5, 0.08, q.z - q.s * 0.5, Math.sin(a), Math.cos(a), k);
    }
  }
  for (const q of lamps) if (!taken(q.x, q.z, 0.5)) o.at('lotlamp', q.x, q.y + SEAL - 0.02, q.z, q.c, q.s);
  for (const q of trolleys) {
    if (taken(q.x, q.z, 2)) continue;
    o.at('trolleybay', q.x, SEAL, q.z, q.c, q.s, 1, [0.2, 0.3, 0.26]);
    for (const e of [-1, 1]) {
      const back = 0.75 - hash(q.x, q.z + e) * 0.5;
      o.at('trolleys', q.x + q.c * back - q.s * e * 0.48, SEAL, q.z + q.s * back + q.c * e * 0.48, q.c, q.s);
    }
  }
}

/** an area of one material, cut small enough to follow the ground */
export function flat(o, mat, land, y, col = [1, 1, 1], max = 12) {
  const t = tris(land, max),
    m = o.m(mat),
    b = m.p.length / 3;
  for (const [x, z] of t.p) {
    m.p.push(x, y, z);
    m.n.push(0, 1, 0);
    m.uv.push(x, z);
    m.c.push(...col);
  }
  for (let i = 0; i < t.i.length; i += 3) {
    const [p, q, r] = [t.p[t.i[i]], t.p[t.i[i + 1]], t.p[t.i[i + 2]]],
      up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
    m.i.push(b + t.i[i], b + t.i[i + (up ? 1 : 2)], b + t.i[i + (up ? 2 : 1)]);
  }
}

/** a line on each side of every bay. Two bays side by side share one. loops: two thin lines joined at the lane, as newer shopping centres have */
function lines(o, bays, taken, loops) {
  const done = new Set();
  for (const q of bays) {
    if (taken(q.x, q.z, 2)) continue;
    for (const e of [-1, 1]) {
      const x = q.x - q.s * (e * q.w) / 2,
        z = q.z + q.c * (e * q.w) / 2,
        // the middle of the line to the nearest half metre, and its neighbours, as rounding can fall either way
        key = [0, 1].map(i => Math.round([x, z][i] * 2));
      if ([-1, 0, 1].some(i => [-1, 0, 1].some(j => done.has(key[0] + i + ',' + (key[1] + j))))) continue;
      done.add(key + '');
      const at = { ...q, x, z },
        l = q.l / 2;
      if (!loops) {
        bar(o, 'white_old', [0, -l], [0, l], 0.1, at, PAINT);
        continue;
      }
      const end = [[-0.2, 0.2 - l], [-0.14, 0.06 - l], [0, -l], [0.14, 0.06 - l], [0.2, 0.2 - l]];
      for (const v of [-0.2, 0.2]) bar(o, 'white_old', [v, 0.2 - l], [v, l], 0.08, at, PAINT);
      for (let i = 1; i < 5; i++) bar(o, 'white_old', end[i - 1], end[i], 0.08, at, PAINT);
    }
  }
}

/** a kerb round the edge, left out where cars go in and where something else begins */
function edging(o, ring, mouth, taken) {
  const turn = ring.reduce((a, p, i) => a + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0) > 0 ? 1 : -1;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.2) return;
    const c = (b[0] - a[0]) / l,
      s = (b[1] - a[1]) / l,
      out = [s * turn, -c * turn],
      n = Math.max(1, Math.round(l / 1.5));
    let from = null;
    const at = u => [a[0] + c * u, a[1] + s * u];
    for (let k = 0; k <= n; k++) {
      const u = (k * l) / n,
        m = at(u + l / n / 2),
        on = k < n && !mouth(m[0] + out[0] * 0.3, m[1] + out[1] * 0.3) && !taken(m[0], m[1], 0.2);
      if (on) from ??= u;
      if (from !== null && (!on || u - from > 9)) {
        stone(o, at(from), at(u), out);
        from = on ? u : null;
      }
    }
  });
}
/** one straight kerb from a to b, standing outside that line on the side `out` */
export function stone(o, a, b, out, high = 0.12, deep = -0.1, mitre = 0) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    c = (b[0] - a[0]) / l,
    s = (b[1] - a[1]) / l,
    // the outer edge runs on a little at each end, to meet the next stone round a corner
    P = (p, y, e) => [p[0] + out[0] * e + (e ? (p === a ? -c : c) * mitre : 0), y, p[1] + out[1] * e + (e ? (p === a ? -s : s) * mitre : 0)],
    face = (p, q, r, t, n, v) => {
      // wound so that it is seen from the side n points to
      const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
        f = [t[0] - p[0], t[1] - p[1], t[2] - p[2]],
        k = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2];
      k > 0 ? o.quad('kerb', p, q, r, t, n, [0, 0, 0, l, v, l, v, 0], STONE) : o.quad('kerb', p, t, r, q, n, [0, 0, v, 0, v, l, 0, l], STONE);
    };
  face(P(a, 0, 0), P(b, 0, 0), P(b, high, 0), P(a, high, 0), [-out[0], 0, -out[1]], high);
  face(P(a, high, 0), P(b, high, 0), P(b, high, RIM), P(a, high, RIM), [0, 1, 0], RIM);
  face(P(a, deep, RIM), P(b, deep, RIM), P(b, high, RIM), P(a, high, RIM), [out[0], 0, out[1]], high - deep);
}

/** a kerbed bed with its corners taken off */
export function island(o, q, fill = 'soil') {
  const cut = Math.min(0.45, q.w * 0.3),
    w = q.w / 2 - RIM,
    l = q.l / 2 - RIM,
    P = [[-w, -l + cut], [-w + cut, -l], [w - cut, -l], [w, -l + cut], [w, l - cut], [w - cut, l], [-w + cut, l], [-w, l - cut]].map(([v, u]) => [q.x + q.c * u - q.s * v, q.z + q.s * u + q.c * v]);
  P.forEach((a, i) => {
    const b = P[(i + 1) % 8],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = [(b[1] - a[1]) / d, -(b[0] - a[0]) / d],
      k = n[0] * ((a[0] + b[0]) / 2 - q.x) + n[1] * ((a[1] + b[1]) / 2 - q.z) > 0 ? 1 : -1;
    stone(o, a, b, [n[0] * k, n[1] * k], 0.13, 0, RIM * 0.414);
  });
  flat(o, fill, poly([P]), 0.1);
}

/** the land a car park covers, for taking out of whatever else is laid there */
export const covers = plans => poly(plans.map(p => p.ring));
export { corners, rings };
