// Café tables and the people at them. The model is a table with a chair at either end of its own z axis, each a little askew: this is
// the one place that knows where its seats are. It sits people on them, and keeps every set clear of whatever else is on the footway.

/** the seats, in the model's own metres: [x, z, which way they face] */
export const SEATS = [
  [0.079, 0.503, -2.79],
  [-0.016, -0.527, -0.148],
];
/** the model came with seats 0.36 m off the ground, like a child's. This makes it as tall as the people who sit on it need: p, n: its points and normals */
const TALLER = 1.33;
export function raiseSet(p, n) {
  for (let i = 0; i < p.count; i++) {
    p.setY(i, p.getY(i) * TALLER);
    const [x, y, z] = [n.getX(i), n.getY(i) / TALLER, n.getZ(i)];
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
  }
}
const HALF = [0.4, 0.86];
/** half the size of what a set can run into: [across, along its own z] */
const SOLID = {
  planter: [0.77, 0.35],
  pot: [0.47, 0.47],
  pottub: [0.42, 0.42],
  potbox: [0.48, 0.48],
  potclay: [0.42, 0.42],
  benchnz: [0.95, 0.42],
  bin: [0.75, 0.39],
  bench: [0.9, 0.37],
  board: [0.3, 0.29],
  lamp: [0.23, 0.23],
  lampnz: [0.2, 0.2],
  signpost: [0.1, 0.1],
  signalnz0: [0.25, 0.25],
  powerpole: [0.2, 0.2],
  signalnz: [0.25, 0.25],
  signal: [0.25, 0.25],
  treeguard: [0.77, 0.77],
  hydrant: [0.23, 0.24],
  mailbox: [0.28, 0.29],
  kiosk: [0.43, 0.15],
  cabinet: [0.6, 0.3],
  cabinetnz: [0.64, 0.27],
  cabinetnz1: [0.64, 0.27],
  cabinetnz2: [0.64, 0.27],
  cabinetnz3: [0.64, 0.27],
  binnz: [0.29, 0.29],
  bike: [0.31, 0.88],
  rack: [0.34, 0.06],
  stoop: [0.91, 2.5],
  goods_fruit: [0.85, 0.35],
  goods_cone: [0.3, 0.3],
  goods_flowers: [0.78, 0.31],
  goods_books: [0.58, 0.25],
  goods_rail: [0.63, 0.3],
  goods_tools: [0.7, 0.29],
  goods_crates: [0.49, 0.18],
  cafe: HALF,
};

/** the i-th copy of something as a box on the ground: centre, its own two directions, half sizes */
export function footprint(q, i, [hx, hz]) {
  const m = q.m;
  const j = i * 16;
  const a = Math.hypot(m[j], m[j + 2]) || 1;
  const b = Math.hypot(m[j + 8], m[j + 10]) || 1;
  return {
    x: m[j + 12],
    y: m[j + 13],
    z: m[j + 14],
    u: [m[j] / a, m[j + 2] / a],
    w: [m[j + 8] / b, m[j + 10] / b],
    h: [hx * a, hz * b],
    sc: b,
  };
}
/** how far two boxes on the ground run into each other, 0 if they don't */
export function overlap(A, B) {
  const dx = B.x - A.x;
  const dz = B.z - A.z;
  let least = Infinity;
  for (const n of [A.u, A.w, B.u, B.w]) {
    const reach = Q => Q.h[0] * Math.abs(Q.u[0] * n[0] + Q.u[1] * n[1]) + Q.h[1] * Math.abs(Q.w[0] * n[0] + Q.w[1] * n[1]);
    least = Math.min(least, reach(A) + reach(B) - Math.abs(dx * n[0] + dz * n[1]));
    if (least <= 0) return 0;
  }
  return least;
}
/** everything solid on the footway, as boxes */
function solids(o) {
  const L = [];
  for (const k in SOLID) {
    const q = o.inst[k];
    if (!q) continue;
    for (let i = 0; i < q.cell.length; i++) L.push({ k, i, ...footprint(q, i, SOLID[k]) });
  }
  return L;
}
const person = p => ({ x: p.x, z: p.z, u: [1, 0], w: [0, 1], h: [0.2, 0.2] });
const close = (A, B, r) => Math.abs(A.x - B.x) < r && Math.abs(A.z - B.z) < r && Math.abs((A.y ?? 0) - (B.y ?? A.y ?? 0)) < 1;

