// Today and the proposal side by side: whatever stands outside the designed street is the same in both, down to the model and
// colour of every car in the car parks behind the shops.
import fs from 'node:fs';
import * as M from '../js/model.js';
import { generate } from '../js/generate.js';
import { isCar } from '../js/fleet.js';
import { putSurvey } from '../js/around/survey.js';

putSurvey('valley-road', JSON.parse(fs.readFileSync(new URL('../assets/around/valley-road.json', import.meta.url))));
const TREE = /^(planetree|pohutukawa|titoki|nikau|locust|oak)/;
let bad = 0;

/** every car and tree beyond the building line, as text */
function outside(st, ver) {
  const R = M.resolve({ ...st, active: ver }),
    o = generate(R),
    got = { cars: new Set(), trees: new Set(), around: new Set() };
  for (const [k, { m, c }] of Object.entries(o.inst)) {
    const kind = isCar(k) ? 'cars' : TREE.test(k) ? 'trees' : null;
    if (!kind) continue;
    for (let i = 0; i < m.length / 16; i++) {
      const at = m.slice(i * 16, i * 16 + 16);
      if (Math.abs(R.path.nearest(at[12], at[14]).x) < R.bl + 1) continue;
      got[kind].add([k, ...[...at, ...c.slice(i * 3, i * 3 + 3)].map(v => v.toFixed(2))].join());
    }
  }
  for (const [k, { m, c }] of Object.entries(o.around || {})) {
    let sum = 0;
    for (const list of [m, c]) for (let i = 0; i < list.length; i++) sum = (sum * 31 + Math.round(list[i] * 100)) % 1e9;
    got.around.add(k + ' ' + m.length + ' ' + sum);
  }
  return got;
}

for (const [name, id] of [
  ['Dominion Road', 'dominion'],
  ['First Avenue', ''],
]) {
  const st = M.sample(id),
    a = outside(st, 'before'),
    b = outside(st, 'after');
  for (const kind of Object.keys(a)) {
    const gone = [...a[kind]].filter(q => !b[kind].has(q)),
      come = [...b[kind]].filter(q => !a[kind].has(q));
    console.log(`${name}: ${a[kind].size} ${kind} outside the street, ${gone.length} only today, ${come.length} only in the proposal`);
    if (!a[kind].size && kind !== 'around') bad++, console.log('FAIL nothing to compare');
    // a side street that the design turns into a plaza loses its parked cars, but none that stay may change
    const plaza = kind === 'cars' && st.ver.after.some(s => s.strips.some(q => q.t === 'plaza'));
    if ((gone.length && !plaza) || come.length) bad++, console.log('FAIL', gone[0], '|', come[0]);
  }
}
process.exit(bad ? 1 : 0);
