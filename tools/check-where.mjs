// Streets follow the rules of the place they are in, and only js/where.js works out which place that is.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, sample } from '../js/model.js';
import { whereIs } from '../js/where.js';

const bad = [];
const NZ = { place: 'auckland', drive: 'left' };
const US = { drive: 'right' };
const at = (lat, lon, cc) => ({ lat, lon, cc });
// name, the street, its map data, and what must be true of it. Everything else must be false
const PLACES = [
  ['Dominion Road', sample('dominion'), null, 'made nzKit nz auckland'],
  ['Dominion Road, driving on the right', { ...sample('dominion'), drive: 'right' }, null, 'made nzKit nz auckland'],
  ['First Avenue', sample(''), null, 'made newYork'],
  ['First Avenue, driving on the left', { ...sample(''), drive: 'left' }, null, 'made newYork'],
  ['a real street in Auckland', NZ, at(-36.87, 174.76, 'nz'), 'nzKit nz auckland'],
  ['Pukekohe', NZ, at(-37.2, 174.9, 'nz'), 'nzKit nz auckland'],
  ['Wellington', NZ, at(-41.29, 174.77, 'nz'), 'nzKit nz'],
  ['Wellington, country not known', NZ, at(-41.29, 174.77, ''), 'nzKit nz'],
  ['a real street in New York', US, at(40.73, -73.98, 'us'), 'newYork'],
  ['Chicago', US, at(41.88, -87.63, 'us'), ''],
  ['London', NZ, at(51.51, -0.12, 'gb'), 'nzKit'],
  ['Paris', { ...NZ, drive: 'right' }, at(48.86, 2.35, 'fr'), 'nzKit'],
];
for (const [name, st, geo, want] of PLACES) {
  const w = whereIs(st, geo);
  const has = Object.keys(w).filter(k => w[k] === true).sort().join(' ');
  if (has !== want.split(' ').sort().join(' ')) bad.push(`${name} is ${has || 'nothing'}, should be ${want || 'nothing'}`);
}
if (!resolve(sample('dominion')).where.nz) bad.push('R.where is missing');

// nothing else may work it out for itself
const root = new URL('../js/', import.meta.url);
for (const f of readdirSync(root, { recursive: true })) {
  if (!f.endsWith('.js') || f === 'where.js') continue;
  readFileSync(new URL(f, root), 'utf8')
    .split('\n')
    .forEach((l, i) => {
      if (/\bst\.place\b|\bcc\s*[!=]==?\s*'nz'/.test(l) && !ALLOWED(f, l)) bad.push(`js/${f}:${i + 1} works out the place for itself: use R.where (js/where.js)`);
    });
}
/** reading the map decides the country, and picks wall colours for a wider group of countries */
function ALLOWED(f, l) {
  return f === 'real/osm.js' || (f === 'real/city.js' && l.trim() === ": cc === 'nz' || cc === 'au'");
}
console.log(bad.join('\n') || `${PLACES.length} places follow the right rules`);
process.exit(bad.length ? 1 : 0);
