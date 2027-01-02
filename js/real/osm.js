// Reads OpenStreetMap data around a pin and works out the street under it: its line, width, lanes and side streets,
// plus everything around it (streets, buildings, trees, parks). No DOM, no network, no renderer.
// Map data (c) OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright
import { makePath, id, width } from '../model.js';
import { LANE, motorwayAlong, motorwayStrips, onMotorway } from './motorway.js';
import { isShared, sharedLanes } from '../street/shared.js';
import { markRounds, throughRounds } from './roundabouts.js';
import { SLIP, isSlip, joinArms } from './side-roads.js';
import { median, shutAt, throughRuns, turningSections, verges } from './turning.js';
import { keepSea } from './coast.js';
import { thin, inside, area, box } from './geom.js';
import { turningHeads } from './turning-heads.js';
import { housesAlong, toFence, verge, worksAlong } from './reserve.js';

export const RADIUS = 520; // metres of map read around the pin
const TAIL = 190; // the scene carries on this far past each end of the editable street
const LEFT = new Set(
  'gb ie im je gg au nz jp in id my sg th hk mo za ke tz ug zm zw bw na mz mw ls sz cy mt lk bd np bt pk mv jm tt bb bs gy sr fj pg mu sc bn tl ws to sb'.split(
    ' ',
  ),
);
export const drivesLeft = cc => LEFT.has(cc);
export const query = (lat, lon, r = RADIUS) => {
  const a = `(around:${r},${lat.toFixed(6)},${lon.toFixed(6)})`;
  return `[out:json][timeout:40];(way${a}[highway];way${a}[building];relation${a}[building];way${a}[railway~"^(tram|light_rail)$"];way${a}[railway=rail];way${a}[waterway~"^(stream|river|canal|ditch|drain)$"];way${a}[leisure~"^(park|garden|pitch|playground)$"];way${a}[landuse~"^(grass|forest|cemetery|retail|commercial|industrial)$"];way${a}[amenity~"^(parking|fuel)$"];way${a}[natural~"^(water|wood)$"];way${a}[shop=car][!building];node${a}[traffic_calming];node${a}[natural=tree];node${a}[shop];node${a}[amenity~"^(restaurant|cafe|bar|pub|fast_food|fuel)$"];node${a}[highway=traffic_signals];node${a}[highway=bus_stop];way${a}[man_made=pier];way(around:2400,${lat.toFixed(6)},${lon.toFixed(6)})[natural=coastline];);out body geom;`;
};

const CAR = {
  motorway: 7,
  trunk: 6,
  primary: 5,
  secondary: 4,
  tertiary: 3,
  unclassified: 2,
  residential: 2,
  busway: 2,
  living_street: 1,
  pedestrian: 1,
  road: 2,
};
const rank = t => CAR[(t.highway || '').replace('_link', '')] || 0;
/** what a building is for, where the map says so, for js/area.js */
const useOf = t =>
  t.shop === 'mall' || t.building === 'mall'
    ? 'mall'
    : /^(industrial|warehouse|factory|manufacture|hangar)$/.test(t.building)
      ? 'industrial'
      : t.building === 'office' || (t.building === 'commercial' && !t.shop)
        ? 'office'
        : t.building === 'apartments'
          ? 'flats'
          : '';
/** those of the keys that the map says yes to */
const has = (t, ...keys) => Object.fromEntries(keys.filter(k => t[k] === 'yes').map(k => [k, 1]));
const middle = p => p.reduce((m, q) => [m[0] + q[0] / p.length, m[1] + q[1] / p.length], [0, 0]);
const num = v => {
  const m = /^\s*(\d+(\.\d+)?)\s*(m|')?/.exec(v || '');
  return m ? +m[1] * (m[3] === "'" ? 0.3048 : 1) : 0;
};
const hidden = t =>
  (t.tunnel && t.tunnel !== 'no') ||
  t.covered === 'yes' ||
  +t.layer < 0 ||
  t.area === 'yes' ||
  t.indoor === 'yes';
const oneway = t =>
  t.oneway === '-1'
    ? -1
    : t.oneway === 'yes' || t.junction === 'roundabout' || (/^motorway/.test(t.highway) && t.oneway !== 'no')
      ? 1
      : 0;

/** metres of kerbside parking on one side of a way, or null if the map does not say */
function parking(t, side) {
  const v = t['parking:' + side] ?? t['parking:both'] ?? t['parking:lane:' + side] ?? t['parking:lane:both'];
  if (v === undefined) return null;
  if (/^(no|no_parking|no_stopping|separate|fire_lane)$/.test(v)) return 0;
  const o = t[`parking:${side}:orientation`] ?? t['parking:both:orientation'] ?? v;
  return /perpendicular/.test(o) ? 4.6 : /diagonal/.test(o) ? 4 : 2.1;
}
const cyc = (t, side) => {
  const v =
    t['cycleway:' + side] ?? t['cycleway:both'] ?? (side === 'right' || !oneway(t) ? t.cycleway : undefined);
  return v === 'track' ? 2 : /^(lane|opposite_lane)$/.test(v || '') ? 1 : 0;
};
function busLanes(t, dir) {
  const count = v => (v || '').split('|').filter(x => /designated/.test(x)).length,
    f = dir > 0 ? 'forward' : 'backward',
    one = oneway(t);
  return Math.max(
    count(t['bus:lanes:' + f]),
    count(t['psv:lanes:' + f]),
    one ? Math.max(count(t['bus:lanes']), count(t['psv:lanes'])) : 0,
    +t['lanes:psv:' + f] || +t['lanes:bus:' + f] || 0,
    one && (t['lanes:psv'] || t['lanes:bus']) ? 1 : 0,
    /lane/.test(t['busway:both'] || t.busway || t[dir > 0 ? 'busway:right' : 'busway:left'] || '') ? 1 : 0,
  );
}
/** lanes each way, in the direction the way is drawn */
function lanes(t) {
  const one = oneway(t),
    n = Math.round(+t.lanes) || 0;
  if (t.highway === 'pedestrian') return [0, 0];
  if (one) return one > 0 ? [n || 1, 0] : [0, n || 1];
  let f = +t['lanes:forward'] || 0,
    b = +t['lanes:backward'] || 0;
  if (!f && !b) {
    const k = n || (rank(t) >= 6 ? 4 : 2);
    f = Math.ceil(k / 2);
    b = Math.floor(k / 2);
  } else if (!f) f = Math.max(1, n - b);
  else if (!b) b = Math.max(1, n - f);
  return n === 1 ? [1, 0] : [f, Math.max(1, b)];
}
/** kerb to kerb, for streets that are only part of the surroundings */
export function roadWidth(t) {
  const w = num(t.width);
  if (w >= 2.5 && w < 45) return w;
  const h = t.highway;
  if (h === 'service') return t.service === 'driveway' || t.service === 'parking_aisle' ? 3 : 3.8;
  if (h === 'pedestrian') return 6;
  if (h === 'living_street') return 5;
  if (!rank(t)) return 2;
  const [f, b] = lanes(t),
    L = parking(t, 'left'),
    R = parking(t, 'right'),
    quiet = rank(t) <= 3;
  return (
    (f + b) * 3.1 +
    (L ?? (quiet ? 1.6 : 0)) +
    (R ?? (quiet ? 1.6 : 0)) +
    (cyc(t, 'left') ? 1.5 : 0) +
    (cyc(t, 'right') ? 1.5 : 0)
  );
}

/** round off kinks tighter than radius r, which a street with real width cannot follow; the rest of the line stays as mapped */
function ease(L, r, even) {
  let P = L;
  if (!even) {
    const c = [0];
    for (let i = 1; i < L.length; i++)
      c.push(c[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
    const n = Math.max(2, Math.round(c.at(-1) / 6));
    P = [];
    for (let i = 0, k = 0; i <= n; i++) {
      const s = (c.at(-1) * i) / n;
      while (k < c.length - 2 && c[k + 1] < s) k++;
      const f = (s - c[k]) / (c[k + 1] - c[k] || 1);
      P.push([L[k][0] + (L[k + 1][0] - L[k][0]) * f, L[k][1] + (L[k + 1][1] - L[k][1]) * f]);
    }
  }
  P = P.map(p => p.slice());
  let any = false;
  for (let t = 0; t < 400; t++) {
    const hot = new Set();
    for (let i = 2; i < P.length - 2; i++) {
      const a = P[i - 2],
        b = P[i],
        d = P[i + 2],
        u = [b[0] - a[0], b[1] - a[1]],
        v = [d[0] - b[0], d[1] - b[1]],
        lu = Math.hypot(...u),
        lv = Math.hypot(...v),
        turn = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]));
      if (turn > Math.max(6, (lu + lv) / 2) / r) for (let k = -3; k <= 3; k++) hot.add(i + k);
    }
    if (!hot.size) break;
    any = true;
    const Q = P.map(p => p.slice());
    for (const i of hot)
      if (i > 0 && i < P.length - 1)
        for (const k of [0, 1]) P[i][k] = Q[i][k] * 0.5 + (Q[i - 1][k] + Q[i + 1][k]) * 0.25;
  }
  return any || even ? P : L;
}

