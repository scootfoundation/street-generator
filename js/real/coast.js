// Where the sea is, from OpenStreetMap's coastline: lines with the land on their left and the water on their right. No DOM, no network, no renderer.
import { area, inside, minus, poly, rings, thin } from './geom.js';

export const SEA = 1640; // how far from the pin it is worked out, which is as far as the surroundings are drawn
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;

/** joins lines that carry on from one another */
function chains(lines) {
  const left = lines.map(l => l.slice());
  const out = [];
  while (left.length) {
    const c = left.pop();
    for (let i; (i = left.findIndex(l => near(l[0], c.at(-1)) || near(l.at(-1), c[0]))) >= 0; ) {
      if (near(c[0], c.at(-1))) break;
      const [l] = left.splice(i, 1);
      if (near(l[0], c.at(-1))) c.push(...l.slice(1));
      else c.unshift(...l.slice(0, -1));
    }
    out.push(c);
  }
  return out;
}

/** the parts of a line inside the square, each starting and ending on its edge unless the line itself ends inside */
function cut(l, E) {
  const out = [];
  let on = null;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]];
    let [t0, t1] = [0, 1];
    for (const k of [0, 1]) {
      const d = b[k] - a[k];
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(a[k]) > E) t1 = -1;
        continue;
      }
      const [p, q] = [(-E - a[k]) / d, (E - a[k]) / d];
      t0 = Math.max(t0, Math.min(p, q));
      t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 >= t1) {
      on = null;
      continue;
    }
    const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (!on || t0 > 0) out.push((on = [at(t0)]));
    on.push(at(t1));
    if (t1 < 1) on = null;
  }
  return out;
}

/** lines: each a list of [x, z] with z to the south. Returns the sea as rings, none of them with a hole, or [] where there is none or the map is not whole */
export function seaFrom(lines, E = SEA) {
  if (!lines.length) return [];
  const all = chains(lines);
  const round = all.filter(c => near(c[0], c.at(-1)));
  const open = all.filter(c => !round.includes(c)).flatMap(c => cut(c, E));
  const loops = [];
  for (const c of round) {
    const parts = cut(c, E);
    if (parts.length === 1 && near(parts[0][0], parts[0].at(-1))) loops.push(c.slice(0, -1));
    else {
      // it began inside the square: its last piece runs on into its first
      if (parts.length > 1 && near(parts[0][0], parts.at(-1).at(-1))) parts[0] = [...parts.pop(), ...parts[0].slice(1)];
      open.push(...parts);
    }
  }
  // once round the square, the way a clock goes on a map with north up, starting at the north-west corner
  const edge = p => {
    const off = [p[1] + E, E - p[0], E - p[1], p[0] + E].map(Math.abs);
    const k = off.indexOf(Math.min(...off));
    return off[k] > 0.5 ? NaN : k * 2 * E + [p[0] + E, p[1] + E, E - p[0], E - p[1]][k];
  };
  const corner = k => [[-E, -E], [E, -E], [E, E], [-E, E]][k % 4];
  const ends = open.map(l => [edge(l[0]), edge(l.at(-1))]);
  if (ends.flat().some(Number.isNaN)) return [];
  const sea = [];
  const used = new Set();
  const turn = 8 * E;
  open.forEach((_, first) => {
    if (used.has(first)) return;
    const ring = [];
    for (let i = first; !used.has(i); ) {
      used.add(i);
      ring.push(...open[i]);
      const from = ends[i][1];
      const ahead = j => (ends[j][0] - from + turn) % turn;
      const next = open.map((_, j) => j).sort((a, b) => ahead(a) - ahead(b))[0];
      for (let k = Math.floor(from / (2 * E)) + 1; k * 2 * E < from + ahead(next); k++) ring.push(corner(k));
      i = next;
    }
    sea.push(ring);
  });
  const land = loops.filter(l => area(l) < 0); // an island
  const pools = loops.filter(l => area(l) > 0);
  if (!open.length && land.length) sea.push([0, 1, 2, 3].map(corner));
  if (!sea.length && !pools.length) return [];
  const whole = minus(poly([...sea, ...pools]), land.length ? poly(land) : []);
  const out = rings(whole);
  const holes = out.filter(r => area(r) < 0);
  return holes.length ? rings(split(whole, holes, E)) : out;
}
/** cuts an area in two through each hole, so that no ring has one */
function split(whole, holes, E) {
  const slits = holes.map(h => {
    const x = h.reduce((m, p) => m + p[0], 0) / h.length;
    return [[x - 0.02, -E - 1], [x + 0.02, -E - 1], [x + 0.02, E + 1], [x - 0.02, E + 1]];
  });
  return minus(whole, poly(slits));
}

const known = new WeakMap();
/** is there sea at x, z? null where the map shows none near by. Piers and wharves the map draws over it count as sea */
export function seaAt(geo) {
  if (!geo?.sea?.length) return null;
  if (!known.has(geo)) {
    const CELL = 8;
    const N = Math.ceil((2 * SEA) / CELL);
    const grid = new Int8Array(N * N); // 0 not asked yet, 1 land, 2 sea
    const exact = (x, z) => geo.sea.some(g => inside(g.p, x, z));
    known.set(geo, (x, z, fine) => {
      if (fine) return exact(x, z);
      const [i, k] = [Math.floor((x + SEA) / CELL), Math.floor((z + SEA) / CELL)];
      if (i < 0 || k < 0 || i >= N || k >= N) return false;
      return (grid[k * N + i] ||= exact((i + 0.5) * CELL - SEA, (k + 0.5) * CELL - SEA) ? 2 : 1) === 2;
    });
  }
  return known.get(geo);
}

/** what readPlace keeps of it. lines and piers: lists of points in metres */
export function keepSea(lines, piers) {
  const rd = p => p.map(q => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
  const sea = seaFrom(lines.map(l => thin(l, 0.6)));
  return sea.length ? { sea: sea.map(p => ({ p: rd(p) })), piers: piers.map(p => ({ p: rd(thin(p, 0.3)) })) } : {};
}
