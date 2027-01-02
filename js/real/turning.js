// Medians and turning lanes of big roads, from OpenStreetMap's lane counts and turn arrows. No DOM, no network, no renderer.
// Near each set of lights the cross section changes: lanes for turning open up out of the median, or out of the verge, and close again after.
const STORE = 34, // how long a turning lane is at its full width
  TAPER = 26, // and the length over which it opens
  LANE = 3.1,
  LEAST = { gmed: 1.2, cmed: 0.6, med: 0, furn: 1.2, green: 0.8, foot: 1.8, berm: 0.8, park: 0, lane: 2.9 };
const r2 = v => Math.round(v * 100) / 100;
const only = (v, way) => v.split(';').every(x => x.replace(/^(slight|sharp)_/, '') === way || (way === 'right' && x === 'reverse'));

/** the strip that fills a gap of g metres between two carriageways, or between a carriageway and a path, in New Zealand */
export const median = g => ({ t: g > 2.4 ? 'gmed' : 'cmed', w: Math.min(g, 24), d: 1 });

/** lanes that meet a junction in direction d (1 along the street) on way m: { n, left, right }, or null. oneway and lanes are osm.js's own */
function approach(m, d, { oneway, lanes }) {
  const t = m.tags,
    one = oneway(t);
  if (one && one * m.dir !== d) return null;
  const on = one ? '' : m.dir === d ? ':forward' : ':backward',
    [f, b] = lanes(t),
    n = one ? f + b : m.dir === d ? f : b,
    said = t['turn:lanes' + on]?.split('|');
  if (said?.length !== n) return { n, left: 0, right: 0 };
  if (said.every(v => only(v, 'through'))) return { n, left: 0, right: 0, on: 1 };
  return { n, left: said.filter(v => only(v, 'left')).length, right: said.filter(v => only(v, 'right')).length };
}

/** takes up to w metres from strips, in the order given, and returns what it got */
function take(strips, order, w) {
  let got = 0;
  for (const q of order) {
    const spare = Math.max(0, Math.min(w - got, q.w - (LEAST[q.t] ?? q.w)));
    q.w = r2(q.w - spare);
    got += spare;
  }
  return got;
}

/** the cross section of traffic going d as it nears the lights. drive: whether traffic keeps left. Null if it is the same as the usual one */
export function widened(usual, a, d, left) {
  const S = usual.map(q => ({ ...q })),
    mine = S.filter(q => /^(lane|bus)$/.test(q.t) && q.d === d);
  if (!a || !mine.length || (!a.left && !a.right && a.n <= mine.length)) return null;
  const kerbFirst = (d > 0) === left, // do this direction's lanes run from the kerb inwards, going left to right?
    outward = k => (kerbFirst ? k : -k);
  let { left: l, right: r } = a;
  if (!left) [l, r] = [r, l]; // from here on l is the kerb side and r the middle
  const through = mine.length,
    extra = Math.max(0, a.n - through);
  if (!l && !r) r = extra; // more lanes than usual and no word of what they are for: nearly always a right turn
  const more = { r: Math.min(r, extra), l: 0 };
  more.l = Math.min(l, extra - more.r);
  const first = S.indexOf(kerbFirst ? mine[0] : mine.at(-1)),
    last = S.indexOf(kerbFirst ? mine.at(-1) : mine[0]),
    beside = (i, way) => {
      const o = [];
      for (let k = i + way; S[k]; k += way) o.push(S[k]);
      return o;
    };
  const inner = beside(last, outward(1)).filter((q, i, A) => !A.slice(0, i + 1).some(p => /lane|bus|track/.test(p.t))),
    outer = beside(first, outward(-1)).filter(q => q.h !== 0 && !/bike/.test(q.t)),
    far = [...S].filter(q => /^(gmed|foot|furn|berm|park)$/.test(q.t)).sort((p, q) => q.w - p.w);
  const add = (order, want) => {
    let n = 0;
    for (; n < want; n++) {
      const before = S.map(q => q.w),
        got = take(S, order, LANE);
      if (got < LANE - 0.01) {
        S.forEach((q, i) => (q.w = before[i])); // no room: leave it out, as the lanes that are there matter more
        break;
      }
    }
    return n;
  };
  const gotR = add([...inner, ...far], more.r),
    gotL = add([...outer, ...far], more.l);
  // turning lanes beyond those added take the place of ordinary ones, but one must be left to go straight on
  const turn = q => (q.t = 'turn');
  let swapR = Math.min(Math.max(0, r - gotR), through - 1);
  const swapL = Math.min(Math.max(0, l - gotL), through - 1 - swapR),
    order = kerbFirst ? mine : mine.slice().reverse();
  if (a.on) swapR = 0; // they all go straight on
  while (swapR > 0) turn(order[through - swapR--]);
  for (let k = 0; k < swapL; k++) turn(order[k]);
  const lane = () => ({ t: a.on ? 'lane' : 'turn', w: LANE, d }),
    put = (i, n) => S.splice(i, 0, ...Array.from({ length: n }, lane));
  const iR = S.indexOf(order.at(-1)) + (kerbFirst ? 1 : 0);
  put(iR, gotR);
  const iL = S.indexOf(order[0]) + (kerbFirst ? 0 : 1);
  put(iL, gotL);
  return gotR || gotL || S.some(q => q.t === 'turn') ? S.filter(q => q.w > 0.01) : null;
}

