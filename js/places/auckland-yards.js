// The land round industrial buildings: a strip of grass or planting along the footpath, fences and gates, asphalt with
// concrete at the doors, cars parked at the front, and what stands in a yard. One call, yards(), from js/real/city.js
// once the sheds stand. No renderer in here.
import { carpark } from '../carpark/build.js';
import { layOut } from '../carpark/plan.js';
import { area, box, inside, minus, plus, poly, rings, tris } from '../real/geom.js';
import { hash } from '../noise.js';
import { addSign } from '../signs.js';
import { planHomes } from './homes/plan.js';
import { yardBeside } from '../street/yard-drives.js';
import { PARKED, TRUCKS } from '../truck-sizes.js';
import { H } from './auckland-kit.js';

const VERGE = 2.5, // metres of grass and fence between the footpath and the yard
  DEEP = 75, // how far back from the street yards are drawn in full
  PATH = 0.145,
  SEAL = 0.012,
  CARS = H(['#d8d9d8', '#1c1d20', '#7c8186', '#b9bdc0', '#33415c', '#7d1f22', '#e9e8e4', '#40464a']),
  CABS = H(['#e9e9e6', '#dfe0dc', '#2f4d73', '#8c2a26', '#e9e9e6', '#3c5d48', '#c58a2a', '#4c5257']),
  BOXES = H(['#7c3a2e', '#2f5472', '#8a8f90', '#4c6a55', '#a9703a', '#5b6166', '#37475c', '#b5b6b1']),
  WRAPS = H(['#eceeed', '#dfe3e4', '#c9d2d6', '#3a3d40', '#e6e1d4']),
  DRUMS = H(['#2f5f8c', '#2c3033', '#a03a2c', '#3f6f52']),
  GEAR = H(['#d9a01e', '#c9622a', '#4f6b3a', '#d8d9d6']),
  SIZE = { ...TRUCKS, ...PARKED, forklift: [3.6, 1.3, 2.3] },
  any = (list, v) => list[Math.floor(v * list.length) % list.length];

/** lays area a flat, or at y(x, z) */
function lay(o, mat, a, y, col, max = 12) {
  const g = tris(a, max),
    m = o.m(mat),
    base = m.p.length / 3,
    up = typeof y === 'function' ? y : () => y;
  for (const [x, z] of g.p) {
    m.p.push(x, up(x, z), z);
    m.n.push(0, 1, 0);
    m.uv.push(x, z);
    m.c.push(...col);
  }
  for (let i = 0; i < g.i.length; i += 3) {
    const [p, q, r] = [g.p[g.i[i]], g.p[g.i[i + 1]], g.p[g.i[i + 2]]],
      over = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
    m.i.push(base + g.i[i], base + g.i[i + (over ? 1 : 2)], base + g.i[i + (over ? 2 : 1)]);
  }
}

/**
 * a: { own, keep, roads, sheds, built, lat, other }. own: the strip of the designed street. keep: areas with a surface of their own.
 * lanes: service lanes. sheds: what industrial() gave, each with its ring. built: every building's outline as one area.
 */
