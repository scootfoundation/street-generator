// Lays out a car park on any shape of land: where the bays, islands, lights, trolley bays and arrows go. Give it an
// outline in metres and whatever is known about it, and build.js draws the answer. Used for shops, offices, factories and
// parks alike. Pure numbers: no renderer and no map in here.
//
//   layOut({
//     ring:   [[x, z], ...]           the land, either way round
//     lanes:  [{ p: [[x, z], ...] }]  the lanes between the bays, if they are known. Without them, rows are fitted to the shape
//     roads:  [{ p, w }]              roads and drives that run through it or past it. Kept clear, and used as the way in
//     blocks: [ring, ...]             buildings and anything else no bay may touch
//     door:   [x, z]                  what people park for. Mobility and family bays go nearest to it. Found from blocks if left out
//     street: true                    bays in a strip beside a road, entered straight from it
//     shop:   true                    trolley bays, as at a supermarket
//     plain:  true                    no islands, trees or lights, as on a roof or in a yard
//   })
// gives { ring, street, bays, isles, lamps, trolleys, arrows, lanes, door }:
//   bays     { x, z, c, s, w, l, kind, d }   middle, which way the bay points (into it from the lane), size, '' | 'mobility' | 'family', metres from the door
//   isles    { x, z, c, s, w, l, tree }      kerbed and planted, in the place of bays. w across and l along, as for a bay
//   lamps    { x, z, c, s, y }               y: height of what it stands on
//   trolleys { x, z, c, s, w, l }
//   arrows   { x, z, c, s }
import { hash } from '../noise.js';

/** what New Zealand car parks are built to: bays 2.5 by 5 m, and 6.2 m to turn in between them */
export const BAY = { w: 2.5, l: 5, lane: 6.2 };
// where the lanes are known they can be closer together than that, so the same row is tried with less room
const TIGHTER = [[BAY.lane, BAY.l], [5.7, 4.8], [5.2, 4.5]];

const inside = (r, x, z) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i],
      b = r[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};
const toLine = (a, b, x, z) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return [a[0] + dx * f, a[1] + dz * f];
};
const nearestOn = (r, x, z, closed = true) => {
  let m = 1e9,
    at = null;
  for (let i = closed ? 0 : 1; i < r.length; i++) {
    const p = toLine(r[(i + r.length - 1) % r.length], r[i], x, z),
      d = Math.hypot(p[0] - x, p[1] - z);
    if (d < m) ((m = d), (at = p));
  }
  return { d: m, at };
};
const bounds = (P, m = 0) => {
  const X = P.map(p => p[0]),
    Z = P.map(p => p[1]);
  return [Math.min(...X) - m, Math.min(...Z) - m, Math.max(...X) + m, Math.max(...Z) + m];
};
const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const size = P => Math.abs(P.reduce((a, p, i) => a + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0) / 2);

/** the corners of a bay or anything shaped like one. more: how much larger on every side */
export const corners = (q, more = 0) =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const u = b * (q.l / 2 + more),
      v = a * (q.w / 2 + more);
    return [q.x + q.c * u - q.s * v, q.z + q.s * u + q.c * v];
  });
/** points on the edge of a bay close enough together that nothing it overlaps falls between them */
const edge = (q, less = 0.1) => {
  const C = corners(q, -less);
  return [...C, ...C.map((p, i) => [(p[0] + C[(i + 1) % 4][0]) / 2, (p[1] + C[(i + 1) % 4][1]) / 2]), [q.x, q.z]];
};
/** do two bays overlap by more than `less` metres? */
function laps(a, b, less = 0.25) {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (Math.hypot(a.w, a.l) + Math.hypot(b.w, b.l)) / 2) return false;
  for (const k of [a, b])
    for (const [c, s] of [[k.c, k.s], [-k.s, k.c]]) {
      const reach = q => (Math.abs(q.c * c + q.s * s) * q.l + Math.abs(-q.s * c + q.c * s) * q.w) / 2;
      if (Math.abs((a.x - b.x) * c + (a.z - b.z) * s) > reach(a) + reach(b) - less) return false;
    }
  return true;
}
/** things kept by where they are, to find those near a place */
class Near {
  cells = new Map();
  add(q) {
    const k = Math.floor(q.x / 8) + ',' + Math.floor(q.z / 8);
    (this.cells.get(k) || this.cells.set(k, []).get(k)).push(q);
  }
  some(x, z, f) {
    const i = Math.floor(x / 8),
      j = Math.floor(z / 8);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (this.cells.get(i + a + ',' + (j + b))?.some(f)) return true;
    return false;
  }
}

