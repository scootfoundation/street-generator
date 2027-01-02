// Motorways, from OpenStreetMap: the two carriageways, their shoulders and what lies between them. No DOM, no network, no renderer.
// Lanes are 3.5 m, as Auckland Transport's design standard has over 50 km/h. The other sizes are usual ones and not from a standard.
export const LANE = 3.5;
const SHOULDER = 3,
  INNER = [0.6, 2.5], // least and most between the lanes and the barrier in the middle
  BARRIER = 0.9,
  GRASS = 11, // from this gap on there is grass in the middle
  VERGE = 5;
const r2 = v => Math.round(v * 100) / 100;

/** is the pin on a motorway? ways: every road, dist(points): how far it is from the pin, road: how far the nearest other road is */
export function onMotorway(ways, dist, road) {
  const near = Math.min(1e9, ...ways.filter(w => w.t.highway === 'motorway').map(w => dist(w.p) - 12)); // it is this much wider than a line
  return near < 25 && near < road;
}

/**
 * The cross section of a motorway. cars: its carriageways [{ off: across the street, lanes: [along, back] }] from left to right.
 * Returns { strips, x0, x1: where it starts and ends across the street }
 */
export function motorwayStrips(cars) {
  const C = cars.slice(0, 2).map(c => {
    const n = c.lanes[0] + c.lanes[1],
      w = n * LANE,
      d = (c.lanes[0] ? 1 : -1) * c.dir;
    return { a: c.off - w / 2, b: c.off + w / 2, strips: Array.from({ length: n }, () => ({ t: 'lane', w: LANE, d })), d };
  });
  const S = [];
  const put = (t, w, d = 1) => S.push({ t, w: r2(w), d });
  put('mverge', VERGE);
  put('shoul', SHOULDER);
  C.forEach((c, i) => {
    if (i) {
      between(put, c.a - C[i - 1].b);
    }
    S.push(...c.strips);
  });
  put('shoul', SHOULDER);
  put('mverge', VERGE);
  const x0 = C[0].a - SHOULDER - VERGE;
  return { strips: S, x0, x1: x0 + S.reduce((n, q) => n + q.w, 0) };
}

/**
 * The cross sections along a motorway from lo to hi, metres along P0, as the map has it: how many lanes each side has, how far apart the
 * sides are, and a busway with its platforms where one runs beside it. ways: [{ p, t }], platforms: [[x, z]] outlines.
 * read: { lanes, oneway } of osm.js. Returns { list: [{ s, strips }], x0, x1 } or null if there is nothing to read.
 */
export function motorwayAlong({ P0, lo, hi, ways, platforms, read }) {
  const tracks = ways
    .filter(w => w.t.highway === 'motorway' || w.t.highway === 'busway')
    .map(w => ({ w, bus: w.t.highway === 'busway', l: line(P0, w.p) }))
    .filter(q => q.l.length > 1);
  const pads = platforms.map(p => line(P0, [...p, p[0]])).filter(l => l.length > 2);
  const all = [];
  const S = [];
  for (let s = lo; s < hi + STEP - 1; s += STEP) S.push(Math.min(s, hi));
  // a platform starts and ends where the map has it
  for (const l of pads) {
    const [a, b] = [Math.min(...l.map(q => q[0])), Math.max(...l.map(q => q[0]))];
    S.push(...[a - 0.5, a + 1, b - 1, b + 0.5].filter(v => v > lo && v < hi));
  }
  for (const at of S.sort((a, b) => a - b)) {
    const I = items(at, tracks, pads, read);
    if (I) all.push({ s: at, I });
  }
  if (!all.length) return null;
  const x0 = Math.min(...all.map(q => q.I[0].a - (q.I[0].k === 'car' ? SHOULDER : 0.6))) - VERGE,
    // lanes drawn to the standard width can reach further than the map has them
    x1 = x0 + Math.max(...all.map(q => laid(q.I, x0, x0).slice(0, -1).reduce((n, v) => n + v.w, 0))) + VERGE;
  const list = all.map(q => ({ s: q.s, strips: laid(q.I, x0, x1) }));
  return { list: fewer(tapered(list)), x0, x1 };
}
const STEP = 12,
  TAPER = 60, // metres over which a lane starts or ends; a guess
  NEAR = 24, // a busway further than this from the lanes of the motorway is not beside it
  REACH = 75; // how far across to read the map
