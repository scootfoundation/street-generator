// Every pole, bin, tree, bench and standing person must be on a raised surface, clear of the road,
// bike lanes and the landing of each crossing. Runs every cross section template.
import * as M from '../js/model.js'; import { generate } from '../js/generate.js'; import { stopFaults } from './stops.mjs';
const MOVING = /^(sedan|hybrid|suv|van|post)$/, FAC = /^(box|win|win2|glass|shop|sign|door|awning|ac|esc\w*|balcony|stoop|hvac|tank|blob|fartower|farhouse|cone|skytower)$/; let bad = 0;
function check(name, st) {
  const R = M.resolve(st), o = generate(R), T = {}; const test = (k, x, z, r) => {
    const q = R.path.nearest(x, z); if (Math.abs(q.x) > R.bl + .2 || q.s < -150 || q.s > R.L + 150 || q.s < .5 && 0) return; let why;
    const c = R.cross.find(c => Math.abs(q.s - c.s) < c.hw + 6.7), d = c ? Math.abs(q.s - c.s) - c.hw : 99; if (d < 0) { const m = c.arms[q.x < 0 ? 0 : 1], A = R.layout(q.s), w = A.find(a => q.x >= a.x0 && q.x <= a.x1); if (m && Math.abs(q.s - c.s - m.o) < m.hw) why = 'in junction'; else if (!w?.h) why = 'on ' + w?.t + ' by a junction' } // opposite a side street the footway carries on
    else { const A = R.layout(q.s), i = A.findIndex(a => q.x >= a.x0 && q.x <= a.x1), a = A[i]; if (!a || !a.h) why = 'on ' + a?.t; else { let lo = i, hi = i; while (lo && A[lo - 1].h) lo--; while (hi < A.length - 1 && A[hi + 1].h) hi++; const e0 = lo ? q.x - A[lo].x0 : 99, e1 = hi < A.length - 1 ? A[hi].x1 - q.x : 99, e = Math.min(e0, e1); if (e < r) why = 'over kerb'; else if (lo && hi < A.length - 1 && d < 6.6 + r) why = 'off island end'; else if (k !== 'person' && d > 1.7 && d < 5.3 && e < 1.1) why = 'in crossing landing'; else if (d < 1.8 && e < 1.8 && Math.hypot(1.8 - d, 1.8 - e) > 1.8 - r) why = 'over corner kerb' } }
    if (why) { T[k + ' ' + why] = (T[k + ' ' + why] || 0) + 1; bad++ } };
  for (const k in o.inst) if (!MOVING.test(k) && !FAC.test(k) && !/bush/.test(k)) for (let i = 0; i < o.inst[k].m.length; i += 16) { const m = o.inst[k].m; if (m[i + 13] - (o.G ? o.G.H(m[i + 12], m[i + 14]) : 0) < .5) test(k, m[i + 12], m[i + 14], /signal|lamp/.test(k) ? .2 : .05) } 
  for (const [k, n] of Object.entries(stopFaults(R, o))) { T[k] = n; bad += n }
  for (const p of o.people) test('person', p.x, p.z, .1);
  console.log(name.padEnd(26), Object.keys(T).length ? JSON.stringify(T) : 'ok');
}
for (const v of ['before', 'after']) { const st = M.sample(); st.active = v; check('sample ' + v, st) }
for (const v of ['before', 'after']) { const st = M.sample('dominion'); st.active = v; check('dominion ' + v, st) }
for (const n in M.PRESETS) { const st = M.sample(); st.active = 'after'; st.ver.after = [{ id: 'a', u: .5, strips: M.preset(n) }]; check(n, st) }
if (bad) { console.log(bad, 'misplaced'); process.exit(1) }
