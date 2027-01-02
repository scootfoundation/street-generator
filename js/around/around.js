// Everything beyond a street and its own side streets: houses, larger buildings, trees, hedges and parked cars out to
// the horizon, in the same way for every place. Takes a record (record.js) and gives lists of shapes for flock.js to
// draw and a picture of the ground for ground-paint.js to make. No renderer.
import { look, lin } from './regions.js';
import { drift } from './plant.js';
import { REACH } from './record.js';
import { close } from './close.js';
import { grove } from './grove.js';
import { hills, pieces } from './hills.js';
import { offWater } from './harbour.js';
import { seaAt } from '../real/coast.js';
import { home } from '../places/homes/plan.js';
import { busy } from '../carpark/plan.js';

const CARS = ['#d8d9d8', '#e9e8e4', '#b9bdc0', '#7c8186', '#40464a', '#1c1d20', '#33415c', '#7d1f22', '#5c7d99'].map(lin),
  GLINT = [0.5, 0.52, 0.53];
const CLOSE = 130; // metres from the street inside which buildings get boards, iron and window frames
const GROWN = 70; // and trees are the street's own models, with every leaf
const hash = (x, z, k = 0) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * R: the resolved street. rec: what surrounds it. G: the ground, or null.
 * skip(x, z, r): true where something else already stands (the designed street, buildings of its own).
 * o: the scene, for what stands close enough to be made of real materials.
 * Returns { kind: { m: [16 numbers each], c: [3 each] } }
 */
