// Runs the placement check (placed.mjs) on both samples and every cross section template.
import * as M from '../js/model.js'; import { generate } from '../js/generate.js'; import { misplaced } from './placed.mjs';
let bad = 0;
function check(name, st) { const R = M.resolve(st), T = misplaced(R, generate(R)); for (const k in T) bad += T[k]; console.log(name.padEnd(26), Object.keys(T).length ? JSON.stringify(T) : 'ok') }
for (const v of ['before', 'after']) { const st = M.sample(); st.active = v; check('sample ' + v, st) }
for (const v of ['before', 'after']) { const st = M.sample('dominion'); st.active = v; check('dominion ' + v, st) }
for (const n in M.PRESETS) { const st = M.sample(); st.active = 'after'; st.ver.after = [{ id: 'a', u: .5, strips: M.preset(n) }]; check(n, st) }
if (bad) { console.log(bad, 'misplaced'); process.exit(1) }
