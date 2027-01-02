// Every street names the data it is drawn from, in the app and beside its pictures, and nothing writes on the pictures unasked.
import { readFileSync } from 'node:fs';
import { creditText, creditsFor, linked } from '../js/credits.js';
import { sample } from '../js/model.js';
import { addPlace } from '../js/real/store.js';

const bad = [];
const place = (lat, lon, cc, heights = [1]) => ({ ...sample(''), real: addPlace(`${lat},${lon},360`, { lat, lon, cc, heights }) });
const want = (name, st, yes, no = []) => {
  const t = creditsFor(st).join('. ');
  for (const w of yes) if (!t.includes(w)) bad.push(`${name} does not credit ${w}: ${t}`);
  for (const w of no) if (t.includes(w)) bad.push(`${name} credits ${w}, which it does not use: ${t}`);
};
const OSM = 'OpenStreetMap contributors, openstreetmap.org/copyright';
want('Dominion Road', sample('dominion'), [OSM, 'CC BY 3.0 NZ', 'Auckland Council, CC BY 4.0'], ['Geological']);
want('First Avenue', sample(''), [], ['OpenStreetMap', 'LINZ']);
want('New York', place(40.73, -73.98, 'us'), [OSM, 'U.S. Geological Survey'], ['LINZ', 'Auckland']);
want('New York, country not known', place(40.731, -73.98, ''), [OSM, 'U.S. Geological Survey'], ['LINZ']);
want('Wellington', place(-41.2945, 174.7748, 'nz'), [OSM, 'LINZ, CC BY 3.0 NZ'], ['Geological', 'Auckland']);
want('a place without heights', place(-41.29, 174.77, 'nz', null), [OSM], ['LINZ']);

const page = linked(creditText(sample('dominion')));
for (const to of ['https://www.openstreetmap.org/copyright', 'https://scootfoundation.github.io/street-generator/CREDITS.txt'])
  if (!page.includes(`href="${to}"`)) bad.push('no link to ' + to);
if (/fillText|credits\.js'/.test(readFileSync(new URL('../js/still.js', import.meta.url), 'utf8'))) bad.push('js/still.js writes on finished pictures');

console.log(bad.join('\n') || creditText(sample('dominion')));
process.exit(bad.length ? 1 : 0);
