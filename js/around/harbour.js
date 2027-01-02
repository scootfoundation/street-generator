// The sea beside a real street: water, the walls along its edge, wharves, and land that drops away under it. What the map calls sea is
// in js/real/coast.js. No renderer in here.
import { SEA, seaAt } from '../real/coast.js';

const DEEP = 1.6; // how far under the water the bed is drawn
const NEAR = 560; // walls and edges beyond this are too far off to see
const APRON = 6; // the ground starts to drop up to this far in from the edge

/** height of the water, where 0 is the street's own level */
export const tide = G => (G?.real ? Math.min(-1.3, 0.9 - G.zero) : -2.2);

/** lowers the ground under the sea, and cuts the triangles along the coast small enough to follow it. q: the land as one sheet, { p, c, ix } */
export function sink(q, R) {
  const sea = seaAt(R.geo);
  if (!sea) return q;
  const bed = tide(R.ground) - DEEP;
  const { p, c } = q;
  const coast = R.geo.sea.flatMap(({ p: r }) => r.map((a, i) => [...a, ...r[(i + 1) % r.length]])).filter(([x, z, X, Z]) => !(x === X && Math.abs(x) > SEA - 1) && !(z === Z && Math.abs(z) > SEA - 1));
  const off = (x, z, r) =>
    !coast.some(([a, b, A, B]) => {
      const [u, v] = [A - a, B - b];
      const t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
      return (a + u * t - x) ** 2 + (b + v * t - z) ** 2 < r * r;
    });
  /** in the water, or so close to it that the ground there has to be down already to stay behind the wall */
  const wet = i => {
    const [x, z] = [p[i * 3], p[i * 3 + 2]];
    return Math.abs(x) <= SEA && Math.abs(z) <= SEA && (sea(x, z, 1) || (Math.abs(x) < NEAR && Math.abs(z) < NEAR && !off(x, z, 2.2)));
  };
  const under = Array.from({ length: p.length / 3 }, (_, i) => wet(i));
  const middle = new Map();
  const between = (a, b) => {
    const k = a < b ? a + ',' + b : b + ',' + a;
    let m = middle.get(k);
    if (m === undefined) {
      middle.set(k, (m = p.length / 3));
      for (const l of [p, c]) for (let j = 0; j < 3; j++) l.push((l[a * 3 + j] + l[b * 3 + j]) / 2);
      under.push(wet(m));
    }
    return m;
  };
  const cuts = new Map();
  // whether an edge is cut is decided by the edge alone, so the triangles on both sides of it agree and no gap opens
  const long = (a, b) => {
    const k = a < b ? a + ',' + b : b + ',' + a;
    let l = cuts.get(k);
    if (l === undefined) {
      l = Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 2] - p[b * 3 + 2]);
      const [x, z] = [(p[a * 3] + p[b * 3]) / 2, (p[a * 3 + 2] + p[b * 3 + 2]) / 2];
      const far = Math.max(Math.abs(x), Math.abs(z));
      if (l < (far > NEAR ? 24 : 3) || far > SEA || off(x, z, l / 2 + 0.5)) l = 0;
      cuts.set(k, l);
    }
    return l;
  };
  const ix = [];
  const todo = [];
  for (let i = 0; i < q.ix.length; i += 3) todo.push([q.ix[i], q.ix[i + 1], q.ix[i + 2]]);
  while (todo.length) {
    const t = todo.pop();
    const l = [0, 1, 2].map(k => long(t[k], t[(k + 1) % 3]));
    const most = Math.max(...l);
    if (!most) {
      ix.push(...t);
      continue;
    }
    const k = l.indexOf(most);
    const [a, b, d] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
    const m = between(a, b);
    todo.push([a, m, d], [m, b, d]);
  }
  under.forEach((w, i) => w && (p[i * 3 + 1] = Math.min(p[i * 3 + 1], bed)));
  return { ...q, p, c, ix };
}

/** takes what was only guessed to stand there off the water, and has it painted. rec: see record.js */
export function offWater(rec, geo, pieces) {
  const sea = seaAt(geo);
  if (!sea) return rec;
  return {
    ...rec,
    trees: rec.trees.filter(t => !sea(t.x, t.z)),
    bld: rec.bld.filter(b => !b.echo || !sea(b.x, b.z)),
    roads: rec.roads.flatMap(r => (r.echo ? pieces(r, sea) : [r])),
    land: [...rec.land, ...geo.sea.map(g => ({ k: 'water', p: g.p })), ...geo.piers.map(g => ({ k: 'paved', p: g.p }))],
  };
}

/** draws it. sheet and the polygon tools are city.js's own; paved: is the land along the edge paved? */
export function harbour(o, R, { sheet, poly, paved }) {
  const { geo } = R;
  if (!geo.sea?.length) return;
  const G = o.G;
  const y = tide(G);
  const H = (x, z) => (G ? G.H(x, z) : 0);
  const level = (h, fn) => (G ? o.fixed(h, fn) : fn());
  level(0, () => sheet(o, 'sea', poly(geo.sea.map(g => g.p)), y, { max: 400, uv: 1 / 26 }));
  /** four corners, turned so that they are seen from the side n points to */
  const face = (mat, q, n, w, h) => {
    const [u, v] = [1, 2].map(k => q[k].map((c, i) => c - q[0][i]));
    const out = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    const uv = [[0, 0], [w, 0], [w, h], [0, h]];
    const k = out > 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
    o.quad(mat, ...k.map(i => q[i]), n, k.flatMap(i => uv[i]));
  };
  /** a wall down into the water along a ring, facing the sea, with a kerb on top. foot(p): its lower end. land: what is laid behind it */
  const wall = (ring, out, foot, land) => {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.05 || [...a, ...b].some(v => Math.abs(v) > NEAR)) continue;
      const n = [((b[1] - a[1]) / l) * out, (-(b[0] - a[0]) / l) * out];
      const strip = (mat, h, w) => face(mat, [[a[0], h, a[1]], [b[0], h, b[1]], [b[0] - n[0] * w, h, b[1] - n[1] * w], [a[0] - n[0] * w, h, a[1] - n[1] * w]], [0, 1, 0], l, w);
      face('conc', [[a[0], foot(a), a[1]], [b[0], foot(b), b[1]], [b[0], 0.12, b[1]], [a[0], 0.12, a[1]]], [n[0], 0, n[1]], l, 2.6);
      strip('conc', 0.12, 0.4);
      if (land) strip(land, 0.012, APRON);
    }
  };
  // the ground's own height is added to everything later, so a foot in the water is given that much less
  for (const g of geo.sea) wall(g.p, turn(g.p), p => y - 0.4 - H(...p), paved ? 'conc' : 'lawn');
  for (const { p } of geo.piers) {
    if (p.some(q => Math.max(Math.abs(q[0]), Math.abs(q[1])) > NEAR)) continue;
    const top = Math.max(y + 1.4, ...p.map(q => H(...q)));
    level(top, () => {
      sheet(o, 'conc', poly([p]), 0.02, { max: 60 });
      wall(p, -turn(p), () => y - 0.4 - top);
    });
  }
}
/** which way is into the ring from each of its sides */
function turn(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return a > 0 ? -1 : 1;
}