/** the strips of one carriageway, left to right as seen along the way, then turned to face along the street */
function carriageway(m, left) {
  const l = plainCarriageway(m, left);
  return isShared(m.tags) ? sharedLanes(l) : l;
}
function plainCarriageway(m, left) {
  const t = m.tags,
    [nf, nb] = m.lanes || lanes(t),
    one = !nf || !nb,
    pL = parking(t, 'left'),
    pR = parking(t, 'right'),
    o = [],
    bus = { 1: busLanes(t, 1), '-1': busLanes(t, -1) };
  const side = (n, d, outerFirst) => {
    const b = Math.min(bus[d], n),
      a = [];
    for (let i = 0; i < n; i++)
      a.push(
        t.highway === 'busway'
          ? { t: 'busway', w: 3.5, d }
          : i < b
            ? { t: 'bus', w: 3.3, d }
            : { t: 'lane', w: 3.1, d },
      );
    return outerFirst ? a : a.reverse();
  };
  const flow = nf ? 1 : -1,
    dl = one ? flow : left ? 1 : -1,
    dr = one ? flow : -dl;
  const k1 = cyc(t, 'left'),
    k2 = cyc(t, 'right'),
    P = (w, d) => (w ? [{ t: 'park', w, d }] : []),
    B = (k, d) => (k ? [{ t: 'bike', w: 1.6, d }] : []);
  o.push(...(k1 === 2 ? [...B(k1, dl), ...P(pL, dl)] : [...P(pL, dl), ...B(k1, dl)]));
  if (one) o.push(...side(nf + nb, flow, left));
  else {
    o.push(...side(left ? nf : nb, dl, true));
    o.push(...side(left ? nb : nf, dr, false));
  }
  o.push(...(k2 === 2 ? [...P(pR, dr), ...B(k2, dr)] : [...B(k2, dr), ...P(pR, dr)]));
  o.unsaid = pL === null && pR === null;
  return m.dir < 0
    ? Object.assign(
        o.reverse().map(q => ({ ...q, d: -q.d })),
        { unsaid: o.unsaid },
      )
    : o;
}
/** up to two places that a ramp or a motorway goes to, short enough for a sign */
const places = v => {
  const to = (v || '')
    .split(';')
    .map(s => s.trim())
    .filter(s => s && s.length < 19);
  return to.length ? { to: to.slice(0, 2) } : {};
};
const sum = a => a.reduce((n, q) => n + q.w, 0),
  r2 = v => Math.round(v * 100) / 100,
  r1 = v => Math.round(v * 10) / 10;