/**
 * Cross sections along the street: the usual one, and one each side of every set of lights that has turning lanes.
 * usual(s): the strips there. cross: [{ s, hw, minor }] with hw half the junction's length. ways(s): what runs along the street at s, as osm.js
 * bins it. Returns [{ s, strips }], or null if no junction needs any.
 */
export function turningSections({ usual, cross, L, ways, left, read }) {
  const out = [],
    lit = cross.filter(c => !c.minor),
    edge = (c, e) => c.s + e * c.hw;
  for (const c of lit)
    for (const d of [1, -1]) {
      const near = ways(edge(c, -d) - d * 14).map(m => approach(m, d, read)).filter(Boolean),
        S = widened(usual(edge(c, -d) - d * 40), near.sort((p, q) => q.n - p.n)[0], d, left);
      if (!S) continue;
      const from = edge(c, -d),
        next = cross.filter(q => q !== c && (c.s - q.s) * d > 0).map(q => Math.abs(from - edge(q, d))),
        shut = lit.filter(q => q !== c && (c.s - q.s) * d > 0).map(q => Math.abs(from - edge(q, d)) / 2),
        room = Math.min(d > 0 ? from + 150 : L + 150 - from, ...shut);
      const clear = Math.min(...next, 99); // to the nearest side street, where a turning lane has to end
      if (room < 24 || clear < 18) continue;
      const k = Math.min(1, (room - 4) / (STORE + TAPER)),
        full = Math.min(STORE * k, clear - 4),
        at = u => from - d * u;
      out.push({ s: at(full), strips: S }, { s: at(full + TAPER * k), strips: usual(at(full + TAPER * k)) });
      const after = cross.filter(q => q !== c && (q.s - c.s) * d > 0).map(q => Math.abs(edge(q, -d) - edge(c, d)) / 2);
      out.push({ s: edge(c, d) + d * Math.min(22, ...after), far: c, d: -d });
      S.of = c;
      S.d = d;
    }
  if (!out.length) return null;
  const done = out.filter(q => q.strips);
  // past the lights the road is back to its usual lanes, unless the traffic coming the other way has turning lanes of its own there
  for (const q of out) if (q.far && !done.some(p => p.strips.of === q.far && p.strips.d === q.d)) done.push({ s: q.s, strips: usual(q.s) });
  return done.sort((p, q) => p.s - q.s);
}

/**
 * The stretches of an undivided street without those that are only its turning lanes: short, and at a set of lights. runs: [{ key, a, b }]
 * along the street; lights: [{ s, hw }]. Returns the stretches that are left, joined up.
 */
export function throughRuns(runs, lights) {
  const at = r => lights.some(c => r.a < c.s + c.hw + 12 && r.b > c.s - c.hw - 12),
    out = [];
  for (const r of runs) {
    const was = out.at(-1);
    if (runs.length > 1 && !r.ped && r.b - r.a < 120 && at(r)) {
      if (was) was.b = r.b;
      continue;
    }
    if (was && was.key === r.key) was.b = r.b;
    else out.push({ ...r, a: was ? was.b : Math.min(r.a, runs[0].a) });
  }
  return out;
}

/** marks side streets where the median runs on past: those on one side only, with no gap in the median there for a turn. links: the roads other than the street itself */
export function shutAt(cross, links, path) {
  for (const c of cross) {
    if (!c.minor || (c.L && c.R)) continue;
    const s = c.s ?? 0;
    if (!links.some(w => crosses(w.p, s, path))) c.shut = 1;
  }
}
/** does a road cross the middle of the street within 14 m of s? */
function crosses(p, s, path) {
  let was = null;
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]],
      n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    if (Math.min(Math.hypot(a[0], a[1]), Math.hypot(b[0], b[1])) > 700) continue;
    for (let k = 0; k <= n; k++) {
      const q = path.nearest(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n);
      if (Math.abs(q.s - s) > 14 || q.d > Math.abs(q.x) + 1.5) {
        was = null;
        continue;
      }
      if (was !== null && was * q.x <= 0) return true;
      was = q.x;
    }
  }
  return false;
}

/** a big road's edges, W metres from boundary to boundary: a footpath along the boundary and grass with trees between it and the kerb, not paving all the way */
export function verges(strips, W) {
  const side = (W - strips.reduce((n, q) => n + q.w, 0)) / 2,
    path = Math.min(2.4, side - 1.2),
    foot = () => ({ t: 'foot', w: r2(path), d: 1 }),
    grass = () => ({ t: 'gmed', w: r2(side - path), d: 1 }),
    out = [foot(), grass(), ...strips, grass(), foot()];
  out.at(-1).w = r2(out.at(-1).w + W - out.reduce((n, q) => n + q.w, 0));
  return out;
}
