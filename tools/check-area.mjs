// The kind of area beside a street is read from its map data, and only js/area.js works it out.
import { KINDS } from '../js/area.js';
import { resolve, sample } from '../js/model.js';
import { readPlace } from '../js/real/osm.js';
import { addPlace } from '../js/real/store.js';
import { suits } from '../js/suits.js';

const bad = [];
const is = (what, got, want) => got !== want && bad.push(`${what} is ${got}, should be ${want}`);

/** a town on one long road. Each block of land along it is [use, from, to, building side in metres, its tags, a car park?] */
function town([lat, lon], road, blocks) {
  let id = 1;
  const kx = 111320 * Math.cos((lat * Math.PI) / 180),
    els = [],
    way = (tags, ...p) => els.push({ type: 'way', id: id++, tags, nodes: p.map(() => id++), geometry: p.map(([x, z]) => ({ lat: lat - z / 110540, lon: lon + x / kx })) }),
    rect = (tags, x, z, w, d) => way(tags, [x, z], [x + w, z], [x + w, z + d], [x, z + d], [x, z]);
  way({ highway: 'residential', name: 'Test Road', ...road }, [0, 450], [0, 0], [0, -450]);
  for (const side of [-1, 1])
    for (const [use, a, b, size, tags, cars] of blocks) {
      const x = side > 0 ? 11 : -131;
      if (use) rect({ landuse: use }, x, a, 120, b - a);
      if (cars) rect({ amenity: 'parking' }, side > 0 ? 60 : -128, a + 5, 65, b - a - 10);
      for (let z = a + 3; z + size < b; z += size + 4) rect({ building: 'yes', ...tags }, side > 0 ? 12 : -12 - size, z, size, size);
    }
  const r = readPlace(els, { lat, lon, cc: 'nz' });
  if (r.error) throw Error(r.error);
  r.st.real = addPlace(`area-${lat},${lon}`, r.geo);
  return resolve(r.st);
}

const R = town([-36.9, 174.8], { lanes: '4' }, [
  ['', -440, -160, 11, { building: 'house' }],
  ['retail', -160, -100, 14, { shop: 'bakery' }],
  ['commercial', -100, -40, 18, {}],
  ['retail', -40, 60, 70, {}, true],
  ['industrial', 60, 430, 40, {}],
]);
const beside = z => R.area.at(25, z);
is('a row of houses', beside(-200), 'suburb');
is('a row of shops', beside(-130), 'shops');
is('commercial land', beside(-70), 'offices');
is('a big shop with a car park', beside(10), 'mall');
is('industrial land', beside(150), 'industrial');
is('the whole street', R.area.kind, 'industrial');
is('a road of four lanes', R.area.road, 'big');
const s = R.path.nearest(0, 150).s;
is('one side of it', R.area.beside(s, 1), 'industrial');

const homes = [['', -440, 440, 11, { building: 'house' }]];
is('a suburban street', town([-36.91, 174.8], {}, homes).area.kind, 'suburb');
is('a quiet street', town([-36.92, 174.8], {}, homes).area.road, 'local');
is('Queen Street', town([-36.849, 174.765], {}, [['commercial', -440, 440, 20, {}]]).area.kind, 'centre');
is('a town with tall buildings', town([-36.8, 174.8], {}, [['', -440, 440, 20, { 'building:levels': '6' }]]).area.kind, 'centre');
is('Dominion Road', resolve(sample('dominion')).area.kind, 'shops');
is('First Avenue', resolve(sample('')).area.kind, 'centre');

// an asset made for no kind of area in particular is right in all of them
for (const k in KINDS) is(`anything plain in ${k}`, suits('box', 'auckland', k), 'yes');
for (const k in KINDS) if (KINDS[k].like && !KINDS[KINDS[k].like]) bad.push(`${k} borrows from a kind that does not exist`);
console.log(bad.join('\n') || `${Object.keys(KINDS).length} kinds of area are told apart`);
process.exit(bad.length ? 1 : 0);