export function yards(o, R, { own, keep, lanes, sheds, built, lat, other }) {
  const { path, bl, L, geo, cross } = R,
    lo = -R.ext[0],
    hi = L + R.ext[1],
    drives = (R.drives || []).map(d => ({ ...d, half: d.w / 2 })),
    strip = (side, v0, v1, s0 = lo, s1 = hi) => {
      const n = Math.max(1, Math.ceil((s1 - s0) / 3)),
        a = [],
        b = [];
      for (let i = 0; i <= n; i++) {
        const s = s0 + ((s1 - s0) * i) / n;
        a.push(path.pos(s, side * (bl + v0)));
        b.push(path.pos(s, side * (bl + v1)));
      }
      return poly([[...a, ...b.reverse()]]);
    },
    both = (v0, v1) => plus(strip(-1, v0, v1), strip(1, v0, v1)),
    within = (a, b) => minus(a, minus(a, b)),
    zone = (geo.lots || []).filter(l => l.use === 'industrial').map(l => l.p);

  /* ---- the ground ---- */
  /** whether somebody's front garden is there: homes/yard.js has laid it */
  const lots = planHomes(R).lots,
    homely = (s, side) => lots.some(l => l.side === side && s > l.a0 - 0.5 && s < l.a1 + 0.5),
    gardens = lots.length ? plus(...lots.map(l => strip(l.side, -0.5, DEEP, l.a0, l.a1))) : [];
  /** paving stays where there are shops */
  const shops = [];
  for (const side of [-1, 1]) for (let s = lo; s < hi; s += 6) if (!yardBeside(R, s + 3, side)) shops.push(strip(side, -0.5, 15, s - 0.05, Math.min(hi, s + 6.05)));
  const paving = shops.length ? minus(plus(...shops), own, keep, lanes, gardens) : [];
  lay(o, 'flags', paving, PATH, [1, 1, 1]);
  const gap = drives.length ? plus(...drives.map(d => strip(d.side, -0.1, VERGE + 0.2, d.s - d.half, d.s + d.half))) : [],
    open = minus(both(0, VERGE), own, keep, paving, gardens),
    fall = (x, z) => {
      const v = Math.abs(lat(x, z).x) - bl;
      return PATH - (PATH - SEAL) * Math.min(1, Math.max(0, v / VERGE));
    },
    tone = geo.lat ? 0.95 + hash(geo.lat * 100, geo.lon * 100) * 0.35 : 1,
    seal = [tone, tone, tone * 0.98];
  lay(o, 'asphalt', within(open, gap), fall, seal, 4);
  lay(o, 'turf', minus(open, gap, built), fall, [1, 1, 1], 4);
  let back = minus(both(VERGE, DEEP), own, keep, lanes, built, paving, gardens);
  if (zone.length) back = within(back, plus(poly(zone), both(VERGE, 14))); // what the map calls industrial often stops short of the footpath
  lay(o, 'asphalt', back, SEAL, seal);

  /* ---- what is free ---- */
  const held = [], // boxes already standing: [x, z, ux, uz, half length, half width]
    corners = ([x, z, ux, uz, l, w]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + ux * a * l - uz * b * w, z + uz * a * l + ux * b * w]),
    solid = geo.roads.filter(r => r.k === 'car').flatMap(r => r.p.slice(1).map((b, i) => [r.p[i], b, r.w / 2 + 2.5])),
    way = geo.roads.filter(r => r.k === 'svc').flatMap(r => r.p.slice(1).map((b, i) => [r.p[i], b, r.w / 2 + 0.4])),
    off = (list, x, z) =>
      list.every(([a, b, r]) => {
        const dx = b[0] - a[0],
          dz = b[1] - a[1],
          t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) > r;
      }),
    parks = (geo.lots || []).filter(l => l.k === 'parking').map(l => l.p),
    greens = geo.green.map(g => g.p),
    /** room for a box with its middle at x, z, pointing along u. lane: it may stand on a service lane */
    room = (x, z, ux, uz, l, w, lane) => {
      const me = [x, z, ux, uz, l / 2, w / 2],
        n = Math.max(1, Math.ceil(l / 4));
      for (let i = 0; i <= n; i++)
        for (const b of [-1, 0, 1]) {
          const a = (i / n - 0.5) * l,
            px = x + ux * a - uz * b * (w / 2),
            pz = z + uz * a + ux * b * (w / 2),
            q = lat(px, pz);
          if (q.in && Math.abs(q.x) < bl + VERGE + 0.4) return false;
          if (other(px, pz) || !off(solid, px, pz) || (!lane && !off(way, px, pz))) return false;
          if (parks.some(p => inside(p, px, pz)) || greens.some(p => inside(p, px, pz))) return false;
          if (zone.length && !zone.some(p => inside(p, px, pz))) return false;
        }
      return !held.some(h => overlap(me, h, corners));
    },
    hold = (x, z, ux, uz, l, w) => held.push([x, z, ux, uz, l / 2, w / 2]),
    put = (k, x, z, fx, fz, col, y = SEAL) => o.at(k, x, y, z, fx, fz, 1, col);

  /* ---- each shed: concrete at its doors, trucks backed up to them, cars at the front, goods along its walls ---- */
  const aprons = [];
  for (const q of sheds) {
    const near = lat(q.c.x, q.c.z),
      dist = Math.abs(near.x) - bl;
    if (near.s < lo - 20 || near.s > hi + 20 || dist > DEEP + 60) continue;
    for (const { f, u, w } of q.doors) {
      const P = (a, n) => [f.ox + f.ux * a + f.nx * n, f.oz + f.uz * a + f.nz * n],
        at = P(u, 0),
        id = hash(at[0], at[1]);
      if (Math.abs(lat(...at).x) - bl > DEEP) continue;
      aprons.push([P(u - w / 2 - 1.5, 0), P(u + w / 2 + 1.5, 0), P(u + w / 2 + 2.5, 9), P(u - w / 2 - 2.5, 9)]);
      if (q.units && id > 0.3) continue;
      for (const k of id < 0.14 ? ['trucksemi', 'truckcurtain', 'truckbox'] : id < 0.3 ? ['truckcurtain', 'truckbox'] : id < 0.42 ? ['truckbox'] : id < 0.5 ? ['forklift'] : []) {
        const [l, wide] = SIZE[k],
          out = l / 2 + (k === 'forklift' ? 1.5 : 1.1),
          [x, z] = P(u, out);
        if (!room(x, z, f.nx, f.nz, l, wide + 0.5, true)) continue;
        hold(x, z, f.nx, f.nz, l, wide + 0.6);
        put(k, x, z, f.nx, f.nz, any(k === 'forklift' ? GEAR : CABS, id * 37));
        break;
      }
    }
    frontCars(q);
    along(q);
  }
  if (aprons.length) lay(o, 'conc', minus(within(poly(aprons.map(p => (area(p) < 0 ? p.slice().reverse() : p))), back), []), SEAL + 0.004, [0.62, 0.62, 0.59]);

  /** marked bays between the grass and the front of a building */
  function frontCars(q) {
    const f = q.front,
      a = lat(f.ox, f.oz),
      b = lat(f.ox + f.ux * f.W, f.oz + f.uz * f.W),
      deep = Math.min(Math.abs(a.x), Math.abs(b.x)) - bl - VERGE,
      side = Math.sign(a.x);
    if (!a.in || !b.in || Math.sign(b.x) !== side || deep < 7.5 || deep > 45) return;
    const s0 = Math.max(4, Math.min(a.s, b.s) + 0.5),
      s1 = Math.min(L - 4, Math.max(a.s, b.s) - 0.5);
    if (s1 - s0 < 9) return;
    const land = within(minus(strip(side, VERGE + 0.3, VERGE + Math.min(deep - 1.6, 18), s0, s1), keep, built, ...aprons.map(p => poly([p]))), back),
      ring = rings(land).sort((p, r) => Math.abs(area(r)) - Math.abs(area(p)))[0];
    if (!ring || Math.abs(area(ring)) < 60) return;
    const plan = layOut({
      ring,
      roads: [...geo.roads.filter(r => r.k === 'svc').map(r => ({ p: r.p, w: Math.max(r.w, 5.5) })), ...drives.filter(d => d.side === side).map(d => ({ p: [path.pos(d.s, side * bl), path.pos(d.s, side * (bl + VERGE + deep))], w: d.w }))],
      blocks: [],
      plain: true,
    });
    plan.bays = plan.bays.filter(p => room(p.x, p.z, p.c, p.s, 4.4, 2, false));
    if (plan.bays.length < 2) return;
    carpark(o, { ...plan, isles: [], lamps: [], trolleys: [], arrows: [] }, { nz: true, land: [], mouth: () => true });
    for (const p of plan.bays) {
      hold(p.x, p.z, p.c, p.s, 4.9, 2.3);
      const id = hash(p.x, p.z);
      if (id > 0.72 || p.kind) continue;
      const back = hash(p.z, p.x) < 0.2 ? -1 : 1;
      put(any(['hybrid', 'ute', 'suv', 'sedan', 'ute', 'workvan', 'wagon', 'compact'], id * 53), p.x, p.z, p.c * back, p.s * back, any(CARS, id * 91));
    }
  }

  /** pallets, tanks, skips and lengths of steel against the walls of a yard */
  function along(q) {
    for (const f of q.faces) {
      if (f.W < 7 || f === q.front) continue;
      for (let u = 3; u < f.W - 3; u += 4.4) {
        const P = n => [f.ox + f.ux * u + f.nx * n, f.oz + f.uz * u + f.nz * n],
          at = P(1.6),
          id = hash(at[0] * 1.3, at[1]);
        if (id > 0.5 || Math.abs(lat(...at).x) - bl > DEEP || q.doors.some(d => d.f === f && Math.abs(d.u - u) < d.w / 2 + 2.6)) continue;
        const [k, l, w, col] = any(
          [
            ['pallets', 2.7, 1.1],
            ['goods', 4, 1.1, WRAPS],
            ['cagetank', 1.3, 1.1],
            ['skip', 3.8, 1.9, GEAR],
            ['drums', 1.3, 1.1, DRUMS],
            ['pallets', 2.7, 1.1],
            ['lengths', 6, 1.8],
          ],
          id * 61,
        );
        if (!room(...at, f.ux, f.uz, l, w, false)) continue;
        hold(...at, f.ux, f.uz, l, w);
        put(k, ...at, f.nx, f.nz, col && any(col, id * 29));
      }
    }
  }

  /* ---- open yards: rows of containers, trailers and trucks, in line with the nearest shed ---- */
  for (const q of sheds) {
    const c = box(q.ring),
      near = lat(q.c.x, q.c.z);
    if (near.s < lo || near.s > hi || Math.abs(near.x) - bl > DEEP + 30 || c.A < 700) continue;
    const id = hash(c.x, c.z);
    if (id > 0.75) continue;
    const mix = id < 0.3 ? ['container40', 'container20', 'container40'] : id < 0.5 ? ['trailercurtain', 'trucksemi', 'trailerskeleton', 'truckcontainer'] : ['truckdeck', 'truckbox', 'container20', 'truckcurtain'];
    let many = 0;
    for (const [e, size] of [[1, c.d], [-1, c.d]])
      for (const n of [9, 13, 24])
        for (let a = -c.w / 2 + 2; a < c.w / 2; a += n > 20 ? 3.1 : 15) {
          if (many > 14) break;
          const row = n > 20, // side by side, or nose to tail along the fence
            v = e * (size / 2 + n + 4),
            x = c.x + c.c * a - c.s * v,
            z = c.z + c.s * a + c.c * v,
            r = hash(x, z);
          if (r > (row ? 0.7 : 0.35)) continue;
          const k = any(mix, r * 43),
            [l, w] = SIZE[k],
            [ux, uz] = row ? [-c.s * e, c.c * e] : [c.c, c.s];
          if (Math.abs(lat(x, z).x) - bl > DEEP || !room(x, z, ux, uz, l + 0.6, w + 0.4, false)) continue;
          hold(x, z, ux, uz, l + 0.4, w + 0.3);
          const col = /^container/.test(k) ? BOXES : CABS;
          put(k, x, z, ux, uz, any(col, r * 97));
          if (/^container/.test(k)) for (let j = 1; j < 1 + Math.floor(hash(z, x) * 3); j++) o.at(k, x, SEAL + j * SIZE[k][2], z, ux, uz, 1, any(col, r * 97 + j * 0.37));
          many++;
        }
  }

  /* ---- along the footpath: hedges, fences, gates, trees and the names at the gate ---- */
  for (const side of [-1, 1]) {
    const working = s => /industrial|offices/.test(R.area.beside(s, side)),
      gate = s => drives.find(d => d.side === side && Math.abs(d.s - s) < d.half + 0.4),
      clear = (s, v) => {
        if (cross.some(c => Math.abs(s - c.s) < c.hw + 5)) return false;
        const p = path.pos(s, side * (bl + v));
        return !other(...p) && !other(...path.pos(s, side * (bl + v + 1))) && !parks.some(r => inside(r, ...p)) && !greens.some(r => inside(r, ...p)) && off(solid, ...p) && yardBeside(R, s, side) && !homely(s, side);
      };
    // each stretch between gates belongs to one yard, with one kind of edge
    const ends = [lo, ...drives.filter(d => d.side === side).map(d => d.s), hi].sort((a, b) => a - b);
    for (let i = 1; i < ends.length; i++)
      for (let a = ends[i - 1]; a < ends[i]; a += 62) {
        const b = Math.min(ends[i], a + 62),
          id = hash(a + side * 3.1, geo.lat * 50),
          kind = id < 0.3 ? 'grass' : id < 0.58 ? 'hedge' : id < 0.82 ? 'barfence' : 'wirefence';
        if (/fence/.test(kind))
          for (let s = a + 1.5; s < b - 1.5; s += 3) {
            if (!working(s) || [-1.5, 0, 1.5].some(d => gate(s + d) || !clear(s + d, VERGE - 0.3))) continue;
            const p = path.pos(s, side * (bl + VERGE - 0.3)),
              t = path.at(s);
            put(kind, p[0], p[1], -t.tz * side, t.tx * side, undefined, PATH - 0.13);
          }
        if (kind === 'hedge')
          for (let s = a + 0.5; s < b; s += 0.62) {
            if (gate(s) || !clear(s, 2)) continue;
            const h = hash(s, side),
              p = path.pos(s + h * 0.2, side * (bl + 1.95 + h * 0.3));
            o.at(id < 0.38 ? 'plant_flaxlow' : id < 0.48 ? 'plant_rengarenga' : 'plant_shrub', p[0], 0.05, p[1], Math.sin(h * 40), Math.cos(h * 40), 0.8 + h * 0.3);
          }
        const tree = id * 7.3 % 1 < 0.4 ? 'titoki' : id * 7.3 % 1 < 0.7 ? 'pohutukawa' : 'planetree';
        for (let s = a + 6; s < b - 4; s += 13) {
          const h = hash(s * 1.7, side + 5),
            at = s + h * 4;
          if (h > 0.5 || gate(at) || gate(at + 3) || gate(at - 3) || !clear(at, 1.3)) continue;
          const p = path.pos(at, side * (bl + 1.15));
          o.at(tree, p[0], 0.06, p[1], Math.sin(h * 60), Math.cos(h * 60), 0.6 + h * 0.6);
        }
      }
    for (const d of drives) {
      if (d.side !== side) continue;
      const id = hash(d.s, side * 9),
        e = id < 0.5 ? -1 : 1,
        s = d.s + e * (d.half + 1.5),
        t = path.at(s);
      if (!working(d.s) || !clear(s, 1)) continue;
      const p = path.pos(s, side * (bl + 1.1)),
        tall = 2.6 + id * 1.2;
      addSign(o, 'ind', 'tall', drives.indexOf(d) * 5 + Math.floor(tone * 90), [p[0], 0.2 + tall / 2, p[1]], [t.tz, 0, -t.tx], [t.tx, 0, t.tz], tall * 0.37, tall, 0.18, true);
      hold(p[0], p[1], t.tx, t.tz, 1, 1.5);
      const g = d.s - e * (d.half + 3.5);
      if (id > 0.45 && [-3, 0, 3].every(k => clear(g + k, VERGE) && !gate(g + k))) {
        const w = path.pos(g, side * (bl + VERGE + 0.1)),
          v = path.at(g);
        put('yardgate', w[0], w[1], -v.tz * side, v.tx * side);
      }
    }
  }
}

/** whether two boxes meet: each given as in `held` */
function overlap(a, b, corners) {
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) > Math.hypot(a[4], a[5]) + Math.hypot(b[4], b[5])) return false;
  const A = corners(a),
    B = corners(b);
  for (const [ux, uz] of [[a[2], a[3]], [-a[3], a[2]], [b[2], b[3]], [-b[3], b[2]]]) {
    const on = P => P.map(p => p[0] * ux + p[1] * uz),
      p = on(A),
      q = on(B);
    if (Math.max(...p) < Math.min(...q) || Math.max(...q) < Math.min(...p)) return false;
  }
  return true;
}
