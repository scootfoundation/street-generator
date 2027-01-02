// Every truck and trailer keeps to the limits of New Zealand's roads, stands on the ground, is as big as truck-sizes.js
// says, and has the lamps, plate and driver that other code looks for. Containers are the standard sizes.
import { registerHooks } from 'node:module';
registerHooks?.({ resolve: (s, c, next) => (s === 'three' ? { url: new URL('../vendor/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c)) });
const { truckProps } = await import('../js/trucks.js');
const { TRUCKS } = await import('../js/truck-sizes.js');
const T = await import('../vendor/three.module.js');
const { PALETTE } = await import('./cars-list.mjs');

const P = {};
const t = performance.now();
truckProps(P);
if (Object.keys(P).length) throw Error('a truck was made before anyone asked for it');
for (const k of Object.getOwnPropertyNames(P)) P[k];
const ms = performance.now() - t;
const bad = [];
const say = (k, text) => bad.push(`${k} ${text}`);
const near = (a, b, by = 0.06) => Math.abs(a - b) <= by;
const CONTAINER = { container20: [6.06, 2.44, 2.59], container40: [12.19, 2.44, 2.59] };
let all = 0;

for (const [name, parts] of Object.entries(P)) {
  const k = name.replace(/_lo$/, '');
  const far = name !== k;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  const seen = { head: 0, tail: 0, plate: 0 };
  let n = 0;
  for (const { g } of parts) {
    const { position, normal, color } = g.attributes;
    n += g.index.count / 3;
    for (let i = 0; i < position.count; i++) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)];
      if (!p.every(Number.isFinite)) say(name, 'has a point that is nowhere');
      if (Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) < 0.9) say(name, 'has a corner with no direction');
      const mirror = Math.abs(p[0]) > 1.275; // mirrors may stand out further than the body
      if (mirror && p[2] < 0) say(name, `is ${(Math.abs(p[0]) * 2).toFixed(2)} m wide`);
      for (let a = 0; a < 3; a++) {
        if (a === 0 && mirror) continue;
        lo[a] = Math.min(lo[a], p[a]);
        hi[a] = Math.max(hi[a], p[a]);
      }
      for (const q in seen) {
        const c = new T.Color(PALETTE[q]);
        if (Math.abs(c.r - color.getX(i)) + Math.abs(c.g - color.getY(i)) + Math.abs(c.b - color.getZ(i)) < 1e-3) seen[q]++;
      }
    }
  }
  const size = [hi[2] - lo[2], hi[0] - lo[0], hi[1]];
  all += n;
  if (hi[1] > 4.3) say(name, `is ${hi[1].toFixed(2)} m high`);
  if (!near(lo[1], 0, 0.03)) say(name, `stands ${lo[1].toFixed(2)} m off the ground`);
  const due = TRUCKS[k] || CONTAINER[k];
  if (due && !far) ['long', 'wide', 'high'].forEach((w, i) => near(size[i], due[i], i ? 0.06 : 0.3) || say(name, `is ${size[i].toFixed(2)} m ${w}, not ${due[i]}`));
  if (k.startsWith('truck')) {
    if (!seen.head) say(name, 'has no headlamps');
    if (!far && !parts.some(p => p.g.userData.places?.some(q => q.often === 1))) say(name, 'has no driver');
  }
  if (/^(truck|trailer)/.test(k) && !seen.tail) say(name, 'has no tail lamps');
  if (/^truck/.test(k) && !seen.plate) say(name, 'has no number plate');
  if (n > (far ? 2600 : 12000)) say(name, `has ${n} triangles`);
}
console.log(bad.length ? [...new Set(bad)].join('\n') : `${Object.keys(P).length / 2} trucks, trailers and containers, ${all} triangles, made in ${ms.toFixed(0)} ms`);
process.exit(bad.length ? 1 : 0);