export function around(R, rec, G, skip, o) {
  const L = look(rec.reg),
    out = {},
    level = ground(G);
  /** x, y, z: foot. c, s: which way its width runs. w, h, d: size */
  const at = (k, x, y, z, c, s, w, h, d, col) => {
    const q = (out[k] ||= { m: [], c: [] });
    q.m.push(c * w, 0, s * w, 0, 0, h, 0, 0, -s * d, 0, c * d, 0, x, y, z, 1);
    q.c.push(col[0], col[1], col[2]);
  };
  const beside = (x, z, far = CLOSE) => {
    const q = R.path.nearest(x, z);
    return q.d < far && q.s > -far && q.s < R.L + far;
  };
  for (const b of rec.bld) {
    if (b.near || skip(b.x, b.z, 0)) continue;
    const id = k => hash(b.x, b.z, k),
      wall = (b.big ? L.big : L.wall)(id(1)).map(v => v * (0.86 + id(2) * 0.2)),
      roof = b.roof.map(v => Math.min(0.74, v * 0.92)),
      far = Math.hypot(b.x, b.z),
      y = level(b.x, b.z) - Math.min(2.4, level.slope(b.x, b.z) * 6) - 0.1,
      gable = id(3) < L.gable,
      main = b.parts.reduce((m, p) => Math.max(m, Math.min(p[2], p[3])), 1),
      eave = b.eave + 0.1;
    if (!rec.base && beside(b.x, b.z) && home(o, R, b)) continue;
    if (!rec.base && beside(b.x, b.z)) close(o, rec.reg, b, wall, roof, gable, id);
    else b.parts.forEach(([u, v, w, d], i) => {
      const x = b.x + b.c * u - b.s * v,
        z = b.z + b.s * u + b.c * v,
        turn = d > w, // ridges run the long way
        [c, s, W, D] = turn ? [-b.s, b.c, d, w] : [b.c, b.s, w, d],
        drop = i * 0.03,
        h = eave - drop;
      if (b.shed && b.big) at('block', x, y - 0.5, z, c, s, W, h + 0.5, D, wall);
      else at(b.big ? (eave > 15 ? 'wall6' : eave > 8 ? 'wall3' : 'bigwall') : eave > 8 ? 'wall3' : eave > 4.7 ? 'wall2' : 'wall', x, y, z, c, s, W, h, D, wall);
      if (b.rise < 0.35) {
        at('flat', x, y + h - 0.02, z, c, s, W + 0.1, 1, D + 0.1, roof);
        return;
      }
      const rise = Math.max(0.3, (b.rise * D) / main),
        o = b.big ? 0.3 : 0.9,
        k = W / D;
      if (gable || b.big) {
        at('gable', x, y + h - 0.12, z, c, s, W + o * 0.7, rise + 0.12, D + o, roof);
        at('gend', x, y + h - 0.06, z, c, s, W, rise, D, wall);
      } else at(k < 1.25 ? 'hip1' : k < 1.7 ? 'hip2' : 'hip3', x, y + h - 0.12, z, c, s, W + o, rise + 0.12, D + o, roof);
    });
    const [u, v, w, d] = b.parts[0];
    if (!b.big && far < 900 && id(4) < L.chimney) {
      const a = (id(5) - 0.5) * w * 0.5,
        e = (id(6) - 0.5) * d * 0.4;
      at('block', b.x + b.c * (u + a) - b.s * (v + e), y + eave, b.z + b.s * (u + a) + b.c * (v + e), b.c, b.s, 0.6, b.rise + 0.9, 0.8, [0.27, 0.12, 0.08]);
    }
    if (b.big && far < 900)
      for (let i = 0; i < Math.min(9, (w * d) / 150); i++) {
        const a = (hash(b.x, i, 7) - 0.5) * (w - 4),
          e = (hash(b.z, i, 8) - 0.5) * (d - 4),
          t = hash(b.x, b.z, 9 + i),
          s = 0.6 + t * 1.1;
        at('block', b.x + b.c * (u + a) - b.s * (v + e), y + eave, b.z + b.s * (u + a) + b.c * (v + e), b.c, b.s, s, b.rise * 0.8 + 0.5 + t, s * 1.3, GLINT);
      }
  }
  const sum = L.trees.reduce((a, t) => a + t[1], 0);
  for (const t of rec.trees) {
    if (skip(t.x, t.z, t.r)) continue;
    // neighbours are often of a kind, so the kinds drift across the area instead of changing at every tree
    let u = (drift(t.x, t.z, 42) * 0.55 + hash(t.x, t.z) * 0.45) * sum,
      kind = L.trees[0][0];
    const slim = t.h / (2 * t.r);
    for (const [k, p] of L.trees) {
      kind = k;
      if ((u -= p) < 0) break;
    }
    if (t.h > 9 && slim > (t.h > 16 ? 1.3 : 1.75)) kind = 'conifer';
    else if ((kind === 'conifer' || kind === 'palm') && slim < 0.9) kind = 'round';
    const a = hash(t.x, t.z, 2) * 6.283,
      big = t.r * ({ palm: 1, conifer: 0.84 }[kind] || 1.12), // crowns run into each other; a conifer's twigs already reach past its measured edge
      k = t.tone * (0.84 + hash(t.x, t.z, 3) * 0.3),
      w = t.warm;
    const col = [k * w, k, k * (0.5 + 0.5 / w)],
      own = o && beside(t.x, t.z, GROWN) && grove(rec.reg, kind, { ...t, a }, col);
    if (own) {
      for (const q of own) if (!skip(q.x, q.z, 1)) o.at(q.name, q.x, 0, q.z, Math.sin(q.a), Math.cos(q.a), q.size, q.col);
      continue;
    }
    at('tree_' + kind, t.x, level(t.x, t.z) - 0.1, t.z, Math.cos(a), Math.sin(a), big, t.h / 2, big * (0.9 + hash(t.x, t.z, 4) * 0.2), col);
  }
  // beyond all that, out to where the land meets the sky: whole clumps of trees and roofs, too far off to tell apart
  for (let i = 0; i < 5200; i++) {
    const a = hash(i, 1) * 6.283,
      d = REACH * (1.03 + 2.2 * hash(i, 2) ** 1.5),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    if (Math.max(Math.abs(x), Math.abs(z)) < REACH || G?.sea?.(x, z)) continue;
    const k = hash(i, 3),
      y = level(x, z) - 1.5,
      s = 1 + d / 3000;
    if (k < 0.3 + L.canopy || level.slope(x, z) > 0.1) {
      const t = L.trees[(hash(i, 4) * 3) | 0][0];
      at('tree_' + (t === 'conifer' ? 'round' : t), x, y, z, Math.cos(k * 90), Math.sin(k * 90), (14 + k * 16) * s, 5 + hash(i, 5) * 3, (12 + hash(i, 6) * 18) * s, [0.85, 0.85, 0.85]);
    } else at('flat', x, y + 4 + hash(i, 5) * 3, z, Math.cos(a), Math.sin(a), (12 + k * 20) * s, 6, 16 * s, L.big(hash(i, 6)).map(v => v * 0.8));
  }
  parkCars(rec, at, level, skip, beside, o);
  return out;
}

/** put the surroundings of a street into its scene: shapes in o.around for flock.js, the record in o.rec for the ground */
export function neighbourhood(o, R, rec, skip) {
  o.rec = rec = hills(offWater(rec, R.geo, pieces), ground(o.G), seaAt(R.geo) || o.G?.sea);
  o.around = around(R, rec, o.G, skip, o);
}

