// Every car stands on the road, and has headlamps, tail lamps and two blank plates in the colours other code looks for.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../js/unpack.js';
import { PALETTE } from './cars-list.mjs';

const root = new URL('..', import.meta.url);
const info = JSON.parse(readFileSync(new URL('assets/cars.json', root)));
const bin = unpack(new Uint8Array(gunzipSync(readFileSync(new URL('assets/cars.bin', root)))));
const linear = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
const which = h => info.colours.findIndex(c => c.every((v, i) => Math.abs(v - linear(h)[i]) < 1e-3));
const [head, tail, plate] = ['head', 'tail', 'plate'].map(k => which(PALETTE[k]));
const LONGEST = { near: 26000, far: 5000 }; // triangles
const bad = [];
const pad = n => n + ((4 - (n % 4)) % 4);

for (const k of ['hybrid', 'sedan', 'suv', 'pickup', 'van', 'truck', 'taxi', 'cab'])
  for (const name of [k, k + '_lo']) {
    const car = info.cars[name];
    if (!car) {
      bad.push(name + ' is missing');
      continue;
    }
    let o = 0, low = Infinity, n = 0;
    const seen = { headF: 0, tailB: 0, plateF: 0, plateB: 0 };
    for (const { v, i } of car.parts) {
      o = pad(o + i * 2);
      const P = new Int16Array(bin[name], o, v * 3);
      o = pad(pad(o + v * 6) + v * 3);
      const C = new Int16Array(bin[name], o, v);
      o = pad(o + v * 2);
      n += i / 3;
      for (let a = 0; a < v; a++) {
        const z = P[a * 3 + 2];
        low = Math.min(low, P[a * 3 + 1] / 4000);
        if (C[a] === head && z > 0) seen.headF++;
        if (C[a] === tail && z < 0) seen.tailB++;
        if (C[a] === plate) seen[z > 0 ? 'plateF' : 'plateB']++;
      }
    }
    for (const q in seen) if (!seen[q]) bad.push(`${name} has no ${q}`);
    if (Math.abs(low) > 0.05) bad.push(`${name} stands ${low.toFixed(2)} m off the road`);
    if (n > LONGEST[name === k ? 'near' : 'far']) bad.push(`${name} has ${n} triangles`);
    if (name === k && !car.seats?.length) bad.push(name + ' has no driver');
  }
console.log(bad.length ? bad.join('\n') : 'every car has its lamps, plates and driver');
process.exit(bad.length ? 1 : 0);
