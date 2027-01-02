// Runs the placement check (placed.mjs) on both samples and every cross section template.
import * as M from '../js/model.js'; import { generate } from '../js/generate.js'; import { misplaced } from './placed.mjs'; import { platforms } from '../js/lightrail.js';
let bad = 0;
function check(name, st) { const R = M.resolve(st), T = misplaced(R, generate(R)); for (const k in T) bad += T[k]; console.log(name.padEnd(26), Object.keys(T).length ? JSON.stringify(T) : 'ok') }
for (const v of ['before', 'after']) { const st = M.sample(); st.active = v; check('sample ' + v, st) }
for (const v of ['before', 'after']) { const st = M.sample('dominion'); st.active = v; check('dominion ' + v, st) }
for (const n in M.PRESETS) { const st = M.sample(); st.active = 'after'; st.ver.after = [{ id: 'a', u: .5, strips: M.preset(n) }]; check(n, st) }
// light rail stops in both cities: between side streets that only give way, and where no side street comes near
for (const [n, minor, us, least] of [['tram stop, give way', 1, [.5], 1], ['tram stop, no crossing', 1, [], 0]]) for (const city of ['', 'dominion']) {
  const st = M.sample(city); st.active = 'after'; st.ver.after = [{ id: 'a', u: .5, strips: M.preset('Light rail stop') }]; st.cross = us.map((u, i) => ({ id: 'c' + i, u, cw: 9.5, minor }));
  check(`${n} ${city || 'new york'}`, st); const got = platforms(M.resolve(st)).length; if (least || !city ? got < 1 : got) /* New York's street runs on to a junction beyond each end */ { bad++; console.log(`  ${got} platforms, not as expected`) }
}
if (bad) { console.log(bad, 'misplaced'); process.exit(1) }