export function layOut({ ring, lanes = [], roads = [], blocks = [], door, street, shop, plain }) {
  const area = size(ring),
    box = bounds(ring, 2),
    solid = blocks.filter(b => b.length > 2 && meet(bounds(b), box)),
    pass = roads.filter(r => r.p.length > 1 && meet(bounds(r.p, r.w / 2 + 2), box)),
    known = lanes.filter(r => r.p.length > 1 && meet(bounds(r.p), box));
  const out = { ring, street: !!street, bays: [], isles: [], lamps: [], trolleys: [], arrows: [], lanes: known.map(l => l.p), door };
  if (area < 12) return out;
  if (!out.door) out.door = doorOf(ring, blocks);

  // is this piece of land free? skip: the lane it belongs to
  const lines = [...(street ? [] : pass.map(r => [r, r.w / 2 + 0.2])), ...known.map(r => [r, 2.5])].flatMap(([r, w]) => r.p.slice(1).map((b, i) => ({ r, w, a: r.p[i], b, box: bounds([r.p[i], b], w + 3.2) }))),
    walls = solid.map(b => ({ b, box: bounds(b, 3.2) })),
    at = (q, k) => q.x > k[0] && q.x < k[2] && q.z > k[1] && q.z < k[3];
  const open = (q, skip) => {
    if (!inside(ring, q.x, q.z)) return false;
    const P = edge(q);
    for (const p of P) if (!inside(ring, ...p)) return false;
    for (const { b, box } of walls) if (at(q, box) && (P.some(p => inside(b, ...p)) || b.some(p => within(q, p)))) return false;
    for (const l of lines) {
      if (l.r === skip || !at(q, l.box)) continue;
      for (const p of P) {
        const t = toLine(l.a, l.b, ...p);
        if (Math.hypot(t[0] - p[0], t[1] - p[1]) < l.w) return false;
      }
    }
    return true;
  };
  const rows = street ? beside(ring, area, open) : known.length ? along(known, open) : [];
  // lanes on the map that lead to hardly any bays are only the way in: fit rows to the shape as well
  if (!street && rows.reduce((n, r) => n + r.length, 0) < area / 75) {
    const fitted = fit(ring, area, pass, known, open);
    if (fitted.rows.reduce((n, r) => n + r.length, 0) > rows.reduce((n, r) => n + r.length, 0) * 1.3) {
      rows.splice(0, rows.length, ...fitted.rows);
      out.lanes = fitted.lanes;
    }
  }
  // one bay on its own among many is a gap the sums left, not a place to park
  if (rows.length > 4) for (let i = rows.length; i--; ) if (rows[i].length < 2) rows.splice(i, 1);
  const many = rows.reduce((n, r) => n + r.length, 0);
  for (const r of rows) for (const q of r) q.kind = '';
  if (!plain && !street && many >= 24) green(out, rows, many);
  if (shop && many >= 30) trolleys(out, rows, many);
  out.bays = rows.flat().filter(q => !q.gone);
  for (const q of out.bays) q.d = Math.hypot(q.x - out.door[0], q.z - out.door[1]);
  nearest(out, rows, many, street);
  if (!plain && !street) lights(out, area);
  if (!street) arrows(out, ring, solid);
  return out;
}
const within = (q, [x, z]) => {
  const u = (x - q.x) * q.c + (z - q.z) * q.s,
    v = -(x - q.x) * q.s + (z - q.z) * q.c;
  return Math.abs(u) < q.l / 2 - 0.1 && Math.abs(v) < q.w / 2 - 0.1;
};

/** the point of the land nearest to the building it most likely belongs to: a large one close by */
function doorOf(ring, blocks) {
  let best = null,
    most = 0;
  for (const b of blocks) {
    const m = b.reduce((a, p) => [a[0] + p[0] / b.length, a[1] + p[1] / b.length], [0, 0]),
      q = nearestOn(ring, ...m);
    if (q.d > 80) continue;
    const near = Math.min(...b.map(p => nearestOn(ring, ...p).d)),
      score = Math.sqrt(size(b)) / (4 + near);
    if (score > most) ((most = score), (best = q.at));
  }
  return best || ring[0];
}

