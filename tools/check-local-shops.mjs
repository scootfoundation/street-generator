// The end of a cul-de-sac has room to turn, and the few shops of a suburb are a suburb's: set back behind parking, with plain boards.
import { generate } from '../js/generate.js';
import { resolve } from '../js/model.js';
import { readPlace } from '../js/real/osm.js';
import { addPlace } from '../js/real/store.js';
import { forecourts } from '../js/places/homes/locals.js';
import { inside } from '../js/real/geom.js';
import { SELLS } from '../js/retail/signs.js';

const bad = [];
const ok = (what, yes) => yes || bad.push(what);
const lat = -36.908,
  lon = 174.737,
  kx = 111320 * Math.cos((lat * Math.PI) / 180),
  els = [];
let id = 1;
const nodes = new Map(); // ways that meet share a node, as on the map
const node = p => nodes.get(p.join()) ?? (nodes.set(p.join(), id), id++);
const way = (tags, ...p) => els.push({ type: 'way', id: id++, tags, nodes: p.map(node), geometry: p.map(([x, z]) => ({ lat: lat - z / 110540, lon: lon + x / kx })) });
const rect = (tags, x, z, w, d) => way(tags, [x, z], [x + w, z], [x + w, z + d], [x, z + d], [x, z]);

// a street through houses, a cul-de-sac off it, one more with a house across its end, and a row of shops on the left
way({ highway: 'residential', name: 'Test Road' }, [0, 300], [0, 130], [0, -60], [0, -300]);
way({ highway: 'residential', name: 'Round Place' }, [0, 130], [90, 130]);
way({ highway: 'residential', name: 'Short Place' }, [0, -60], [90, -60]);
rect({ building: 'house' }, 93, -66, 14, 12);
for (const side of [-1, 1])
  for (let z = -280; z < 270; z += 20) {
    if (side < 0 && z > -30 && z < 30) continue;
    if (side > 0 && (Math.abs(z + 8 - 130) < 22 || Math.abs(z + 8 + 60) < 22)) continue;
    rect({ building: 'house' }, side > 0 ? 17 : -29, z + 2, 12, 13);
  }
rect({ building: 'retail', 'building:levels': '1' }, -46, -14, 15, 26);

const r = readPlace(els, { lat, lon, cc: 'nz' });
if (r.error) throw Error(r.error);
r.st.real = addPlace('local-shops', r.geo);
const R = resolve(r.st),
  o = generate(R),
  heads = r.geo.roads.filter(q => q.head),
  at = (x, z) => heads.filter(h => Math.hypot(h.p[1][0] - x, h.p[1][1] - z) < 3);
ok(`the end of a cul-de-sac has ${at(90, 130).length} turning heads, should be 1`, at(90, 130).length === 1);
ok('a street that ends at a house has a turning head through the house', !at(90, -60).length);
ok(`${heads.length} turning heads where three ends have room to turn`, heads.length === 3); // the long street has two ends of its own
for (const h of heads) for (const b of r.geo.bld) ok('a turning head runs into a building', !inside(b.p, ...h.p[1]) && b.p.every(p => Math.hypot(p[0] - h.p[1][0], p[1] - h.p[1][1]) > h.w / 2));

const [f, ...more] = forecourts(R);
ok('no parking in front of the shops', f && !more.length);
ok('no way in to the parking', f && R.drives.some(d => d.side === f.side && d.s > f.s0 && d.s < f.s1 && d.m === 'asphalt'));
const boards = (o.boards || []).filter(b => b.place === 'retail');
ok(`${boards.length} boards on a row of five shops`, boards.length === 5);
ok('no dairy in the row', boards.some(b => SELLS[b.i]?.trade === 'dairy'));
ok('two shops of the row share a name', new Set(boards.map(b => b.i)).size === boards.length);
ok('signs of Dominion Road on the shops of a suburb', !(o.boards || []).some(b => b.place === 'akl'));
ok('something has no position', Object.values(o.mesh).every(m => m.p.every(Number.isFinite)) && Object.values(o.inst).every(q => q.m.every(Number.isFinite)));
if (bad.length) {
  console.log([...new Set(bad)].join('\n'));
  process.exit(1);
}
console.log(`cul-de-sacs and local shops ok: ${boards.length} shops`);
