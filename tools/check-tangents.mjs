// js/tangents.js gives exactly what three.js gives, to the last bit, so pictures stay the same.
import { registerHooks } from 'node:module';
import * as T from '../vendor/three.module.js';
registerHooks?.({ resolve: (s, c, next) => (s === 'three' ? { url: new URL('../vendor/three.module.js', import.meta.url).href, shortCircuit: true } : next(s, c)) });
const { tangents } = await import('../js/tangents.js');

const squashed = new T.PlaneGeometry(2, 1, 3, 3);
squashed.attributes.uv.array.fill(0.5, 8, 20);
const faults = [];
for (const [name, g] of Object.entries({ box: new T.BoxGeometry(1, 2, 3, 4, 3, 2), ball: new T.SphereGeometry(1, 12, 9), ring: new T.TorusKnotGeometry(1, 0.3, 30, 7), squashed })) {
  const theirs = g.clone();
  theirs.computeTangents();
  tangents.call(g);
  const x = g.attributes.tangent.array;
  const y = theirs.attributes.tangent.array;
  const off = y.findIndex((v, i) => !Object.is(v, x[i]));
  if (x.length !== y.length || off >= 0) faults.push(`${name}: number ${off} is ${x[off]}, and three.js gives ${y[off]}`);
}
for (const f of faults) console.log('FAIL', f);
if (!faults.length) console.log('ok   surfaces run the same way as three.js has them');
process.exit(faults.length ? 1 : 0);
