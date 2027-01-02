// Roundabouts in OpenStreetMap's roads. The map draws the ring, and splits each road in two where it meets one. A street can only be laid
// out through a junction, so here the roads run on to the middle and the ring is kept as a size. No DOM, no network, no renderer.
const BIG = 32, // metres from the middle to the line of the ring. A larger one is a road round a block
  SPLIT = 70; // how far out a road can be split in two
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * ways: [{ id, n: node ids, p: points, t: tags }]. read: { oneway, lanes } of osm.js. is(w): is it a road?
 * Returns { ways: the same with roads run on to the middle, list: [{ x, z, ring: metres to the line of the ring, lanes }] }
 */
export function throughRounds(ways, is, { oneway, lanes }) {
  const rings = ways.filter(w => is(w) && /^(roundabout|circular)$/.test(w.t.junction || '')),
    list = [];
  if (!rings.length) return { ways, list };
  // a ring can be drawn in several pieces
  const groups = [];
  for (const w of rings) {
    const own = groups.filter(g => g.some(q => q.n.some(n => w.n.includes(n))));
    groups.push([w, ...own.flat()]);
    for (const g of own) groups.splice(groups.indexOf(g), 1);
  }
  let left = ways;
  for (const g of groups) {
    const P = g.flatMap(w => w.p),
      X = P.map(p => p[0]),
      Z = P.map(p => p[1]),
      c = [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Z) + Math.max(...Z)) / 2],
      ring = P.reduce((s, p) => s + far(p, c), 0) / P.length;
    if (ring > BIG || ring < 2 || P.some(p => far(p, c) < ring * 0.6)) continue;
    const on = new Set(g.flatMap(w => w.n)),
      mid = 'round' + g[0].id,
      others = left.filter(w => !g.includes(w)),
      roads = others.filter(w => is(w) && w.n.length === w.p.length);
    const gone = new Set(),
      made = new Map();
    for (const w of roads) {
      const ends = [0, w.n.length - 1].filter(k => on.has(w.n[k]));
      if (!ends.length || gone.has(w)) continue;
      const out = oneway(w.t) && splitFrom(w, ends[0], roads, on, oneway);
      if (!out) {
        // one road on both sides of the ring, or one carriageway of a divided road: it runs on to the middle as it is
        const q = { ...w, n: w.n.slice(), p: w.p.slice() };
        for (const k of ends) k ? (q.n.push(mid), q.p.push(c)) : (q.n.unshift(mid), q.p.unshift(c));
        made.set(w, q);
        gone.add(w);
        continue;
      }
      for (const q of out.used) gone.add(q);
      if (made.has(out.node)) continue;
      const { lanes: _, ...t } = out.road.t;
      for (const k in t) if (/^(turn|lanes|oneway)/.test(k)) delete t[k];
      made.set(out.node, { id: mid + '-' + out.node, n: [out.node, mid], p: [out.at, c], t });
    }
    left = [...others.filter(w => !gone.has(w)), ...made.values()];
    list.push({ x: c[0], z: c[1], ring, lanes: Math.max(1, ...g.map(w => Math.max(...lanes(w.t)))) });
  }
  return { ways: left, list };
}

/** follows a one-way piece w out from the ring to where the two halves of its road join: { node, at, road, used } or null */
function splitFrom(w, k, roads, on, oneway) {
  const used = [w];
  let n = w.n[k ? 0 : w.n.length - 1],
    at = w.p[k ? 0 : w.p.length - 1],
    d = far(w.p[0], w.p.at(-1));
  while (d < SPLIT && !on.has(n)) {
    const next = roads.filter(q => !used.includes(q) && (q.n[0] === n || q.n.at(-1) === n)),
      road = next.find(q => !oneway(q.t)) || roads.find(q => !oneway(q.t) && q.n.includes(n));
    if (road) return { node: n, at, road, used };
    const same = next.find(q => q.t.name === w.t.name && !q.n.some(v => on.has(v)) && (q.n[0] === n) === !k);
    if (!same) return null;
    used.push(same);
    const e = same.n[0] === n ? same.n.length - 1 : 0;
    n = same.n[e];
    at = same.p[e];
    d += far(same.p[0], same.p.at(-1));
  }
  return null;
}

/** the junctions that are roundabouts get round: { u, R: metres to the outer kerb, r: to the kerb of the island }. half: the street's own half width */
export function markRounds(cross, list, path, L) {
  for (const o of list) {
    const q = path.nearest(o.x, o.z);
    if (q.d > 4 || q.s < 0 || q.s > L) continue;
    const c = cross.filter(c => Math.abs(c.s - q.s) < o.ring + 6).sort((a, b) => Math.abs(a.s - q.s) - Math.abs(b.s - q.s))[0];
    if (!c || c.round) continue;
    const w = o.lanes > 1 ? 4.4 * o.lanes : 5.6;
    c.round = { u: q.s / L, R: Math.round((o.ring + w / 2) * 10) / 10, r: Math.round(Math.max(1.2, o.ring - w / 2) * 10) / 10 };
    c.minor = 1;
  }
}
