// Plants in the tubs along Dominion Road's footpath stand high enough for leaves that droop to lie over the rim. They once came out
// through the tub's sides.
import { generate } from '../js/generate.js';
import { resolve, sample } from '../js/model.js';

const RIM = { pot: 0.63, pottub: 0.63, potbox: 0.62, potclay: 0.605 }; // metres
const LEAST = 0.02; // a leaf lies at least this far above its plant's foot
let bad = 0;
let seen = 0;
for (const version of ['before', 'after']) {
  const st = sample('dominion');
  st.active = version;
  const { inst } = generate(resolve(st));
  const plants = ['plant_flaxlow', 'plant_rengarenga'].flatMap(k => spots(inst[k]));
  for (const k in RIM)
    for (const [x, y, z] of spots(inst[k])) {
      const plant = plants.find(p => Math.hypot(p[0] - x, p[2] - z) < 0.15);
      if (!plant) continue;
      seen++;
      if (plant[1] - y + LEAST >= RIM[k] - 0.005) continue;
      bad++;
      console.log(`${version}: a plant stands ${(plant[1] - y).toFixed(2)} m up a ${k} whose rim is at ${RIM[k]}`);
    }
}
function spots(q) {
  const out = [];
  for (let i = 12; i < (q?.m.length || 0); i += 16) out.push([q.m[i], q.m[i + 1], q.m[i + 2]]);
  return out;
}
console.log('tubs with plants', seen, 'too low', bad);
if (bad || !seen) process.exit(1);
