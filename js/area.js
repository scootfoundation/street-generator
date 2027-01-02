// What kind of area a place is, worked out from its map data, so that a suburb gets houses and an industrial estate gets sheds.
// This is the one file that answers it: everything else reads R.area (on the view, view.S.area). It says what the land beside the
// road is for; js/where.js says which city and country it is in, and both can be asked together.
//
//   R.area.kind             the whole street: one of KINDS
//   R.area.beside(s, side)  one side of it (-1 left, 1 right), s metres along
//   R.area.at(x, z)         any spot, in metres from the middle of the map
//   R.area.share(kind)      how much of both sides of the street is of that kind, 0 to 1
//   R.area.road             the street itself: 'big' (a state highway, or four lanes and up), 'through' or 'local'
//   R.area.quiet            a back street of houses: few cars, hardly anyone on foot, no bus and no centre line
//
// To label an asset with the kinds of area it suits, add @suburb and so on to its line in js/suits/.
// tools/check-area.mjs builds a small town with each kind in it: add to it when a real place comes out wrong.
import { area, inside } from './real/geom.js';

export { KINDS } from './suits/kinds.js';

/** central Auckland, [lon, lat], inside the ring of motorways */
const CENTRAL = [
  [174.7475, -36.842],
  [174.757, -36.836],
  [174.772, -36.84],
  [174.7835, -36.8445],
  [174.78, -36.853],
  [174.7685, -36.864],
  [174.759, -36.8615],
  [174.7515, -36.857],
  [174.753, -36.851],
];
/** the same in metres from a place's pin, where that is near enough to see it */
export function centralRing(geo) {
  const kx = 111320 * Math.cos((geo.lat * Math.PI) / 180);
  const p = CENTRAL.map(([lon, lat]) => [(lon - geo.lon) * kx, (geo.lat - lat) * 110540]);
  return p.some(q => Math.hypot(...q) < 4000) ? p : null;
}
const TALL = 4, // storeys
  HALL = 4000, // m² under one roof: a mall or a barn of a shop
  YARD = 15000; // m² of shopping land from which a car park makes it a mall

const middle = p => p.reduce((m, q) => [m[0] + q[0] / p.length, m[1] + q[1] / p.length], [0, 0]);

/** a lookup of everything the map says about what land is used for */
function readLand(geo) {
  const kx = 111320 * Math.cos((geo.lat * Math.PI) / 180),
    central = ([x, z]) => inside(CENTRAL, geo.lon + x / kx, geo.lat - z / 110540),
    bld = geo.bld.map(b => ({ ...b, c: middle(b.p), A: Math.abs(area(b.p)) })),
    parks = (geo.lots || []).filter(l => l.k === 'parking').map(l => ({ c: middle(l.p), A: Math.abs(area(l.p)) })),
    high = bld.filter(b => b.k && b.lv >= TALL),
    near = (list, x, z, r) => list.filter(b => Math.abs(b.c[0] - x) < r && Math.abs(b.c[1] - z) < r);
  const lots = (geo.lots || [])
    .filter(l => l.use)
    .map(l => {
      const xs = l.p.map(p => p[0]),
        zs = l.p.map(p => p[1]),
        A = Math.abs(area(l.p)),
        on = list => list.filter(b => inside(l.p, ...b.c)),
        halls = on(bld),
        mall =
          l.use === 'retail' &&
          (halls.some(b => b.use === 'mall' || b.A > HALL) || (A > YARD && on(parks).reduce((a, p) => a + p.A, 0) > A * 0.25));
      return {
        p: l.p,
        A,
        box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
        kind: mall ? 'mall' : { retail: 'shops', commercial: 'offices', industrial: 'industrial' }[l.use],
      };
    })
    .sort((a, b) => a.A - b.A); // the smallest piece of land round a spot says most about it
  return (x, z) => {
    const lot = lots.find(({ box, p }) => x >= box[0] && x <= box[1] && z >= box[2] && z <= box[3] && inside(p, x, z))?.kind;
    if (lot === 'industrial' || lot === 'mall') return lot;
    if (central([x, z]) || near(high, x, z, 150).length > 5) return 'centre';
    if (lot) return lot;
    const by = near(bld, x, z, 40),
      most = use => by.filter(b => b.use === use).length > by.length / 2;
    if (by.some(b => b.use === 'mall')) return 'mall';
    if (most('industrial')) return 'industrial';
    if (most('office')) return 'offices';
    return by.filter(b => b.shop).length > Math.max(1, by.length / 3) ? 'shops' : 'suburb';
  };
}

/** R: a street as resolve() lays it out. geo: its map data, or nothing for one that is made up */
export function areaOf({ path, L, bl, where }, geo) {
  const deep = 12; // metres in from the building line, to be well inside the land beside the road
  let land, votes;
  const at = (x, z) => {
    if (geo) return (land ||= readLand(geo))(x, z);
    if (!where.nzKit) return 'centre';
    return path.nearest(x, z).d < bl + 45 ? 'shops' : 'suburb'; // a made-up Auckland street: shops, and houses behind them
  };
  const beside = (s, side) => (geo ? at(...path.pos(s, side * (bl + deep))) : where.nzKit ? 'shops' : 'centre'); // also past the ends of a made-up street
  const count = () => {
    if (votes) return votes;
    votes = {};
    for (let s = 10; s < L; s += 20)
      for (const side of [-1, 1]) {
        const k = beside(s, side);
        votes[k] = (votes[k] || 0) + 1;
      }
    return votes;
  };
  return {
    at,
    beside,
    road: !geo ? 'through' : geo.road || 'local',
    get quiet() {
      return this.road === 'local' && this.kind === 'suburb';
    },
    get kind() {
      const all = count();
      return Object.keys(all).sort((a, b) => all[b] - all[a])[0] || at(0, 0);
    },
    share(kind) {
      const all = count();
      return (all[kind] || 0) / (Object.values(all).reduce((a, n) => a + n, 0) || 1);
    },
  };
}
