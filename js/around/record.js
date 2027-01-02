// What surrounds a street, as one plain record whatever it was read from: buildings cut into wings, trees, roads and
// land, in metres from the middle. A survey (survey.js) already is one; this makes the same from map data, or from
// nothing for an invented street. No renderer.
//   bld:   { x, z, c, s, eave, rise, roof, big, parts, near? }   near: drawn in detail elsewhere, kept here for trees and ground
//   trees: { x, z, h, r, tone, warm }   roads: { k: car | svc | ped | path, w, p }   land: { k: park | wood | water | parking | paved, p }
import { centralRing } from '../area.js';
import { wings } from './wings.js';
import { look } from './regions.js';
import { plant } from './plant.js';
import { plansFor } from '../carpark/places.js';
import { sitesFor } from '../retail/sites.js';

export const REACH = 1640; // how far surroundings are drawn, which is how far the real ground is known

/** roof and walls for one building of a given floor count, where nothing was measured */
function raise(w, lv, h, big, L, r) {
  const main = w.parts.reduce((m, p) => Math.max(m, Math.min(p[2], p[3])), 0),
    flat = main > 34 || (big && (lv > 2 || r() < 0.45)),
    rise = flat ? 0 : Math.min(4.5, (main / 2) * L.pitch * (big ? 0.35 : 0.8 + r() * 0.35));
  const eave = Math.max(2.4, h ? h - rise * 0.6 : big ? lv * 3.4 + 0.8 : lv * 2.8);
  return { ...w, eave, rise, big, lv, roof: (big ? L.big : L.roof)(r()) };
}

/** geo: what osm.js read round a pin. drawn: which of geo.bld something else draws. isShed(x, z, b): whether a large building there is a shed, without rows of windows */
export function fromMap(geo, reg, rnd, drawn = () => false, isShed = () => false) {
  const L = look(reg),
    plans = plansFor(geo),
    town = centralRing(geo),
    bld = [];
  for (const b of geo.bld) {
    const w = wings(b.p);
    if (!w) continue;
    bld.push({ ...(isShed(w.x, w.z, b) && { shed: 1 }), ...raise(w, b.lv, b.h, w.area > 420 || !!b.shop || b.lv > 3, L, rnd), known: b.k, near: drawn(b) });
  }
  const rec = {
    reg,
    half: 520,
    roads: geo.roads,
    ...(geo.decks && { decks: geo.decks }), // where the street is a bridge, so nothing is painted on the land below
    land: [
      ...(town ? [{ k: 'paved', p: town }] : []), // hardly anything is left open between the buildings there
      ...(geo.sea || []).map(g => ({ k: 'water', p: g.p })),
      ...geo.green.map(g => ({ k: g.wood ? 'wood' : 'park', p: g.p })),
      ...geo.water.map(g => ({ k: 'water', p: g.p })),
      ...sitesFor(geo).stations.map(q => ({ k: 'paved', p: q.land })),
      ...(geo.lots || []).map((g, i) => ({ k: g.k, p: g.p, plan: plans[i] })),
    ],
    bld,
    trees: geo.trees.map(([x, z]) => ({ x, z, h: L.tall * (0.9 + rnd() * 0.5), r: 2.6 + rnd() * 1.6, tone: 1, warm: 1 })),
  };
  plant(rec, L, rnd);
  return carryOn(rec, 367, 512);
}

/**
 * Past the edge of the data the neighbourhood goes on as its own mirror image, square by square, so that streets meet
 * across each join and houses still stand along them. side: half a square that lies wholly in the data. from: where the data ends.
 */
export function carryOn(rec, side, from) {
  const n = Math.ceil((REACH - side) / (2 * side)),
    out = { ...rec, half: REACH, roads: [...rec.roads], land: [...rec.land], bld: [...rec.bld], trees: [...rec.trees], core: from },
    within = q => Math.abs(q.x) < side && Math.abs(q.z) < side,
    bld = rec.bld.filter(within),
    trees = rec.trees.filter(within),
    lies = (x, z) => Math.hypot(x, z) > from && Math.abs(x) < REACH && Math.abs(z) < REACH;
  const roads = rec.roads.filter(r => r.k !== 'path').flatMap(r => clip(r.p, side).map(p => ({ ...r, p }))),
    land = rec.land.filter(l => l.p.every(p => Math.abs(p[0]) < side * 1.15 && Math.abs(p[1]) < side * 1.15));
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      if (!i && !j) continue;
      const fx = i % 2 ? -1 : 1,
        fz = j % 2 ? -1 : 1,
        X = x => i * 2 * side + fx * x,
        Z = z => j * 2 * side + fz * z;
      for (const b of bld) {
        const x = X(b.x),
          z = Z(b.z);
        if (!lies(x, z)) continue;
        // mirrored once, the long side turns the other way and "across" changes sign
        out.bld.push({ ...b, near: false, echo: 1, x, z, c: b.c * fx, s: b.s * fz, parts: fx * fz < 0 ? b.parts.map(p => [p[0], -p[1], p[2], p[3]]) : b.parts });
      }
      for (const t of trees) {
        const x = X(t.x),
          z = Z(t.z);
        if (lies(x, z)) out.trees.push({ ...t, x, z });
      }
      for (const [list, to] of [[roads, out.roads], [land, out.land]])
        for (const r of list) {
          const p = r.p.map(q => [X(q[0]), Z(q[1])]);
          if (p.some(q => lies(...q))) to.push({ ...r, p, echo: 1, plan: undefined });
        }
    }
  return out;
}