/** cars along the side streets and in rows in the car parks */
function parkCars(rec, at, level, skip, beside, o) {
  const car = (x, z, c, s, i) => {
    if (skip(x, z, 2)) return;
    const t = hash(x, z, 5);
    if (!rec.base && beside(x, z, 150)) {
      const k = hash(x, z, 7);
      o.at(k < 0.4 ? 'suv' : k < 0.75 ? 'hybrid' : 'sedan', x, 0.01, z, c, s, 1, CARS[(hash(x, z, 6) * CARS.length) | 0]);
    } else at('car', x, level(x, z), z, c, s, 4.1 + t * 0.6, 1.42 + (t > 0.6 ? 0.25 : 0), 1.8, CARS[(hash(x, z, 6) * CARS.length) | 0]);
  };
  const mine = rec.roads.filter(r => r.k === 'car');
  for (const r of mine) {
    if (r.w > 11.5) continue;
    for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 9 || Math.hypot(a[0], a[1]) > 1000) continue;
      const c = (b[0] - a[0]) / l,
        s = (b[1] - a[1]) / l;
      for (let u = 7; u < l - 6; u += 6.2)
        for (const e of [-1, 1]) {
          const o = e * (r.w / 2 - 1.1),
            x = a[0] + c * u - s * o,
            z = a[1] + s * u + c * o;
          if (hash(x, z, 4) < 0.42 * (0.4 + drift(x, z, 70))) car(x, z, c * e, s * e);
        }
    }
  }
  for (const l of rec.land) if (l.k === 'parking') for (const q of spaces(l)) if (hash(q.x, q.z, 4) < (l.plan ? (l.plan.sale ? 0.94 : busy(q)) : 0.6)) l.plan && hash(q.x, q.z, 8) < 0.2 ? car(q.x, q.z, -q.c, -q.s) : car(q.x, q.z, q.c, q.s);
}

/** the spaces of a car park: as it was laid out (js/carpark), or plain rows where nobody did */
export const spaces = l => l.plan?.bays || bays(l.p);

const made = new WeakMap();
/** the parking spaces of a car park: rows along its long side. The ground picture paints the same ones */
export function bays(P) {
  if (made.has(P)) return made.get(P);
  let b = null;
  for (let i = 0; i < P.length; i++) {
    const a = P[i],
      q = P[(i + 1) % P.length],
      l = Math.hypot(q[0] - a[0], q[1] - a[1]);
    if (!b || l > b.l) b = { l, c: (q[0] - a[0]) / l, s: (q[1] - a[1]) / l };
  }
  const U = P.map(p => p[0] * b.c + p[1] * b.s),
    V = P.map(p => -p[0] * b.s + p[1] * b.c),
    [u0, u1, v0, v1] = [Math.min(...U), Math.max(...U), Math.min(...V), Math.max(...V)],
    out = [],
    within = (u, v) => {
      let c = false;
      for (let i = 0, j = U.length - 1; i < U.length; j = i++) if (V[i] > v !== V[j] > v && u < ((U[j] - U[i]) * (v - V[i])) / (V[j] - V[i]) + U[i]) c = !c;
      return c;
    };
  for (let row = 0, v = v0 + 2.9; v < v1 - 2.3; row++, v += row % 2 ? 11 : 5.1)
    for (let u = u0 + 1.8; u < u1 - 1.6; u += 2.55)
      if (within(u - 1.2, v - 2.3) && within(u + 1.2, v - 2.3) && within(u - 1.2, v + 2.3) && within(u + 1.2, v + 2.3))
        out.push({ x: u * b.c - v * b.s, z: u * b.s + v * b.c, c: -b.s * (row % 2 ? -1 : 1), s: b.c * (row % 2 ? -1 : 1) });
  made.set(P, out);
  return out;
}

/** height of the ground, kept on a 20 m grid: thousands of things stand on it, and asking the real one is slow */
function ground(G) {
  if (!G) return Object.assign(() => -0.08, { slope: () => 0 });
  const CELL = 20,
    kept = new Map(),
    node = (i, k) => {
      const q = i * 4096 + k;
      let v = kept.get(q);
      if (v === undefined) kept.set(q, (v = G.H(i * CELL, k * CELL)));
      return v;
    },
    four = (x, z) => {
      const i = Math.floor(x / CELL),
        k = Math.floor(z / CELL);
      return [node(i, k), node(i + 1, k), node(i, k + 1), node(i + 1, k + 1), x / CELL - i, z / CELL - k];
    };
  const f = (x, z) => {
    if (Math.abs(x) < 260 && Math.abs(z) < 260) return G.H(x, z); // close in, things must stand on it exactly
    const [a, b, c, d, u, v] = four(x, z);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  f.slope = (x, z) => {
    const [a, b, c] = four(x, z);
    return Math.hypot(b - a, c - a) / CELL;
  };
  return f;
}