/** rows on both sides of lanes that are known */
function along(lanes, open) {
  const rows = [],
    taken = new Near();
  const straight = lanes.flatMap(l => l.p.slice(1).map((b, i) => ({ l, a: l.p[i], b, n: Math.hypot(b[0] - l.p[i][0], b[1] - l.p[i][1]) })));
  straight.sort((a, b) => b.n - a.n); // long straight ones first: a bend fits itself round them
  for (const { l, a, b, n } of straight) {
    if (n < BAY.w) continue;
    const c = (b[0] - a[0]) / n,
      s = (b[1] - a[1]) / n;
    for (const e of [-1, 1]) {
      let best = null;
      for (const [lane, long] of TIGHTER) {
        const row = [],
          count = Math.floor(n / BAY.w),
          from = (n - count * BAY.w) / 2;
        for (let i = 0; i < count; i++) {
          const u = from + (i + 0.5) * BAY.w,
            v = e * (lane / 2 + long / 2),
            q = { x: a[0] + c * u - s * v, z: a[1] + s * u + c * v, c: -s * e, s: c * e, w: BAY.w, l: long, i };
          if (open(q, l) && !taken.some(q.x, q.z, t => laps(t, q))) row.push(q);
        }
        if (!best || row.length > best.length * 1.15) best = row;
      }
      if (!best.length) continue;
      for (const q of best) taken.add(q);
      rows.push(...runs(best));
    }
  }
  return rows;
}
/** a row cut wherever a bay is missing */
function runs(row) {
  const out = [];
  let last = null;
  for (const q of row) {
    if (!last || q.i !== last.i + 1) out.push([]);
    out.at(-1).push((last = q));
  }
  return out;
}

/** the directions worth trying: those of the longest sides */
function ways(ring, n = 3) {
  const by = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 2) return;
    const t = ((Math.atan2(b[1] - a[1], b[0] - a[0]) % Math.PI) + Math.PI) % Math.PI,
      same = by.find(q => Math.abs(Math.sin(q.t - t)) < 0.05);
    same ? (same.l += l) : by.push({ t, l });
  });
  return by.sort((a, b) => b.l - a.l).slice(0, n).map(q => [Math.cos(q.t), Math.sin(q.t)]);
}
/** the land as seen along a direction */
function turned(ring, [c, s]) {
  const U = ring.map(p => p[0] * c + p[1] * s),
    V = ring.map(p => -p[0] * s + p[1] * c);
  return { u0: Math.min(...U), u1: Math.max(...U), v0: Math.min(...V), v1: Math.max(...V), at: (u, v) => [u * c - v * s, u * s + v * c] };
}

/** bays in a strip beside a road: across it where it is deep enough, otherwise one behind another */
function beside(ring, area, open) {
  const [way] = ways(ring, 1);
  if (!way) return [];
  const B = turned(ring, way),
    long = B.u1 - B.u0,
    deep = area / Math.max(1, long), // a strip that bends is no deeper for that
    across = deep > 3.9,
    w = across ? BAY.w : 6,
    l = across ? Math.min(BAY.l, deep) : Math.min(2.3, deep),
    row = [];
  for (let i = 0, u = B.u0 + ((long % w) + w) / 2; u < B.u1; i++, u += w) {
    // find the strip at this point along it
    let lo = null,
      hi = null;
    for (let v = B.v0; v <= B.v1; v += 0.2) if (inside(ring, ...B.at(u, v))) ((lo ??= v), (hi = v));
    if (lo === null || hi - lo < l * 0.7) continue;
    const [x, z] = B.at(u, (lo + hi) / 2),
      q = across ? { x, z, c: -way[1], s: way[0], w, l: l - 0.1, i } : { x, z, c: way[0], s: way[1], w: l - 0.1, l: w, i };
    if (open(q)) row.push(q);
  }
  return runs(row);
}

