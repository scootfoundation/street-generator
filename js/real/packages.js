// Packages: what to put on a street (trams, buses, bikes, trees, tables), laid out to fit the width it really has.
// No DOM and no renderer. Widths in metres.
import { id, resolve } from '../model.js';
import { isMotorway } from '../places/auckland-motorway-types.js';
import { motorwayProposal } from './motorway.js';
import { turningSections } from './turning.js';
export const PACKS = {
  tram: {
    name: 'Light rail street',
    note: 'Trams in the middle, bikes and planting either side, no through traffic',
    o: { transit: 'tram', cars: 0, bike: 2, green: 1 },
  },
  tramcars: {
    name: 'Light rail with traffic',
    note: 'Trams in the middle, one traffic lane each way, or two where the road is wide',
    o: { transit: 'tram', cars: 1, bike: 0, green: 1 },
  },
  bus: {
    name: 'Bus corridor',
    note: 'A bus lane and a traffic lane each way, with boarding islands. Wide roads keep two traffic lanes',
    o: { transit: 'bus', cars: 1, bike: 2, green: 1 },
  },
  busway: {
    name: 'Busway',
    note: 'Two bus tracks in the middle with a station, for wide roads. Traffic and bikes either side',
    o: { transit: 'busway', cars: 1, bike: 2, green: 1 },
  },
  bike: {
    name: 'Protected bike lanes',
    note: 'Planted buffers between bikes and traffic',
    o: { transit: '', cars: 1, bike: 2, green: 1 },
  },
  leafy: {
    name: 'Leafy main street',
    note: 'Trees and planting, tables at the kerb, some parking',
    o: { transit: '', cars: 1, bike: 0, green: 2, dine: 1, park: 1 },
  },
  people: {
    name: 'Car-free high street',
    note: 'Plazas, trees and a path for bikes',
    o: { transit: '', cars: 0, bike: 1, green: 2, dine: 1 },
  },
};
const r2 = v => Math.round(v * 100) / 100,
  sum = a => a.reduce((n, q) => n + q.w, 0);

/** One cross section W metres wide. oneway: 0, or 1 / -1 for the direction of travel. ways: lanes
 *  each way today, as a wide road keeps two of them where there is room. median: the strip to put between them. Returns { strips, missing: [what did not fit] }. */
