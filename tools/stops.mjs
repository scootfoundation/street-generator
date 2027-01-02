// Everything at a tram stop must fit on its platform, corner by corner, and stay clear of passing trams.
import { platforms, TRAM } from '../js/lightrail.js';
import { clearWidth } from '../js/stop-access.js';
const SIZE = { tramshelter: [1.25, 4], bench: [.9, .35], tramsign: [.5, .05], tramtkt: [.21, .15] }; // half width and half length
export function stopFaults(R, o) {
  const T = {}, add = k => { T[k] = (T[k] || 0) + 1 }, P = platforms(R), near = (x, z) => { const q = R.path.nearest(x, z), f = R.path.at(q.s), d = (x - f.x) * f.tx + (z - f.z) * f.tz; return { s: q.s + d, x: q.x } }; // the street runs on past both ends
  for (const k in SIZE) { const m = o.inst[k]?.m || [], [a, b] = SIZE[k]; for (let i = 0; i < m.length; i += 16) { const q = near(m[i + 12], m[i + 14]), p = P.find(p => Math.abs(q.s - p.s) < p.len / 2), on = p && R.layout(q.s).find(l => l.t === 'plat' && q.x > l.x0 && q.x < l.x1); if (k !== 'bench' && !on) { add(k + ' off the platform'); continue } if (!on) continue; let why = '';
    for (const u of [-a, 0, a]) for (const v of [-b, -b / 2, 0, b / 2, b]) { const c = near(m[i] * u + m[i + 8] * v + m[i + 12], m[i + 2] * u + m[i + 10] * v + m[i + 14]), A = R.layout(c.s), l = A.find(l => l.t === 'plat'); if (!l || c.x < l.x0 || c.x > l.x1) why = 'reaches off the platform'; if (A.some(l => l.t === 'track' && Math.abs(c.x - (l.x0 + l.x1) / 2) < TRAM.w / 2 + .1)) why = 'in the way of trams' } if (why) add(k + ' ' + why) } }
  for (const p of P) for (const d of [-1, 1]) {
    const end = p.s + d * p.len / 2, strip = s => { const l = R.layout(s).find(l => l.t === 'plat'); return l ? l.x1 - l.x0 : 0 }, way = p.isle && p.ways[d < 0 ? 0 : 1], last = way ? way.out : end + d * (p.isle ? 0 : 2.2);
    if (strip(last) < 2) add('platform longer than its strip'); if (last < p.a || last > p.b) add('platform past its island');
    if (!p.isle) continue;
    const k = R.cross.filter(c => !c.minor).map(c => (Math.abs(last - c.s) - c.hw)).sort((a, b) => Math.abs(a - 5.15) - Math.abs(b - 5.15))[0]; // the crossing ends 5.1 m from the side street
    if (!p.ways.some(Boolean)) add('no way onto the platform without a step');
    if (way) { if (Math.abs(k - 5.2) > .15) add('ramp does not start at a crossing with signals'); if (way.gradient > .0501 || Math.abs(Math.abs(way.foot - end) * way.gradient - .29) > .005) add('ramp too steep'); if (way.landing < 1.5) add('no room to turn a wheelchair'); if (clearWidth(Math.min(strip(way.foot), strip(way.out))) < 1.8) add('ramp too narrow') }
    const rods = o.inst.rod?.m || [], from = way ? way.foot - d * .5 : end - d * .8, to = way ? way.foot + d * .5 : end, seen = []; for (let i = 0; i < rods.length; i += 16) { const q = near(rods[i + 12], rods[i + 14]); if (Math.abs(q.x) < 4 && (q.s - from) * d > -.01 && (q.s - to) * d < .01 && rods[i + 13] < 3) seen.push(q.x) } if (seen.length < (way ? 4 : 12)) add(way ? 'ramp without rails' : 'end of the platform left open');
  }
  return T;
}
