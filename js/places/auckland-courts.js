// The shared gardens inside the perimeter blocks of auckland-dense.js, and the people there and on the side streets: a strip of
// private gardens behind the ground floor homes, then a lawn with a place to play, long tables, seats and vegetable beds.
// Models are in auckland-court-props.js. No renderer.
import { armOf } from '../model.js';
import { grow as widen, inside, poly, rings } from '../real/geom.js';

const LOW = -0.06; // lawns lie a little under the height of the street
const YARD = 5; // metres from the back wall to the hedge
const TIMBER = [0.3, 0.24, 0.18];

const edge = (G, x, z) => {
  let m = 1e9;
  for (let i = 0; i < G.length; i++) {
    const a = G[i],
      b = G[(i + 1) % G.length],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z));
  }
  return m;
};

/** somebody at a place, looking along the angle a */
const person = (o, rnd, x, z, a, pose, seat = 0, more = {}, y = LOW) => o.people.push({ x, y, z, a, pose, seat, r: rnd(), ...more });

/** private gardens: paving, a hedge, and a fence between neighbours */
function yards(o, rnd, list) {
  for (const { a, b, n } of list) {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (w < 5) continue;
    const u = [(b[0] - a[0]) / w, (b[1] - a[1]) / w],
      at = (s, d) => [a[0] + u[0] * s + n[0] * d, a[1] + u[1] * s + n[1] * d],
      homes = Math.max(1, Math.round(w / 7));
    for (let h = 0; h < homes; h++) {
      const s0 = (w * h) / homes,
        s1 = (w * (h + 1)) / homes,
        deep = 2.2 + rnd() * 0.8,
        q = [at(s0 + 0.15, 0), at(s1 - 0.15, 0), at(s1 - 0.15, deep), at(s0 + 0.15, deep)].map(p => [p[0], 0, p[1]]);
      o.quad('flags', q[1], q[0], q[3], q[2], [0, 1, 0], [s1, 0, s0, 0, s0, deep, s1, deep], [0.8, 0.78, 0.74]);
      const f = at(s0, YARD / 2);
      o.put('box', [n[0] * YARD, 0, n[1] * YARD, 0, 0, 1.5, 0, 0, -n[1] * 0.06, 0, n[0] * 0.06, 0, f[0], LOW, f[1], 1], TIMBER);
      const gate = s0 + 1.2 + rnd() * (s1 - s0 - 2.4);
      for (let s = s0 + 0.4; s < s1; s += 0.75) {
        if (Math.abs(s - gate) < 0.6) continue;
        const p = at(s, YARD - 0.2 + (rnd() - 0.5) * 0.15),
          k = 0.95 + rnd() * 0.25;
        o.at('bushA', p[0], LOW, p[1], rnd() - 0.5, rnd() - 0.5, k, [0.85, 0.95, 0.8]);
      }
      const mid = (s0 + s1) / 2 + (rnd() - 0.5),
        x = rnd();
      if (x < 0.5) {
        const p = at(mid, 1.3);
        o.at('cafe', p[0], 0.01, p[1], n[0], n[1]);
        if (rnd() < 0.5) o.at('brolly', p[0], 0.01, p[1], n[0], n[1], 1, pickOf(rnd, CLOTH));
      } else if (x < 0.75) {
        const p = at(mid, 0.5);
        o.at('potclay', p[0], 0.01, p[1], n[0], n[1]);
      }
      if (rnd() < 0.3) {
        const p = at(s0 + 1.6 + rnd() * (s1 - s0 - 3), 3.3);
        person(o, rnd, p[0], p[1], rnd() * 6.3, rnd() < 0.5 ? 'cup' : 'idle');
      }
    }
  }
}
const CLOTH = [
  [0.62, 0.58, 0.5],
  [0.12, 0.2, 0.3],
  [0.35, 0.12, 0.09],
  [0.16, 0.24, 0.18],
];
const pickOf = (rnd, l) => l[(rnd() * l.length) | 0];

/**
 * one block's garden. ring: the line its buildings stand on. deep: how deep they are. yards: the back wall of each home close by.
 * walks: paths to paint. keep(x, z, r): no trees here
 */
