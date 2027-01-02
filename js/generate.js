// Turns a resolved street into a renderer-neutral scene: merged surface meshes by material,
// plus lists of placed objects (instances) by name. No renderer in here.
import { AKL, AKL_STRIPS, aklBed } from './places/auckland.js';
import { gantries } from './places/auckland-gantry.js';
import { MWAY_STRIPS } from './places/auckland-motorway.js';
import { BUSWAY_STRIPS } from './places/auckland-busway.js';
import { isMotorway } from './places/auckland-motorway-types.js';
import { ART_STRIPS, carryOver } from './places/auckland-arterial.js';
import { aklBackdrop } from './places/auckland-around.js';
import { CARS, Out, hex } from './street/out.js';
import { ISL, raised } from './street/raised.js';
import { RAIL_STRIPS } from './lightrail.js';
import { STREET_STRIPS } from './street/strips.js';
import { atTables } from './tables.js';
import { backdrop } from './buildings.js';
import { buildingRows } from './street/rows.js';
import { city } from './real/city.js';
import { clutter } from './places/auckland-clutter.js';
import { company } from './people.js';
import { cutAtRails } from './rail-gap.js';
import { dropKerbs } from './ramps.js';
import { onDrive } from './street/yard-drives.js';
import { furnish } from './places/auckland-seats.js';
import { inUse } from './inuse.js';
import { join } from './edges.js';
import { inStone, layStone } from './places/auckland-city-paving.js';
import { busStops, markStops, planStops } from './street/bus-stops.js';
import { cityStreet } from './places/auckland-city-street.js';
import { junctions } from './street/junctions.js';
import { shareStreet } from './street/shared.js';
import { layDrives } from './street/driveways.js';
import { layForecourts } from './places/homes/locals.js';
import { layYards } from './places/homes/yard.js';
import { kerbside } from './street/kerbside.js';
import { leanAll } from './offtrue.js';
import { liftAll, makeGround } from './ground.js';
import { localMarks, patches, sealFootpaths, sealed } from './places/auckland-marks.js';
import { makeTools } from './street/tools.js';
import { markings } from './street/markings.js';
import { restock } from './fleet.js';
import { rng } from './model.js';
import { roadWear } from './roadwear.js';
import { services, slabs } from './footway.js';
import { drawUnder } from './street/on-bridge.js';
import { drawOverbridges } from './street/overbridges.js';
import { roundabouts } from './street/roundabouts.js';
import { speedHumps } from './street/humps.js';
import { slipLanes } from './street/slip-lanes.js';
import { skyline } from './real/landmarks.js';
import { stock } from './shops.js';
import { streetSigns } from './places/auckland-signage.js';
import { through } from './places/auckland-road.js';

// what stands on each type of strip. A new type's function goes in the file it belongs to
const STRIPS = {
  ...STREET_STRIPS,
  ...RAIL_STRIPS,
  ...AKL_STRIPS,
  ...ART_STRIPS,
  ...MWAY_STRIPS,
  ...BUSWAY_STRIPS,
};

