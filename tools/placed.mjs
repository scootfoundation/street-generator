// Every pole, bin, tree, bench and standing person must be on a raised surface, clear of the road,
// bike lanes and the landing of each crossing. Returns { 'what and why': how many }.
import { stopFaults } from './stops.mjs';
const MOVING = /^(sedan|hybrid|suv|van|compact|wagon|mover|workvan|ute|pickup|post|leafline|leafspot|weed)$/ /* or blown about */, FAC = /^(box|win|win2|casement|leadlight|glass|shop|sign|door|shopdoor|awning|ac|esc\w*|balcony|stoop|hvac|tank|blob|fartower|farhouse|cone)$/;
export function misplaced(R, o, list) {
  const T = {}; const test = (k, x, z, r) => {
    const q = R.path.nearest(x, z), f = R.path.at(q.s); q.s += (x - f.x) * f.tx + (z - f.z) * f.tz; if (Math.abs(q.x) > R.bl || q.s < -150 || q.s > R.L + 150 || q.s < .5 && 0) return; if (/^keep(left|right)$/.test(k) && o.isles?.some(l => q.s > l.a && q.s < l.b && Math.abs(q.x - l.x(q.s)) < l.half)) return; let why;
    const c = R.cross.filter(c => Math.abs(q.s - c.s) < c.hw + 6.7).sort((a, b) => Math.abs(q.s - a.s) - a.hw - Math.abs(q.s - b.s) + b.hw)[0], d = c ? Math.abs(q.s - c.s) - c.hw : 99; if (d < 0) { const m = c.arms[q.x < 0 ? 0 : 1], A = R.layout(q.s), w = A.find(a => q.x >= a.x0 && q.x <= a.x1); if (m && Math.abs(q.s - c.s - m.o) < m.hw) why = 'in junction'; else if (!w?.h) why = 'on ' + w?.t + ' by a junction' } // opposite a side street the footway carries on
    else { const A = R.layout(q.s), i = A.findIndex(a => q.x >= a.x0 && q.x <= a.x1), a = A[i]; if (!a || !a.h) why = 'on ' + a?.t; else if (R.bare?.some(b => q.s > b.sa && q.s < b.sb && i >= b.a && i <= b.b)) why = 'on an island that was not built'; else if (/bush/.test(k)) return; else { let lo = i, hi = i; while (lo && A[lo - 1].h) lo--; while (hi < A.length - 1 && A[hi + 1].h) hi++; const e0 = lo ? q.x - A[lo].x0 : 99, e1 = hi < A.length - 1 ? A[hi].x1 - q.x : 99, e = Math.min(e0, e1); if (e < r) why = 'over kerb'; else if (lo && hi < A.length - 1 && d < 6.6 + r) why = 'off island end'; else if (k !== 'person' && d > 1.7 && d < 5.3 && e < 1.1) why = 'in crossing landing'; else if (d < 1.8 && e < 1.8 && Math.hypot(1.8 - d, 1.8 - e) > 1.8 - r) why = 'over corner kerb' } }
    if (why) { T[k + ' ' + why] = (T[k + ' ' + why] || 0) + 1; list?.push([k + ' ' + why, q.s, q.x]) } };
  for (const k in o.inst) if (!MOVING.test(k) && !FAC.test(k)) for (let i = 0; i < o.inst[k].m.length; i += 16) { const m = o.inst[k].m; if (m[i + 13] - (o.G ? o.G.H(m[i + 12], m[i + 14]) : 0) < .5) test(k, m[i + 12], m[i + 14], /signal|lamp/.test(k) ? .2 : .05) } 
  for (const p of o.people) test('person', p.x, p.z, .1);
  return Object.assign(T, stopFaults(R, o));
}