export function courts(o, R, rnd, { ring, deep, yards: backs, walks, keep }) {
  const mid = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]),
    q = R.path.nearest(...mid);
  if (q.d > 340) return;
  for (const G of rings(widen(poly([ring]), -deep - 7))) {
    const xs = G.map(p => p[0]),
      zs = G.map(p => p[1]),
      spots = [];
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 3)
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 3) if (inside(G, x, z)) spots.push([x, z, edge(G, x, z)]);
    if (spots.length < 30) continue;
    yards(o, rnd, backs.splice(0));
    const taken = [],
      /** the best free place for something r metres across, near to (x, z) if given */
      find = (r, near) => {
        let best = null,
          top = -1e9;
        for (const [x, z, e] of spots) {
          if (e < r + 1.5 || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + r)) continue;
          const v = (near ? -Math.hypot(near[0] - x, near[1] - z) : Math.min(e, 14)) + rnd() * 5;
          if (v > top) ((top = v), (best = [x, z]));
        }
        if (best) {
          taken.push([...best, r]);
          keep(...best, r * 1.5); // and some sun on it
        }
        return best;
      };
    const size = spots.length * 9,
      far = Math.hypot(mid[0], mid[1]) > 300 && q.d > 220;
    for (let g = 0; g < (size > 5200 ? 2 : 1); g++) {
      const c = find(7.5);
      if (!c) break;
      play(o, rnd, c, !far);
      const gate = G.reduce((b, p) => (Math.hypot(p[0] - c[0], p[1] - c[1]) < Math.hypot(b[0] - c[0], b[1] - c[1]) ? p : b), G[0]);
      walks.push({ k: 'path', w: 1.6, p: [gate, c] });
      const d = find(4.5, c);
      if (d) tables(o, rnd, d);
      const e = find(5);
      if (e) beds(o, rnd, e);
    }
    // seats along the path, each looking into the garden, and people talking, walking or minding children
    for (let i = 0; i < G.length; i++) {
      const a = G[i],
        b = G[(i + 1) % G.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
        n = inside(G, (a[0] + b[0]) / 2 - u[1], (a[1] + b[1]) / 2 + u[0]) ? [-u[1], u[0]] : [u[1], -u[0]];
      for (let s = 6; s < l - 4; s += 9 + rnd() * 9) {
        const x = a[0] + u[0] * s + n[0] * 1.7,
          z = a[1] + u[1] * s + n[1] * 1.7;
        if (rnd() < 0.55) {
          o.at('bench', x, LOW, z, n[0], n[1]);
          keep(x, z, 0.8);
          for (const e of [-0.45, 0.45]) if (rnd() < 0.5) person(o, rnd, x + u[0] * e, z + u[1] * e, Math.atan2(n[0], n[1]), 'sit', 1);
        } else {
          const way = rnd() < 0.5 ? 1 : -1,
            px = a[0] + u[0] * s,
            pz = a[1] + u[1] * s,
            two = rnd() < 0.5;
          person(o, rnd, px, pz, Math.atan2(u[0] * way, u[1] * way), 'walk');
          if (two) person(o, rnd, px + n[0] * 0.65, pz + n[1] * 0.65, Math.atan2(u[0] * way, u[1] * way), 'walk', 0, rnd() < 0.35 ? { child: 1 } : {});
        }
      }
    }
    for (let k = 0; k < Math.min(9, size / 420); k++) {
      const c = find(1.4);
      if (c) group(o, rnd, c, 2 + ((rnd() * 3) | 0));
    }
  }
}

/** a few people in a ring, talking */
function group(o, rnd, [x, z], many, y) {
  const r = 0.38 + many * 0.07,
    a0 = rnd() * 6.3;
  for (let j = 0; j < many; j++) {
    const a = a0 + (j / many) * 6.283;
    person(o, rnd, x + Math.sin(a) * r, z + Math.cos(a) * r, a + Math.PI, j ? pickOf(rnd, ['talk', 'idle', 'cup', 'look']) : 'talk', 0, many > 2 && j === many - 1 && rnd() < 0.5 ? { child: 1 } : {}, y);
  }
}