/** els: Overpass elements. Returns { error } or { st, geo, info }. */
export function readPlace(els, { lat, lon, cc = '', name = '', place = '', length = 360 }) {
  const kx = 111320 * Math.cos((lat * Math.PI) / 180),
    kz = 110540,
    xz = p => [(p.lon - lon) * kx, (lat - p.lat) * kz],
    left = drivesLeft(cc),
    kiwi = cc === 'nz' || cc === 'au';
  const ways = [],
    bld = [],
    green = [],
    lots = [],
    water = [],
    coast = [],
    piers = [],
    rail = [],
    trees = [],
    shops = [],
    signals = [],
    stops = [],
    fuel = [],
    roofs = [],
    decks = [],
    below = [], // railways and streams, which a street may cross as a bridge
    yards = [], // where cars are sold
    calm = [], // speed humps and raised tables
    towers = [];
  for (const e of els) {
    const t = e.tags || {};
    if (e.type === 'node') {
      const p = xz(e);
      if (/^(hump|bump|table|cushion)$/.test(t.traffic_calming || ''))
        calm.push({
          at: p,
          k: t.traffic_calming,
          ...(t.highway === 'crossing'
            ? {
                zebra: /zebra|^marked|uncontrolled/.test([t['crossing:markings'], t.crossing].join(' '))
                  ? 1
                  : 0,
              }
            : {}),
        });
      if (t.natural === 'tree') trees.push(p);
      else if (t.highway === 'traffic_signals') signals.push(p);
      else if (t.highway === 'bus_stop') stops.push({ at: p, t });
      else if (t.amenity === 'fuel') fuel.push({ at: p });
      else if (t.shop === 'car') yards.push(p);
      else if (t.shop || t.amenity) shops.push(Object.assign(p, { sells: t.shop || t.amenity }));
      continue;
    }
    if (e.type === 'relation') {
      for (const m of e.members || [])
        if (m.role === 'outer' && m.geometry?.length > 3) {
          const r = m.geometry.filter(Boolean).map(xz),
            a = r[0],
            b = r.at(-1);
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5) bld.push({ r: r.slice(0, -1), t });
        }
      continue;
    }
    const g = e.geometry?.filter(Boolean);
    if (!g || g.length < 2) continue;
    const p = g.map(xz);
    if (t.natural === 'coastline') {
      coast.push(p);
      continue;
    }
    if (t.man_made === 'pier' && !t.building && !t.highway) {
      if (p.length > 3) piers.push(p.slice(0, -1));
      continue;
    }
    if (t.shop === 'car' && p.length > 3) yards.push(middle(p.slice(0, -1)));
    if (t.amenity === 'fuel' && p.length > 3)
      fuel.push({ at: middle(p.slice(0, -1)), ...(t.building ? {} : { p: p.slice(0, -1) }) });
    if (t.amenity === 'parking' && p.length > 3 && !t.building) {
      if (t.parking === 'rooftop') decks.push(p.slice(0, -1));
      else if (t.parking === 'multi-storey' && !(+t.layer < 0)) towers.push({ r: p.slice(0, -1), t });
    }
    if (t.building === 'roof' && p.length > 3 && !(+t.layer < 0)) roofs.push(p.slice(0, -1));
    if (t.building) {
      if (p.length > 3) bld.push({ r: p.slice(0, -1), t });
    } else if (t.shop === 'car') continue;
    else if (t.highway) ways.push({ id: e.id, n: e.nodes || [], p, t });
    else if (t.railway === 'rail' || t.waterway) {
      const open = v => !v || v === 'no';
      if (open(t.tunnel) && open(t.bridge) && open(t.covered) && p.length > 1)
        below.push({
          p,
          k: t.railway ? 'rail' : 'water',
          w: t.railway ? 3.4 : num(t.width) || (t.waterway === 'river' ? 10 : 3),
        });
    } else if (t.railway) {
      if (!hidden(t)) rail.push({ p, t });
    } else if (
      p.length > 3 &&
      (t.amenity === 'parking' || (!t.amenity && /^(retail|commercial|industrial)$/.test(t.landuse || ''))) &&
      !/underground|multi-storey|rooftop/.test(t.parking || '')
    )
      lots.push({
        k: t.amenity ? 'parking' : 'paved',
        use: t.amenity ? '' : t.landuse,
        side: /^(street_side|lane|(half_)?on_kerb|shoulder)$/.test(t.parking || ''),
        p: p.slice(0, -1),
      });
    else if (p.length > 3 && !t.amenity)
      (t.natural === 'water' ? water : green).push({
        p: p.slice(0, -1),
        wood: /wood|forest/.test(t.natural || t.landuse || ''),
      });
  }

  const stands = b => b.t.building !== 'roof' && !(+b.t.layer < 0); // others are left out below
  // a parking building that is only mapped as parking, unless what it covers is mapped as a building too
  // and roof parking with no building under it is a deck of its own
  for (const p of decks.splice(0))
    if (bld.some(b => stands(b) && inside(b.r, ...middle(p)))) decks.push(p);
    else towers.push({ r: p, t: { amenity: 'parking', parking: 'multi-storey', 'building:levels': '1' } });
  for (const q of towers)
    if (!bld.some(b => stands(b) && (inside(q.r, ...middle(b.r)) || inside(b.r, ...middle(q.r)))))
      bld.push(q);

  /* ---- which street is the pin on? ---- */
  const seg = (a, b, x, z) => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z);
  };
  const dist = (p, x, z) => {
    let m = 1e9;
    for (let i = 1; i < p.length; i++) m = Math.min(m, seg(p[i - 1], p[i], x, z));
    return m;
  };
  const street = w =>
      rank(w.t) &&
      !hidden(w.t) &&
      !/^motorway/.test(w.t.highway) &&
      // a busway beside a motorway is part of it
      !(w.t.highway === 'busway' && ways.some(m => m.t.highway === 'motorway' && dist(m.p, 0, 0) < 40)),
    fast =
      (cc === 'nz' || cc === 'au') &&
      !ways.some(w => street(w) && w.t.bridge && w.t.bridge !== 'no' && dist(w.p, 0, 0) < 5) && // on a bridge over it
      onMotorway(
        ways.filter(w => !hidden(w.t)),
        p => dist(p, 0, 0),
        Math.min(1e9, ...ways.filter(street).map(w => dist(w.p, 0, 0))),
      ),
    isRoad = fast ? w => w.t.highway === 'motorway' && !hidden(w.t) : street,
    round = cc === 'nz' || cc === 'au' ? throughRounds(ways, isRoad, { oneway, lanes }) : { ways, list: [] },
    roads = round.ways.filter(isRoad);
  let main = null,
    md = 1e9;
  for (const w of roads) {
    const d = dist(w.p, 0, 0) + (w.t.name ? 0 : 12);
    if (d < md) {
      md = d;
      main = w;
    }
  }
  if (!main || md > 120)
    return { error: 'There is no street within 100 m of the pin. Try a point on a street.' };

  /* ---- follow it both ways ---- */
  const at = new Map();
  for (const w of roads) w.n.forEach((n, i) => (at.get(n) || at.set(n, []).get(n)).push([w, i]));
  const need = length / 2 + TAIL + 60,
    used = new Set([main.id]),
    chain = [main];
  const follow = (w, dir) => {
    // from the end of w, walking on
    const out = [];
    let go = dir;
    while (true) {
      const k = go > 0 ? w.n.length - 1 : 0,
        P = w.p,
        e = P[k],
        b = P[k - go * Math.min(1, P.length - 1)],
        h = Math.atan2(e[1] - b[1], e[0] - b[0]);
      let best = null,
        bs = 1e9;
      if (Math.hypot(...e) > need + 80) break;
      for (const [q, i] of at.get(w.n[k]) || [])
        if (!used.has(q.id))
          for (const d of [1, -1]) {
            const nx = q.p[i + d];
            if (!nx) continue;
            let a = Math.abs(Math.atan2(nx[1] - e[1], nx[0] - e[0]) - h) * 57.3;
            if (a > 180) a = 360 - a;
            const same = q.t.name && q.t.name === main.t.name,
              s =
                a +
                (same ? 0 : 40) +
                (oneway(q.t) && oneway(w.t) && oneway(q.t) * d !== oneway(w.t) * go ? 30 : 0);
            if (a < (same ? 75 : 25) && s < bs) {
              bs = s;
              best = [q, i, d];
            }
          }
      if (!best) break;
      const [q, i, d] = best,
        pts = d > 0 ? q.p.slice(i + 1) : q.p.slice(0, i).reverse();
      out.push(...pts);
      used.add(q.id);
      chain.push(q);
      w = q;
      go = d;
      if (out.length > 600) break;
    }
    return out;
  };
  let line = [...follow(main, -1).reverse(), ...main.p, ...follow(main, 1)];
  const flow = oneway(main.t) < 0 ? -1 : 1;
  if (!oneway(main.t) ? line[0][1] < line.at(-1)[1] : flow < 0) line.reverse(); // one-way streets run with the traffic, others head north
  line = line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 0.05);
  line = ease(line, 16);
  const P0 = makePath(thin(line, 0.4).map(([x, z]) => ({ x, z }))),
    pin = P0.nearest(0, 0).s,
    lo = Math.max(0, pin - length / 2),
    hi = Math.min(P0.len, pin + length / 2);

  /* ---- what runs side by side along it: carriageways, cycle tracks, trams ---- */
  const name0 = main.t.name,
    plain = s => (s || '').replace(/\s*\(.*\)/, ''),
    bins = new Map(),
    ids = new Set(chain.map(w => w.id)),
    part = [];
  const scan = (p, kind, t, own) => {
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.3) continue;
      for (let u = Math.min(5, l / 2); u < l; u += 5) {
        const x = a[0] + ((b[0] - a[0]) * u) / l,
          z = a[1] + ((b[1] - a[1]) * u) / l;
        if (Math.hypot(x, z) > length + 60) continue;
        const q = P0.nearest(x, z),
          f = P0.at(q.s),
          c = ((b[0] - a[0]) * f.tx + (b[1] - a[1]) * f.tz) / l;
        if (Math.abs(q.x) > 34 || q.d > Math.abs(q.x) + 1.5 || Math.abs(c) < 0.93 || q.s < lo || q.s > hi)
          continue;
        const k = Math.round(q.s / 8);
        const B = bins.get(k) || bins.set(k, []).get(k);
        if (!B.some(m => m.kind === kind && Math.abs(m.off - q.x) < 2))
          B.push({ kind, off: own ? 0 : q.x, tags: t, dir: c > 0 ? 1 : -1 });
        part.push(1);
      }
    }
  };
  for (const w of chain) scan(w.p, 'car', w.t, true);
  for (const w of roads)
    if (!ids.has(w.id) && name0 && plain(w.t.name) === plain(name0)) {
      scan(w.p, 'car', w.t);
      ids.add(w.id);
    }
  for (const w of ways) if (w.t.highway === 'cycleway' && !hidden(w.t)) scan(w.p, 'bike', w.t);
  for (const w of rail) scan(w.p, 'tram', w.t);
  const sig = B => ['car', 'bike', 'tram'].map(k => B.filter(m => m.kind === k).length).join(),
    votes = new Map();
  for (const [k, B] of bins)
    if (B.some(m => m.kind === 'car'))
      votes.set(sig(B), (votes.get(sig(B)) || 0) + 1 / (1 + Math.abs(k * 8 - pin) / 120));
  if (!votes.size)
    return { error: 'The map data for that street could not be read. Try another street nearby.' };
  const mode = [...votes].sort((a, b) => b[1] - a[1])[0][0],
    like = [...bins]
      .filter(([, B]) => sig(B) === mode)
      .sort((a, b) => Math.abs(a[0] * 8 - pin) - Math.abs(b[0] * 8 - pin)),
    med = a => a.sort((p, q) => p - q)[a.length >> 1];
  for (const [, B] of like) B.sort((a, b) => a.off - b.off);
  const mem = like[0][1].map((m, i) => {
    const all = like.map(([, B]) => B[i]).filter(q => q.kind === m.kind),
      L = all.filter(q => q.dir === m.dir);
    return {
      ...m,
      off: med(all.map(q => q.off)),
      ...(m.kind === 'car'
        ? { lanes: [med(L.map(q => lanes(q.tags)[0])), med(L.map(q => lanes(q.tags)[1]))] }
        : {}),
    };
  });
  const cars = mem.filter(m => m.kind === 'car');
  for (const c of cars) ((c.st = carriageway(c, left)), (c.w = sum(c.st)));
  // trams in the roadway take the place of the lanes they run in, or sit between them if there is room
  const trams = mem
    .filter(m => m.kind === 'tram')
    .slice(0, 2)
    .map((m, i, a) => ({
      ...m,
      w: 3.3,
      st: [{ t: 'track', w: 3.3, d: a.length > 1 ? (left ? (i ? -1 : 1) : i ? 1 : -1) : 1 }],
    }));
  let row = [...cars];
  if (trams.length) {
    const host = cars.find(c => trams.some(t => Math.abs(t.off - c.off) < c.w / 2));
    if (host) {
      const k = Math.max(
          0,
          host.st.findIndex(q => /lane|bus/.test(q.t)),
        ),
        L = host.st.filter(q => /lane|bus/.test(q.t)),
        keep = L.length > 2 ? [L[0], L.at(-1)] : [];
      const rest = host.st.filter(q => !/lane|bus/.test(q.t)),
        T = trams.map(t => t.st[0]);
      rest.splice(k, 0, ...(keep.length ? [keep[0], ...T, keep[1]] : T));
      host.st = rest;
      host.w = sum(rest);
    } else row.push(...trams);
  }
  row.push(
    ...mem
      .filter(
        m =>
          m.kind === 'bike' &&
          !cars.some(c => Math.abs(c.off - m.off) < c.w / 2 - 0.5) &&
          Math.abs(m.off) < 24,
      )
      .map(m => ({
        ...m,
        w: oneway(m.tags) ? 1.8 : 2.6,
        st: [{ t: 'bike', w: oneway(m.tags) ? 1.8 : 2.6, d: m.dir }],
      })),
  );
  row.sort((a, b) => a.off - b.off);
  const mid = [],
    put = s => mid.push(...s);
  let edge0 = row[0].off - row[0].w / 2,
    edge1 = row.at(-1).off + row.at(-1).w / 2;
  row.forEach((m, i) => {
    if (i) {
      const g = m.off - row[i - 1].off - (m.w + row[i - 1].w) / 2;
      if (g > 0.5 && (cc === 'nz' || cc === 'au')) put([median(g)]);
      else if (g > 0.5) put([{ t: g > 2.2 ? 'furn' : g > 1.2 ? 'green' : 'med', w: Math.min(g, 14), d: 1 }]);
    }
    put(m.st);
  });

  /* ---- building line to building line ---- */
  const inS = s => s >= lo && s <= hi,
    walls = [];
  for (const b of bld) {
    if (/^(roof|carport)$/.test(b.t.building) || +b.t.layer < 0 || b.t.location === 'underground') continue;
    if (area(b.r) > 0) b.r.reverse();
    b.A = Math.abs(area(b.r));
    if (b.A < 12) continue;
    b.q = b.r.map(p => P0.nearest(p[0], p[1]));
    walls.push(b);
  }
  const gap = [[], []];
  for (let s = lo; s <= hi; s += 4) {
    const f = P0.at(s);
    for (const k of [0, 1]) {
      const dx = -f.tz * (k ? 1 : -1),
        dz = f.tx * (k ? 1 : -1);
      let m = 99;
      for (const b of walls) {
        if (Math.hypot(b.r[0][0] - f.x, b.r[0][1] - f.z) > 130) continue;
        for (let i = 0, j = b.r.length - 1; i < b.r.length; j = i++) {
          const p = b.r[j],
            q = b.r[i],
            ex = q[0] - p[0],
            ez = q[1] - p[1],
            D = dx * ez - dz * ex;
          if (Math.abs(D) < 1e-9) continue;
          const t = ((p[0] - f.x) * ez - (p[1] - f.z) * ex) / D,
            u = ((p[0] - f.x) * dz - (p[1] - f.z) * dx) / D;
          if (t > 1.5 && t < m && u >= 0 && u <= 1) m = t;
        }
      }
      gap[k].push(m);
    }
  }
  const run = fast
      ? motorwayAlong({
          P0,
          lo,
          hi,
          ways: ways.filter(w => !hidden(w.t)),
          platforms: ways.filter(w => w.t.highway === 'platform' && w.p.length > 3).map(w => w.p),
          read: { lanes, oneway },
        })
      : null,
    mway = fast && (run ? { strips: run.list[0].strips, x0: run.x0, x1: run.x1 } : motorwayStrips(cars));
  if (mway) [edge0, edge1] = [mway.x0, mway.x1];
  const kerb = [-edge0, edge1];
  const wallAt = k => {
      const a = gap[k].filter(v => v < Math.max(36, kerb[k] + 26)).sort((p, q) => p - q);
      return a.length > gap[k].length * 0.3 ? a[(a.length * 0.22) | 0] : null;
    },
    ped = cars.every(c => c.tags.highway === 'pedestrian');
  const homes = cc === 'nz' && !ped && housesAlong(walls, lots, inS, 34),
    grassy = homes || (cc === 'nz' && !ped && worksAlong(walls, lots, inS, 60)), // grass between kerb and footpath
    small = homes && rank(main.t) < 2;
  const face = [0, 1].map(k => {
    if (mway) return { e: kerb[k] };
    const w = wallAt(k),
      solid = gap[k].filter(v => v < w + 8).length > gap[k].length * 0.5;
    if (grassy) return { e: toFence(w, kerb[k], small) };
    return w === null || w > kerb[k] + (ped || solid ? 21 : 8)
      ? { e: Math.max(2, kerb[k]) + 3.6 }
      : { e: w, real: 1 };
  });
  for (const k of [0, 1])
    if (!grassy && !face[k].real && face[1 - k].real)
      face[k].e = Math.max(face[k].e, Math.min(kerb[k] + 12, kerb[k] + face[1 - k].e - kerb[1 - k]));
  let half = (face[0].e + face[1].e) / 2;
  const shift = (face[1].e - face[0].e) / 2;
  if (half < 3) half = 3;
  half = Math.min(half, mway ? 60 : 34);
  const W = r2(half * 2);

  /* ---- today's cross section, made to fit ---- */
  const fit = (mid, cars, ped, t) => {
    let s = mid.map(q => ({ ...q }));
    if (ped) {
      const c = W > 11 ? 2 : 0,
        f = r2((W - c) / 2);
      return c
        ? [
            { t: 'foot', w: f, d: 1 },
            { t: 'furn', w: c, d: 1 },
            { t: 'foot', w: r2(W - c - f), d: 1 },
          ]
        : [
            { t: 'foot', w: f, d: 1 },
            { t: 'foot', w: r2(W - f), d: 1 },
          ];
    }
    const MINF = Math.min(1.8, W * 0.14),
      room = () => W - sum(s) - 2 * MINF;
    if (cars.some(c => c.st.unsaid) && cars.length === 1 && rank(t) < 6) {
      for (const k of homes && rank(t) < 3 ? [0] : [0, 1]) // a quiet street is 8 m from kerb to kerb
        if (room() > 4.4 - k * 2.2 + 2) {
          const d = left === !k ? 1 : -1,
            x = s.find(q => q.d && /lane/.test(q.t)),
            e = { t: 'park', w: 2.1, d: oneway(t) ? x?.d || 1 : d };
          k ? s.push(e) : s.unshift(e);
        }
    }
    if (room() < 0)
      for (const q of s)
        if (/lane|bus|track/.test(q.t)) q.w = Math.max(q.t === 'lane' ? 2.9 : 3.2, q.w + room() / 3);
    while (room() < 0 && s.some(q => /med|furn|green/.test(q.t) && q.w > 0.8)) {
      const q = s.filter(q => /med|furn|green/.test(q.t)).sort((a, b) => b.w - a.w)[0],
        w = Math.max(0.6, q.w + room());
      if (w >= q.w) break;
      q.w = w;
      q.t = w < 1.2 && !/^[gc]med$/.test(q.t) ? 'med' : q.t;
    }
    while (room() < 0 && s.filter(q => q.t === 'park').length)
      s.splice(
        s.findLastIndex(q => q.t === 'park'),
        1,
      );
    while (room() < 0 && s.filter(q => /lane|bus/.test(q.t)).length > 1)
      s.splice(
        s.findIndex(q => /lane|bus/.test(q.t)),
        1,
      );
    if (room() < 0) {
      const k = (W - 2 * MINF) / sum(s);
      for (const q of s) q.w *= k;
    }
    for (const q of s) q.w = r2(q.w);
    const rest = W - sum(s),
      near = trees.filter(p => {
        const q = P0.nearest(...p);
        return inS(q.s) && Math.abs(q.x - shift) < half;
      }).length,
      f = rest / 2,
      tree = (isShared(t) && f > 3.2) || (f > 3.4 && near > (hi - lo) / 45) || f > 6.5,
      fw = r2(tree ? Math.min(2, f * 0.36) : 0),
      a = r2(f - fw);
    if (cars.length > 1 && (cc === 'nz' || cc === 'au') && f > 3.4) return verges(s, W);
    if (grassy) {
      const l = verge(f).map(q => ({ ...q, w: r2(q.w) })),
        r = verge(r2(rest - sum(l))).map(q => ({ ...q, w: r2(q.w) }));
      r.at(-1).w = r2(W - sum(l) - sum(s) - sum(r.slice(0, -1)));
      return [...l, ...s, ...r.reverse()];
    }
    return [
      { t: 'foot', w: a, d: 1 },
      ...(tree ? [{ t: 'furn', w: fw, d: 1 }] : []),
      ...s,
      ...(tree ? [{ t: 'furn', w: fw, d: 1 }] : []),
      { t: 'foot', w: r2(W - a - fw * (tree ? 2 : 0) - sum(s)), d: 1 },
    ];
  };
  const today = mway ? mway.strips : fit(mid, cars, ped, main.t);
  // a street can change along its length: two-way, then one-way, then a mall. Each stretch long enough to matter (24 m of mall, 40 m otherwise) keeps its own cross section
  let runs = [];
  if (!mway && cars.length === 1 && !trams.length && row.length === 1) {
    for (const k of [...bins.keys()].sort((a, b) => a - b)) {
      const m = bins.get(k).find(m => m.kind === 'car');
      if (!m) continue;
      const p = m.tags.highway === 'pedestrian',
        [f, b] = lanes(m.tags),
        key = p
          ? 'mall'
          : isShared(m.tags)
            ? 'shared' + oneway(m.tags) * m.dir
            : m.dir > 0
              ? f + ',' + b
              : b + ',' + f,
        l = runs.at(-1);
      if (l?.key === key) {
        l.b = k * 8 + 4;
        l.m.push(m);
      } else runs.push({ key, ped: p, a: k * 8 - 4, b: k * 8 + 4, m: [m] });
    }
    for (let i; runs.length > 1 && (i = runs.findIndex(r => r.b - r.a < (r.ped ? 24 : 40))) >= 0; ) {
      const r = runs.splice(i, 1)[0],
        p = runs[i - 1],
        n = runs[i];
      if (p) p.b = r.b;
      else n.a = r.a;
      if (p && n && p.key === n.key) {
        p.b = n.b;
        runs.splice(i, 1);
      }
    }
    for (const r of runs) {
      const m = { ...r.m[r.m.length >> 1] };
      m.st = carriageway(m, left);
      r.strips = fit(m.st, [m], r.ped, m.tags);
    }
  }

  /* ---- the line of the street, its ends, and how far it really goes on ---- */
  const close = (p, r) =>
      roads
        .filter(w => !ids.has(w.id) && dist(w.p, ...p) < r)
        .reduce((m, w) => Math.max(m, roadWidth(w.t) / 2 + 0.1), 0),
    cut0 = close(line[0], 3),
    cut1 = close(line.at(-1), 3),
    E0 = cut0,
    E1 = P0.len - cut1,
    s0 = Math.max(E0, lo),
    s1 = Math.min(E1, hi),
    t0 = Math.max(E0, s0 - TAIL),
    t1 = Math.min(E1, s1 + TAIL);
  if (s1 - s0 < 45)
    return {
      error: `${name0 || 'That street'} is only ${Math.round(Math.max(0, s1 - s0))} m long here, too short to lay out. Try a longer street.`,
    };
  const cutAt = (a, b) => {
      const o = [];
      const n = Math.max(1, Math.round((b - a) / 6));
      for (let i = 0; i <= n; i++) o.push(P0.pos(a + ((b - a) * i) / n, shift));
      return o;
    },
    part3 = [
      t0 < s0 - 0.1 ? cutAt(t0, s0).slice(0, -1) : [],
      cutAt(s0, s1),
      t1 > s1 + 0.1 ? cutAt(s1, t1).slice(1) : [],
    ],
    eased = ease(part3.flat(), half + 4, true),
    n3 = part3[0].length,
    cutL = (a, b) => {
      const o =
        a === t0 && b === s0
          ? eased.slice(0, n3 + 1)
          : a === s0
            ? eased.slice(n3, n3 + part3[1].length)
            : eased.slice(n3 + part3[1].length - 1);
      return thin(o, 0.35).map(([x, z]) => ({ x: r1(x), z: r1(z) }));
    };
  const pts = cutL(s0, s1),
    tails = { a: s0 - t0 > 3 ? cutL(t0, s0).slice(0, -1) : [], b: t1 - s1 > 3 ? cutL(s1, t1).slice(1) : [] },
    path = makePath(pts, tails),
    L = path.len,
    ext = [r1(path.e0), r1(path.e1)];

  /* ---- side streets ---- */
  const arms = [[], []];
  for (const w of roads) {
    if (ids.has(w.id) || (w.t.bridge && w.t.bridge !== 'no') || w.t.highway === 'pedestrian') continue;
    const d = [];
    for (let i = 1; i < w.p.length; i++) {
      const a = w.p[i - 1],
        b = w.p[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.max(1, Math.ceil(l / 2));
      for (let k = i > 1 ? 1 : 0; k <= n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n,
          z = a[1] + ((b[1] - a[1]) * k) / n,
          q = path.nearest(x, z);
        d.push({ s: q.s, x: q.x, ok: q.d < 70 && Math.abs(q.d - Math.abs(q.x)) < 1.5 });
      }
    }
    const end = (i, v) =>
      i === 0 || i === d.length - 1
        ? roads.some(o => o !== w && o.n.includes(w.n[i ? w.n.length - 1 : 0])) && v
        : false;
    for (const k of [0, 1]) {
      const X = q => (k ? q.x : -q.x);
      for (let i = 0; i < d.length; i++)
        for (const e of [1, -1]) {
          const a = d[i],
            b = d[i + e];
          if (!b || !a.ok || !b.ok || !(X(a) <= half && X(b) > half)) {
            if (
              !(
                b &&
                end(i, 1) &&
                a.ok &&
                b.ok &&
                X(a) > half &&
                X(a) < half + 2 &&
                X(b) > X(a) &&
                i === (e > 0 ? 0 : d.length - 1)
              )
            )
              continue;
          }
          let j = i + e;
          while (d[j + e]?.ok && X(d[j]) < half + 14 && X(d[j + e]) > X(d[j])) j += e;
          const q = d[j],
            dx = X(q) - X(a);
          if (dx < 1) continue;
          const g = (q.s - a.s) / dx,
            s = a.s + (half - X(a)) * g;
          if (Math.abs(g) > 1.8 || s < -ext[0] + 8 || s > L + ext[1] - 8) continue;
          const slip = w => (cc === 'nz' || cc === 'au') && /_link$/.test(w.highway); // one meets the road it leads to right at the edge
          if (!arms[k].some(r => Math.abs(r.s - s) < 6 && slip(r.way) === slip(w.t)))
            arms[k].push({
              s,
              k: r2(g),
              cw: r1(Math.min(roadWidth(w.t), 22)),
              name: w.t.name || '',
              rank: rank(w.t),
              way: w.t,
              out: e,
            });
        }
    }
  }
  if (cc === 'nz' || cc === 'au') for (const k of [0, 1]) arms[k] = joinArms(arms[k], { oneway, lanes });
  const all = [],
    taken = new Set();
  for (const a of arms[0].sort((p, q) => p.s - q.s)) {
    const b = arms[1]
      .filter(q => !taken.has(q) && Math.abs(q.s - a.s) < (q.name && q.name === a.name ? 30 : 13))
      .sort(
        (p, q) =>
          Math.abs(p.s - a.s) -
          Math.abs(q.s - a.s) -
          (p.name === a.name ? 20 : 0) +
          (q.name === a.name ? 20 : 0),
      )[0];
    if (b) taken.add(b);
    all.push([a, b || null]);
  }
  for (const b of arms[1]) if (!taken.has(b)) all.push([null, b]);
  const cross = [],
    lo0 = P0.nearest(pts[0].x, pts[0].z).s;
  for (const [a, b] of all.sort(
    (p, q) =>
      Math.max(q[0]?.rank || 0, q[1]?.rank || 0) - Math.max(p[0]?.rank || 0, p[1]?.rank || 0) ||
      !!(q[0] && q[1]) - !!(p[0] && p[1]),
  )) {
    const on = [a, b].filter(Boolean),
      s = on.reduce((m, q) => m + q.s, 0) / on.length,
      p = path.pos(s, 0),
      lit = signals.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < half + 14),
      ex = q => (q.cw / 2) * Math.hypot(1, q.k),
      c0 = Math.min(...on.map(q => q.s - ex(q))),
      c1 = Math.max(...on.map(q => q.s + ex(q)));
    if ((ped && !runs.some(r => !r.ped)) || runs.some(r => r.ped && s + lo0 > r.a + 14 && s + lo0 < r.b - 14))
      continue; // no traffic through the middle of a mall
    const arm = (q, s) => q && { o: r1(q.s - s), k: q.k, cw: q.cw, ...(q.parts && { parts: q.parts }) },
      clash = cross.filter(
        c => c0 < c.c1 + (c.minor || !lit ? 8 : 20) && c1 > c.c0 - (c.minor || !lit ? 8 : 20),
      );
    if (clash.length) {
      const c = clash[0],
        k = a ? 'L' : 'R',
        n0 = Math.min(c0, c.c0),
        n1 = Math.max(c1, c.c1);
      if (on.length > 1 || clash.length > 1 || c[k] || n1 - n0 > 34) continue;
      c[k] = arm(on[0], c.s);
      c.cw = Math.max(c.cw, on[0].cw);
      c.c0 = n0;
      c.c1 = n1;
      if (lit) delete c.minor;
      continue;
    } // streets a little out of line share one junction
    cross.push({
      id: id(),
      s,
      u: s / L,
      cw: Math.max(...on.map(q => q.cw)),
      name: on.map(q => q.name).find(Boolean) || 'Side street',
      ...(lit ? {} : { minor: 1 }),
      L: arm(a, s),
      R: arm(b, s),
      c0,
      c1,
    });
  }
  cross.sort((a, b) => a.u - b.u);
  markRounds(cross, round.list, path, L);
  const ends = cross.map(c => [c.c0, c.c1]);
  if (cars.length > 1 && (cc === 'nz' || cc === 'au'))
    shutAt(
      cross,
      roads.filter(w => !ids.has(w.id)),
      path,
    );
  for (const c of cross) {
    delete c.c0;
    delete c.c1;
    delete c.s;
  }

  /* ---- the surroundings ---- */
  const through = cars.reduce((n, c) => n + c.lanes[0] + c.lanes[1], 0),
    rd = p => p.map(q => [r1(q[0]), r1(q[1])]),
    geo = {
      v: 1,
      lat,
      lon,
      cc,
      name: plain(name0) || name || 'Unnamed street',
      place,
      half: r2(half),
      roads: [],
      bld: [],
      trees: [],
      green: green.map(g => ({ p: rd(thin(g.p, 0.3)), ...(g.wood ? { wood: 1 } : {}) })),
      ...keepSea(coast, piers),
      water: water.map(g => ({ p: rd(thin(g.p, 0.5)) })),
      lots: lots.map(g => ({
        k: g.k,
        ...(g.use ? { use: g.use } : {}),
        ...(g.side ? { side: 1 } : {}),
        p: rd(thin(g.p, 0.5)),
      })),
      ...(fuel.length
        ? { fuel: fuel.map(g => ({ at: rd([g.at])[0], ...(g.p ? { p: rd(thin(g.p, 0.3)) } : {}) })) }
        : {}), // petrol stations
      ...(calm.length ? { calm: calm.map(q => ({ ...q, at: rd([q.at])[0] })) } : {}),
      ...(yards.length ? { yards: rd(yards) } : {}), // where cars are sold
      ...(stops.length
        ? { stops: stops.map(({ at, t }) => ({ at: rd([at])[0], ...has(t, 'shelter', 'bench', 'bin') })) }
        : {}), // where buses stop
      ...(decks.length ? { decks: decks.map(p => rd(thin(p, 0.5))) } : {}), // where cars park on a roof
      ...(roofs.length ? { roofs: roofs.map(p => rd(p)) } : {}), // on posts, with nothing under them
      road: rank(main.t) >= 6 || through >= 4 ? 'big' : rank(main.t) >= 3 ? 'through' : 'local', // for js/area.js
      heights: null,
    };
  const flown = kiwi && !mway ? ways.filter(w => ids.has(w.id) && w.t.bridge && w.t.bridge !== 'no') : [];
  if (flown.length) geo.decks = flown.map(w => rd(thin(w.p, 0.15))); // where the street is a bridge itself
  if (flown.length && below.length) {
    const near = below
      .map(q => ({ ...q, p: rd(thin(q.p, 0.15)) }))
      .filter(q => geo.decks.some(d => d.some(v => dist(q.p, ...v) < 260)));
    if (near.length) geo.below = near;
  }
  for (const w of ways) {
    if (hidden(w.t)) continue;
    const h = w.t.highway,
      k = rank(w.t)
        ? h === 'pedestrian'
          ? 'ped'
          : 'car'
        : h === 'service'
          ? 'svc'
          : /^(footway|path|cycleway|steps)$/.test(h) &&
              !/sidewalk|crossing|link/.test(w.t.footway || '') &&
              !/crossing/.test(w.t.path || w.t.cycleway || '')
            ? 'path'
            : '';
    if (!k) continue;
    const [f, b] = lanes(w.t);
    geo.roads.push({
      p: rd(thin(w.p, 0.15)),
      w: r1(Math.min(30, k === 'path' ? 2 : roadWidth(w.t))),
      k,
      ...(f && b && k === 'car' && rank(w.t) > 1 ? { mid: 1 } : {}),
      ...((cc === 'nz' || cc === 'au') && isSlip(w.t, oneway, lanes) ? { slip: 1, w: SLIP } : {}),
      ...(mway && h === 'motorway_link' && !(w.t.bridge && w.t.bridge !== 'no')
        ? { slip: 2, w: r1((f + b) * LANE + 2.4) }
        : {}),
      ...(k === 'car' ? { rank: rank(w.t) } : {}),
      ...(/^motorway/.test(h) && (cc === 'nz' || cc === 'au') ? { fast: 1, ...places(w.t.destination) } : {}), // no footpaths beside it
      ...(kiwi && h === 'motorway_link' ? { link: 1 } : {}),
      ...(kiwi && w.t.bridge && w.t.bridge !== 'no' && !ids.has(w.id)
        ? { bridge: Math.max(1, +w.t.layer || 1) }
        : {}),
      ...(oneway(w.t) && k !== 'path' ? { one: oneway(w.t) } : {}), // 1 the way it is drawn, -1 against it
      ...(w.t.service === 'parking_aisle' ? { aisle: 1 } : {}),
      ...(/^drive.through$/.test(w.t.service || '') ? { thru: 1 } : {}),
    });
  }
  const level = t => {
      const h = num(t.height),
        l = +t['building:levels'];
      return { lv: l > 0 ? Math.max(1, Math.round(l)) : 0, h: h > 2 ? h : 0 };
    },
    known = [];
  for (const b of walls) {
    Object.assign(b, level(b.t));
    const c = box(b.r);
    b.c = [c.x, c.z];
    b.house = /^(house|detached|semidetached_house|bungalow|terrace)$/.test(b.t.building);
    if (b.lv || b.h) known.push(b);
  }
  const typical = known.length ? med(known.map(b => b.lv || b.h / 3.3)) : 0;
  let hash = s => {
    const x = Math.sin(s[0] * 12.9 + s[1] * 78.2) * 43758.5;
    return x - Math.floor(x);
  };
  // a place to eat with a drive-through lane round it
  const thru = ways.filter(w => /^drive.through$/.test(w.t.service || ''));
  const byLane = b =>
    shops.some(p => p.sells === 'fast_food' && inside(b.r, ...p)) &&
    thru.some(w => w.p.some(p => dist([...b.r, b.r[0]], ...p) < 7));
  for (const b of walls) {
    const q = b.q.reduce((m, p) => (Math.abs(p.x - shift) < Math.abs(m.x - shift) ? p : m)),
      shop =
        /^(retail|commercial|supermarket|kiosk)$/.test(b.t.building) ||
        !!b.t.shop ||
        shops.some(
          p =>
            Math.abs(p[0] - b.c[0]) < 45 &&
            Math.abs(p[1] - b.c[1]) < 45 &&
            (inside(b.r, ...p) || dist([...b.r, b.r[0]], ...p) < 2.5),
        ),
      small = /^(garage|garages|shed|hut|greenhouse|kiosk|toilets)$/.test(b.t.building) || b.A < 32;
    let sure = b.lv || b.h ? 1 : 0,
      lv = b.lv || (b.h ? Math.max(1, Math.round((b.h - 0.6) / 3.3)) : 0);
    if (!lv) {
      if (small) lv = 1;
      else {
        const n = known
          .filter(
            k => Math.hypot(k.c[0] - b.c[0], k.c[1] - b.c[1]) < 130 && k.A > b.A * 0.35 && k.A < b.A * 3,
          )
          .map(k => k.lv || Math.round(k.h / 3.3))
          .sort((p, v) => p - v);
        lv =
          n.length > 3
            ? n[Math.min(n.length - 1, (n.length * (0.2 + hash(b.c) * 0.6)) | 0)]
            : b.house
              ? b.A > 90
                ? 1 + (hash(b.c) > 0.6)
                : 2
              : shop
                ? 2
                : typical && known.length > 12
                  ? Math.round(typical)
                  : b.A > 900
                    ? 2
                    : b.A < 260
                      ? 1 + (hash(b.c) > 0.5)
                      : 2;
      }
    }
    lv = Math.min(lv, 70);
    geo.bld.push({
      p: rd(thin([...b.r, b.r[0]], 0.25).slice(0, -1)),
      lv,
      ...(b.h ? { h: r1(b.h) } : {}),
      ...(sure ? { k: 1 } : {}),
      ...(shop ? { shop: 1 } : {}),
      ...(/^~?\d{4}/.test(b.t.start_date || '') ? { yr: +b.t.start_date.match(/\d{4}/)[0] } : {}),
      ...(useOf(b.t) ? { use: useOf(b.t) } : {}),
      ...(b.t.building === 'supermarket' ||
      b.t.shop === 'supermarket' ||
      (b.A > 500 && shops.some(p => p.sells === 'supermarket' && inside(b.r, ...p)))
        ? { sells: 'food' }
        : b.t.building === 'parking' || (b.t.amenity === 'parking' && /multi-storey/.test(b.t.parking || ''))
          ? { sells: 'park' }
          : b.A < 900 &&
              (b.t.amenity === 'fast_food' || b.t.drive_through === 'yes' || (b.A > 130 && byLane(b)))
            ? { sells: 'fast' }
            : {}),
      ...(b.house || small ? { home: 1 } : {}),
    });
  }
  geo.bld = geo.bld.filter(b => b.p.length > 2);
  if (cc === 'nz' || cc === 'au') geo.roads.push(...turningHeads(geo));
  for (const t of trees) {
    const q = path.nearest(...t);
    if (Math.abs(q.x) > half + 0.6 || q.d > half + 0.6) geo.trees.push([r1(t[0]), r1(t[1])]);
  }

  const plainS = l => l.map(q => ({ t: q.t, w: q.w, d: q.d })),
    secs = []; // one cross section, or one at each end of every stretch, just clear of the junction where it changes
  const meets = ends.map((c, i) => ({ s: (c[0] + c[1]) / 2, hw: (c[1] - c[0]) / 2, minor: cross[i].minor }));
  if (kiwi)
    runs = throughRuns(
      runs,
      meets.filter(c => !c.minor).map(c => ({ s: c.s + lo0, hw: c.hw })),
    );
  const usual = s => plainS((runs.find(r => s + lo0 < r.b) || runs.at(-1) || { strips: today }).strips),
    along = s => (bins.get(Math.round((s + lo0) / 8)) || []).filter(m => m.kind === 'car'),
    turns = kiwi && turningSections({ usual, cross: meets, L, ways: along, left, read: { oneway, lanes } });
  if (runs.length > 1)
    runs.forEach((r, i) => {
      const edge = (v, e) => {
          const c = ends.find(c => v > c[0] - 14 && v < c[1] + 14);
          return c ? c[e > 0 ? 1 : 0] + e * 3 : v + e * 6;
        },
        put = s =>
          secs.push({ id: id(), u: Math.min(0.995, Math.max(0.005, s / L)), strips: plainS(r.strips) });
      if (i) put(edge(r.a - lo0, 1));
      if (i < runs.length - 1) put(edge(r.b - lo0, -1));
    });
  else if (run?.list.length > 1)
    for (const q of run.list)
      secs.push({
        id: id(),
        u: Math.min(1, Math.max(0, (q.s - lo0) / L)),
        strips: plainS(q.strips),
        even: 1,
      });
  else if (!turns) secs.push({ id: id(), u: 0.5, strips: plainS(usual(0)) });
  for (const q of turns || []) {
    const u = Math.min(0.999, Math.max(0.001, q.s / L));
    secs.push({ id: id(), u, strips: plainS(q.strips) });
  }
  secs.sort((a, b) => a.u - b.u);
  const us = cc === 'us' || cc === 'ca',
    nz = cc === 'nz' || cc === 'au';
  const st = {
    v: 1,
    name: (plain(name0) || name || 'Street').slice(0, 40),
    ...(us ? {} : { place: 'auckland' }),
    drive: left ? 'left' : 'right',
    seed: 7,
    pts,
    tails,
    cross,
    active: 'before',
    ver: { before: secs, after: secs.map(q => ({ ...q, id: id(), strips: q.strips.map(t => ({ ...t })) })) },
    build: { L: { mix: 'real', min: 2, max: 24 }, R: { mix: 'real', min: 2, max: 24 } },
    sun: 0.3,
    busy: homes ? 0.08 : 0.5,
  };
  const near = geo.bld.filter(b =>
    b.p.some(p => {
      const q = path.nearest(...p);
      return q.s > 0 && q.s < L && Math.abs(q.x) < half + 12;
    }),
  );
  return {
    st,
    geo,
    info: {
      name: geo.name,
      width: W,
      length: Math.round(L),
      measured: !!(face[0].real && face[1].real),
      lanes: today.filter(q => /lane|bus/.test(q.t)).length,
      oneway: !!oneway(main.t) && cars.length === 1,
      ped,
      buildings: geo.bld.length,
      front: near.length,
      frontKnown: near.filter(b => b.k).length,
      known: known.length,
      nz,
      line: [...tails.a, ...pts, ...tails.b],
      core: pts,
      cross: cross.length,
      trees: trees.length,
    },
  };
}
