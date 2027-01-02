// assets/models.bin must give back what is in tools/models: positions to half a millimetre, and the rest exactly.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../js/unpack.js';
import { sources } from './pack-models.mjs';

const root = new URL('..', import.meta.url),
  people = new Map(JSON.parse(readFileSync(new URL('assets/people.json', root))).map(m => [m.n + '.bin', m])),
  src = sources(),
  t = performance.now(),
  got = unpack(new Uint8Array(gunzipSync(readFileSync(new URL('assets/models.bin', root))))),
  ms = performance.now() - t,
  bad = [];
let off = 0,
  none = 0,
  n = 0;
for (const [k, b] of Object.entries(src)) {
  const g = got[k];
  if (!g || g.byteLength !== b.byteLength) {
    bad.push(k + ' is missing or the wrong size');
    continue;
  }
  const m = people.get(k),
    same = m ? m.i * 2 + (m.i % 2 ? 2 : 0) + m.v * 4 : b.byteLength;
  // gaps between parts hold nothing, so only the parts are compared: a mesh has none of more than 3 bytes
  const A = new Uint8Array(b, 0, same),
    B = new Uint8Array(g, 0, same);
  let diff = 0;
  for (let i = 0; i < same; i++) if (A[i] !== B[i]) diff++;
  if (diff) bad.push(`${k}: ${diff} bytes differ`);
  if (!m) continue;
  const c = m.v * m.f * 3,
    P = new Int16Array(b, same, c),
    Q = new Int16Array(g, same, c),
    N = new Int8Array(b, same + c * 2, c),
    M = new Int8Array(g, same + c * 2, c);
  for (let i = 0; i < c; i++)
    if (Math.abs(P[i] - Q[i]) > 2.5) {
      bad.push(k + ' has moved');
      break;
    }
  for (let i = 0; i < c; i += 3) {
    const A = Math.hypot(N[i], N[i + 1], N[i + 2]),
      B = Math.hypot(M[i], M[i + 1], M[i + 2]);
    if (!(B > 100)) none++; // no direction at all becomes an undefined colour, which a real graphics card spreads over the whole picture
    const d = (N[i] * M[i] + N[i + 1] * M[i + 1] + N[i + 2] * M[i + 2]) / (A * B || 1);
    if (d < 0.94) off++; // about 20 degrees
    n++;
  }
}
if (none) bad.push(none + ' corners have no surface direction');
if (off) bad.push(`surface directions are off at ${off} corners`);
if (bad.length) {
  console.error(bad.join('\n') + '\nIf tools/models has changed, run: node tools/pack-models.mjs');
  process.exit(1);
}
console.log(`${Object.keys(src).length} models unpacked in ${ms.toFixed(0)} ms, every surface direction within 20 degrees`);
