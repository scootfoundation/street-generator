// Shop signs along Dominion Road: how close together two copies of one design stand, and whether one hanging sign hides another.
import { generate } from '../js/generate.js';
import { resolve, sample } from '../js/model.js';
import { SETS } from '../js/signs.js';
import { TRADES, tradeOf } from '../js/shops.js';
import { CHALK, chalkFor } from '../js/chalk.js';

const APART = { long: 24, hang: 12 }; // metres between two copies of a design, at least
let bad = 0;
const fail = s => {
  bad++;
  console.log(s);
};
for (const version of ['before', 'after']) {
  const st = sample('dominion');
  st.active = version;
  const o = generate(resolve(st));
  const close = { long: 0, hang: 0 };
  const count = { long: 0, hang: 0 };
  let hidden = 0;
  for (const [n, a] of o.boards.entries()) {
    if (!(a.kind in APART)) continue;
    count[a.kind]++;
    for (const b of o.boards.slice(0, n)) {
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (a.kind === b.kind && a.i === b.i && d < APART[a.kind]) close[a.kind]++;
      if (a.hung && b.hung && d < 2.5) hidden++;
    }
  }
  console.log(version, 'boards', count, 'copies too close', close, 'hidden', hidden);
  if (hidden) fail(`${version}: ${hidden} hanging signs right behind another`);
  for (const k in close) if (close[k] > count[k] * 0.04) fail(`${version}: ${close[k]} ${k} signs near a copy of themselves`);
}
for (const kind of ['long', 'hang'])
  SETS.akl[kind].forEach((s, i) => {
    if (tradeOf('akl', kind, i) < 0) fail(`no kind of shop in js/shops.js knows the sign "${s[1].join(' ')}"`);
  });
// a chalk board with no shop near it once came out blank
for (const kind of ['', ...TRADES.map(t => t[0])]) if (!CHALK[chalkFor(kind, 0.99)]) fail(`nothing to chalk on a board beside "${kind || 'no shop'}"`);
process.exit(bad ? 1 : 0);