/** swings and a climbing frame on bark */
function play(o, rnd, [x, z], people) {
  const t = rnd() * 6.283,
    c = Math.cos(t),
    s = Math.sin(t),
    at = (u, v) => [x + c * u - s * v, z + s * u + c * v],
    R = 6.6;
  for (let i = 0; i < 14; i++) {
    const p = e => {
        const a = ((i + e) / 14) * 6.283;
        return [x + Math.cos(a) * R, 0.0, z + Math.sin(a) * R];
      },
      q = [[x, 0.0, z], p(1), p(0.5), p(0)];
    o.quad('soil', ...q, [0, 1, 0], q.flatMap(v => [v[0], v[2]]), [1.5, 1.2, 0.95]);
  }
  const a = at(-2.9, 0),
    b = at(2.6, 0);
  o.at('swings', a[0], 0, a[1], -s, c);
  o.at('playframe', b[0], 0, b[1], -s, c);
  if (!people) return;
  for (let k = 0; k < 7; k++) {
    const g = rnd() * 6.283,
      r = 4.6 + rnd() * 2.6,
      child = k < 4;
    person(o, rnd, x + Math.cos(g) * r, z + Math.sin(g) * r, child ? rnd() * 6.3 : Math.atan2(-Math.cos(g), -Math.sin(g)), child ? 'walk' : pickOf(rnd, ['idle', 'cup', 'phone']), 0, child ? { child: 1 } : {}, 0);
  }
}

/** two long tables, some of the seats taken */
function tables(o, rnd, [x, z]) {
  const t = rnd() * 6.283,
    c = Math.cos(t),
    s = Math.sin(t);
  for (const e of [-1.9, 1.9]) {
    const X = x + c * e,
      Z = z + s * e;
    o.at('picnictable', X, LOW, Z, -s, c);
    for (const side of [-1, 1])
      for (const v of [-0.55, 0.1, 0.72])
        if (rnd() < 0.55) person(o, rnd, X + c * side * 0.72 - s * v, Z + s * side * 0.72 + c * v, Math.atan2(-c * side, -s * side), 'sit', 1);
  }
}

/** raised beds for vegetables, and a shed for the tools */
function beds(o, rnd, [x, z]) {
  const t = rnd() * 6.283,
    c = Math.cos(t),
    s = Math.sin(t),
    at = (u, v) => [x + c * u - s * v, z + s * u + c * v],
    GROW = ['plant_shrub', 'plant_grass', 'plant_daisy', 'plant_fern'];
  const h = at(-3.3, 0);
  o.at('gardenshed', h[0], LOW, h[1], -s, c);
  for (let i = 0; i < 4; i++) {
    const [X, Z] = at(-0.6 + i * 1.7, 0);
    o.at('vegbed', X, LOW, Z, -s, c);
    for (let v = -1.2; v < 1.3; v += 0.4)
      for (const u of [-0.25, 0.25]) {
        const k = 0.5 + rnd() * 0.35;
        if (rnd() < 0.85) o.at(GROW[(i + ((v > 0) | 0)) % 4], X + c * u - s * v, LOW + 0.36, Z + s * u + c * v, rnd() - 0.5, rnd() - 0.5, k, [0.9, 1, 0.8]);
      }
  }
  for (let k = 0; k < 2; k++) {
    const p = at(0.25 + k * 1.7 + rnd() * 0.3, (rnd() - 0.5) * 3);
    person(o, rnd, ...p, rnd() * 6.3, 'look');
  }
}

/** people on the footpaths of the side streets, which have none otherwise. They keep to the side away from trees and poles */
export function strollers(o, R, rnd) {
  const { path, bl } = R;
  for (const c of R.cross)
    for (const side of [-1, 1]) {
      const a = armOf(c, side);
      if (!a) continue;
      const at = (x, e) => path.pos(c.s + a.o + a.k * (x - bl) + e, side * x);
      for (const e of [-1, 1])
        for (let x = bl + 9 + rnd() * 4; x < bl + 92; x += 2.5 + rnd() * 5) {
          const lane = e * (a.hw + Math.min(a.fw - 0.55, 1.75 + rnd() * 0.5)),
            p = at(x, lane),
            q = at(x + 1, lane),
            way = rnd() < 0.5 ? 1 : -1,
            t = Math.atan2((q[0] - p[0]) * way, (q[1] - p[1]) * way),
            k = rnd();
          person(o, rnd, p[0], p[1], t, k < 0.75 ? 'walk' : pickOf(rnd, ['phone', 'talk', 'idle']), 0, { with: pickOf(rnd, ['', '', 'tote', 'pack', 'paper']) }, 0.15);
          if (k < 0.3) {
            const r = at(x + 0.1, lane - e * 0.65);
            person(o, rnd, r[0], r[1], t, 'walk', 0, k < 0.08 ? { child: 1 } : {}, 0.15);
          }
        }
    }
}