/** rows fitted to the shape: every likely direction and place is tried, and the one with most bays wins */
function fit(ring, area, pass, known, open) {
  const gate = known.length ? null : wayIn(ring, pass),
    free = q => open(q) && !(gate && edge(q).some(p => nearestOn(gate, ...p, false).d < 2.9));
  let best = { n: 0, rows: [], lanes: [] };
  for (const way of ways(ring)) {
    const B = turned(ring, way),
      deep = B.v1 - B.v0,
      step = BAY.lane + 2 * BAY.l;
    for (const first of ['bay', 'lane'])
      for (const slack of deep < 30 ? [0.15, 1, 2.2, 3.6] : [0.15, 2.5, 5, 7.5]) {
        // from one side to the other: a row against the edge, a lane, two rows back to back, a lane...
        const at = [],
          lanes = [];
        let v = B.v0 + slack;
        if (first === 'bay') at.push([v + BAY.l / 2, -1]);
        v += first === 'bay' ? BAY.l : 0;
        for (; v + BAY.lane < B.v1; v += step) {
          lanes.push(v + BAY.lane / 2);
          at.push([v + BAY.lane + BAY.l / 2, 1], [v + BAY.lane + BAY.l * 1.5, -1]);
        }
        // the last row of bays must still have a lane to reach it by
        const reached = at.filter(([y, e]) => lanes.some(l => Math.abs(l + (e * (BAY.lane + BAY.l)) / 2 - y) < 0.1)),
          big = lanes.length > 1,
          rows = [];
        let n = 0;
        for (const [y, e] of reached) {
          const row = [],
            wall = y - B.v0 < BAY.l || B.v1 - y < BAY.l,
            [a, b] = big && !wall ? reach(ring, B, y) : [B.u0, B.u1],
            gap = big && !wall ? BAY.lane : 0.1;
          const count = Math.floor((b - a - 2 * gap) / BAY.w),
            from = (a + b - count * BAY.w) / 2;
          for (let i = 0; i < count; i++) {
            const [x, z] = B.at(from + (i + 0.5) * BAY.w, y),
              q = { x, z, c: -way[1] * e, s: way[0] * e, w: BAY.w, l: BAY.l, i };
            if (free(q)) row.push(q);
          }
          n += row.length;
          rows.push(...runs(row));
        }
        if (n > best.n) best = { n, rows, lanes: lanes.map(l => reach(ring, B, l).map(u => B.at(u, l))) };
      }
  }
  // little or no room for a lane: one row, straight from whatever is beside it
  const [long] = ways(ring, 1).map(way => turned(ring, way));
  if (!best.n || (long && area / (long.u1 - long.u0) < 9)) {
    const row = beside(ring, area, open);
    if (row.reduce((n, r) => n + r.length, 0) > best.n) return { rows: row, lanes: [] };
  }
  return best;
}
/** how far the land runs along a line across it, [from, to] */
function reach(ring, B, v) {
  let a = null,
    b = null;
  for (let u = B.u0; u <= B.u1; u += 1) if (inside(ring, ...B.at(u, v))) ((a ??= u), (b = u));
  return a === null ? [B.u0, B.u0] : [a, b];
}
/** a line in from the nearest road, kept clear of bays. null where a road already runs through */
function wayIn(ring, pass) {
  let best = null;
  for (const r of pass)
    for (let i = 1; i < r.p.length; i++)
      for (const f of [0, 0.25, 0.5, 0.75, 1]) {
        const p = [r.p[i - 1][0] + (r.p[i][0] - r.p[i - 1][0]) * f, r.p[i - 1][1] + (r.p[i][1] - r.p[i - 1][1]) * f];
        if (inside(ring, ...p)) return null;
        const q = nearestOn(ring, ...p);
        if (!best || q.d < best.d) best = { d: q.d, a: p, b: q.at };
      }
  if (!best || best.d > 25) return null;
  const mid = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]),
    l = Math.hypot(mid[0] - best.b[0], mid[1] - best.b[1]) || 1,
    in_ = Math.min(l, 9);
  return [best.b, [best.b[0] + ((mid[0] - best.b[0]) * in_) / l, best.b[1] + ((mid[1] - best.b[1]) * in_) / l]];
}