export function generate(R) {
  const o = new Out();
  o.G = R.ground ??= makeGround(R);
  const rnd = rng(R.st.seed * 31 + 5), // everything that uses it must stay in this order, or the whole street changes
    tools = makeTools(o, R, rnd);
  const {
    L,
    SURF,
    W,
    akl,
    bl,
    breaks,
    built,
    cross,
    decal,
    dip,
    folds,
    grid,
    layout,
    line,
    near,
    nz,
    path,
    shifts,
    st,
  } = tools;

  /* ---- base ground ---- */
  R.stops = planStops(R);
  const S0 = -R.ext[0],
    S1 = L + R.ext[1],
    allRows = [];
  for (let s = S0; s < S1; s += 2) allRows.push(s); // close enough to follow a slope, or patches laid on the road sink into it
  allRows.push(S1);
  grid('asphalt', allRows, () => Array.from({ length: 9 }, (_, i) => bl * (i / 4 - 1)), -0.015);

  if (akl) localMarks(o, R, W, line);
  markStops(o, R, W, line);

  /* ---- strips between junctions ---- */
  roadWear(o, {
    s0: S0,
    s1: S1,
    bl,
    W,
    decal,
    open(s, x) {
      if (Math.abs(x) > bl - 0.3) return false;
      const q = layout(s).find(l => x >= l.x0 + 0.12 && x <= l.x1 - 0.12);
      return !!q && !q.h && (SURF[q.t] === 'asphalt' || (near(s, 0) && !/bike|bus|track|plat/.test(q.t)));
    },
  });
  {
    const paved = (s, x) => {
      if (Math.abs(x) > bl - 0.05 || near(s, 2.2) || onDrive(R, s, x)) return false;
      if (near(s, 6.2)) {
        const p = path.pos(s, x);
        if (dip(p[0], p[1])) return false;
      }
      const A = layout(s),
        i = A.findIndex(l => x >= l.x0 && x < l.x1),
        q = A[i];
      return (
        !!q &&
        SURF[q.t] === 'flags' &&
        q.t === 'foot' &&
        x - q.x0 > (A[i - 1]?.h || !i ? 0 : 0.2) &&
        q.x1 - x > (A[i + 1]?.h || i === A.length - 1 ? 0 : 0.2)
      );
    };
    if (!inStone(R)) (sealed(R) ? patches : slabs)(o, { s0: S0, s1: S1, bl, W, paved });
    services(o, {
      s0: S0,
      s1: S1,
      bl,
      W,
      paved,
      nz: akl,
      sealed: sealed(R),
      layout,
      bare: (s, x) => {
        const q = layout(s).find(l => x >= l.x0 + 0.12 && x <= l.x1 - 0.12);
        return !!q && !q.h && !near(s, 7) && SURF[q.t] === 'asphalt';
      },
    });
  }
  for (let bi = 0; bi < breaks.length - 1; bi++) {
    const sa = breaks[bi],
      sb = breaks[bi + 1],
      mid = (sa + sb) / 2,
      cr = cross.find(c => Math.abs(mid - c.s) < c.hw),
      T = layout(mid),
      eps = 1e-3;
    const at = s => layout(Math.min(sb - eps, Math.max(sa + eps, s)));
    const rows = [];
    {
      const n = Math.max(1, Math.ceil((sb - sa) / (shifts(sa, sb) ? 1 : 3)));
      for (let i = 0; i <= n; i++) rows.push(sa + ((sb - sa) * i) / n);
    }
    const LOW = 0.0015; // tyre wear lies under the channel, which is at 0.003: at one height the channel goes black in finished pictures
    const wear = (q0, q1, i, at) => {
      const n = Math.max(1, Math.ceil((q1 - q0) / 4)),
        m = o.m('wear'),
        b = m.p.length / 3;
      for (let k = 0; k <= n; k++) {
        const s = q0 + ((q1 - q0) * k) / n,
          r = at(s)[i];
        for (const u of [0, 1]) {
          const p = path.pos(s, u ? r.x1 : r.x0);
          m.p.push(p[0], LOW, p[1]);
          m.n.push(0, 1, 0);
          m.uv.push(u, s + i * 5);
          m.c.push(1, 1, 1);
        }
      }
      for (let k = 0; k < n; k++) {
        const a = b + k * 2;
        m.i.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    };
    T.forEach((q, i) => {
      if (/lane|bus/.test(q.t) && q.w > 2) {
        wear(sa, sb, i, at);
      }
    });
    const lay = (q, n) =>
      join(
        o,
        q.map(([s, x]) => {
          const p = path.pos(s, x);
          return [p[0], p[1]];
        }),
        q.map(([s, x]) => {
          const [a, b] = n(s),
            p = path.pos(s, x),
            e = path.pos(s + a, x + b),
            l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1;
          return [(e[0] - p[0]) / l, (e[1] - p[1]) / l];
        }),
      );
    {
      // where setts at road level meet asphalt: along both sides, and across an end
      const set = q => !!q && (q.t === 'track' || q.level || (!!cr && q.t === 'plat')),
        road = q =>
          !!q &&
          !set(q) &&
          (cr
            ? !/bike/.test(q.t) || !q.h
            : !q.h &&
              /asphalt|bus|bike/.test(SURF[q.t])); /* islands stop at a junction, where the road takes over */
      T.forEach((q, i) => {
        if (set(q))
          for (const d of [-1, 1])
            if (road(T[i + d]) && q.w > 0.3 && T[i + d].w > 0.3)
              lay(
                rows.map(s => [s, d < 0 ? at(s)[i].x0 : at(s)[i].x1]),
                () => [0, -d],
              );
      });
      for (const [s, d] of [
        [sa, 1],
        [sb, -1],
      ]) {
        const out = s - d * 0.05;
        if (out < S0 || out > S1) continue;
        const near_ = layout(out);
        T.forEach((q, i) => {
          const r = at(s)[i];
          if (!set(q) || r.x1 - r.x0 < 0.3) return;
          const m = (r.x0 + r.x1) / 2,
            n = near_.find(l => m >= l.x0 && m < l.x1),
            x = cross.find(c => Math.abs(out - c.s) < c.hw);
          if (road(n) || (n?.h && x && n.t !== 'plat'))
            lay(
              [
                [s, r.x0],
                [s, r.x1],
              ],
              () => [d, 0],
            );
        });
      }
    }
    if (cr && akl) through({ T, at, sa, sb, line });
    if (cr?.shut) carryOver({ T, at, rows, grid, kerb: tools.kerb });
    if (cr) {
      T.forEach((q, i) => {
        if (q.t === 'plat')
          grid(
            'track',
            rows,
            s => {
              const r = at(s)[i];
              return [r.x0, r.x1];
            },
            0,
          );
        if (q.t === 'track') {
          grid(
            'track',
            rows,
            s => {
              const r = at(s)[i];
              return [r.x0, r.x1];
            },
            0,
          );
          const c = { at, i, line, sa, sb, T, W, o, near: () => true };
          STRIPS.trackbed(c);
          STRIPS.track(c);
        }
        if (q.t === 'bike') {
          grid(
            built.surf(q, mid),
            rows,
            s => {
              const r = at(s)[i];
              return [r.x0, r.x1];
            },
            0,
          );
          const r = at(mid)[i];
          for (let s = sa + 1.4; s < sb - 1; s += 2.6)
            decal(3, s, (r.x0 + r.x1) / 2, Math.min(1.7, r.w * 0.8), 1.3, q.d);
        }
      });
      continue;
    }
    const c0 = cross.find(c => Math.abs(sa - c.s - c.hw) < 0.05),
      c1 = cross.find(c => Math.abs(sb - c.s + c.hw) < 0.05);
    {
      // an island is set back from a junction, and the road runs round its end
      const lone = i => {
        let a = i,
          b = i;
        while (a > 0 && T[a - 1].h) a--;
        while (b < T.length - 1 && T[b + 1].h) b++;
        return T[i]?.h && T[i].t !== 'plat' && a > 0 && b < T.length - 1;
      };
      T.forEach((q, i) => {
        if (q.t === 'track')
          for (const d of [-1, 1])
            if (lone(i + d)) {
              const x = s => (d < 0 ? at(s)[i].x0 : at(s)[i].x1),
                all = sb - sa < (c0 && c1 ? 2 * ISL + 6 : c0 || c1 ? ISL + 2 : 0);
              for (const [on, a, b] of all
                ? [[1, sa, sb]]
                : [
                    [c0, sa, sa + ISL],
                    [c1, sb - ISL, sb],
                  ])
                if (on)
                  lay(
                    [a, ...rows.filter(s => s > a + 0.01 && s < b - 0.01), b].map(s => [s, x(s)]),
                    () => [0, -d],
                  );
            }
      });
    }
    {
      const more = [...(c0 ? folds(sa, sb, sa, 1) : []), ...(c1 ? folds(sa, sb, sb, -1) : [])].filter(
        v => !rows.some(r => Math.abs(r - v) < 0.01),
      );
      if (more.length) {
        rows.push(...more);
        rows.sort((a, b) => a - b);
      }
    }
    const piece = { ...tools, tools, T, at, rows, sa, sb, mid, c0, c1 };
    const { blocks, bare } = raised(piece);
    markings(piece);

    /* ---- what stands on each strip ---- */
    let isle = false;
    const loop = (g, ph, f, m = 5) => {
      if (isle) m = Math.max(m, ISL + 1.8);
      for (let s = Math.ceil((sa - ph) / g) * g + ph; s < sb; s += g)
        if (!near(s, m)) f(s, Math.round((s - ph) / g));
    };
    T.forEach((q, i) => {
      const r = s => at(s)[i],
        X = (s, f = 0.5) => {
          const a = r(s);
          return a.x0 + (a.x1 - a.x0) * f;
        },
        side = q.x0 + q.x1 > 0 ? 1 : -1;
      if (q.w < 0.7 || q.level || bare.has(i)) return;
      isle = blocks.some(B => i >= B.a && i <= B.b && B.a > 0 && B.b < T.length - 1);
      const inner = side > 0 ? 0 : 1; // the edge nearest the carriageway
      STRIPS[q.t]?.({
        ...tools,
        bed: (a, b, x, h, big) => aklBed({ o, W, grid, rnd }, a, b, x, h, big),
        T,
        q,
        i,
        sa,
        sb,
        c0,
        c1,
        mid,
        at,
        loop,
        r,
        X,
        side,
        inner,
        hexCar: v => hex(CARS[(v * 10) | 0]),
      });
    });
    isle = false;
    kerbside({ ...piece, blocks, loop });
  }
  junctions({ ...tools, S0, S1 });
  shareStreet(tools);
  speedHumps(o, R, tools); // after the shared street, as both say how high wheels are
  layDrives(tools);
  layYards(o, R);
  layForecourts(o, R);
  R.sky = skyline(R);
  if (R.geo) city(o, R);
  else buildingRows({ ...tools, S0, S1 });
  if (R.geo) for (const k of ['lantern', 'tallsign']) delete o.inst[k]; // these belong to Dominion Road
  if (akl) for (const k of AKL.absent) delete o.inst[k]; // American street furniture
  if (!R.geo) (akl ? aklBackdrop : backdrop)(o, R, rng(st.seed * 17 + 3));
  stock(o);
  const walked = nz && !isMotorway(R); // nobody walks or shops beside a motorway
  busStops(o, R);
  if (walked) streetSigns(o, R);
  if (walked) clutter(o, R);
  if (walked) furnish(o, R);
  inUse(o, R);
  atTables(o);
  company(o, R);
  if (o.plots)
    o.people = o.people.filter(
      q =>
        !o.plots.some(({ O, U, D, w, d }) => {
          const x = q.x - O[0],
            z = q.z - O[1],
            k = U[0] * D[1] - U[1] * D[0],
            a = (x * D[1] - z * D[0]) / k,
            b = (U[0] * z - U[1] * x) / k;
          return a > -0.2 && a < w + 0.2 && b > -0.2 && b < d;
        }),
    ); // none inside a shop or its base
  if (nz && isMotorway(R)) gantries(o, R);
  slipLanes(o, R);
  roundabouts(o, R);
  leanAll(o);
  if (sealed(R)) sealFootpaths(o);
  if (inStone(R)) {
    layStone(o);
    cityStreet(o, R);
  }
  dropKerbs(dip, o);
  drawOverbridges(o, R);
  drawUnder(o, R);
  if (o.G) liftAll(o.G, o);
  restock(o, R);
  cutAtRails(o);
  return o;
}