export function fit(W, o, { left, oneway = 0, stop = false, ways = 1, median = 'green' }) {
  const missing = [],
    minF = W < 9 ? 1.5 : W < 13 ? 1.8 : 2.2,
    A = { dl: left ? 1 : -1, dr: left ? -1 : 1 },
    has = {};
  let free = W - 2 * minF;
  const take = (k, w, label) => {
    if (w <= free + 1e-6) {
      free -= w;
      has[k] = w;
      return true;
    }
    if (label && !missing.includes(label)) missing.push(label);
    return false;
  };
  if (o.transit === 'tram') {
    take('tram', 6.6, 'light rail');
    if (stop && !take('plat', 3)) return null;
  }
  if (o.transit === 'bus') {
    if (oneway) take('bus1', 3.3, 'a bus lane');
    else
      take('bus2', 6.6, 'bus lanes') ||
        (take('bus1', 3.3) &&
          missing.push('the second bus lane') &&
          missing.splice(missing.indexOf('bus lanes'), 1));
  }
  const busway = o.transit === 'busway' && !oneway;
  if (busway) {
    take('way', 7, 'a busway') && take('kerbs', stop ? 6 : 2, 'a busway');
    if (stop && !has.kerbs) return null;
  } else if (o.transit === 'busway') take('bus1', 3.3, 'a bus lane');
  if (o.cars) {
    if (oneway) take('car1', 3, 'a traffic lane');
    else
      take('car2', 6, 'traffic lanes') ||
        (take('car1', 3.2) && (missing[missing.indexOf('traffic lanes')] = 'two-way traffic'));
  }
  if (stop && o.transit === 'bus' && (has.bus1 || has.bus2)) {
    if (!take('isl', has.bus2 ? 4.8 : 2.4)) return null;
  }
  if (has.way && has.car2 && ways > 1) take('car4', 6.2); // a busway is for a road that stays a big road
  if (o.bike) {
    const sep = o.bike > 1;
    take('bike', sep && !has.isl ? 4.4 : 3.2, 'bike lanes') ||
      (take('bike2', sep ? 3.6 : 3) && (missing[missing.indexOf('bike lanes')] = 'bike lanes on both sides'));
  }
  if (o.green) take('tree', 2.8) || take('tree1', 1.4, 'trees');
  if (o.green > 1) take('bed', 3, 'planting beds');
  if (o.dine)
    take('dine2', has.car1 || has.car2 ? 4.4 : 6) ||
      take('dine1', has.car1 || has.car2 ? 2.2 : 3, 'outdoor tables');
  if (o.park) take('park2', 4.2) || take('park1', 2.1, 'parking');
  if (has.car2 && ways > 1 && !has.car4) take('car4', 6.2);
  // share out what is left: comfortable footways first, then trees, then plaza or more footway
  const give = max => {
    const g = Math.min(free, max);
    free -= g;
    return g;
  };
  let foot = minF * 2 + give(Math.max(0, 7 - 2 * minF)),
    tree = has.tree ? has.tree + give(1) : has.tree1 || 0,
    bed = has.bed ? has.bed + give(1.4) : 0,
    sep = has.bike ? (o.bike > 1 && !has.isl ? 1.2 + (o.green ? give(1.6) : 0) : 0) : 0,
    lane = give(has.car2 ? 0.5 : has.car1 ? 0.2 : 0);
  foot += give(3);
  const mid2 = has.car4 && !has.tram && !has.way && !has.isl && free > 2 ? give(8) : 0;
  const wide = free > 5 ? give(Math.min(free, 12)) : 0;
  foot += free;
  free = 0;
  const side = k => {
    // from the building outwards
    const d = oneway || (k ? A.dr : A.dl),
      s = [{ t: 'foot', w: foot / 2, d: 1 }],
      on = k ? 1 : 0,
      kerbside = left ? 0 : 1;
    if (wide) s.push({ t: o.dine ? 'plaza' : 'furn', w: wide / 2, d: 1 });
    const veh = has.car1 || has.car2;
    if (!veh && (has.dine2 || (has.dine1 && on !== kerbside))) s.push({ t: 'plaza', w: 3, d: 1 });
    if (tree && (has.tree || on === kerbside)) s.push({ t: 'furn', w: has.tree ? tree / 2 : tree, d: 1 });
    if (bed) s.push({ t: 'green', w: bed / 2, d: 1 });
    if (has.bike) {
      s.push({ t: 'bike', w: 1.6 + (o.bike > 1 && has.isl ? 0 : 0), d: k ? A.dr : A.dl });
      if (sep) s.push({ t: o.green ? (sep / 2 >= 0.8 ? 'green' : 'med') : 'buf', w: sep / 2, d: 1 });
    }
    if (has.bike2 && on !== kerbside) {
      const w = o.bike > 1 ? 1.5 : 1.5;
      s.push({ t: 'bike', w, d: k ? A.dl : A.dr }, { t: 'bike', w, d: k ? A.dr : A.dl });
      if (o.bike > 1) s.push({ t: 'med', w: 0.6, d: 1 });
    }
    if (veh && (has.dine2 || (has.dine1 && on !== kerbside))) s.push({ t: 'dine', w: 2.2, d: 1 });
    if (has.park2 || (has.park1 && on === kerbside)) s.push({ t: 'park', w: 2.1, d });
    if (has.isl && (has.bus2 || on === kerbside)) s.push({ t: 'stop', w: 2.4, d: 1 });
    if (has.bus2 || (has.bus1 && on === kerbside)) s.push({ t: 'bus', w: 3.3, d });
    if (has.car2) s.push({ t: 'lane', w: 3 + lane / 2, d });
    if (has.car4) s.push({ t: 'lane', w: 3.1, d });
    return s;
  };
  const L = side(0),
    Rr = side(1).reverse(),
    mid = [];
  if (has.car1) mid.push({ t: 'lane', w: has.car1 + lane, d: oneway || A.dr });
  if (mid2) mid.push({ t: median, w: mid2, d: 1 });
  if (has.way) {
    // people wait on the outside of each bus lane, where the doors are
    const K = has.kerbs && { t: stop ? 'stop' : 'green', w: has.kerbs / 2, d: 1 },
      B = d => ({ t: 'bus', w: 3.5, d });
    mid.push(...(K ? [K] : []), B(A.dl), B(A.dr), ...(K ? [{ ...K }] : []));
  }
  if (has.tram) {
    const T = d => ({ t: 'track', w: 3.3, d });
    mid.push(T(A.dl), ...(has.plat ? [{ t: 'plat', w: 3, d: 1 }] : []), T(A.dr));
  }
  let s = [...L, ...mid, ...Rr].map(q => ({ ...q, w: r2(q.w) }));
  s[0].w = r2(s[0].w + W - sum(s));
  return { strips: s, missing };
}

const count = (strips, t, d) => strips.filter(q => t.test(q.t) && q.d === d).length;