/** islands with trees at the ends of long rows, and now and then along them */
function green(out, rows, many) {
  const every = many > 150 ? 14 : 11;
  for (const r of rows) {
    if (r.length < 7) continue;
    const at = new Set([0, r.length - 1]);
    const parts = Math.round(r.length / every);
    for (let k = 1; k < parts; k++) at.add(Math.round((k * (r.length - 1)) / parts));
    for (const i of at) {
      const q = r[i],
        end = i === 0 || i === r.length - 1,
        // half the width of a bay is enough at the end of a row: the lane needs the rest
        w = end ? 1.5 : 2.2,
        side = end ? (i ? -1 : 1) * 0.35 : 0,
        next = r[end ? (i ? i - 1 : 1) : i - 1],
        [dx, dz] = [next.x - q.x, next.z - q.z],
        l = Math.hypot(dx, dz) || 1,
        k = end ? Math.abs(side) : 0;
      q.gone = true;
      out.isles.push({ x: q.x + (dx / l) * k, z: q.z + (dz / l) * k, c: q.c, s: q.s, w, l: q.l - 0.5, tree: !end || hash(q.x, q.z) < 0.6 });
    }
  }
}
/** somewhere to leave trolleys, in the middle of a row, spread out */
function trolleys(out, rows, many) {
  const want = Math.max(1, Math.round(many / 55));
  const spots = rows.filter(r => r.length > 6).map(r => r[Math.floor(r.length * 0.42)]).filter(q => !q.gone);
  spots.sort((a, b) => Math.hypot(a.x - out.door[0], a.z - out.door[1]) - Math.hypot(b.x - out.door[0], b.z - out.door[1]));
  for (const q of spots) {
    if (out.trolleys.length >= want) break;
    if (out.trolleys.some(t => Math.hypot(t.x - q.x, t.z - q.z) < 28)) continue;
    q.gone = true;
    out.trolleys.push({ x: q.x, z: q.z, c: q.c, s: q.s, w: q.w, l: q.l });
  }
}
/** the bays nearest the door are for people who need them: about one in fifty, and never fewer than one in a car park of any size */
function nearest(out, rows, many, street) {
  if (many < 10 || street) return;
  const by = [...out.bays].sort((a, b) => a.d - b.d),
    need = 1 + Math.floor(many / 50);
  by.slice(0, need).forEach(q => (q.kind = 'mobility'));
  if (many > 60) by.slice(need, need * 2).forEach(q => (q.kind = 'family'));
}
/** lights stand on the islands where there are any, otherwise between the heads of two bays, about 28 m apart */
function lights(out, area) {
  if (area < 350) return;
  const spots = [...out.isles.map(q => ({ ...q, y: 0.13, on: 1 })), ...out.bays.map(q => ({ ...q, y: 0, x: q.x + q.c * (q.l / 2 - 0.15) - q.s * (q.w / 2), z: q.z + q.s * (q.l / 2 - 0.15) + q.c * (q.w / 2) }))];
  for (const q of spots) {
    if (out.lamps.some(t => Math.hypot(t.x - q.x, t.z - q.z) < 28)) continue;
    const p = q.on ? { x: q.x + q.c * (q.l / 2 - 0.7), z: q.z + q.s * (q.l / 2 - 0.7) } : q;
    out.lamps.push({ x: p.x, z: p.z, c: -q.c, s: -q.s, y: q.y });
  }
}
/** which way to drive, on lanes long enough to wonder */
function arrows(out, ring, solid) {
  for (const p of out.lanes)
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 16) continue;
      const c = (b[0] - a[0]) / l,
        s = (b[1] - a[1]) / l;
      for (const [u, e] of [[6, 1], [l - 6, -1]]) {
        const q = { x: a[0] + c * u - s * e * -1.5, z: a[1] + s * u + c * e * -1.5, c: c * e, s: s * e }; // people drive on the left
        if (inside(ring, q.x, q.z) && !solid.some(r => inside(r, q.x, q.z)) && !out.bays.some(t => within({ ...t, w: t.w + 1, l: t.l + 1 }, [q.x, q.z]))) out.arrows.push(q);
      }
    }
}

/** how likely a bay is to be taken: the nearer the door the fuller, and mobility bays less often. 0 to 1 */
export const busy = q => (q.kind === 'mobility' ? 0.35 : Math.max(0.3, 0.9 - (q.d || 0) / 130));
