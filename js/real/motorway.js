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
      const gap = Math.max(BARRIER + 2 * INNER[0], c.a - C[i - 1].b);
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
    S.push(...c.strips);
  });
  put('shoul', SHOULDER);
  put('mverge', VERGE);
  const x0 = C[0].a - SHOULDER - VERGE;
  return { strips: S, x0, x1: x0 + S.reduce((n, q) => n + q.w, 0) };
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
