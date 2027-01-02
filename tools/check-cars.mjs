// Every car, and each of Auckland's buses, stands on the road, and has headlamps, tail lamps and two blank plates in the colours other code looks for.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { PALETTE } from './cars-list.mjs';

const root = new URL('..', import.meta.url);
// carmodels.js needs three.js, which only a browser finds here, so its reader is taken on its own
const text = readFileSync(new URL('js/carmodels.js', root), 'utf8');
const { reader } = await import('data:text/javascript,' + encodeURIComponent(text.match(/export function reader[\s\S]*?\n}\n/)[0]));
const linear = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const which = (info, h) => info.colours.findIndex(c => c.every((v, i) => Math.abs(v - linear(h)[i]) < 1e-3));
const bad = [];

check('cars', ['hybrid', 'sedan', 'suv', 'pickup', 'van', 'truck', 'taxi', 'cab', 'compact', 'wagon', 'mover', 'workvan', 'ute'], { near: 26000, far: 5000 });
check('buses', ['busnz', 'busnz2'], { near: 100000, far: 7000 }); // one is as long as three cars, and has seats and rails to see inside

/** file: in assets. kinds: what must be in it. most: triangles near to and from a distance */
function check(file, kinds, most) {
  const info = JSON.parse(readFileSync(new URL(`assets/${file}.json`, root)));
  const take = reader(gunzipSync(readFileSync(new URL(`assets/${file}.bin`, root))));
  const [head, tail, plate] = ['head', 'tail', 'plate'].map(k => which(info, PALETTE[k]));
  for (const k of kinds)
    for (const name of [k, k + '_lo']) if (!info.cars[name]) bad.push(name + ' is missing');

  for (const [name, car] of Object.entries(info.cars)) {
    const seen = { headF: 0, tailB: 0, plateF: 0, plateB: 0 };
    let low = Infinity, n = 0, flat = 0;
    for (const { v, i } of car.parts) {
      const ix = take(Uint16Array, i, 1);
      const P = take(Int16Array, v, 3);
      const N = take(Int16Array, v, 3);
      const C = take(Int16Array, v, 1);
      n += i / 3;
      if (ix.some(a => a >= v)) bad.push(name + ' is garbled');
      for (let a = 0; a < v; a++) {
        // a corner with no direction is an undefined colour on a real graphics card, which can black out the whole view
        if (Math.hypot(N[a * 3], N[a * 3 + 1], N[a * 3 + 2]) < 100) flat++;
        const z = P[a * 3 + 2];
        low = Math.min(low, P[a * 3 + 1] / 4000);
        if (C[a] === head && z > 0) seen.headF++;
        if (C[a] === tail && z < 0) seen.tailB++;
        if (C[a] === plate) seen[z > 0 ? 'plateF' : 'plateB']++;
      }
    }
    if (flat) bad.push(`${name} has ${flat} corners with no direction`);
    const far = name.endsWith('_lo');
    for (const q in seen) if (!seen[q]) bad.push(`${name} has no ${q}`);
    if (Math.abs(low) > 0.05) bad.push(`${name} stands ${low.toFixed(2)} m off the road`);
    if (n > most[far ? 'far' : 'near']) bad.push(`${name} has ${n} triangles`);
    if (!far && !car.seats?.length) bad.push(name + ' has no driver');
  }
}
console.log(bad.length ? bad.join('\n') : 'every car and bus has its lamps, plates and driver');
process.exit(bad.length ? 1 : 0);
