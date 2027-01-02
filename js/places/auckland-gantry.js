// Green direction signs over a motorway before each exit, and the small one where the exit leaves. The map says where each ramp goes. The
// lettering and sizes are a likeness, not taken from the sign specifications. In metres. No renderer in here.
import { overbridges } from '../street/overbridges.js';
import { block } from './auckland-motorway.js';
import { guideCell, plate } from './auckland-signage.js';

const AHEAD = 70, // the gantry stands this far before the exit
  UNDER = 5.6, // room below the signs
  PANEL = [5.2, 2.11],
  GAP = 8.6; // from the last lane to the middle of the ramp, where the exit sign stands between them
const GREY = [0.62, 0.64, 0.66];

/** where a ramp is x from the middle of the street, so that a sign fits between the two. Undefined if it never is */
function parted(Q, from, x) {
  for (let i = from; i < Q.length - 1; i++) {
    const [a, b] = [Math.abs(Q[i].x), Math.abs(Q[i + 1].x)];
    if (b >= x) return Q[i].s + (Q[i + 1].s - Q[i].s) * Math.max(0, (x - a) / (b - a || 1));
  }
}
/** where ramps leave the street: [{ s, d: which way their traffic goes, to: [places], gap: where the exit sign fits }] */
export function exits(R) {
  const out = [];
  for (const r of R.geo?.roads || []) {
    if (r.slip !== 2 || !r.to) continue;
    const Q = r.p.map(p => R.path.nearest(...p));
    for (let i = 0; i < Q.length; i++) {
      const [a, b] = [Q[i], Q[i + 1]];
      if (!b) break;
      const A = R.layout(a.s).filter(q => q.t === 'lane'),
        edge = a.x < 0 ? A[0].x0 : A.at(-1).x1;
      if (i === 0 && Math.abs(a.x) > Math.abs(edge) + 1) break; // it starts somewhere else
      if (Math.abs(b.x) < Math.abs(edge) + 2) continue;
      const f = (Math.abs(edge) + 2 - Math.abs(a.x)) / (Math.abs(b.x) - Math.abs(a.x));
      out.push({ s: a.s + (b.s - a.s) * Math.min(1, Math.max(0, f)), d: b.s > a.s ? 1 : -1, to: r.to, gap: parted(Q, i, Math.abs(edge) + GAP) });
      break;
    }
  }
  return out;
}
/** where the motorway itself goes in direction d */
function onward(R, d) {
  for (const r of R.geo.roads) {
    if (!r.fast || r.slip || !r.to) continue;
    const [a, b] = [r.p[0], r.p.at(-1)].map(p => R.path.nearest(...p));
    if ((b.s - a.s) * d > 20 && Math.abs(a.x) < R.bl && Math.abs(b.x) < R.bl) return r.to;
  }
  return null;
}

export function gantries(o, R) {
  const W = (s, x, y) => {
    const [a, b] = R.path.pos(s, x);
    return [a, y, b];
  };
  for (const e of exits(R)) {
    const clear = s => s > 6 && s < R.L - 6 && overbridges(R).every(b => Math.abs(b.s - s) > 22);
    const s = [AHEAD, AHEAD + 30, AHEAD - 30].map(v => e.s - e.d * v).find(clear);
    if (s === undefined) continue;
    const L = R.layout(s),
      own = L.filter(q => q.t === 'lane' && q.d === e.d);
    if (!own.length) continue;
    const side = own[0].x0 + own.at(-1).x1 > 0 ? 1 : -1,
      outer = side > 0 ? own.at(-1).x1 : own[0].x0,
      inner = side > 0 ? own[0].x0 : own.at(-1).x1,
      verge = L.filter(q => q.t === 'mverge' && (q.x0 + q.x1) * side > 0).at(side > 0 ? -1 : 0),
      // the one between the two directions, not the one beside a busway
      bar = L.find((q, i) => q.t === 'mbar' && L.slice(0, i).some(v => v.t === 'lane') && L.slice(i).some(v => v.t === 'lane')),
      x0 = verge ? (side > 0 ? verge.x0 : verge.x1) + side * 1.3 : outer + side * 4,
      x1 = bar ? (bar.x0 + bar.x1) / 2 : inner - side * 1.2,
      top = UNDER + PANEL[1] + 0.25;
    // legs, and a beam of four bars
    for (const x of [x0, x1]) block(o, W, 'metal', s, x, 0.2, 0.2, x === x1 && bar ? 0.9 : 0, top, GREY);
    for (const y of [top - 0.16, UNDER + 0.7]) block(o, W, 'metal', s, (x0 + x1) / 2, 0.11, Math.abs(x1 - x0) / 2, y, y + 0.16, GREY);
    for (let x = Math.min(x0, x1) + 1.6; x < Math.max(x0, x1) - 1; x += 1.6) block(o, W, 'metal', s, x, 0.05, 0.05, UNDER + 0.8, top, GREY);
    const f = R.path.at(s),
      n = [-f.tx * e.d, -f.tz * e.d], // towards the traffic
      r = [n[1], -n[0]];
    const hang = (x, sign) => {
      const cell = guideCell(o, sign);
      if (cell) plate(o, cell, W(s - e.d * 0.3, x, UNDER + PANEL[1] / 2), r, n, ...PANEL);
    };
    hang(outer - side * (PANEL[0] / 2 - 0.9), { to: e.to, arrow: 'left' });
    const on = onward(R, e.d);
    if (on && Math.abs(outer - inner) > 11) hang(outer - side * (PANEL[0] * 1.5 + 0.2), { to: on, arrow: 'up' });
    // where it leaves
    const g = e.gap ?? -1,
      x = outer + side * 3.9,
      cell = guideCell(o, { to: ['EXIT'], arrow: 'left' });
    if (cell && g > 2 && g < R.L - 2) {
      for (const v of [-0.7, 0.7]) block(o, W, 'metal', g, x + v, 0.04, 0.04, 0, 2.6, GREY);
      plate(o, cell, W(g - e.d * 0.06, x, 2), r, n, 2.2, 0.9);
    }
  }
}
