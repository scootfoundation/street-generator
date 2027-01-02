// The round end of a cul-de-sac, where cars turn. Maps draw such a street as a line that just stops. No renderer in here.
import { inside } from './geom.js';

const WIDE = 8.5; // metres from the middle to the kerb: what a rubbish truck needs to turn
const LEAST = 6.2;

/** how far x, z is from a line of points */
function dist(p, x, z) {
  let m = Infinity;
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]],
      [dx, dz] = [b[0] - a[0], b[1] - a[1]],
      f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    m = Math.min(m, Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z));
  }
  return m;
}

/** geo: what osm.js read. Returns roads of no length, as wide as the turning circle, for ribbons() in geom.js */
export function turningHeads(geo) {
  const near = geo.roads.filter(r => r.k === 'car'),
    heads = [];
  for (const r of near) {
    if (r.k !== 'car' || r.rank > 2 || r.slip || r.p.length < 2 || Math.hypot(r.p[0][0] - r.p.at(-1)[0], r.p[0][1] - r.p.at(-1)[1]) < 3) continue; // a loop has no end
    for (const [e, back] of [[r.p[0], r.p[1]], [r.p.at(-1), r.p.at(-2)]]) {
      if (Math.hypot(...e) > 480) continue; // the edge of the map we have cuts streets off too
      if (near.some(q => q !== r && dist(q.p, ...e) < q.w / 2 + 1)) continue;
      const l = Math.hypot(e[0] - back[0], e[1] - back[1]) || 1,
        u = [(e[0] - back[0]) / l, (e[1] - back[1]) / l];
      let room = WIDE;
      for (const b of geo.bld) {
        if (Math.hypot(b.p[0][0] - e[0], b.p[0][1] - e[1]) > 60) continue;
        room = inside(b.p, ...e) ? 0 : Math.min(room, dist([...b.p, b.p[0]], ...e) - 2);
      }
      if (room < LEAST) continue;
      heads.push({ k: 'car', w: 2 * room, rank: 1, head: 1, p: [[e[0] - u[0] * 0.1, e[1] - u[1] * 0.1], e] });
    }
  }
  return heads;
}