/** a line of the map as [along, across], every 2 m */
function line(P0, p) {
  const out = [];
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]],
      n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) {
      const q = P0.nearest(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n);
      if (Math.abs(q.x) < REACH && q.d < Math.abs(q.x) + 1.5) out.push([q.s, q.x]);
    }
  }
  return out;
}
/** what is there at s, from left to right: [{ k: car, bus or pad, a, b: its edges, strips }] */
function items(s, tracks, pads, { lanes, oneway }) {
  const I = [];
  for (const { w, bus, l } of tracks) {
    const i = l.findIndex((q, j) => j && (q[0] - s) * (l[j - 1][0] - s) <= 0);
    if (i < 1) continue;
    const [p, q] = [l[i - 1], l[i]],
      x = p[1] + (q[1] - p[1]) * (q[0] === p[0] ? 0 : (s - p[0]) / (q[0] - p[0]));
    if (!bus && Math.abs(x) > 34) continue;
    const go = q[0] > p[0] ? 1 : -1,
      [f, b] = lanes(w.t),
      one = oneway(w.t),
      n = bus && !one ? 2 : f + b,
      width = n * LANE,
      d = one ? one * go : 1;
    if (I.some(v => v.d === d && Math.abs(v.x - x) < 2)) continue; // where two pieces of one road meet
    const t = bus ? 'busway' : 'lane';
    I.push({
      k: bus ? 'bus' : 'car',
      x,
      d,
      a: x - width / 2,
      b: x + width / 2,
      strips: Array.from({ length: n }, (_, k) => ({ t, w: LANE, d: one || !bus ? d : k ? -1 : 1 })),
    });
  }
  const own = I.filter(v => v.k === 'car').sort((p, q) => Math.abs(p.a + p.b) - Math.abs(q.a + q.b));
  if (!own.length || Math.abs(own[0].a + own[0].b) > 12) return null;
  const main = own.slice(0, 2),
    [near, far] = [Math.min(...main.map(v => v.a)), Math.max(...main.map(v => v.b))];
  const busway = I.filter(v => v.k === 'bus' && (v.x < near ? near - v.b : v.a - far) < NEAR);
  // two lanes that are running together lie side by side, the one towards the end of the street on the left
  busway.sort((p, q) => p.x - q.x);
  for (let i = 1; i < busway.length; i++) {
    const [p, q] = [busway[i - 1], busway[i]];
    if (q.x - p.x >= (p.b - p.a + q.b - q.a) / 2) continue;
    if (p.strips.length + q.strips.length > 2) {
      busway.splice(p.strips.length > 1 ? i-- : --i, 1);
      continue;
    }
    const m = (p.x + q.x) / 2,
      [l, r] = p.d > 0 ? [p, q] : [q, p];
    [l.a, l.b, r.a, r.b] = [m - LANE, m, m, m + LANE];
  }
  const keep = [...main, ...busway];
  for (const l of pads) {
    if (!keep.some(v => v.k === 'bus')) break;
    const X = l.filter(q => Math.abs(q[0] - s) < 3).map(q => q[1]);
    if (X.length < 2 || Math.max(...X) - Math.min(...X) < 2.5) continue;
    const a = Math.min(...X),
      b = Math.max(...X);
    // only beside the busway, and not between it and nothing: those further off are for other buses
    if (keep.some(v => v.k === 'bus' && Math.min(Math.abs(v.a - b), Math.abs(a - v.b)) < 5)) keep.push({ k: 'pad', a, b, strips: [{ t: 'bplat', w: b - a, d: 1 }] });
  }
  return keep.sort((p, q) => p.a + p.b - q.a - q.b);
}
/** the strips from x0 to x1 that hold items I, with what belongs between them */
function laid(I, x0, x1) {
  const S = [];
  let x = x0;
  const put = (t, w) => {
    if (w < 0.05) return;
    S.push({ t, w: r2(w), d: 1 });
    x += w;
  };
  const out = v => (v.k === 'car' ? SHOULDER : v.k === 'bus' ? 0.6 : 0);
  I.forEach((v, i) => {
    const was = I[i - 1];
    if (!was) {
      put('mverge', v.a - out(v) - x0);
      put('shoul', v.a - x);
    } else {
      const g = v.a - x,
        kinds = was.k + v.k;
      if (kinds === 'carcar') between(put, g);
      else if (/car/.test(kinds)) {
        // a shoulder, a barrier, and grass if there is room for it, seen from the motorway's side
        const room = Math.max(BARRIER + 2 * INNER[0], g),
          near = Math.min(SHOULDER, room - BARRIER - INNER[0]),
          rest = room - near - BARRIER,
          bits = rest > 2.1 ? [['shoul', near], ['mbar', BARRIER], ['mverge', rest - 0.6], ['shoul', 0.6]] : [['shoul', near], ['mbar', BARRIER], ['shoul', rest]];
        for (const [t, w] of was.k === 'car' ? bits : bits.reverse()) put(t, w);
      } else if (kinds === 'busbus') put('cmed', g > 0.6 ? g : 0);
      else put('shoul', g > 0.5 ? g : 0);
    }
    for (const q of v.strips) {
      S.push({ ...q, w: r2(q.w) });
      x += q.w;
    }
  });
  put('shoul', out(I.at(-1)));
  put('mverge', Math.max(1.5, x1 - x));
  S.at(-1).w = r2(S.at(-1).w + x1 - x0 - S.reduce((n, q) => n + q.w, 0));
  return S;
}
/** what lies between the two sides of a motorway g metres apart */
function between(put, g) {
  const gap = Math.max(BARRIER + 2 * INNER[0], g);
  if (gap > GRASS) {
    put('shoul', INNER[1]);
    put('mverge', gap - 2 * INNER[1]);
    put('shoul', INNER[1]);
  } else {
    put('shoul', (gap - BARRIER) / 2);
    put('mbar', BARRIER);
    put('shoul', (gap - BARRIER) / 2);
  }
}
const sides = q => q.strips.map(v => (v.t === 'lane' ? v.d : v.t === 'mbar' ? '|' : '')).join('');
const same = (p, q) => p.length === q.length && p.every((v, i) => v.t === q[i].t && v.d === q[i].d);
/** lets a lane start and end over TAPER metres, on the side of the change that has fewer lanes */
function tapered(list) {
  const gone = new Set();
  for (let i = 1; i < list.length; i++) {
    const n = [list[i - 1], list[i]].map(q => q.strips.filter(v => v.t === 'lane').length);
    if (n[0] === n[1] || sides(list[i - 1]) === sides(list[i])) continue;
    const way = n[0] > n[1] ? 1 : -1,
      from = way > 0 ? i : i - 1,
      wide = list[way > 0 ? i - 1 : i].s;
    for (let j = from; list[j + way] && Math.abs(list[j + way].s - wide) <= TAPER && same(list[j].strips, list[j + way].strips); j += way) gone.add(j);
  }
  return list.filter((q, i) => !gone.has(i));
}
/** leaves out the cross sections that those on both sides of them already give, to within 0.4 m */
function fewer(list) {
  const out = [list[0]];
  for (let i = 0; i < list.length - 1; ) {
    let j = i + 1;
    while (j + 1 < list.length) {
      const [a, b] = [list[i], list[j + 1]],
        ok = same(a.strips, b.strips) && list.slice(i + 1, j + 1).every(q => same(a.strips, q.strips) && edges(a, b, q) < 0.4);
      if (!ok) break;
      j++;
    }
    out.push(list[j]);
    i = j;
  }
  // all alike: one is enough
  return out.length === 2 && same(out[0].strips, out[1].strips) && edges(out[0], out[0], out[1]) < 0.4 ? [out[0]] : out;
}
function edges(a, b, q) {
  const f = b.s === a.s ? 0 : (q.s - a.s) / (b.s - a.s);
  let [x, y, most] = [0, 0, 0];
  q.strips.forEach((v, i) => {
    x += v.w;
    y += a.strips[i].w * (1 - f) + b.strips[i].w * f;
    most = Math.max(most, Math.abs(x - y));
  });
  return most;
}

/**
 * Puts a package on a motorway as its proposed version. Nobody walks, rides or sits there, so all it can have is a bus lane each way, in
 * place of the lane by the shoulder. Returns what did not fit
 */
export function motorwayProposal(st, o) {
  const bus = /^bus/.test(o.transit),
    after = JSON.parse(JSON.stringify(st.ver.before));
  for (const q of bus ? after : []) {
    const lanes = q.strips.filter(v => v.t === 'lane');
    for (const v of [lanes[0], lanes.at(-1)]) if (lanes.filter(l => l.d === v.d).length > 1) v.t = 'bus';
  }
  after.forEach((q, i) => (q.id += 'b' + i));
  st.ver.after = after;
  st.active = 'after';
  return [
    ...(o.transit === 'tram' ? ['light rail'] : []),
    ...(o.bike ? ['bike lanes'] : []),
    ...(o.green ? ['trees'] : []),
    ...(o.dine ? ['outdoor tables'] : []),
    ...(o.park ? ['parking'] : []),
  ];
}