/** Put a package on a street as its proposed version, with a stop near the middle where there is room. Returns what did not fit. */
export function apply(st, geo, o) {
  const R = resolve({ ...st, active: 'before' }),
    { L } = R,
    was = R.secs,
    mall = q => !q.strips.some(t => /lane|bus|track|park/.test(t.t)),
    W = r2(sum(was[0].strips)),
    dirs = new Set(was.flatMap(q => q.strips.filter(q => /lane|bus/.test(q.t)).map(q => q.d))),
    lanes = d => was[0].strips.filter(q => q.t === 'lane' && q.d === d).length,
    ctx = {
      left: st.drive === 'left',
      oneway: dirs.size === 1 ? [...dirs][0] : 0,
      ways: Math.min(lanes(1), lanes(-1)),
      ...(was[0].strips.some(q => q.t === 'gmed') && { median: 'gmed' }),
    },
    main = fit(W, o, ctx),
    sec = (s, strips) => ({ id: id(), u: s / L, strips: strips.map(q => ({ ...q })) });
  let out = [sec(L / 2, main.strips)];
  if (isMotorway(R)) return motorwayProposal(st, o);
  const notes = main.missing.slice();
  const runs =
      o.transit &&
      !notes.includes('light rail') &&
      !notes.includes('a bus lane') &&
      !notes.includes('a busway')
        ? [0, ...R.cross.filter(c => c.s > 0 && c.s < L).flatMap(c => [c.s - c.hw, c.s + c.hw]), L]
        : [],
    need = o.transit === 'tram' ? 50 : 40;
  let best = null;
  for (let i = 0; i < runs.length; i += 2)
    if (runs[i + 1] - runs[i] > need) {
      const m = (runs[i] + runs[i + 1]) / 2;
      if (!best || Math.abs(m - L / 2) < Math.abs(best.m - L / 2)) best = { a: runs[i], b: runs[i + 1], m };
    }
  if (runs.length) {
    const s = best && fit(W, o, { ...ctx, stop: true });
    if (s) {
      const a = Math.max(best.a + 3, 2),
        b = Math.min(best.b - 3, L - 2),
        prev = R.cross.filter(c => c.s < best.a + 1 && c.s > 0).at(-1),
        next = R.cross.find(c => c.s > best.b - 1 && c.s < L);
      out = [
        ...(prev ? [sec(Math.max(1, prev.s - prev.hw - 3), main.strips)] : []),
        sec(a, s.strips),
        sec(b, s.strips),
        ...(next ? [sec(Math.min(L - 1, next.s + next.hw + 3), main.strips)] : []),
      ];
    } else notes.push('a stop');
  }
  // turning lanes at the lights stay where the road has them today, but not across tracks in the middle, nor in the block with the stop
  if (!/tram|busway/.test(o.transit || '')) {
    const [a, b] = out.length > 1 ? [best.a, best.b] : [1, 0],
      T = turningSections({
        usual: () => main.strips.map(q => ({ ...q })),
        cross: R.cross.filter(c => c.s > 0 && c.s < L),
        L,
        ways: s => [{ tags: { s }, dir: 1 }],
        left: ctx.left,
        read: {
          oneway: () => 0,
          lanes: t =>
            [1, -1].map(
              d => count(main.strips, /^(lane|bus)$/, d) + Math.min(1, count(R.layout(t.s), /^turn$/, d)),
            ),
        },
      });
    // where there is no room, one of the lanes going ahead would have become the turning lane
    const ahead = l => Math.min(count(l, /^lane$/, 1), count(l, /^lane$/, -1)),
      fits = (T || []).every(q => ahead(q.strips) >= ahead(main.strips));
    for (const q of fits ? T || [] : [])
      if (q.s > 1 && q.s < L - 1 && (q.s < a - 2 || q.s > b + 2)) out.push(sec(q.s, q.strips));
  }
  // a stretch that is a mall today stays free of traffic: trams may run through it, other packages leave it as it is
  if (o.cars && was.some(mall) && !was.every(mall))
    for (let i = 0; i < was.length; i++)
      if (mall(was[i])) {
        let j = i;
        while (was[j + 1] && mall(was[j + 1])) j++;
        const a = i ? was[i].s : -1,
          b = j < was.length - 1 ? was[j].s : L + 1,
          strips = o.transit === 'tram' ? fit(W, { ...o, cars: 0 }, ctx).strips : was[i].strips,
          edge = [];
        if (i) edge.push(sec(Math.max(1, was[i - 1].s), main.strips), sec(a, strips));
        if (j < was.length - 1) edge.push(sec(b, strips), sec(Math.min(L - 1, was[j + 1].s), main.strips));
        const A = i ? was[i - 1].s : -1,
          B = j < was.length - 1 ? was[j + 1].s : L + 1;
        out = [...out.filter(q => q.u * L < A - 1 || q.u * L > B + 1), ...edge];
        i = j;
      }
  st.ver.after = out.sort((a, b) => a.u - b.u);
  st.active = 'after';
  return notes;
}