/** put everybody at a table on a chair. A set in the way of something slides along, or is taken away with its people */
export function atTables(o) {
  const C = o.inst.cafe;
  if (!C) return;
  const all = solids(o);
  const things = new Set(all);
  const sitters = o.people.filter(p => p.seat === 2);
  // steps up to doors, where o.room keeps people clear of them
  for (const [x, z, r] of o.room || []) things.add({ k: 'steps', x, z, u: [1, 0], w: [0, 1], h: [r * 0.8, r * 0.8] });
  const gone = new Set();
  const lost = new Set();
  for (const A of all.filter(q => q.k === 'cafe')) {
    const mine = sitters.filter(p => Math.hypot(p.x - A.x, p.z - A.z) < 1 * A.sc);
    const near = [...things].filter(q => q !== A && close(A, q, 5));
    const fits = (dx, dz) => !near.some(q => overlap({ ...A, x: A.x + dx, z: A.z + dz }, q) > 0.03);
    // sideways to the line of the chairs, which keeps the set the same way round and the same distance from the kerb or the shop
    const ways = [0];
    for (let d = 0.2; d < 1.5; d += 0.2) ways.push(d, -d);
    const way = ways.find(d => fits(A.u[0] * d, A.u[1] * d)) ?? ways.find(d => fits(A.w[0] * d * 0.5, A.w[1] * d * 0.5) && Math.abs(d) < 0.5);
    if (way === undefined) {
      gone.add(A.i);
      things.delete(A);
      for (const p of mine) lost.add(p);
      continue;
    }
    const n = fits(A.u[0] * way, A.u[1] * way) ? A.u : [A.w[0] * 0.5, A.w[1] * 0.5];
    if (way) {
      const from = [A.x, A.z];
      A.x += n[0] * way;
      A.z += n[1] * way;
      C.m[A.i * 16 + 12] = A.x;
      C.m[A.i * 16 + 14] = A.z;
      const S = o.inst.brolly?.m || [];
      for (let i = 0; i < S.length; i += 16)
        if (Math.hypot(S[i + 12] - from[0], S[i + 14] - from[1]) < 0.05) {
          S[i + 12] = A.x;
          S[i + 14] = A.z;
        }
    }
    const yaw = Math.atan2(A.w[0], A.w[1]);
    const free = SEATS.map(([x, z, a]) => ({
      x: A.x + (A.u[0] * x + A.w[0] * z) * A.sc,
      z: A.z + (A.u[1] * x + A.w[1] * z) * A.sc,
      a: yaw + a,
    }));
    for (const p of mine) {
      free.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      const seat = free.shift();
      if (seat) Object.assign(p, seat);
      else lost.add(p);
    }
  }
  // nobody stands in the middle of a set
  const left = all.filter(q => q.k === 'cafe' && !gone.has(q.i));
  for (const p of o.people) if (!p.seat && left.some(A => close(A, { ...p }, 1.5) && overlap(A, person(p)))) lost.add(p);
  o.people = o.people.filter(p => !lost.has(p));
  drop(C, gone);
}
/** take some copies of something away */
function drop(q, gone) {
  if (!gone.size) return;
  const keep = (L, n) => L.filter((_, i) => !gone.has((i / n) | 0));
  q.m = keep(q.m, 16);
  q.c = keep(q.c, 3);
  q.cell = keep(q.cell, 1);
}

/** what is still wrong, for the checks: { 'what': how many } */
export function crowded(o, R, list) {
  const T = {};
  const all = solids(o);
  const sets = all.filter(q => q.k === 'cafe');
  const note = (w, x, z) => {
    T[w] = (T[w] || 0) + 1;
    const q = R.path.nearest(x, z);
    list?.push([w, q.s, q.x]);
  };
  for (const A of sets) {
    for (const q of all) if (q !== A && (q.k !== 'cafe' || q.i > A.i) && close(A, q, 5) && overlap(A, q) > 0.08) note('café table in a ' + q.k, A.x, A.z);
    for (const p of o.people) {
      if (!close(A, p, 1.5)) continue;
      if (!p.seat && overlap(A, person(p))) note('someone standing in a café table', p.x, p.z);
      if (p.seat !== 2) continue;
      const off = Math.min(...SEATS.map(([x, z]) => Math.hypot(A.x + (A.u[0] * x + A.w[0] * z) * A.sc - p.x, A.z + (A.u[1] * x + A.w[1] * z) * A.sc - p.z)));
      if (off > 0.08 && off < 0.7) note('someone beside their chair', p.x, p.z);
    }
  }
  return T;
}