/** the parts of a line inside a square */
function clip(P, a) {
  const out = [];
  let run = null;
  for (let i = 1; i < P.length; i++) {
    const [p, q] = [P[i - 1], P[i]],
      d = [q[0] - p[0], q[1] - p[1]];
    let t0 = 0,
      t1 = 1;
    for (const k of [0, 1]) {
      if (Math.abs(d[k]) < 1e-9) {
        if (Math.abs(p[k]) > a) t1 = -1;
        continue;
      }
      const u = (-a - p[k]) / d[k],
        v = (a - p[k]) / d[k];
      t0 = Math.max(t0, Math.min(u, v));
      t1 = Math.min(t1, Math.max(u, v));
    }
    if (t0 >= t1) {
      run = null;
      continue;
    }
    const at = t => [p[0] + d[0] * t, p[1] + d[1] * t];
    if (!run || t0 > 0) out.push((run = [at(t0)]));
    run.push(at(t1));
    if (t1 < 1) run = null;
  }
  return out;
}

/**
 * An invented street has no map, so one is laid out: streets parallel to it and across it, in blocks that suit low
 * houses, with the designed street's own side streets running on. R: the resolved street. gap: depth of a block.
 */
export function invent(R, reg, rnd) {
  const { path, L, bl } = R,
    K = look(reg),
    half = 720,
    mid = path.pos(L / 2, 0),
    f = path.at(L / 2),
    at = (u, v) => [mid[0] + f.tx * u - f.tz * v, mid[1] + f.tz * u + f.tx * v],
    roads = [],
    bld = [],
    lanes = [],
    cross = [];
  for (let v = bl + 92; v < half; v += 88 + rnd() * 16) for (const e of [-1, 1]) lanes.push(e * v);
  const arms = R.cross.map(c => c.s - L / 2);
  for (const s of arms) cross.push(s);
  for (const e of [-1, 1]) {
    const ends = arms.filter(s => s * e > 0);
    for (let u = (ends.length ? Math.max(...ends.map(Math.abs)) : 60) + 130; u < half; u += 130 + rnd() * 70) cross.push(e * u);
  }
  for (const e of [-1, 1]) roads.push({ k: 'car', w: 2 * bl - 6, p: [at(e * (L / 2 + R.ext[e > 0 ? 1 : 0] - 4), 0), at(e * half, 0)] }); // the street itself, running on
  for (const v of lanes) roads.push({ k: 'car', w: 7.5, p: [at(-half, v), at(half, v)] });
  for (const u of cross) for (const e of [-1, 1]) roads.push({ k: 'car', w: 8, p: [at(u, e * (arms.includes(u) ? bl + 20 : bl)), at(u, e * half)] });
  const rows = [...lanes].sort((a, b) => a - b),
    clear = (u, m) => cross.every(c => Math.abs(c - u) > m);
  const house = (u, v, e) => {
    const w = 8.5 + rnd() * 4,
      d = 11 + rnd() * 6,
      [x, z] = at(u, v),
      parts = [[0, 0, d, w]];
    if (rnd() < 0.6) parts.push([(rnd() - 0.5) * d * 0.5, (rnd() < 0.5 ? -1 : 1) * w * 0.35, 4.5 + rnd() * 3, w]);
    const c = -f.tz * e,
      s = f.tx * e;
    bld.push({ ...raise({ x, z, c, s, area: w * d, parts }, rnd() < 0.25 ? 2 : 1, 0, false, K, rnd) });
  };
  for (const v of rows)
    for (const e of [-1, 1])
      for (let u = -half + 10; u < half - 10; u += 14 + rnd() * 4) {
        const V = v + e * (17 + rnd() * 4);
        if (clear(u, 15) && Math.abs(V) > bl + 34) house(u, V, e);
      }
  // yards and customer parking behind the shops, between one side street and the next
  const land = [],
    stops = [-L / 2 - R.ext[0], ...arms, L / 2 + R.ext[1]];
  for (let i = 1; i < stops.length; i++)
    for (const e of [-1, 1]) {
      const a = stops[i - 1] + 13,
        b = stops[i] - 13;
      for (let u = a; u < b - 18; u += 46 + rnd() * 30) {
        const w = Math.min(b - u, 30 + rnd() * 24),
          v0 = bl + 20,
          v1 = bl + 36 + rnd() * 14;
        if (rnd() < 0.75) land.push({ k: rnd() < 0.7 ? 'parking' : 'paved', p: [at(u, e * v0), at(u + w, e * v0), at(u + w, e * v1), at(u, e * v1)] });
      }
    }
  const rec = { reg, half, roads, bld, trees: [], land };
  plant(rec, K, rnd);
  return carryOn(rec, 500, 690);
}

