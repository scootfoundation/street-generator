// Everything at a tram stop must fit on its platform, corner by corner, and stay clear of passing trams.
import { platforms, TRAM } from '../js/lightrail.js';
const SIZE = { tramshelter: [1.25, 4], bench: [.9, .35], tramsign: [.5, .05], tramtkt: [.21, .15] }; // half width and half length
export function stopFaults(R, o) {
  const T = {}, add = k => { T[k] = (T[k] || 0) + 1 }, P = platforms(R), ramp = 2.2, near = (x, z) => { const q = R.path.nearest(x, z), f = R.path.at(q.s), d = (x - f.x) * f.tx + (z - f.z) * f.tz; return { s: q.s + d, x: q.x } }; // the street runs on past both ends
  for (const k in SIZE) { const m = o.inst[k]?.m || [], [a, b] = SIZE[k]; for (let i = 0; i < m.length; i += 16) { const q = near(m[i + 12], m[i + 14]), p = P.find(p => Math.abs(q.s - p.s) < p.len / 2), on = p && R.layout(q.s).find(l => l.t === 'plat' && q.x > l.x0 && q.x < l.x1); if (k !== 'bench' && !on) { add(k + ' off the platform'); continue } if (!on) continue; let why = '';
    for (const u of [-a, 0, a]) for (const v of [-b, -b / 2, 0, b / 2, b]) { const c = near(m[i] * u + m[i + 8] * v + m[i + 12], m[i + 2] * u + m[i + 10] * v + m[i + 14]), A = R.layout(c.s), l = A.find(l => l.t === 'plat'); if (!l || c.x < l.x0 || c.x > l.x1) why = 'reaches off the platform'; if (A.some(l => l.t === 'track' && Math.abs(c.x - (l.x0 + l.x1) / 2) < TRAM.w / 2 + .1)) why = 'in the way of trams' } if (why) add(k + ' ' + why) } }
  for (const p of P) for (const d of [-1, 1]) { const s = p.s + d * (p.len / 2 + ramp), l = R.layout(s).find(l => l.t === 'plat'), w = l ? l.x1 - l.x0 : 0; if (w < 2) add('platform longer than its strip'); if (s < p.a || s > p.b) add('platform past its island'); for (const c of R.cross) if (Math.abs(s - c.s) - c.hw < 6.6 + Math.min(1.8, w / 2)) add('platform over its rounded end') }
  return T;
}
