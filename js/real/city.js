// Everything around a street in a real place: the surrounding streets, the buildings on their real outlines,
// parks, water and trees, from data read by osm.js. Draws into the same scene lists as generate.js. No renderer.
import { underneath } from '../street/on-bridge.js';
import { rng, armOf } from '../model.js';
import { building } from '../buildings.js';
import { aklBuild } from '../places/auckland-buildings.js';
import { industrial, shedAt } from '../places/auckland-sheds.js';
import { overbridges } from '../street/overbridges.js';
import { works } from '../street/yard-drives.js';
import { yards } from '../places/auckland-yards.js';
import { inCentre } from '../places/auckland-city.js';
import { taken } from './landmarks.js';
import { fromMap } from '../around/record.js';
import { harbour } from '../around/harbour.js';
import { neighbourhood } from '../around/around.js';
import { isHome, yardTree } from '../places/homes/plan.js';
import { flatBlock, flatKind } from '../places/homes/flats.js';
import { SET_BACK, isLocal, localShops } from '../places/homes/locals.js';
import { carparkLand, carparks } from '../carpark/places.js';
import { driveThroughs } from '../retail/fast.js';
import { forecourtsAndRoofs } from '../retail/fuel.js';
import { forecourts } from '../retail/sites.js';
import { parkingBuilding } from '../carpark/tower.js';
import { carYards, yardLand } from '../retail/yards.js';
import { store, storeKind } from '../retail/store.js';
import { ribbons, minus, plus, poly, grow, rings, tris, inside, box, area } from './geom.js';
const hex = h => {
    const n = parseInt(h.slice(1), 16),
      f = v => {
        v /= 255;
        return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
    return [f(n >> 16), f((n >> 8) & 255), f(n & 255)];
  },
  H = a => a.map(hex),
  pick = (r, a) => a[Math.min(a.length - 1, (r() * a.length) | 0)];
const WALL = {
  us: H(['#9c5f4a', '#85503f', '#a98468', '#a8957e', '#c9bda8', '#917463', '#d5cbb8', '#8a8176']),
  gb: H(['#a98468', '#8a6a55', '#9c5f4a', '#b79f80', '#d9d2c2', '#cfc4b0', '#77706a']),
  nz: H(['#ece5d3', '#d9d4c8', '#c9cdca', '#b8bcb9', '#a9a79e', '#d8cfbd', '#8d9496', '#a65a42']),
  asia: H(['#dcdad3', '#c9c9c4', '#b9b4a8', '#e6e2d8', '#a8a39a', '#9a8878', '#c2b8a8']),
  eu: H(['#e2d3b6', '#d8c4a0', '#e6dcc8', '#cdbfa6', '#d9b99a', '#c9c3b6', '#e8e0d0', '#b9a88c']),
};
const ROOF = {
  us: H(['#4a4a4b', '#57565a', '#8b8b88']),
  gb: H(['#4b4d52', '#5a5550', '#6b4a3e']),
  nz: H(['#8d9496', '#9aa1a3', '#7a3b33', '#56605d', '#6a7478', '#b3b6b4']),
  asia: H(['#6a6c6e', '#85837e', '#55585c']),
  eu: H(['#9a5b41', '#8a5440', '#a46a4c', '#5d5a58']),
};
/** which set of building patterns suits a country */
export const region = cc =>
  cc === 'us' || cc === 'ca'
    ? 'us'
    : cc === 'gb' || cc === 'ie'
      ? 'gb'
      : cc === 'nz' || cc === 'au'
        ? 'nz'
        : /^(jp|kr|cn|tw|hk|mo|sg|my|th|vn|id|ph)$/.test(cc)
          ? 'asia'
          : 'eu';
const UP = [0, 1, 0];
const BERM = 2.6; // metres of grass beside a street of houses that is not the one being designed
/** leaves out pieces too small to be a piece of road */
const whole = a => {
  const size = rings(a).map(area);
  return a.filter((_, i) => size[i] < 0 || size[i] > 4); // below nothing = a hole in another piece
};

/** a flat area at height y (buildings: inside Out.fixed), cut small enough to follow the ground */
function sheet(o, mat, a, y, { max = 12, col = [1, 1, 1], uv = 1 } = {}) {
  const t = tris(a, max),
    m = o.m(mat),
    b = m.p.length / 3;
  for (const [x, z] of t.p) {
    m.p.push(x, y, z);
    m.n.push(0, 1, 0);
    m.uv.push(x * uv, z * uv);
    m.c.push(...col);
  }
  for (let i = 0; i < t.i.length; i += 3) {
    const [p, q, r] = [t.p[t.i[i]], t.p[t.i[i + 1]], t.p[t.i[i + 2]]],
      up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
    m.i.push(b + t.i[i], b + t.i[i + (up ? 1 : 2)], b + t.i[i + (up ? 2 : 1)]);
  }
}

/** choose a pattern for a building on the street: real storeys, a look that suits the place or the one chosen in the Scene panel */
function pattern(b, reg, mix, r, w, A) {
  const fl = b.lv,
    any = l => {
      let x = r();
      for (const [k, p] of l) if ((x -= p) < 0) return k;
      return l[0][0];
    },
    shop = b.shop || (!b.home && r() < 0.6);
  if (mix !== 'real') {
    if (/^akl/.test(mix)) return fl <= 4 ? { akl: 1, k: 'shops' } : { k: 'post', shop };
    const q = building.pick({ mix, min: fl, max: fl }, r, false);
    return { k: q.k, shop: q.shop };
  }
  if (fl > 14)
    return {
      k: any([
        ['modern', 0.55],
        ['post', 0.3],
        ['apart', 0.15],
      ]),
      shop: true,
    };
  if (reg === 'us')
    return {
      k:
        fl > 8
          ? any([
              ['apart', 0.5],
              ['post', 0.25],
              ['modern', 0.25],
            ])
          : fl < 5 && w < 8 && !b.shop
            ? 'brown'
            : w > 20 && A > 700
              ? any([
                  ['apart', 0.5],
                  ['modern', 0.3],
                  ['loft', 0.2],
                ])
              : w > 12
                ? any([
                    ['corner', 0.6],
                    ['loft', 0.4],
                  ])
                : any([
                    ['tenement', 0.8],
                    ['loft', 0.2],
                  ]),
      shop,
    };
  if (reg === 'nz')
    return fl > 4
      ? {
          k: any([
            ['modern', 0.5],
            ['post', 0.5],
          ]),
          shop,
        }
      : { akl: 1, k: 'shops' };
  if (reg === 'gb')
    return {
      k:
        fl > 7
          ? any([
              ['modern', 0.5],
              ['post', 0.5],
            ])
          : any([
              ['terrace', 0.6],
              ['loft', 0.2],
              ['euro', 0.2],
            ]),
      shop,
    };
  if (reg === 'asia')
    return {
      k:
        fl > 8
          ? any([
              ['modern', 0.55],
              ['post', 0.45],
            ])
          : 'asia',
      shop: b.shop || r() < 0.75,
    };
  return {
    k:
      fl > 9
        ? any([
            ['post', 0.5],
            ['modern', 0.5],
          ])
        : any([
            ['euro', 0.9],
            ['modern', 0.1],
          ]),
    shop,
  };
}

export function city(o, R) {
  const { geo, path, bl, st, L, ext } = R,
    rnd = rng(st.seed * 17 + 3),
    reg = region(geo.cc),
    lo = -ext[0],
    hi = L + ext[1],
    look = { L: st.build.L.mix, R: st.build.R.mix };
  const mid = path.pos(L / 2, 0),
    from = (x, z) => Math.hypot(x - mid[0], z - mid[1]);
  const lat = (x, z) => {
    const q = path.nearest(x, z);
    return { s: q.s, x: q.x, d: q.d, in: q.s > lo && q.s < hi };
  };
  // the strip of land the designed street stands on
  const edge = [],
    U = underneath(R),
    beside = bl + (U ? 0.14 : 0); // where the street is a bridge, what is beside it must not hang from its edge
  {
    const n = Math.ceil((hi - lo) / 3),
      a = [],
      b = [];
    for (let i = 0; i <= n; i++) {
      const s = lo + ((hi - lo) * i) / n;
      a.push(path.pos(s, -beside));
      b.push(path.pos(s, beside));
    }
    edge.push(...a, ...b.reverse());
  }
  const own = poly([edge]);

  /* ---- streets around it ---- */
  const car = geo.roads.filter(r => r.k === 'car' && !r.over),
    svc = geo.roads.filter(r => r.k === 'svc' && !r.over),
    ped = geo.roads.filter(r => r.k === 'ped'),
    cut = a => minus(a, own);
  const all = grow(grow(ribbons(car), 4), -4);
  // a lane that only just shows past the edge of the designed street is paved over, or it reads as a hole in the footpath
  const C = whole(cut(all));
  const wide = plus(C, own);
  const K = R.where.nzKit ? plus(carparkLand(geo, R), forecourts(geo), yardLand(geo)) : carparkLand(geo, R);
  const S = whole(minus(ribbons(svc), own, wide, K));
  const homes = car.filter(
      r => R.where.nz && r.rank < 4 && !r.fast && R.area.at(...r.p[r.p.length >> 1]) === 'suburb',
    ), // these have grass by the kerb
    smooth = a => grow(grow(a, 4), -4),
    walked =
      homes.length || car.some(r => r.fast)
        ? smooth(ribbons(car.filter(r => !r.fast && !homes.includes(r))))
        : all,
    lanes = smooth(ribbons(homes)),
    berm = minus(grow(lanes, BERM), grow(walked, 2.8), wide, own, S, K);
  const F = minus(plus(grow(walked, 2.8), grow(lanes, BERM + 1.5)), wide, own, berm);
  const P = minus(ribbons(ped), wide, own);
  const T = minus(ribbons(geo.roads.filter(r => r.k === 'path' && !r.over)), wide, own, F, P);
  sheet(o, 'asphalt', C, -0.012);
  sheet(o, 'asphalt', S, 0.01);
  const clean = a => whole(grow(grow(a, -0.45), 0.45)); // without the splinters that lanes running close by cut off it
  const walks = minus(clean(plus(minus(F, S), own)), own); // a sliver beside the designed footpath stays, or it would be a crack
  sheet(o, 'flags', walks, 0.15);
  if (homes.length) sheet(o, 'turf', berm, 0.15);
  sheet(o, 'pavers', T, 0.03);
  carparks(o, R, own, wide, plus(walks, berm, S, T, P));
  if (R.where.nzKit) {
    forecourtsAndRoofs(o, R, own, wide);
    driveThroughs(o, R);
    carYards(o, R, own, wide, plus(walks, berm, S, T, P));
  }
  const G0 = geo.green.length ? poly(geo.green.map(g => g.p)) : [];
  R.leafy =
    geo.bld.reduce((a, b) => a + (from(...b.p[0]) < 220 ? Math.abs(area(b.p)) : 0), 0) /
      (Math.PI * 220 * 220) <
    0.24;
  sheet(o, 'pavers', P, R.leafy ? 0.04 : 0.148); // pedestrian streets are level with the footways they meet
  const yard = works(R), // yards take the place of paving
    sheds = [];
  if (!R.leafy && !yard && R.area.kind !== 'suburb') {
    const n = Math.ceil((hi - lo) / 3),
      a = [],
      b = [],
      e = bl + 15;
    for (let i = 0; i <= n; i++) {
      const s = lo + ((hi - lo) * i) / n;
      a.push(path.pos(s, -e));
      b.push(path.pos(s, e));
    }
    sheet(o, 'flags', clean(minus(poly([[...a, ...b.reverse()]]), own, wide, F, S, P, T, G0, K)), 0.145);
  } // paving up to buildings that stand back a little
  if (geo.green.length) {
    // grass goes right up to the paving beside it: the map often leaves a strip between them, which would show as a trench
    const hard = plus(wide, walks, berm, P, T, S, K),
      near = grow(G0, 2.4);
    const shut = grow(grow(plus(G0, hard), 1.2), -1.2);
    sheet(o, 'lawn', minus(plus(G0, minus(near, minus(near, shut))), hard), 0.02, { max: 20 });
  }
  if (geo.water.length)
    sheet(o, 'water', poly(geo.water.map(g => g.p)), 0.03, { max: overbridges(R).length ? 6 : 30 });
  harbour(o, R, { sheet, poly, paved: R.area.kind === 'centre' });
  const arm = q =>
      R.cross.some(c => {
        const a = armOf(c, q.x < 0 ? -1 : 1);
        return a && Math.abs(q.s - c.s - a.o) < a.hw + 0.6;
      }),
    paved = (x, z) =>
      geo.roads.some(
        r =>
          r.k === 'car' &&
          r.p.some((b, i) => {
            if (!i) return false;
            const a = r.p[i - 1],
              dx = b[0] - a[0],
              dz = b[1] - a[1],
              f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))),
              d = Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z) - r.w / 2;
            return d > 0.05 && d < 2.8;
          }),
      ); // where the land beside a lane is raised footway
  for (const [lane, r] of [...rings(C).map(r => [0, r]), ...rings(S).map(r => [1, r])])
    for (let i = 0; i < r.length; i++) {
      // kerbs
      const a = r[i],
        b = r[(i + 1) % r.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.02) continue;
      const q = lat((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      if (from(a[0], a[1]) > 330 || (q.in && Math.abs(q.x) < bl + 0.15 && arm(q))) continue;
      if (U && q.in && Math.abs(q.x) < bl + 0.25 && q.s > U.a && q.s < U.b) continue; // the motorway goes on under the street
      const nx = (b[1] - a[1]) / l,
        nz = -(b[0] - a[0]) / l,
        n = Math.ceil(l / 12);
      if (
        lane &&
        !(q.in && Math.abs(q.x) < bl + 0.15) &&
        !paved((a[0] + b[0]) / 2 + nx * 0.3, (a[1] + b[1]) / 2 + nz * 0.3)
      )
        continue;
      for (let k = 0; k < n; k++) {
        const A = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n],
          B = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n],
          w = 0.17,
          v = (p, y, e = 0) => [p[0] + nx * e, y, p[1] + nz * e],
          m = l / n;
        o.quad(
          'kerb',
          v(B, -0.02),
          v(A, -0.02),
          v(A, 0.154),
          v(B, 0.154),
          [-nx, 0, -nz],
          [0, m, 0, 0, 0.17, 0, 0.17, m],
          [0.34, 0.35, 0.36],
        );
        o.quad(
          'kerb',
          v(B, 0.154),
          v(A, 0.154),
          v(A, 0.154, w),
          v(B, 0.154, w),
          UP,
          [0, m, 0, 0, w, 0, w, m],
          [0.34, 0.35, 0.36],
        );
      }
    }
  // centre lines, parked cars and street trees, clear of the junctions
  const segs = [];
  for (const r of car) for (let i = 1; i < r.p.length; i++) segs.push([r, r.p[i - 1], r.p[i]]);
  const clear = (r, x, z, m) =>
    !segs.some(([q, a, b]) => {
      if (q === r) return false;
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))),
        px = a[0] + dx * f - x,
        pz = a[1] + dz * f - z;
      return (
        px * px + pz * pz < (q.w / 2 + m) ** 2 &&
        !(
          Math.abs(dx * (r.tz || 0) - dz * (r.tx || 0)) < 0.35 * Math.hypot(dx, dz) &&
          Math.hypot(px, pz) < 1.5
        )
      );
    });
  const CARS = H([
    '#d8d9d8',
    '#1c1d20',
    '#7c8186',
    '#b9bdc0',
    '#33415c',
    '#7d1f22',
    '#e9e8e4',
    '#40464a',
    '#5c7d99',
  ]);
  for (const r of car)
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1],
        b = r.p[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 2 || from(...a) > 340) continue;
      const ux = (b[0] - a[0]) / l,
        uz = (b[1] - a[1]) / l,
        at = (u, v) => [a[0] + ux * u - uz * v, a[1] + uz * u + ux * v];
      r.tx = ux;
      r.tz = uz;
      const open = (p, m) => {
        const q = lat(...p);
        return !(q.in && Math.abs(q.x) < bl + m + 2) && clear(r, p[0], p[1], m);
      };
      if (r.mid)
        for (let u = 2; u < l - 3; u += 9) {
          if (!open(at(u + 1.5, 0), 4)) continue;
          const v = (d, e) => {
            const p = at(u + d, e);
            return [p[0], 0.006, p[1]];
          };
          o.quad('white', v(0, -0.06), v(0, 0.06), v(3, 0.06), v(3, -0.06), UP, [0, 0, 1, 0, 1, 1, 0, 1]);
        }
      if (r.w > 7 && r.rank < 5)
        for (const e of [-1, 1])
          for (let u = 4; u < l - 4; u += 6.1) {
            const p = at(u, e * (r.w / 2 - 1.05));
            if (from(...p) > 210 || rnd() > 0.62 || !open(p, 6)) continue;
            const d = r.mid ? (st.drive === 'left' ? -e : e) : 1;
            o.at(
              rnd() < 0.45 ? 'hybrid' : rnd() < 0.5 ? 'sedan' : 'suv',
              p[0],
              0,
              p[1],
              ux * d,
              uz * d,
              1,
              pick(rnd, CARS),
            );
          }
    }

  /* ---- buildings ---- */
  // sheds and kiosks under 16 m² are left out: the map says nothing of their look, and a bare box beside the footpath reads as a blank panel
  const B = geo.bld
    .map(b => {
      const c = box(b.p);
      if (!c || c.A < 16 || taken(R.sky, c.x, c.z)) return null;
      let n = b.p;
      if (
        n.reduce((a, p, i) => {
          const q = n[(i + 1) % n.length];
          return a + p[0] * q[1] - q[0] * p[1];
        }, 0) > 0
      )
        n = n.slice().reverse();
      return { ...b, src: b, p: n, c, rad: Math.hypot(c.w, c.d) / 2, q: lat(c.x, c.z) };
    })
    .filter(Boolean);
  const cell = 24,
    grid = new Map(),
    key = (x, z) => Math.floor(x / cell) + ',' + Math.floor(z / cell);
  for (const b of B) {
    const xs = b.p.map(p => p[0]),
      zs = b.p.map(p => p[1]);
    for (let i = Math.floor(Math.min(...xs) / cell); i <= Math.floor(Math.max(...xs) / cell); i++)
      for (let k = Math.floor(Math.min(...zs) / cell); k <= Math.floor(Math.max(...zs) / cell); k++) {
        const q = i + ',' + k;
        (grid.get(q) || grid.set(q, []).get(q)).push(b);
      }
  }
  const other = (x, z, me) => (grid.get(key(x, z)) || []).find(b => b !== me && inside(b.p, x, z)),
    onRoad = (x, z) =>
      segs.some(([q, a, b]) => {
        const dx = b[0] - a[0],
          dz = b[1] - a[1],
          f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z) < q.w / 2 + 2;
      });
  // metres from a spot to the nearest road a wall looks at; the designed street counts as one
  const roadFrom = (x, z, f) => {
    let m = 400;
    for (const [, a, b] of segs) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))),
        px = a[0] + dx * t - x,
        pz = a[1] + dz * t - z,
        l = Math.hypot(px, pz);
      if (l < m && px * f.nx + pz * f.nz > l * 0.6) m = l;
    }
    return m;
  };
  const plain = new Set();
  if (R.area.kind === 'centre') o.anyShops = true; // not only the ones Dominion Road is known for
  const one = (b, n) => {
    if (isHome(R, b.src, b.c.x, b.c.z, b.c.A)) return void plain.add(b.src); // places/homes/ draws it
    const br = rng(st.seed * 131 + n * 7 + 1),
      local = isLocal(R, b.src, b.c.A),
      reach =
        Math.abs(b.q.x) - b.rad < bl + (local ? SET_BACK + 3 : 16) && b.q.s > lo - 30 && b.q.s < hi + 30;
    let ring = b.p;
    if (reach) {
      const cutd = rings(minus(poly([b.p]), own))
        .filter(r => box(r))
        .sort((p, q) => box(q).A - box(p).A)[0];
      if (!cutd || box(cutd).A < 14) return;
      ring = cutd;
      let a = 0;
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i],
          q = ring[(i + 1) % ring.length];
        a += p[0] * q[1] - q[0] * p[1];
      }
      if (a > 0) ring.reverse();
      ring = ring.filter(
        (p, i) =>
          Math.hypot(p[0] - ring[(i + 1) % ring.length][0], p[1] - ring[(i + 1) % ring.length][1]) > 0.12,
      );
    }
    const faces = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        q = ring[(i + 1) % ring.length],
        W = Math.hypot(q[0] - a[0], q[1] - a[1]),
        ux = (q[0] - a[0]) / W,
        uz = (q[1] - a[1]) / W;
      faces.push({ ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux, W });
    }
    const fl = b.lv,
      dist = from(b.c.x, b.c.z);
    let front = null;
    if (reach)
      for (const f of faces) {
        const x = f.ox + (f.ux * f.W) / 2,
          z = f.oz + (f.uz * f.W) / 2,
          q = lat(x, z),
          t = path.at(q.s),
          e = -Math.sign(q.x) * (-t.tz * f.nx + t.tx * f.nz);
        if (q.in && Math.abs(q.x) < bl + (local ? SET_BACK : 13) && e > 0.6) {
          f.main = f.street = 1;
          f.q = q;
          if (!front || f.W > front.W) front = f;
        }
      }
    const V = ring.map(p => (o.G ? o.G.H(...p) : 0)),
      base =
        front && o.G
          ? (o.G.H(front.ox, front.oz) +
              o.G.H(front.ox + front.ux * front.W, front.oz + front.uz * front.W)) /
            2
          : V.reduce((a, v) => a + v, 0) / V.length,
      low = Math.min(...V) - base - 0.3,
      stand = fn =>
        o.G
          ? o.fixed(base, () => {
              fn();
              if (low < -0.35)
                for (const f of faces)
                  o.quad(
                    'plaster',
                    [f.ox, low, f.oz],
                    [f.ox + f.ux * f.W, low, f.oz + f.uz * f.W],
                    [f.ox + f.ux * f.W, 0.02, f.oz + f.uz * f.W],
                    [f.ox, 0.02, f.oz],
                    [f.nx, 0, f.nz],
                    [0, low, f.W, low, f.W, 0, 0, 0],
                    [0.34, 0.33, 0.31],
                  );
            })
          : fn();
    const roof = (y, mat = 'roof', col = [0.34, 0.34, 0.35]) =>
        sheet(o, mat, poly([ring]), y, { max: 60, col }),
      c = b.c,
      fill =
        Math.abs(
          ring.reduce((a, p, i) => {
            const q = ring[(i + 1) % ring.length];
            return a + p[0] * q[1] - q[0] * p[1];
          }, 0) / 2,
        ) / c.A;
    const sort = storeKind(b, R);
    if (sort) {
      const made = (sort === 'park' ? parkingBuilding : store)(o, {
        b,
        kind: sort,
        ring,
        faces,
        geo,
        near: dist < L / 2 + 170,
      });
      if (fill > 0.8)
        o.boxes.push({
          x: c.x - (c.c * c.w) / 2 - (c.s * c.d) / 2,
          z: c.z - (c.s * c.w) / 2 + (c.c * c.d) / 2,
          ux: c.c,
          uz: c.s,
          w: c.w,
          d: c.d,
          h: made.h,
          c: made.c.map(v => v * 0.7),
        });
      return;
    }
    const homely = dist < 260 && flatKind(R, { ...b.src, lv: b.lv }, c, c.A * fill);
    if (homely) {
      const mid = f => [f.ox + (f.ux * f.W) / 2, f.oz + (f.uz * f.W) / 2],
        open = (f, u, n) => !other(f.ox + f.ux * u + f.nx * n, f.oz + f.uz * u + f.nz * n, b),
        road = f => roadFrom(...mid(f), f);
      return void stand(() =>
        flatBlock(o, { b, kind: homely, ring, faces, road, open, roof, near: dist < 120 }),
      );
    }
    if (reg === 'nz' && shedAt(R, c.x, c.z, b.src)) {
      const near = f => roadFrom(f.ox + (f.ux * f.W) / 2, f.oz + (f.uz * f.W) / 2, f),
        blocked = f => other(f.ox + (f.ux * f.W) / 2 + f.nx * 1.5, f.oz + (f.uz * f.W) / 2 + f.nz * 1.5, b);
      const shed = industrial(o, R, b, {
        ring,
        faces,
        stand,
        r: br,
        dist: Math.abs(b.q.x) + Math.max(0, -b.q.s, b.q.s - L),
        road: near,
        blocked,
      });
      if (shed) return void sheds.push({ ...shed, ring, faces, c });
    }
    if (front && front.q.s > -115 && front.q.s < L + 115 && front.W > 2.6) {
      // on the street: full detail
      const central = reg === 'nz' && R.area.at(c.x, c.z) === 'centre';
      for (const f of faces) {
        const m = [0.25, 0.5, 0.75].map(k => [
            f.ox + f.ux * f.W * k + f.nx * 0.9,
            f.oz + f.uz * f.W * k + f.nz * 0.9,
          ]),
          nb = m.map(p => other(...p, b));
        if (!f.street) {
          f.party = nb.filter(Boolean).length > 1;
          if (
            !f.party &&
            (central ? [4, 7.5] : [4]).some(r =>
              onRoad(f.ox + (f.ux * f.W) / 2 + f.nx * r, f.oz + (f.uz * f.W) / 2 + f.nz * r),
            )
          )
            f.street = 1;
        }
      }
      const mix = look[front.q.x < 0 ? 'L' : 'R'],
        p = pattern(b, reg, mix, br, front.W, c.A),
        q = { ...p, fl: Math.max(1, fl), shop: p.shop && front.W > 4 },
        U = [front.ux, front.uz],
        N = [front.nx, front.nz],
        O = [front.ox, front.oz],
        deep = Math.max(...ring.map(p => -((p[0] - O[0]) * N[0] + (p[1] - O[1]) * N[1]))),
        a = { O, U, N, w: front.W, d: Math.max(6, deep), q, rnd: br, far: false };
      // Auckland and Australian shops: a box with a verandah over the footpath, where the outline is close to one
      const boxy = fill > 0.8 && front.W > 3.4 && front.W < 42 && deep > 7 && Math.abs(front.q.x) < bl + 2.5;
      if (local && mix === 'real' && front.W < 70) {
        const { d, fl: high } = localShops(o, a, b.k);
        if (d < deep - 3) rear({ ...b, lv: high }, faces, ring, O, N, U, br);
        return;
      }
      if (central && mix === 'real') {
        let drawn;
        stand(() => (drawn = inCentre(o, R, b, { ...a, faces, roof }, boxy, front.q)));
        if (drawn) return;
      }
      if (p.akl && boxy && !b.home) {
        const nU = Math.max(1, Math.round(front.W / 5.2)),
          side = e => faces.some(f => f.street && f !== front && (f.nx * U[0] + f.nz * U[1]) * e > 0.8);
        q.n = nU;
        q.style =
          fl > 3
            ? 'flats'
            : br() < 0.42
              ? 'plaster'
              : br() < 0.4
                ? 'brick'
                : br() < 0.5
                  ? 'deco'
                  : fl > 1
                    ? 'infill'
                    : 'plaster';
        if (fl > 1 && q.style === 'plaster') q.ped = br() < 0.5 ? 'arch' : 'tri';
        o.seat(a, () => aklBuild(o, { ...a, openL: side(-1), openR: side(1), k: 0 }));
        if (deep > 17) rear(b, faces, ring, O, N, U, br);
        return;
      }
      if (p.akl) ((q.k = b.home || (fl < 3 && br() < 0.5) ? 'euro' : 'modern'), (q.shop = !b.home && q.shop));
      stand(() => building(o, { ...a, faces, roof }));
      return;
    }
    // everything further off: real outline and height, plain walls
    const h = Math.max(2.5, b.h || fl * 3.2 + 0.4),
      low1 = h < 9 && c.A < 320 && fill > 0.6 && c.w < 26,
      house = low1 && (b.home || R.leafy || reg === 'nz') && reg !== 'asia',
      wall = pick(br, WALL[reg]),
      D = dist < 120;
    if (house) return void plain.add(b.src); // drawn with the rest of the neighbourhood, below
    stand(() => {
      const fk = h > 40 && br() < 0.6 ? 'far2' : br() < 0.5 ? 'far' : 'far1',
        v = Math.max(1, Math.round(h / 3.2));
      for (const f of faces) {
        if (f.W < 0.3) continue;
        const n = Math.max(f.W < 2 ? 0 : 1, Math.round(f.W / 3.2)),
          s = Math.round(br() * 5),
          A = [f.ox, 0, f.oz],
          Z = [f.ox + f.ux * f.W, 0, f.oz + f.uz * f.W];
        o.quad(
          n && h > 3 ? fk : 'plaster',
          A,
          Z,
          [Z[0], h, Z[2]],
          [A[0], h, A[2]],
          [f.nx, 0, f.nz],
          n ? [s, 0, s + n, 0, s + n, v, s, v] : [0, 0, f.W, 0, f.W, h, 0, h],
          wall.map(v => v * 0.92),
        );
      }
      roof(h, 'roof', br() < 0.5 ? [0.34, 0.34, 0.35] : pick(br, ROOF[reg]));
    });
    if (Math.abs(b.q.x) < bl + 70 && b.q.s > -80 && b.q.s < L + 80)
      o.boxes.push({
        x: c.x - (c.c * c.w) / 2 - ((-c.s * c.d) / 2) * 1,
        z: c.z - (c.s * c.w) / 2 + (c.c * c.d) / 2,
        ux: c.c,
        uz: c.s,
        w: c.w,
        d: c.d,
        h,
        c: wall.map(v => v * 0.7),
      });
  };
  B.forEach((b, n) => {
    try {
      one(b, n);
    } catch (e) {
      console.warn('left out one building', e);
    }
  }); // one odd outline on the map must not cost the whole street
  if (yard)
    yards(o, R, {
      own,
      keep: plus(C, F, P, T, G0, K),
      lanes: S,
      sheds,
      built: poly(B.map(b => b.p)),
      lat,
      other,
    });
  function rear(b, faces, ring, O, N, U, br) {
    // what stands behind a shop front
    const big = 400,
      d = 13,
      at = (u, v) => [O[0] + U[0] * u - N[0] * v, O[1] + U[1] * u - N[1] * v],
      back = rings(minus(poly([ring]), poly([[at(-big, -big), at(big, -big), at(big, d), at(-big, d)]])))[0];
    if (!back || box(back).A < 20) return;
    const h = Math.max(3.4, (b.lv - 0.4) * 3.3),
      c = pick(br, WALL.nz),
      fn = () => {
        let a = 0;
        for (let i = 0; i < back.length; i++) {
          const p = back[i],
            q = back[(i + 1) % back.length];
          a += p[0] * q[1] - q[0] * p[1];
        }
        if (a > 0) back.reverse();
        for (let i = 0; i < back.length; i++) {
          const p = back[i],
            q = back[(i + 1) % back.length],
            l = Math.hypot(q[0] - p[0], q[1] - p[1]);
          if (l > 0.2)
            o.quad(
              'plaster',
              [p[0], -1, p[1]],
              [q[0], -1, q[1]],
              [q[0], h, q[1]],
              [p[0], h, p[1]],
              [-(q[1] - p[1]) / l, 0, (q[0] - p[0]) / l],
              [0, 0, l, 0, l, h, 0, h],
              c,
            );
        }
        sheet(o, 'roof', poly([back]), h, { max: 60, col: pick(br, ROOF.nz) });
      };
    o.G ? o.fixed(o.G.H(...O), fn) : fn();
  }

  /* ---- houses, trees and everything past the edge of the map data ---- */
  neighbourhood(
    o,
    R,
    fromMap(
      geo,
      reg,
      rnd,
      b => !plain.has(b),
      (x, z) => reg === 'nz' && R.area.at(x, z) === 'industrial',
    ),
    (x, z, r) => {
      const q = lat(x, z);
      return (
        (q.in && Math.abs(q.x) < bl + 0.8 + r * 0.3) ||
        (r === 0 && taken(R.sky, x, z)) ||
        (r > 0 && yardTree(R, q, x, z, r))
      );
    },
  );
}