/**
 * Round an invented street of tall buildings: avenues beside it, its own cross streets running on, and blocks built up
 * to the footpath on every side. full(x, z, r): something taller already stands here
 */
export function inventBlocks(R, reg, rnd, full) {
  const { path, L, bl } = R,
    K = look(reg),
    half = 760,
    mid = path.pos(L / 2, 0),
    f = path.at(L / 2),
    at = (u, v) => [mid[0] + f.tx * u - f.tz * v, mid[1] + f.tz * u + f.tx * v],
    roads = [],
    bld = [],
    arms = R.cross.map(c => c.s - L / 2).sort((a, b) => a - b),
    cross = [...arms],
    lanes = [];
  for (const e of [-1, 1]) {
    const end = arms.length ? (e > 0 ? arms.at(-1) : arms[0]) : 0;
    for (let u = end + e * 82; Math.abs(u) < half; u += e * 82) cross.push(u);
    for (let v = bl + 97; v < half; v += v < bl + 100 ? 178 : 150) lanes.push(e * v);
    roads.push({ k: 'car', w: 2 * bl - 8, p: [at(e * (L / 2 + R.ext[e > 0 ? 1 : 0] - 4), 0), at(e * half, 0)] });
  }
  for (const v of lanes) roads.push({ k: 'car', w: 14, p: [at(-half, v), at(half, v)] });
  for (const u of cross) for (const e of [-1, 1]) roads.push({ k: 'car', w: 9.5, p: [at(u, e * (arms.includes(u) ? bl + 20 : bl)), at(u, e * half)] });
  const U = cross.sort((a, b) => a - b),
    V = [...lanes, 0].sort((a, b) => a - b),
    put = (u, v, w, d, turn) => {
      const [x, z] = at(u, v);
      if (full(x, z, Math.max(w, d) / 2)) return;
      const lv = 4 + Math.floor(rnd() ** 2 * 6),
        c = turn ? -f.tz : f.tx,
        s = turn ? f.tx : f.tz;
      bld.push({ x, z, c, s, area: w * d, parts: [[0, 0, w, d]], eave: lv * 3.2 + 1, rise: 0, big: true, lv, roof: K.big(rnd()) });
    };
  for (let i = 1; i < U.length; i++)
    for (let j = 1; j < V.length; j++) {
      const [u0, u1] = [U[i - 1] + 8.5, U[i] - 8.5],
        v0 = V[j - 1] + (V[j - 1] ? 11 : bl),
        v1 = V[j] - (V[j] ? 11 : bl),
        deep = 16;
      if (u1 - u0 < 20 || v1 - v0 < 30) continue;
      for (const e of [0, 1]) {
        for (let v = v0; v < v1 - 5; ) {
          const w = Math.min(v1 - v, 8 + rnd() * 14);
          put(e ? u1 - deep / 2 : u0 + deep / 2, v + w / 2, w, deep, true);
          v += w;
        }
        for (let u = u0 + deep; u < u1 - deep - 5; ) {
          const w = Math.min(u1 - deep - u, 9 + rnd() * 14);
          put(u + w / 2, e ? v1 - deep / 2 : v0 + deep / 2, w, deep, false);
          u += w;
        }
      }
    }
  const rec = { reg, half, roads, bld, trees: [], land: [], base: '#8d8b85' };
  plant(rec, { ...K, canopy: 0.1 }, rnd);
  return carryOn(rec, 500, 730);
}
