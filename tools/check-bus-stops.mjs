// Bus stops from the map: a box clear of corners with nobody parked in it, a sign, and a shelter only where there is room for it.
import './assets.mjs';
const { generate } = await import('../js/generate.js');
const { resolve } = await import('../js/model.js');
const { addPlace } = await import('../js/real/store.js');
const { readPlace } = await import('../js/real/osm.js');
const { kerbAt } = await import('../js/places/auckland-signage.js');
const { isCar } = await import('../js/fleet.js');

let bad = 0;
const ok = (v, m) => {
  if (!v) {
    bad++;
    console.log('FAIL', m);
  }
};
const at = { lat: -36.85, lon: 174.76 };
const LAT = 1 / 111320;
const LON = LAT / Math.cos((at.lat * Math.PI) / 180);
const geo = (e, n) => ({ lat: at.lat + n * LAT, lon: at.lon + e * LON });
let id = 1;
const nodes = new Map(); // ways that meet share a node, as on the map
const node = p => nodes.get(p.join()) ?? (nodes.set(p.join(), id), id++);
const way = (tags, ...p) => ({ type: 'way', id: id++, tags, nodes: p.map(node), geometry: p.map(q => geo(...q)) });
const stop = (e, n, tags = {}) => ({ type: 'node', id: id++, ...geo(e, n), tags: { highway: 'bus_stop', ...tags } });
const all = { shelter: 'yes', bench: 'yes', bin: 'yes' };
/** a street running east, 300 m long, with houses wide metres from its middle, and one side street to the north */
const build = (wide, cc = 'nz') => {
  const els = [
    way({ highway: 'secondary', name: 'Test Road', lanes: '2', 'parking:both': 'lane' }, [-260, 0], [0, 0], [60, 0], [260, 0]),
    way({ highway: 'residential', name: 'Side Street' }, [60, 0], [60, 120]),
    stop(-60, 7.5, all),
    stop(-20, -7.5),
    stop(66, 7.5, all), // at the mouth of the side street
    stop(-20, 60, all), // not on this street
  ];
  for (let e = -240; e < 240; e += 16)
    for (const d of [1, -1]) if (d < 0 || Math.abs(e + 7 - 60) > 18) els.push(way({ building: 'yes' }, [e, d * wide], [e + 14, d * wide], [e + 14, d * (wide + 12)], [e, d * (wide + 12)], [e, d * wide]));
  const r = readPlace(els, { ...at, cc });
  r.st.real = addPlace('check-stops-' + id, r.geo);
  r.st.active = 'before';
  const R = resolve(r.st);
  return { R, o: generate(R), geo: r.geo };
};
const places = (o, R, k) => {
  const m = o.inst[k]?.m || [];
  return Array.from({ length: m.length / 16 }, (_, i) => R.path.nearest(m[i * 16 + 12], m[i * 16 + 14]));
};
const wide = build(14);
const { R, o } = wide;
ok(wide.geo.stops.length === 4, 'the map gives four stops');
ok(R.stops.length >= 2 && R.stops.length <= 3, `${R.stops.length} of them are on the street`);
ok(new Set(R.stops.map(q => q.side)).size === 2, 'on both sides');
for (const q of R.stops) {
  ok(R.cross.every(c => q.b < c.s - c.hw - 3.9 || q.a > c.s + c.hw + 3.9), `the box from ${q.a} to ${q.b} is clear of corners`);
  ok(q.way === -q.side, 'buses keep left');
  const k = Object.keys(o.inst).filter(isCar);
  const inside = k.flatMap(n => places(o, R, n)).filter(p => p.s > q.a && p.s < q.b && p.x * q.side > 0 && Math.abs(kerbAt(R, p.s, q.side).x - p.x) < 2);
  ok(!inside.length, `${inside.length} cars parked in a bus stop`);
}
const S = places(o, R, 'shelternz');
ok(S.length >= 1, 'a wide footway has a shelter');
for (const p of S) ok(Math.abs(p.x) > Math.abs(kerbAt(R, p.s, Math.sign(p.x)).x) + 1, 'and it stands off the kerb');
ok(o.mesh.aklpaint && o.mesh.yellow, 'the box is painted');
const tight = build(8.6);
ok(tight.R.stops.length && !places(tight.o, tight.R, 'shelternz').length, 'a narrow footway has none');
ok(!build(14, 'us').R.stops.length, 'other countries mark theirs in their own way');
console.log(bad ? `bus stops: ${bad} problems` : 'bus stops ok');
if (bad) process.exit(1);
