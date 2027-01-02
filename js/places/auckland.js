// Auckland: older suburban shopping streets (Dominion Road, Mt Eden, Sandringham) and the villas behind them.
// Patterns only, not surveyed buildings, and no real shop names. The corner at Valley Road lists its buildings in the
// order, and with the dates and materials, given in published heritage records; colours and details are invented. No renderer in here.
import { lean, LEAN } from '../offtrue.js';
import { hash } from '../noise.js';
import { SETS, addSign, boardColour } from '../signs.js';
import { parked } from '../strewn.js';
import { kin, SIGHT } from '../shops.js';
import { paste } from '../inuse.js';
import { wallName } from '../wallname.js';
import { shopBase } from '../shopbase.js';
import { rod } from '../lightrail.js';
import { flush, greenBlock, kerbLane, noStopping } from './auckland-road.js';
import { brick as bricks, paint, under, seeded } from '../matter.js';
import { gardenTree, distant } from './auckland-planting.js';
import { grown, upperLife } from './auckland-upper.js';
import { BUILDINGS, ROADS, TREES } from './valley-road-map.js';
import { block, corrugated, moulding, sweep, panel, archway, PROFILE } from '../solids.js';
const hex = h => {
  const n = parseInt(h.slice(1), 16),
    f = v => {
      v /= 255;
      return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
  return [f(n >> 16), f((n >> 8) & 255), f(n & 255)];
};
const H = a => a.map(hex),
  pick = (r, a) => a[Math.min(a.length - 1, (r() * a.length) | 0)];
export const AKL_TYPES = {
  peak: { name: 'Peak bus lane, parking', w: 3, min: 2.6, h: 0, c: '#6f8276', dir: 1 },
  flush: { name: 'Painted median, turn bays', w: 2.5, min: 1.2, h: 0, c: '#7d8184' },
  garden: { name: 'Planting and outdoor seating', w: 2, min: 1.4, h: 0.15, c: '#8fa86a' },
};
export const AKL_PRESETS = {
  'Dominion Road shops today': 'foot3.3 peak3.1> lane3.2> flush1.3 lane3.1< peak2.8< foot3.3',
  'Dominion Road junction today': 'foot2.6 peak2.9> lane3.1> flush2.7 lane3.15< peak3.05< foot2.6',
  'Light rail street': 'foot3.1 bike1.5> garden2.05 track3.4> track3.4< garden2.05 bike1.5< foot3.1',
  'Light rail stop': 'foot3.05 bike1.5> med.6 track3.4> plat3 track3.4< med.6 bike1.5< foot3.05',
  'Light rail, one traffic lane each way': 'foot3.45 lane3.2> track3.4> track3.4< lane3.2< foot3.45',
};
export const AKL_PATTERNS = { aklshops: 'Auckland shops', aklvilla: 'Auckland villas' };
export const AKL_SURF = { peak: 'asphalt', flush: 'asphalt', garden: 'pavers' };
/** what is different about the street itself here */
export const AKL = {
  signal: 'signalnz',
  kerb: [0.3, 0.31, 0.32],
  centre: 'white',
  ground: '#66774e',
  exposure: 0.72,
  absent: ['hydrant', 'mailbox'],
  balcony: { back: 34, out: 5.9, y: 9, to: 14, x: 1.8, ty: 1.9 },
  road: { back: 72, x: -1, y: 2.2, to: -8, tx: 0, ty: 3.4, fov: 60 }, // standing in the road before a junction, both rows of shops in view
  eye: { back: 32.4, x: 8.5, y: 1.7, to: 10.1, tx: 4.5, ty: 2.4 }, // on the footpath under the verandahs on the sunny side, looking towards a junction
  tactile: 'tactileY',
};

/** Dominion Road either side of Valley Road (east) and Walters Road (west), looking north. Lines, angles and the spacing of side streets follow OpenStreetMap. */
export function dominion(preset, id) {
  const P = [
      [-50.5, 197],
      [-18, 70],
      [0, 0],
      [15, -63],
      [59, -227],
    ],
    d = [0];
  for (let i = 1; i < P.length; i++)
    d.push(d[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = d.at(-1),
    J = d[2];
  const sec = (s, n) => ({ id: id(), u: (J + s) / L, strips: preset(n) }),
    st = (s, cw, x) => ({ id: id(), u: (J + s) / L, cw, minor: 1, ...x });
  return {
    v: 1,
    place: 'auckland',
    name: 'Dominion Road',
    drive: 'left',
    seed: 11,
    pts: P.map(([x, z]) => ({ x, z })),
    lots: 'valley',
    cross: [
      st(-243, 7.5, { name: 'Ewington Avenue', L: null, R: { k: 0 } }),
      st(-145, 7.5, { name: 'Bellwood Avenue', L: { k: 0.02 }, R: null }),
      st(0, 12.4, { name: 'Valley Road', minor: 0, L: { o: 2.6, k: 0.46, cw: 12 }, R: { k: -0.02 } }),
      st(162, 7.5, { name: 'Onslow Road', L: { k: 0.71 }, R: { k: 0 } }),
      st(251, 7.5, { name: 'Bellevue Road', L: null, R: { k: 0 } }),
      st(319, 7.5, { name: 'Lisnoe Avenue', L: null, R: { k: 0 } }),
    ],
    active: 'before',
    ver: {
      before: [
        sec(-95, 'Dominion Road shops today'),
        sec(-35, 'Dominion Road junction today'),
        sec(35, 'Dominion Road junction today'),
        sec(95, 'Dominion Road shops today'),
      ],
      after: [
        sec(-75, 'Light rail street'),
        sec(-20, 'Light rail stop'),
        sec(56, 'Light rail stop'),
        sec(106, 'Light rail street'),
      ],
    },
    build: { L: { mix: 'aklshops', min: 2, max: 3 }, R: { mix: 'aklshops', min: 2, max: 3 } },
    sun: 0.77,
    busy: 0.5,
  };
}

/* ---- strips ---- */
/** a low bed of grasses and flowers inside a dark stone edge, from a to b along the street and h either side of x */
export function aklBed({ o, W, grid, rnd }, a, b, x, h, big = 1) {
  grid('soil', [a, b], () => [x - h, x + h], 0.2);
  const C = [0.16, 0.17, 0.17];
  for (const [p, q] of [
    [W(a, x - h, 0.22), W(b, x - h, 0.22)],
    [W(a, x + h, 0.22), W(b, x + h, 0.22)],
    [W(a, x - h, 0.22), W(a, x + h, 0.22)],
    [W(b, x - h, 0.22), W(b, x + h, 0.22)],
  ])
    rod(o, p, q, 0.07, C);
  const n = Math.max(1, Math.round((h * 2) / 0.45));
  for (let s = a + 0.3; s < b - 0.2; s += 0.42)
    for (let j = 0; j < n; j++) {
      const p = W(
          s + (rnd() - 0.5) * 0.25,
          x + (((j + 0.5) / n) * 2 - 1) * (h - 0.12) + (rnd() - 0.5) * 0.12,
          0.2,
        ),
        k = rnd(),
        t = (0.75 + rnd() * 0.5) * big,
        d = rnd() * 6.3,
        w = Math.sin(s * 0.8 + x) + Math.sin(s * 0.31 + 1),
        m =
          k < 0.3
            ? 'plant_sedge'
            : k < 0.42
              ? 'plant_grass'
              : w > 0.9
                ? 'plant_spike'
                : w < -0.7
                  ? 'plant_daisy'
                  : k < 0.6
                    ? 'plant_sedge'
                    : 'plant_mound';
      o.at(m, p[0], p[1], p[2], Math.sin(d), Math.cos(d), t * 1.05, [
        0.8 + rnd() * 0.35,
        0.85 + rnd() * 0.25,
        0.7 + rnd() * 0.3,
      ]);
    }
}
export const AKL_STRIPS = {
  flush,
  garden(c) {
    // beds and a tree, then a paved bay with tables under umbrellas
    const { at, i, sa, sb, W, near, rnd, st, placeSide, person, tree, bed } = c,
      RED = H(['#c8584f', '#e6d8b8', '#2f6f6a', '#d8a63a', '#efeade', '#3c5d86']);
    for (let g = Math.ceil(sa / 12) * 12; g < sb - 6; g += 12) {
      if (near(g - 1, 7) || near(g + 9, 7) || g < sa + 1 || g + 10 > sb) continue;
      const q = at(g + 4)[i],
        x = (q.x0 + q.x1) / 2,
        h = q.w / 2 - 0.22;
      if (h < 0.5) continue;
      bed(g, g + 6, x, h);
      tree(g + 3, x, 0.16, 0.95);
      for (const s of [g + 7.6, g + 9.8]) {
        placeSide('cafe', s, x, 0.15, 1, 0.95);
        for (const a of [-1, 1])
          if (rnd() < st.busy + 0.25)
            person(s, x + a * 0.72, 0.15, a > 0 ? Math.PI / 2 : -Math.PI / 2, 'sit', 2);
      }
      placeSide('brolly', g + 7.6, x, 0.15, 1, 0.9, pick(rnd, RED));
    }
  },
  peak(c) {
    const { o, q, at, i, T, sa, sb, c0, c1, W, loop, place, rnd, grid, path, hexCar, placeSide } = c,
      e = s => at(s)[i],
      X = s => (e(s).x0 + e(s).x1) / 2,
      left = X((sa + sb) / 2) < 0;
    const B = kerbLane(c.R, sa, sb, q.d);
    loop(
      6.1,
      2,
      s => {
        const here = rnd() < 0.72,
          a = rnd() < 0.5 ? 'sedan' : rnd() < 0.85 ? 'suv' : 'van',
          b = rnd();
        if (here && B.free(s))
          place(parked(a, s, X(s), true), s, X(s) + (left ? -0.35 : 0.35), 0, q.d, 1, hexCar(b));
      },
      8,
    );
    noStopping(B, c.line, s => (left ? e(s).x0 : e(s).x1), left ? 1 : -1, sa, sb);
    for (const [a, b] of B.green) {
      // green patch and words
      greenBlock(B, grid, e, a, b, q.d, left, sa, sb);
      if ((a + b) / 2 < sa || (a + b) / 2 >= sb) continue;
      const s = (a + b) / 2 + q.d * 1.4,
        f = path.at(s),
        p = W(s, X(s), 0.014),
        fx = f.tx * q.d,
        fz = f.tz * q.d,
        rx = -fz,
        rz = fx,
        v = (u, w) => [p[0] + rx * u * 1.1 + fx * w * 2.4, p[1], p[2] + rz * u * 1.1 + fz * w * 2.4];
      o.quad('buslane', v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
    }
    // power poles and lines along one side
    if (left) return;
    const K = T.length - 1,
      pole = s => at(s)[K].x0 + 0.45,
      drop = [
        [-0.95, 9.14],
        [-0.35, 9.14],
        [0.35, 9.14],
        [0.95, 9.14],
        [0, 7.7],
      ],
      C = [0.03, 0.03, 0.03];
    const clear = s => {
      while (c.R.cross.some(q => Math.abs(s - q.s) < q.hw + 6.5)) s += 1;
      return s;
    };
    for (let g = Math.ceil((sa - 10) / 38) * 38 + 10 - 38; g < sb; g += 38) {
      const s = clear(g),
        n = clear(g + 38);
      if (s < sa || s >= sb) continue;
      place('powerpole', s, pole(s), 0.15, 1);
      const xn = (x => x ?? pole(s))(c.R.layout(n).at(-1)?.x0 + 0.45);
      const P0 = W(s, pole(s), 0),
        P1 = W(n, xn, 0),
        l0 = lean(P0[0], P0[2], LEAN.powerpole),
        l1 = lean(P1[0], P1[2], LEAN.powerpole);
      for (const [dx, y] of drop) {
        const sag = 0.55 * (0.7 + 0.75 * hash(s + dx * 3, y)),
          hang = (f, k) => {
            const b = W(s + (n - s) * f, pole(s) + (xn - pole(s)) * f + dx, y - 4 * sag * f * (1 - f));
            return [b[0] + (l0[0] * (1 - f) + l1[0] * f) * y, b[1], b[2] + (l0[1] * (1 - f) + l1[1] * f) * y];
          };
        let a = hang(0);
        for (let k = 1; k <= 6; k++) {
          const b = hang(k / 6);
          rod(o, a, b, 0.016, C);
          a = b;
        }
      }
    }
  },
};
export { aklTree, sideTree, kerbTree, lampSpot } from './auckland-planting.js';

/* ---- buildings ---- */
// The shops either side of Valley Road and Walters Road, from building outlines in OpenStreetMap: start and end in metres north (+) or south (-)
// of the junction. Names, dates and materials of the older ones follow heritage records. Heights, colours and ornament are assumed.
// plq = name or date on the parapet, sig = shop signs, sp = corner cut off at an angle. Spaces between are driveways and car parks.
const V = (a, b, fl, style, x) => ({
  akl: 1,
  k: 'shops',
  a,
  b,
  n: Math.max(1, Math.round((b - a) / 5.3)),
  fl,
  style,
  ...x,
});
export const AKL_LOTS = {
  valley: {
    L: [
      V(-261, -252, 2, 'plaster', {}),
      V(-234, -203, 1, 'deco', { c: '#c9cdca' }),
      V(-200, -173.5, 2, 'infill', { c: '#d6d2c6' }),
      V(-173.5, -155.5, 2, 'brick', {}),
      V(-135.5, -127.8, 1, 'plaster', { c: '#e6d9bd' }),
      V(-127.8, -118.3, 2, 'deco', { c: '#b9c6cc', sig: [13, 9] }),
      V(-118.3, -113.8, 1, 'plaster', { c: '#a9473a', sig: [2] }),
      V(-113.8, -102, 2, 'mission', { c: '#f2ebdc', t: '#f7f3ea', vf: '#2f5a50', plq: 7, sig: [8, 1] }),
      V(-102, -87.5, 2, 'plaster', { c: '#d7a98c', ped: 'tri', sig: [14, 2, 7] }),
      V(-87.5, -57.2, 2, 'plaster', {
        cols: ['#e3d6b8', '#c9d3cb', '#dcb25a', '#e9dfe0', '#5f7f86', '#d7a98c'],
        t: '#efe8d8',
        ped: 'tri',
        sig: [1, 7, 14, 0, 9, 11],
      }),
      V(-57.2, -41, 2, 'deco', { c: '#e4d3ae', t: '#8a5a3c', vf: '#eeeae0', plq: 11, sig: [7, 5, 12] }),
      V(-39.7, -24.6, 2, 'plaster', { c: '#dfe0d8', t: '#7c8a86', ped: 'arch', sig: [15, 6, 9] }),
      V(-24.6, -8.7, 2, 'brick', {
        c: '#8d5140',
        t: '#e9dfc8',
        vf: '#7a211c',
        fr: 1,
        ped: 'arch',
        sp: 2.6,
        rich: 1,
        plq: 9,
        yr: 14,
        sig: [4, 1, 0],
      }),
      V(13.9, 35.5, 2, 'plaster', {
        c: '#efe9da',
        t: '#35584b',
        vf: '#1f3b35',
        fr: 1,
        ped: 'tri',
        sp: 2.4,
        plq: 13,
        sig: [5, 9, 13, 15],
      }),
      V(35.5, 50.5, 1, 'infill', { c: '#d8d3c6', sig: [3, 8, 5] }),
      V(53.6, 66.4, 2, 'plaster', { c: '#d9a98e', t: '#efe8d8', ped: 'arch', plq: 12, sig: [4, 11] }),
      V(66.4, 85.7, 1, 'infill', { c: '#b6b2a8', sig: [3, 5, 2] }),
      V(96.5, 108.8, 2, 'infill', { c: '#dedbd2', sig: [5, 9] }),
      V(108.8, 130.3, 2, 'infill', { c: '#c4c9c9', sig: [14, 6, 10] }),
      V(136, 147, 1, 'plaster', {}),
      V(194, 211, 2, 'flats', { c: '#d8d3c6' }),
    ],
    R: [
      V(-235.7, -202.2, 1, 'deco', { c: '#d8cfbd' }),
      V(-152.7, -147.7, 1, 'plaster', { c: '#5c6367' }),
      V(-147.7, -129.1, 2, 'plaster', { c: '#efe6d2', t: '#6f3b2c', ped: 'arch', sig: [7, 0, 5] }),
      V(-129.1, -111.4, 1, 'deco', { c: '#d9a93a', t: '#a8231d', vf: '#a8231d', sig: [10] }),
      V(-80.7, -64.7, 1, 'infill', { c: '#c9c5b8', sig: [2, 15, 5] }),
      V(-64.7, -42.3, 2, 'plaster', {
        c: '#e8d6a6',
        t: '#7b2d26',
        vf: '#7b2d26',
        ped: 'tri',
        plq: 10,
        sig: [0, 4, 13, 7],
      }),
      V(-42.3, -33.4, 2, 'plaster', { c: '#c9d3cb', t: '#f1eee6', ped: 'arch', plq: 6, sig: [1, 12] }),
      V(-33.4, -24, 2, 'brick', { c: '#9c4f3b', ped: 'tri', sig: [15, 9] }),
      V(-24, -10.1, 1, 'timber', { c: '#dfe5e3', t: '#f4f2ea', vf: '#33475a', sig: [5, 2, 14] }),
      V(10.3, 34.6, 2, 'plaster', {
        c: '#ead9b4',
        t: '#fbf8f0',
        vf: '#22384a',
        fr: 1,
        ped: 'arch',
        sp: 3,
        rich: 1,
        plq: 8,
        yr: 15,
        sig: [14, 1, 5, 11, 0],
      }),
      V(35.9, 45.4, 1, 'timber', { c: '#e2c98f', t: '#f4f2ea', vf: '#5b1f1c', sig: [6, 2] }),
      V(51.3, 62.8, 2, 'plaster', {
        c: '#b8c7c4',
        t: '#f1eee6',
        vf: '#eeeae0',
        ped: 'tri',
        yr: 5,
        sig: [15, 9],
      }),
      V(65.9, 100.6, 1, 'infill', { c: '#a9a79e', sig: [10, 6, 2, 5] }),
      V(104.8, 118.1, 1, 'deco', { c: '#c8cfd6', sig: [15, 5] }),
      V(174, 196, 2, 'flats', { c: '#d8d3c6' }),
    ],
  },
};
/** things only this corner has: street names on the signal poles */
export function aklNames(o, R, s, x, side) {
  if (R.st.lots !== 'valley') return;
  const c = R.cross.find(c => Math.abs(c.s - s) < c.hw + 3),
    p = R.path.pos(s, x),
    f = R.path.at(s),
    u = s < c.s ? 1 : -1,
    put = (ax, az, y, k) => {
      const nx = -az,
        nz = ax;
      for (const g of [1, -1])
        o.put(
          'blade',
          [
            ax * 1.5 * g,
            0,
            az * 1.5 * g,
            0,
            0,
            0.27,
            0,
            0,
            nx * g,
            0,
            nz * g,
            0,
            p[0] + ax * 0.8 + nx * 0.02 * g,
            y,
            p[1] + az * 0.8 + nz * 0.02 * g,
            1,
          ],
          [1, 1, 1],
          k,
        );
      for (const v of [0.05, 0.2])
        o.put(
          'box',
          [
            ax * 0.2,
            0,
            az * 0.2,
            0,
            0,
            0.035,
            0,
            0,
            nx * 0.19,
            0,
            nz * 0.19,
            0,
            p[0] + ax * 0.15 - nx * 0.095,
            y + v,
            p[1] + az * 0.15 - nz * 0.095,
            1,
          ],
          [0.45, 0.46, 0.47],
        );
    },
    d = side;
  put(-f.tz * d, f.tx * d, 4.42, side < 0 ? 2 : 1);
  put(f.tx * -u, f.tz * -u, 3.9, 0);
}
const PLASTER = H([
    '#ece5d3',
    '#e3d6b8',
    '#d9c7a4',
    '#f1eee6',
    '#c9d3cb',
    '#b9c6cc',
    '#e5c9a8',
    '#d7a98c',
    '#8fa59b',
    '#a9473a',
    '#3f5a63',
    '#dcb25a',
    '#e9dfe0',
    '#5c6367',
    '#c8cfd6',
  ]),
  BRICK = H(['#935644', '#84493a', '#9a6049', '#7a4a3c']),
  CREAM = H(['#efe8d8', '#e6dcc4', '#f4f1ea']),
  IRON = H(['#8d9496', '#9aa1a3', '#7a3b33', '#56605d', '#6a7478', '#b3b6b4', '#48584f']);
const SIGN = H([
    '#a8231d',
    '#1f4d3a',
    '#1b2f55',
    '#d9a520',
    '#222222',
    '#f1ece0',
    '#0f6b72',
    '#c2542a',
    '#6a2547',
    '#f3d34a',
  ]),
  VFAS = H(['#eeeae0', '#2a2c2e', '#5b1f1c', '#1f3b35', '#d8d2c2', '#33475a']),
  TILE = hex('#a8532f'),
  DARK = hex('#23262a'),
  WHITE = [0.86, 0.86, 0.83];
const BOARD = H(['#f2efe6', '#e7e3d5', '#dfe5e3', '#cdd8d6', '#e9dcc0', '#b9c4bd']);

export function aklPick(cfg, r, corner) {
  if (cfg.mix === 'aklvilla') return { akl: 1, k: 'villa', w: 11.5 + r() * 3.5, fl: 1 };
  const x = r(),
    u = 4.7 + r() * 1.1,
    n = corner ? 3 : 2 + ((r() * 3) | 0);
  if (x < 0.5 || corner)
    return { akl: 1, k: 'shops', w: n * u, n, fl: 2, style: r() < 0.6 ? 'plaster' : 'brick' };
  if (x < 0.66) return { akl: 1, k: 'shops', w: n * u, n, fl: 2, style: 'deco' };
  if (x < 0.84)
    return {
      akl: 1,
      k: 'shops',
      w: (1 + ((r() * 2) | 0)) * u,
      n: 0,
      fl: 1,
      style: r() < 0.5 ? 'plaster' : 'deco',
    };
  if (x < 0.93 || cfg.max < 3) return { akl: 1, k: 'shops', w: 2 * u + 1, n: 2, fl: 2, style: 'infill' };
  return { akl: 1, k: 'shops', w: 15 + r() * 4, n: 3, fl: Math.min(cfg.max, 4), style: 'flats' };
}

const RUST = [0.2, 0.088, 0.038],
  hash2 = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  noise2 = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j,
      u = a * a * (3 - 2 * a),
      w = b * b * (3 - 2 * b);
    return (
      (hash2(i, j) * (1 - u) + hash2(i + 1, j) * u) * (1 - w) +
      (hash2(i, j + 1) * (1 - u) + hash2(i + 1, j + 1) * u) * w
    );
  };
/** the design to use for a sign at p: the one asked for if no copy of it is in sight, or else the next such, or else the one whose nearest copy is furthest off */
function unlike(o, kind, i, p) {
  const l = SETS.akl[kind].length,
    S = (o.signed ||= []),
    d = Array(l).fill(SIGHT);
  for (const q of S) if (q.kind === kind) d[q.i] = Math.min(d[q.i], Math.hypot(q.x - p[0], q.z - p[2]));
  i = ((i % l) + l) % l;
  let b = i;
  for (let k = 1; k < l; k++) if (d[(i + k) % l] > d[b]) b = (i + k) % l;
  S.push({ kind, i: b, x: p[0], z: p[2] });
  return b;
}
function kit(o, O, U, N, w, d, k = 0, far = 0) {
  // k = how far the side walls lean along the street per metre of depth, where a side street is not square
  const D = [-N[0] + U[0] * k, -N[1] + U[1] * k],
    m = Math.hypot(1, k);
  const face = (ox, oz, ux, uz, nx, nz) => ({ ox, oz, ux, uz, nx, nz }),
    at = (a, b) => [O[0] + U[0] * a + D[0] * b, O[1] + U[1] * a + D[1] * b],
    pr = at(w, 0),
    pl = at(0, d),
    pb = at(w, d);
  const F = face(O[0], O[1], U[0], U[1], N[0], N[1]),
    R = face(pr[0], pr[1], D[0], D[1], D[1] / -m, D[0] / m),
    L = face(pl[0], pl[1], -D[0], -D[1], D[1] / m, D[0] / -m),
    B = face(pb[0], pb[1], -U[0], -U[1], -N[0], -N[1]);
  const P = (f, u, v, n = 0) => [f.ox + f.ux * u + f.nx * n, v, f.oz + f.uz * u + f.nz * n];
  const quad = (m, f, u0, v0, u1, v1, n, c) => {
    if (u1 - u0 > 0.005 && v1 - v0 > 0.005)
      o.quad(
        m,
        P(f, u0, v0, n),
        P(f, u1, v0, n),
        P(f, u1, v1, n),
        P(f, u0, v1, n),
        [f.nx, 0, f.nz],
        [u0 + uo, v0, u1 + uo, v0, u1 + uo, v1, u0 + uo, v1],
        c,
      );
  };
  const inst = (k, f, u, v, n, su = 1, sv = 1, sn = 1, c = [1, 1, 1], cell = 0) => {
    const p = P(f, u, v, n);
    o.put(
      k,
      [f.ux * su, 0, f.uz * su, 0, 0, sv, 0, 0, f.nx * sn, 0, f.nz * sn, 0, p[0], p[1], p[2], 1],
      c,
      cell,
    );
  };
  const uo = Math.abs(O[0] * 1.37 + O[1] * 2.11) % 7,
    box = (f, u, v, n, su, sv, sn, c) =>
      far || Math.min(su, sv, sn) < 0.045
        ? inst('box', f, u, v, n, su, sv, sn, c)
        : block(o, 'trim', f, u, v, n, su, sv, sn, c, 0.014, uo); // thin or distant parts stay plain
  const mould = (f, u0, u1, v, n, prof, c, opt) =>
      moulding(o, 'trim', f, u0, u1, v, n, PROFILE[prof], c, { uo, ...opt }),
    rim = (f, pts, n, prof, c, opt) => sweep(o, 'trim', f, pts, n, PROFILE[prof], c, { uo, ...opt }),
    gable = (m, f, pts, n0, n1, c) => panel(o, m, f, pts, n0, n1, c, uo);
  const reveal = (m, f, u0, v0, u1, v1, dp, c) => {
    const n = [f.nx, 0, f.nz],
      a = (u, v, z) => P(f, u, v, z),
      q = (A, B, C, D, nn, l, h) =>
        o.quad(
          m,
          A,
          B,
          C,
          D,
          nn,
          [0, 0, l, 0, l, h, 0, h],
          c.map(v => v * 0.92),
        );
    q(a(u0, v0, 0), a(u1, v0, 0), a(u1, v0, -dp), a(u0, v0, -dp), [0, 1, 0], u1 - u0, dp);
    q(a(u0, v1, -dp), a(u1, v1, -dp), a(u1, v1, 0), a(u0, v1, 0), [0, -1, 0], u1 - u0, dp);
    q(a(u0, v0, 0), a(u0, v0, -dp), a(u0, v1, -dp), a(u0, v1, 0), [f.ux, 0, f.uz], dp, v1 - v0);
    q(a(u1, v0, -dp), a(u1, v0, 0), a(u1, v1, 0), a(u1, v1, -dp), [-f.ux, 0, -f.uz], dp, v1 - v0);
  };
  /** ribs and boards on it run straight down. Sloping surface from corner points in plan (a along, b back) with heights; always faces up */
  const slope = (m, pts, c) => {
    const V = pts.map(([a, b, y]) => {
        const p = at(a, b);
        return [p[0], y, p[1]];
      }),
      D = V[3] || V[2],
      e = (p, q) => [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
      A = e(V[0], V[1]),
      E = e(V[0], V[2]);
    let n = [A[1] * E[2] - A[2] * E[1], A[2] * E[0] - A[0] * E[2], A[0] * E[1] - A[1] * E[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map(v => v / l);
    let Q = [V[0], V[1], V[2], D],
      uv = pts.map(p => [p[0], p[1]]);
    uv[3] ||= uv[2];
    if (Math.abs(n[1]) < 0.995) {
      const q = Math.hypot(n[0], n[2]),
        X = n[2] / q,
        Z = -n[0] / q,
        y0 = V[0][1],
        t = q;
      uv = [V[0], V[1], V[2], D].map(p => [p[0] * X + p[2] * Z, (p[1] - y0) / t]);
    }
    if (n[1] < 0) {
      n = n.map(v => -v);
      Q = [Q[1], Q[0], Q[3], Q[2]];
      uv = [uv[1], uv[0], uv[3], uv[2]];
    }
    o.quad(m, ...Q, n, uv.flat(), c);
  };
  return { D, F, R, L, B, P, at, quad, inst, box, reveal, slope, mould, rim, gable, uo };
}

export function aklBuild(o, a) {
  a.q.k === 'villa' ? villa(o, a) : a.q.style === 'yard' ? yard(o, a) : shops(o, a);
}

/** a gap in the shops: asphalt, a low wall and parked cars */
function yard(o, { O, U, N, w, d, rnd }) {
  const { F, P, box, slope } = kit(o, O, U, N, w, d);
  {
    const n = o.G ? Math.ceil(w / 5) : 1,
      m = o.G ? Math.ceil(d / 5) : 1;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = (w * i) / n,
          b = (w * (i + 1)) / n,
          e = (d * j) / m,
          f = (d * (j + 1)) / m;
        slope(
          'asphalt',
          [
            [a, e, 0.03],
            [b, e, 0.03],
            [b, f, 0.03],
            [a, f, 0.03],
          ],
          [1, 1, 1],
        );
      }
  }
  const wall = (u, n, W, h, t, c) => {
    box(F, u, 0, n, W, h, t, c);
    box(
      F,
      u,
      h,
      n - 0.03,
      W + 0.04,
      0.07,
      t + 0.06,
      c.map(v => v * 0.85),
    );
    const k = Math.max(1, Math.round(W / 3));
    for (let i = 0; i <= k; i++) {
      const x = u - W / 2 + 0.15 + ((W - 0.3) * i) / k;
      box(F, x, 0, n - 0.04, 0.28, h + 0.1, t + 0.08, c);
      box(
        F,
        x,
        h + 0.1,
        n - 0.07,
        0.34,
        0.06,
        t + 0.14,
        c.map(v => v * 0.85),
      );
    }
  }; // capped block wall with piers
  if (w > 6) wall(w * 0.32, -0.3, w * 0.6, 0.68, 0.2, [0.5, 0.49, 0.46]);
  wall(w / 2, -d + 0.2, w, 2.1, 0.15, [0.44, 0.42, 0.38]);
  if (w > 6)
    for (let u = 1.6; u < w - 1; u += 2.7)
      if (rnd() < 0.75) {
        const p = P(F, u, 0, -9),
          c = rnd() * 0.7 + 0.06;
        o.at(rnd() < 0.5 ? 'suv' : 'sedan', p[0], 0.03, p[2], N[0], N[1], 1, [c, c, c * 1.03]);
      }
  if (w > 6)
    for (const u of [w * 0.2, w * 0.75]) {
      const p = P(F, u, 0, -16);
      o.at('titoki', p[0], 0, p[2], 1, 0, 0.8, [1, 1, 1]);
    }
}

function shops(o, { O, U, N, w, d, q, k: lean = 0, rnd, openL, openR, far, walk }) {
  // walk: width of the footway in front. The verandah stops short of the poles along its edge, as real ones do
  const K = kit(o, O, U, N, w, d, lean, far),
    { D, F, R, L, B, P, quad, inst, box, reveal, slope, at, mould, rim, gable, uo } = K,
    more = grown(O, q.fl),
    taken = [],
    Y = 0.15,
    G = 3.95,
    fh = 3.35 + more.storey,
    n = q.n || Math.max(1, Math.round(w / 5.2)),
    st = q.style,
    brick = st === 'brick',
    mission = st === 'mission',
    timber = st === 'timber',
    orn = st === 'plaster' || brick,
    sp = openL || openR ? q.sp || 0 : 0,
    flat = st === 'infill' || st === 'flats';
  const r = seeded(...O),
    lay = c => bricks({ r, tone: c, scan: q.scan || (q.c || r() < 0.6 ? 'brick_r' : 'brick'), age: 'old' }),
    mat = brick ? lay(BRICK[0]).m : timber ? 'weather' : 'plaster',
    whole = rnd() < 0.45,
    base = (c => (brick ? lay(c).c : paint(c)))(
      q.c ? hex(q.c) : q.cols ? hex(q.cols[0]) : brick ? pick(rnd, BRICK) : pick(rnd, PLASTER),
    ),
    trim = paint(
      q.t
        ? hex(q.t)
        : brick
          ? pick(rnd, CREAM)
          : rnd() < 0.6
            ? pick(rnd, CREAM)
            : base.map(v => Math.min(0.9, v * 0.55 + 0.02)),
    ),
    cols = [...Array(Math.max(n, 6))].map((_, i) =>
      q.cols
        ? paint(hex(q.cols[i % q.cols.length]))
        : q.c || whole || brick || flat
          ? base
          : paint(pick(rnd, PLASTER)),
    );
  const H0 = Y + G,
    top = H0 + (q.fl - 1) * fh,
    par = top + (flat ? 0.7 : st === 'deco' ? 1.25 : 1.35) + more.parapet,
    frame = q.fr || rnd() < 0.7 ? WHITE : DARK,
    vf = q.vf ? hex(q.vf) : pick(rnd, VFAS),
    winK = rnd() < 0.5 ? 2 : 3,
    ped = q.ped ? (q.ped === 'arch' ? 0.2 : 0.8) : mission ? 0.2 : rnd(),
    dep = Math.min(2.1, (walk ?? 9) - 0.95),
    VY = 3.1,
    iron = pick(rnd, IRON);

  o.boxes.push({
    x: O[0],
    z: O[1],
    ux: U[0],
    uz: U[1],
    w,
    cut: [openL ? sp : 0, openR ? sp : 0], // corners cut off at ground level: nothing may be fixed there
    k: lean,
    d: Math.min(d, 14),
    h: par,
    c: base.map(v => v * 0.72 + 0.03),
  }); // for the bounced light

  // doors above the footway get steps down to it
  const steps = (f, u, cut) => {
    if (!o.G || far) return;
    const p = P(f, u, 0, 0.3),
      rise = o.floor - o.G.H(p[0], p[2]),
      n = Math.min(4, Math.ceil(rise / 0.18));
    if (rise > 0.04) {
      const q = P(f, u, 0, 0.16 * n);
      (o.room ||= []).push([q[0], q[2], 0.45 + 0.16 * n]);
    }
    if (rise > 0.04)
      for (let i = 0; i < n; i++) {
        const t = Y - (rise * i) / n,
          low = Y - rise - 0.25;
        box(f, u, low, 0, (cut ? 1.5 : 1.15) + i * 0.1, t - low - 0.004, 0.32 * (i + 1), [0.42, 0.41, 0.39]);
      }
  };
  (o.plots ||= []).push({ O, U, D, w, d: Math.min(d, 16) }); // nobody stands in here
  const F0 = F,
    finish = shopBase(O[0] * 1.3 + O[1], flat);
  let sgn = 0;
  const board = rnd() < 0.62,
    longC = pick(rnd, H(['#f4f2ec', '#f4f2ec', '#f4f2ec', '#17181a', '#a31f1a', '#f0e3b4']));
  function ground(f, W, k, cut) {
    const uw = W / k,
      gh = 2.72;
    let flatTo = -9;
    for (let i = 0; i < k; i++) {
      const u = i * uw,
        u0 = u + 0.22,
        u1 = u + uw - 0.22,
        c = flat ? base : trim,
        tile = pick(rnd, SIGN).map(v => v * 0.7 + 0.03),
        door = rnd() < 0.5 ? u0 + 0.62 : u1 - 0.62,
        cell = q.sig ? q.sig[sgn++ % q.sig.length] : (rnd() * 16) | 0,
        sg = pick(rnd, SIGN);
      const { pier, panel } = finish.shop(i, c, tile),
        tiled = Y + gh + 0.62; // glazed tiles stop level with the top of the shopfront
      for (const [a, b] of [
        [u, u0],
        [u1, u + uw],
      ]) {
        quad(pier.m, f, a, Y, b, tiled, 0, pier.c);
        quad('plaster', f, a, tiled, b, H0, 0, c);
      }
      quad('plaster', f, u0, tiled, u1, H0, 0, c);
      reveal(pier.m, f, u0, Y, u1, tiled, 0.45, pier.c);
      inst('shop', f, (u0 + u1) / 2, Y + 0.02, -0.42, u1 - u0, gh, 1, [1, 1, 1], (rnd() * 4) | 0);
      if (far) box(f, (u0 + u1) / 2, Y, -0.4, u1 - u0, 0.48, 0.14, panel.c);
      else block(o, panel.m, f, (u0 + u1) / 2, Y, -0.4, u1 - u0, 0.48, 0.14, panel.c, 0.014, uo);
      box(
        f,
        (u0 + u1) / 2,
        Y + gh - 0.02,
        -0.42,
        u1 - u0,
        0.64,
        0.1,
        sg.map(v => v * 0.8),
      );
      box(f, (u0 + u1) / 2, Y + 2.15, -0.4, u1 - u0, 0.07, 0.09, DARK);
      for (let j = 0, m = Math.max(2, Math.round((u1 - u0) / 1.4)); j <= m; j++)
        box(f, u0 + ((u1 - u0) * j) / m, Y, -0.4, 0.055, gh, 0.1, DARK);
      inst('shopdoor', f, door, Y, -0.3, 1, 1, 1, rnd() < 0.6 ? DARK : sg);
      // signs: on the edge of the verandah, hanging under it, and sometimes one on the wall above
      steps(f, door, cut);
      if (cut) continue;
      const R3 = [f.ux, 0, f.uz],
        N3 = [f.nx, 0, f.nz],
        sign = (kind, n, at, r, nn, W, H, d, both) => addSign(o, 'akl', kind, n, at, r, nn, W, H, d, both),
        chinese = [0, 2, 4, 10].includes(cell % 12),
        mid = (u0 + u1) / 2;
      if (!far && k > 1 && board && (i < 2 || k === 3)) {
        if (!i) {
          const c = k > 3 ? 2 : k,
            Wd = c * uw - 0.12,
            H = 0.74 + rnd() * 0.1,
            one = Wd < H * 11,
            ctr = (c * uw) / 2;
          if (one) {
            const n = unlike(o, 'long', cell, P(f, ctr, 0, dep));
            box(f, ctr, Y + VY - 0.12, dep, Wd, H + 0.06, 0.05, boardColour('akl', 'long', n));
            sign(
              'long',
              n,
              P(f, ctr, Y + VY - 0.09 + H / 2, dep + 0.09),
              R3,
              N3,
              Math.min(Wd, H * 7.3),
              H,
              0.03,
            );
          } else
            for (let e = 0; e < c; e++) {
              const n = unlike(o, 'long', cell + e * 5, P(f, (e + 0.5) * uw, 0, dep));
              box(
                f,
                (e + 0.5) * uw,
                Y + VY - 0.12,
                dep,
                uw - 0.1,
                H + 0.06,
                0.05,
                boardColour('akl', 'long', n),
              );
              sign(
                'long',
                n,
                P(f, (e + 0.5) * uw, Y + VY - 0.09 + H / 2, dep + 0.09),
                R3,
                N3,
                Math.min(uw - 0.1, H * 7.3),
                H,
                0.03,
              );
            }
        }
      } else {
        const z = rnd(),
          H = 0.5 + rnd() * 0.34,
          W1 = Math.min(uw * 0.97, H * (6.6 + rnd() * 0.8));
        if (z < 0.78)
          sign(
            'long',
            unlike(o, 'long', cell, P(f, mid, 0, dep)),
            P(
              f,
              mid + (rnd() - 0.5) * Math.max(0, uw - W1) * 0.8,
              Y + VY + 0.02 + H / 2 - rnd() * 0.1,
              dep + 0.07,
            ),
            R3,
            N3,
            W1,
            H,
            0.06,
          );
        else if (z < 0.92) {
          const w = Math.min(uw * 0.5, 2.1);
          sign(
            'hang',
            kin(o, 'akl', 'hang', cell * 3 + 1, P(f, mid, 0, dep)),
            P(f, mid + (rnd() - 0.5) * uw * 0.4, Y + VY + 0.3, dep + 0.07),
            R3,
            N3,
            w,
            w / 2.78,
            0.06,
          );
        }
      }
      {
        const side = door < mid ? u1 - 0.7 : u0 + 0.7,
          n = rnd() < 0.5 ? cell : (rnd() * 20) | 0,
          two = rnd() < 0;
        for (let e = 0; e < (two ? 2 : 1); e++) {
          const disc = rnd() < 0.2,
            W1 = disc ? 0.58 + rnd() * 0.16 : Math.min(dep - 0.35, 1.25 + rnd() * 0.75),
            H = disc ? W1 : W1 / 2.78,
            out = Math.min(dep - 0.08 - W1 / 2, two ? 0.9 + e * 1.15 : 1 + rnd() * 0.55),
            drop = 0.1 + rnd() * 0.16,
            uu = side + e * (door < mid ? -1.3 : 1.3),
            top = Y + VY - drop,
            c = P(f, uu, top - H / 2, out),
            w = two && !disc ? Math.min(W1, 1.4) : W1,
            h = disc ? w : w / 2.78;
          c[1] = top - h / 2;
          // two shops that both hang one at the wall between them: the second would hide the first
          if ((o.boards || []).some(b => b.hung && Math.hypot(b.x - c[0], b.z - c[2]) < 2.6)) continue;
          sign(
            disc ? 'round' : 'hang',
            kin(o, 'akl', disc ? 'round' : 'hang', n + e * 7, P(f, mid, 0, dep)),
            [c[0] + f.ux * 0.03, c[1], c[2] + f.uz * 0.03],
            [-f.nx, 0, -f.nz],
            R3,
            w,
            h,
            0.06,
            true,
          );
          o.boards.at(-1).hung = 1;
          for (const g of disc ? [0] : [-0.38, 0.38])
            box(f, uu, top - 0.02, out + g * w - 0.01, 0.018, drop + 0.02, 0.018, [0.06, 0.06, 0.06]);
        }
      }
      if (st !== 'infill' && q.fl > 1 && !far && !q.rich && rnd() < 0.3) {
        const H = 0.44 + rnd() * 0.2;
        flatTo = i;
        taken.push(P(f, mid, 0));
        sign(
          'long',
          unlike(o, 'long', (rnd() * 12) | 0, P(f, mid, 0)),
          P(f, mid, H0 + 0.1 + H / 2, 0.1),
          R3,
          N3,
          Math.min(uw * 0.9, H * 7),
          H,
          0.07,
        );
      }
      if (st !== 'infill' && q.fl > 1 && !far && !q.rich && rnd() < 0.12) {
        const c = P(f, u0 + 0.05, H0 + 0.75, 0.5);
        sign(
          'round',
          (rnd() * 10) | 0,
          [c[0] + f.ux * 0.04, c[1], c[2] + f.uz * 0.04],
          [-f.nx, 0, -f.nz],
          R3,
          0.74,
          0.74,
          0.08,
          true,
        );
        box(f, u0 + 0.05, H0 + 1.13, 0, 0.03, 0.03, 0.55, DARK);
      }
      // red lanterns under the edge of the verandah
      if (!far && chinese && rnd() < 0.6)
        for (let j = -2; j <= 2; j++) {
          const s = P(f, (u0 + u1) / 2 + j * 0.62, Y + VY - 0.16, dep - 0.4);
          o.at('lantern', s[0], s[1], s[2], 1, 0, 1, [1, 1, 1]);
        }
      // tall signs standing out from the upper wall, read along the street
      if (q.fl > 1 && !far && !flat && !q.rich && rnd() < 0.42) {
        const hh = 1.7 + rnd() * 0.75,
          ww = hh * 0.37,
          c = P(f, u + 0.02, H0 + 0.45 + hh / 2, 0.1 + ww / 2);
        taken.push(P(f, u + (flatTo < i - 1 ? 0 : 99), 0));
        if (flatTo < i - 1)
          sign(
            'tall',
            unlike(o, 'tall', (rnd() * 16) | 0, c),
            [c[0] + f.ux * 0.06, c[1], c[2] + f.uz * 0.06],
            [-f.nx, 0, -f.nz],
            R3,
            ww,
            hh,
            0.12,
            true,
          );
        if (flatTo < i - 1)
          for (const e of [0.2, 0.8]) box(f, u + 0.02, H0 + 0.45 + hh * e, 0, 0.04, 0.04, 0.12, DARK);
      }
      if (!far && rnd() < 0.36) {
        const t = P(f, u + uw * 0.5, Y, 0.78);
        o.at('cafe', t[0], t[1], t[2], f.ux, f.uz); // the chairs along the wall
        const h = Math.atan2(f.ux, f.uz);
        for (const g of [-1, 1])
          if (rnd() < 0.75)
            o.people.push({
              x: t[0] + f.ux * g * 0.84,
              y: Y,
              z: t[2] + f.uz * g * 0.84,
              a: h + (g > 0 ? Math.PI : 0),
              pose: 'sit',
              seat: 2,
              r: rnd(),
            });
      }
    }
  }
  const age = far ? 0 : hash2(uo, 3),
    rusty = (u, t) => {
      // each sheet has faded differently; rust starts at laps, screw lines and the gutter end
      const sh = Math.floor((u + uo) / 0.76),
        e = Math.abs((u + uo) / 0.76 - sh - 0.5) * 2,
        n = noise2(u * 1.3 + uo, t * 1.7) * 0.6 + noise2(u * 6 + uo, t * 5) * 0.4,
        r = Math.min(
          1,
          Math.max(
            0,
            (n * 0.8 + t * 0.22 + (e > 0.86 ? 0.2 : 0) + hash2(sh, 9) * 0.25 + age * 0.46 - 0.94) * 3.2,
          ),
        ),
        k = (0.74 + hash2(sh, uo) * 0.22) * (0.84 + n * 0.3) * (t > 0.85 ? 0.8 : 1);
      return iron.map((v, i) => (v * 0.85 + 0.04) * k * (1 - r) + RUST[i] * (0.7 + n * 0.6) * r);
    };
  const cap = (f, u, W) => {
    block(o, 'lining', f, u, Y + VY, 0, W, 0.1, dep - 0.03, finish.lining, 0.014, uo); // stops short of the front board's face, or it shows through as a broken pale line
    box(
      f,
      u,
      Y + VY + 0.5,
      0,
      W + 0.04,
      0.04,
      dep - 0.05,
      iron.map(v => v * 0.8 + 0.04),
    );
  }; // flat piece over a corner, its roof level with the tops of the boards
  const edge = (f, u, W) => {
    // front board over a corner, with a sign that fits it
    box(f, u, Y + VY - 0.1, dep - 0.045, W, 0.7, 0.045, vf);
    box(
      f,
      u,
      Y + VY + 0.585,
      dep - 0.07,
      W + 0.02,
      0.045,
      0.1,
      vf.map(v => v * 0.75 + 0.05),
    );
    box(
      f,
      u,
      Y + VY - 0.13,
      dep - 0.06,
      W + 0.02,
      0.05,
      0.08,
      vf.map(v => v * 0.8 + 0.03),
    );
    if (far || W < 1.2) return;
    const H = 0.56,
      Wd = Math.min(W - 0.12, H * 2.78),
      c = P(f, u, Y + VY + 0.245, dep + 0.05),
      used = (o.edges ||= []).filter(q => Math.hypot(q[1] - c[0], q[2] - c[2]) < 20).map(q => q[0]),
      n = [0, 1, 2, 3, 4, 5, 6, 7]
        .map(t => kin(o, 'akl', 'hang', ((hash2(uo, u + W) * 40) | 0) + t, c))
        .find(n => !used.includes(n));
    if (n == null) return;
    o.edges.push([n, c[0], c[2]]);
    addSign(o, 'akl', 'hang', n, c, [f.ux, 0, f.uz], [f.nx, 0, f.nz], Wd, Wd / 2.78, 0.05);
  };
  function verandah(f, W, k) {
    // suspended over the footpath, hung from rods
    const z = Y + VY;
    if (far) {
      box(f, W / 2, z, 0, W, 0.1, dep - 0.03, finish.lining);
      box(f, W / 2, z + 0.1, 0, W - 0.1, 0.02, dep - 0.05, iron);
      box(f, W / 2, z - 0.12, dep - 0.06, W, 0.74, 0.07, vf);
      for (const u of [0.035, W - 0.035]) box(f, u, z - 0.12, 0, 0.06, 0.26, dep, vf);
    } else {
      block(o, 'lining', f, W / 2, z, 0, W, 0.1, dep - 0.03, finish.lining, 0.014, uo);
      // ribbed iron falling to a gutter behind the front board, a flashing where it meets the wall
      corrugated(o, 'sheet', f, 0.05, W - 0.05, [0.02, z + 0.5], [dep - 0.2, z + 0.22], rusty, { uo });
      box(
        f,
        W / 2,
        z + 0.47,
        0,
        W - 0.06,
        0.15,
        0.035,
        iron.map(v => v * 0.8 + 0.03),
      );
      box(
        f,
        W / 2,
        z + 0.455,
        0.03,
        W - 0.06,
        0.045,
        0.12,
        iron.map(v => v * 0.8 + 0.03),
      );
      box(f, W / 2, z + 0.1, dep - 0.2, W - 0.1, 0.1, 0.13, [0.13, 0.135, 0.135]);
      box(f, W / 2, z - 0.1, dep - 0.045, W, 0.7, 0.045, vf);
      box(
        f,
        W / 2,
        z + 0.585,
        dep - 0.07,
        W + 0.02,
        0.045,
        0.1,
        vf.map(v => v * 0.75 + 0.05),
      );
      box(
        f,
        W / 2,
        z - 0.13,
        dep - 0.06,
        W + 0.02,
        0.05,
        0.08,
        vf.map(v => v * 0.8 + 0.03),
      );
      for (const u of [0.03, W - 0.03]) box(f, u, z - 0.1, 0.02, 0.05, 0.62, dep - 0.05, vf);
    }
    for (let i = 0; i <= k; i++) {
      const u = Math.min(W - 0.25, Math.max(0.25, (i * W) / k));
      rod(
        o,
        P(f, u, Math.min(H0 + 1.25, par - 0.2), 0.02),
        P(f, u, Y + VY + 0.55, dep - 0.1),
        0.035,
        [0.16, 0.17, 0.17],
      );
    }
    // light strips, on by day as well: a colour above 1.3 marks a lit tube
    const tubes = Math.max(k, Math.round(W / 2.6));
    for (let i = 0; i < tubes; i++) {
      const u = ((i + 0.5) * W) / tubes;
      box(f, u, Y + VY - 0.05, 1.25, 1.5, 0.05, 0.2, [0.75, 0.75, 0.73]);
      box(f, u, Y + VY - 0.085, 1.25, 1.44, 0.035, 0.14, [5, 4.7, 3.9]);
    }
  }
  function upper(f, W, k) {
    const uw = W / k;
    for (let l = 0; l < q.fl - 1; l++) {
      const v = H0 + l * fh;
      for (let i = 0; i < k; i++) {
        const c = cols[i % cols.length],
          u = i * uw,
          m = flat ? 1 : winK,
          ww = flat ? uw - 1.1 : winK === 3 ? 0.86 : 1.02,
          wh = flat ? 1.5 : st === 'deco' ? 1.45 : 1.85,
          gap = flat ? 0 : winK === 3 ? 0.2 : 0.55,
          tot = m * ww + (m - 1) * gap,
          a = v + (flat ? 1 : 0.85),
          b = a + wh;
        let x = u;
        far
          ? quad(mat, f, u, v, u + uw, a, 0, c)
          : under(
              (a, b, d, e, q) => quad(mat, f, a, b, d, e, 0, q),
              u,
              v,
              u + uw,
              a,
              Array.from({ length: m }, (_, j) => {
                const s = u + (uw - tot) / 2 + j * (ww + gap);
                return [s - 0.08, s + ww + 0.08];
              }),
              c,
            );
        quad(mat, f, u, b, u + uw, v + fh, 0, c);
        for (let j = 0; j < m; j++) {
          const u0 = u + (uw - tot) / 2 + j * (ww + gap),
            u1 = u0 + ww,
            uc = (u0 + u1) / 2;
          quad(mat, f, x, a, u0, b, 0, c);
          x = u1;
          reveal(mat, f, u0, a, u1, b, 0.18, c);
          inst(ww > 2 ? 'win2' : 'win', f, uc, a, -0.17, ww, wh, 1, frame);
          inst('glass', f, uc, a, -0.145, ww - 0.06, wh - 0.06, 1, [1, 1, 1], (rnd() * 16) | 0);
          if (!flat) {
            mould(f, uc - ww / 2 - 0.1, uc + ww / 2 + 0.1, a - 0.13, 0, 'sill', trim);
            if (orn || mission) {
              if (ped < 0.5) {
                const A = archway(uc, b - 0.02, ww + 0.1, 0.3, far ? 6 : 10);
                gable('trim', f, A, 0, 0.035, trim);
                rim(f, A, 0, 'arch', trim);
                if (!far) box(f, uc, b + 0.2, 0, 0.15, 0.25, 0.15, trim);
              } else inst(far ? 'hood_lo' : 'hood', f, uc, b, 0, ww * 0.96, 1, 0.8, trim);
            }
          }
        }
        quad(mat, f, x, a, u + uw, b, 0, c);
        if (st === 'flats') inst('balcony', f, u + uw / 2, v + 0.02, 0, (uw - 0.8) / 3.2, 1, 0.8, c);
      }
      if (st === 'deco')
        for (const y of [a => a + 0.5, a => a + 0.66, a => a + 2.55, a => a + 2.71])
          box(f, W / 2, y(v), 0, W, 0.07, 0.06, trim);
    }
  }
  function crown(f, W, k, cut) {
    const uw = W / k;
    for (let i = 0; i < k; i++) quad(mat, f, i * uw, top, (i + 1) * uw, par, 0, cols[i % cols.length]);
    if (flat) {
      box(f, W / 2, par - 0.1, -0.25, W, 0.14, 0.32, trim);
      return;
    }
    if (q.fl === 1) quad(mat, f, 0, H0 - 0.01, W, top, 0, base);
    if (timber) {
      box(f, W / 2, par - 0.02, -0.2, W + 0.1, 0.14, 0.36, trim);
      box(f, W / 2, top + 0.1, 0, W, 0.1, 0.14, trim);
      for (const u of [0.09, W - 0.09]) box(f, u, H0, 0, 0.18, par - H0, 0.06, trim);
      if (!cut && !far)
        wallName(o, paste, O, (u, v, n) => P(f, u, v, n), f, W / 2, (H0 + par) / 2 + 0.12, [
          W - 1.2,
          par - top - 0.45,
        ]);
      if (!cut) {
        box(f, W / 2, par + 0.1, -0.16, W * 0.5, 0.55, 0.16, base);
        box(f, W / 2, par + 0.65, -0.2, W * 0.54, 0.1, 0.26, trim);
      }
    } else if (mission) {
      // pantiled hood below a curved gable
      const A = (u, v, z) => P(f, u, v, z),
        hy = top + 0.62;
      for (const [a, b] of [
        [0, W * 0.27],
        [W * 0.73, W],
      ]) {
        o.quad(
          'iron',
          A(a, hy, 0.75),
          A(b, hy, 0.75),
          A(b, hy + 0.62, 0.02),
          A(a, hy + 0.62, 0.02),
          [f.nx * 0.6, 0.8, f.nz * 0.6],
          [0, 0, (b - a) * 1.6, 0, (b - a) * 1.6, 1, 0, 1],
          TILE,
        );
        box(f, (a + b) / 2, hy - 0.09, 0, b - a, 0.09, 0.72, trim);
        for (let u = a + 0.2; u < b; u += 0.55) box(f, u, hy - 0.25, 0, 0.12, 0.18, 0.55, [0.2, 0.13, 0.09]);
      }
      box(f, W / 2, par - 0.05, -0.25, W, 0.12, 0.32, trim);
      {
        const A = archway(W / 2, par, W * 0.46, 1.5, far ? 8 : 18);
        gable(mat, f, A, -0.24, 0.02, base);
        rim(f, A, -0.22, 'arch', trim, { k: 1.3, out: 2.6 });
      }
      inst('plaque', f, W / 2, par + 0.1, 0.04, 2.4, 0.7, 1, trim, q.plq ?? 7);
      for (const u of [0.25, W * 0.27, W * 0.73, W - 0.25]) {
        box(f, u, H0, 0, 0.42, par - H0 + 0.5, 0.12, base);
        inst('finial', f, u, par + 0.5, -0.08, 1, 1, 1, trim);
      }
    } else if (st === 'deco') {
      if (q.plq != null && !cut)
        inst('plaque', f, W / 2, top + 0.02, 0.1, Math.min(W * 0.7, 7), 0.5, 1, trim, q.plq);
      box(f, W / 2, par, -0.25, W, 0.1, 0.32, trim);
      for (const [s, h] of [
        [0.5, 0.45],
        [0.3, 0.85],
      ]) {
        const ww = W > 9 ? uw * 1.2 : W;
        box(f, W / 2, par, -0.22, ww * s * 1.3, h, 0.24, cols[k >> 1]);
      }
      for (const g of [-0.3, 0, 0.3]) box(f, W / 2 + g, top + 0.3, 0, 0.12, par - top + 0.45, 0.07, trim);
    } else {
      mould(f, -0.05, W + 0.05, top - 0.1, 0, 'cornice', trim);
      mould(f, 0, W, top - 0.42, 0, 'band', trim);
      if (!far)
        for (let u = 0.3; u < W; u += 0.66) inst('corbel', f, u, top - 0.15, 0, 0.42, 0.25, 0.36, trim);
      box(f, W / 2, par - 0.02, -0.27, W, 0.14, 0.36, trim);
      if (q.rich) {
        for (let u = 0.45; u < W - 0.3; u += 0.34) box(f, u, par + 0.12, -0.2, 0.13, 0.5, 0.13, trim);
        box(f, W / 2, par + 0.6, -0.24, W, 0.13, 0.3, trim);
        mould(f, 0, W, H0 + 0.38, 0, 'string', trim);
        if (!brick)
          for (let i = 0; i <= k; i++)
            for (let v = H0 + 0.1, j = 0; v < top - 0.3; v += 0.36, j++)
              box(f, Math.min(W - 0.25, Math.max(0.25, i * uw)), v, 0.1, j % 2 ? 0.3 : 0.46, 0.3, 0.08, trim);
      }
      for (let i = 0; i <= k; i++) {
        const u = Math.min(W - 0.21, Math.max(0.21, i * uw));
        box(f, u, H0, 0, 0.36, par - H0 + 0.16, 0.13, trim);
        inst('finial', f, u, par + 0.16, -0.08, 1, 1, 1, trim);
      }
      if (cut) {
        const A = archway(W / 2, par + (q.rich ? 0.7 : 0.1), W * 0.82, 1.3, far ? 8 : 18);
        gable(mat, f, A, -0.22, 0.1, cols[0]);
        rim(f, A, -0.2, 'arch', trim, { k: 1.5, out: 3.4 });
        inst('plaque', f, W / 2, top + 0.5, 0.02, W * 0.72, 0.62, 1, trim, q.yr ?? q.plq ?? 1);
        return;
      }
      const mid = k >> 1;
      for (let i = 0; i < k; i++)
        if (k < 3 ? i === k >> 1 : k % 2 ? i === k >> 1 : i % 2 === 0) {
          const uc = (i + 0.5) * uw,
            pw = Math.min(uw * 0.8, 4);
          const round = ped < 0.55,
            A = archway(uc, par + 0.1, pw * 0.97, round ? 1.1 : 1, round ? (far ? 8 : 18) : 2);
          gable(mat, f, A, -0.22, 0.1, cols[i % cols.length]);
          rim(f, A, -0.2, 'arch', trim, { k: 1.5, out: 3.4 });
          {
            const named = q.plq != null && i === (k % 2 ? mid : k > 2 ? 2 : mid),
              yr = q.yr ?? (rnd() * 8) | 0;
            inst(
              'plaque',
              f,
              uc,
              top + 0.48,
              0.02,
              named ? uw * 0.86 : Math.min(2.6, uw * 0.6),
              0.68,
              1,
              trim,
              named ? q.plq : yr,
            );
          }
        }
    }
  }
  const dr = st === 'flats' ? 16 : 11 + rnd() * 5,
    sR = openR ? sp : 0,
    sL = openL ? sp : 0,
    sh = (f, u) => ({ ...f, ox: f.ox + f.ux * u, oz: f.oz + f.uz * u }),
    nd = Math.max(2, Math.round((dr - sp) / 5)),
    sides = [[sh(F, sL), w - sR - sL, n]];
  if (openR) sides.push([sh(R, sR), dr - sR, nd]);
  if (openL) sides.push([{ ...L, ox: L.ox - D[0] * (d - dr), oz: L.oz - D[1] * (d - dr) }, dr - sL, nd]);
  if (sp) {
    const a = openR ? at(w - sp, 0) : at(0, sp),
      b = openR ? at(w, sp) : at(sp, 0),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / l,
      uz = (b[1] - a[1]) / l;
    sides.push([{ ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux }, l, 1, 1]);
  }
  for (const [f, W, k, cut] of sides) {
    ground(f, W, k, cut);
    if (!cut) verandah(f, W, k);
    upper(f, W, k);
    crown(f, W, k, cut);
  }
  if (!far)
    upperLife(o, K, {
      w,
      dr,
      H0,
      top,
      par,
      sides,
      taken,
      flat,
      corner: openL || openR,
      floors: q.fl,
      tone: brick ? base : BRICK[0],
    });
  if (sp) {
    const g = openR ? w - sp / 2 : sp / 2,
      e = sp + 0.02,
      S = openR ? R : L,
      v = openR ? sp / 2 : d - sp / 2;
    box(F0, g, Y + VY, -sp, e, 0.1, sp, [0.7, 0.7, 0.67]);
    box(
      F0,
      g,
      Y + VY + 0.5,
      -sp,
      e,
      0.038,
      sp,
      iron.map(v => v * 0.8 + 0.04),
    );
    cap(F0, g, e);
    edge(F0, g, e);
    cap(S, v, e);
    edge(S, v, e);
    // the paving runs on under the cut corner, with steps up to its door
    const h = (a, b) => {
        const p = at(a, b);
        return o.G ? Y + o.G.H(...p) - o.floor : Y;
      },
      g1 = openR ? 1 : -1,
      x0 = openR ? w : 0,
      T = [
        [x0 - g1 * (sp + 0.1), -0.25],
        [x0 + g1 * 0.4, -0.25],
        [x0 + g1 * 0.4, sp + 0.3],
        [x0 - g1 * 0.05, sp + 0.1],
      ];
    slope(
      'flags',
      T.map(q => [...q, h(...q) - 0.02]),
      [1, 1, 1],
    ); // a little wider than the cut, so no ground shows at the joins
  }
  if (openL || openR)
    for (const [c, g] of [
      [openR, 1],
      [openL, -1],
    ])
      if (c) {
        // where the two verandahs meet: both fronts run on to the point where they cross, whatever the angle of the side street
        const S = g > 0 ? R : L,
          u0 = g > 0 ? w : 0,
          v0 = g > 0 ? 0 : d,
          a = P(F, 0, 0, dep),
          b = P(S, 0, 0, dep),
          k = F.ux * S.uz - F.uz * S.ux,
          x = b[0] - a[0],
          z = b[2] - a[2],
          uX = (x * S.uz - z * S.ux) / k,
          vX = (x * F.uz - z * F.ux) / k,
          wu = Math.abs(uX - u0),
          wv = Math.abs(vX - v0);
        const ring = y => {
            const q = [
              P(F, u0, y),
              P(F, u0, y, dep - 0.03),
              P(F, uX, y, dep - 0.03),
              P(S, v0, y, dep - 0.03),
            ];
            return g > 0 ? q : [q[0], q[3], q[2], q[1]];
          },
          t = ring(Y + VY + 0.54),
          l = ring(Y + VY),
          uv = q => q.flatMap(p => [p[0], p[2]]),
          m = iron.map(v => v * 0.8 + 0.04);
        o.quad('trim', ...t, [0, 1, 0], uv(t), m);
        o.quad('trim', l[0], l[3], l[2], l[1], [0, -1, 0], uv([l[0], l[3], l[2], l[1]]), [0.7, 0.7, 0.67]);
        if (wu > 0.06) edge(F, (u0 + uX) / 2, wu + 0.04);
        if (wv > 0.06) edge(S, (v0 + vX) / 2, wv + 0.04);
      }
  // party walls, then the iron roof behind the parapet, lower at the back
  const side =
      brick || timber || flat || hash2(uo, 31) > 0.75
        ? null
        : hash2(uo, 32) < 0.6
          ? bricks({ r, paint: base.map(v => v * 0.8 + 0.05), age: 'old' })
          : bricks({ r, tone: BRICK[0], scan: 'brick', age: 'old' }),
    sm = side ? side.m : mat,
    wc = side ? side.c : brick ? base : base.map(v => v * 0.8 + 0.05),
    Lf = { ...L, ox: L.ox - D[0] * (d - dr), oz: L.oz - D[1] * (d - dr) },
    back = { ...B, ox: B.ox - D[0] * (d - dr), oz: B.oz - D[1] * (d - dr) };
  if (!openR) quad(sm, R, 0, 0, dr, par - 0.25, 0, wc);
  if (!openL) quad(sm, Lf, 0, 0, dr, par - 0.25, 0, wc);
  if (!openR) box(R, dr / 2, par - 0.27, -0.22, dr, 0.12, 0.24, trim);
  if (!openL) box(Lf, dr / 2, par - 0.27, -0.22, dr, 0.12, 0.24, trim); // the open sides have a parapet of their own
  if (!far)
    for (const [f, open, g] of [
      [R, openR, 1],
      [Lf, openL, 2],
    ])
      if (!open) {
        // side wall: pipes, a vent or two, old openings, and a painted-over patch or a faded sign
        const z = j => hash2(uo + g * 3.1, j),
          X = a => (g === 1 ? a : dr - a),
          pale = wc.map(v => v * 0.7 + 0.12),
          pv = par - 0.3,
          x = X(dr * (0.55 + z(1) * 0.2)),
          dull = [0.3, 0.31, 0.3],
          up = q.fl > 1 ? H0 + 0.9 : Y + 1.2;
        rod(o, P(f, x, 0, 0.07), P(f, x, pv - 0.5, 0.07), 0.042, dull);
        box(f, x, pv - 0.5, 0, 0.24, 0.24, 0.18, dull);
        for (let v = 1; v < pv - 1; v += 1.7) box(f, x, v, 0, 0.13, 0.05, 0.12, dull);
        if (z(2) < 0.6) {
          const t = 2.2 + z(3) * 0.9;
          quad(
            'plaster',
            f,
            0.02,
            0,
            dr - 0.02,
            t,
            0.006,
            pale.map(v => v * (0.72 + z(4) * 0.3)),
          );
        } // repainted up to arm's reach
        for (let i = 0, a = dr * 0.3; a < dr - 1.4; i++, a += 3.1) {
          const u = X(a);
          if (Math.abs(u - x) < 0.8) continue;
          if (z(5 + i) < 0.45) {
            const w = 0.95,
              h = 1.45;
            for (const [du, dv, W, H] of [
              [0, -0.1, w + 0.2, 0.1],
              [0, h, w + 0.2, 0.16],
            ])
              box(f, u + du, up + dv, 0, W, H, 0.07, trim);
            z(20 + i) < 0.5
              ? box(f, u, up, 0, w, h, 0.018, pale)
              : (inst('win', f, u, up, 0.0, w, h, 1, frame),
                inst('glass', f, u, up, 0.025, w - 0.06, h - 0.06, 1, [1, 1, 1], (i * 7) % 16));
          } else if (z(5 + i) < 0.7) {
            box(f, u, up + 0.9, 0, 0.42, 0.3, 0.05, dull);
            for (let j = 0; j < 4; j++)
              box(f, u, up + 0.93 + j * 0.065, 0.04, 0.36, 0.045, 0.03, [0.2, 0.2, 0.2]);
          }
        }
        if (z(8) < 0.5 && q.fl > 1) {
          const W = Math.min(dr * 0.55, 6.5),
            c = P(f, X(dr * 0.34), pv - 0.95, 0.02);
          addSign(
            o,
            'akl',
            'long',
            unlike(o, 'long', (uo * 13) | 0, c),
            c,
            [f.ux, 0, f.uz],
            [f.nx, 0, f.nz],
            W,
            W / 7.3,
            0.02,
          );
        }
      }
  const rf = top + 0.75,
    rb = top - 0.1;
  if (flat)
    (slope(
      'roof',
      [
        [0, 0, top + 0.05],
        [w, 0, top + 0.05],
        [w, dr, top + 0.05],
        [0, dr, top + 0.05],
      ],
      [0.27, 0.275, 0.28],
    ),
      !far &&
        [...Array((3 + (w * dr) / 45) | 0)].forEach((_, i) => {
          const u = 1 + hash2(uo, i + 40) * (w - 2),
            v = 1.5 + hash2(uo, i + 60) * (dr - 3.5),
            t = hash2(uo, i + 80);
          t < 0.35
            ? inst('hvac', F, u, top + 0.05, -v, 0.6, 0.6, 0.6, [0.6, 0.61, 0.62])
            : t < 0.7
              ? box(F, u, top + 0.05, -v, 0.9, 0.32, 1.3, [0.5, 0.54, 0.56])
              : rod(o, P(F, u, top, -v), P(F, u, top + 0.8, -v), 0.06, [0.35, 0.36, 0.36]);
        }));
  else {
    {
      const g = b => rf - 0.5 + (0.85 * (b - 0.25)) / (dr * 0.4 - 0.25),
        a = sL || 0.2,
        b = w - (sR || 0.2),
        m = dr * 0.4;
      slope(
        'iron',
        [
          [a, 0.25, rf - 0.5],
          [b, 0.25, rf - 0.5],
          [b, m, rf + 0.35],
          [a, m, rf + 0.35],
        ],
        iron,
      );
      if (sR)
        slope(
          'iron',
          [
            [b, 0.45, g(0.45)],
            [w - 0.2, sp + 0.2, g(sp + 0.2)],
            [w - 0.2, m, rf + 0.35],
            [b, m, rf + 0.35],
          ],
          iron,
        );
      if (sL)
        slope(
          'iron',
          [
            [a, 0.45, g(0.45)],
            [0.2, sp + 0.2, g(sp + 0.2)],
            [0.2, m, rf + 0.35],
            [a, m, rf + 0.35],
          ],
          iron,
        );
    }
    slope(
      'iron',
      [
        [0.2, dr * 0.4, rf + 0.35],
        [w - 0.2, dr * 0.4, rf + 0.35],
        [w - 0.2, dr + 0.3, rb],
        [0.2, dr + 0.3, rb],
      ],
      iron,
    );
  }
  {
    const c = (u, v) => P(F, u, v, -0.27),
      w0 = sL,
      w1 = w - sR;
    o.quad(
      mat,
      c(w1, top - 0.2),
      c(w0, top - 0.2),
      c(w0, par),
      c(w1, par),
      [-F.nx, 0, -F.nz],
      [0, 0, w, 0, w, 1.3, 0, 1.3],
      wc.map(v => v * 0.85),
    );
  }
  quad(sm, back, 0, 0, w, top, 0, wc);
  if (q.fl > 1)
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * w) / n;
      inst('win', back, u, H0 + 0.9, 0.01, 1, 1.5, 1, WHITE);
      inst('glass', back, u, H0 + 0.9, 0.04, 0.94, 1.44, 1, [1, 1, 1], (i * 5) % 16);
    }
  if (!flat)
    for (let i = 1; i < n; i++)
      if (rnd() < 0.6) {
        box(F, (i * w) / n, top, -dr * 0.45, 0.55, 2.3, 1, brick ? base : BRICK[0]);
        box(F, (i * w) / n, top + 2.3, -dr * 0.45 - 0.05, 0.65, 0.12, 1.1, trim);
      }
  if (!openL && !openR) inst('hvac', F, w * 0.3, top + 0.2, -dr + 2, 0.7, 0.7, 0.7, [0.7, 0.71, 0.72]); // on a corner it would stick out through the slanted side wall
  // lean-to and yard behind
  if ((!far || rnd() < 0.6) && !(Math.abs(lean) > 0.04 && (openL || openR))) {
    const e = Math.min(d - 0.5, dr + 4.5),
      wl = w * 0.6;
    slope(
      'iron',
      [
        [0, dr, 3.1],
        [wl, dr, 3.1],
        [wl, e, 2.5],
        [0, e, 2.5],
      ],
      pick(rnd, IRON),
    );
    box(F, wl / 2, 0, -e, wl - 0.1, 2.5, e - dr, wc);
  }
  slope(
    'asphalt',
    [
      [0, dr, 0.02],
      [w, dr, 0.02],
      [w, d, 0.02],
      [0, d, 0.02],
    ],
    [0.9, 0.9, 0.88],
  );
}

const house = (o, a) => o.seat(a, () => villa(o, a), true);
function villa(o, { O, U, N, w, d, rnd, set = 3.6, garden = 1 }) {
  const ins = 1.1,
    W = w - 2 * ins,
    dd = garden ? 10.5 + rnd() * 2 : d,
    p = [O[0] + U[0] * ins - N[0] * set, O[1] + U[1] * ins - N[1] * set],
    K = kit(o, p, U, N, W, dd),
    { F, R, L, B, quad, inst, box, slope, P } = K,
    c = pick(rnd, BOARD),
    t = WHITE,
    iron = pick(rnd, IRON),
    h = 3.9,
    v0 = 0.55,
    flip = rnd() < 0.5,
    bw = W * 0.42,
    X = u => (flip ? W - u : u),
    bay = 1.5;
  o.boxes.push({ x: p[0], z: p[1], ux: U[0], uz: U[1], w: W, d: dd, h: 4.8, c: c.map(v => v * 0.72 + 0.03) });
  for (const [f, l] of [
    [F, W],
    [R, dd],
    [L, dd],
    [B, W],
  ]) {
    quad('weather', f, 0, 0, l, h, 0, c);
    box(f, l / 2, h - 0.28, 0, l + 0.1, 0.26, 0.06, t);
    for (const u of [0.06, l - 0.06]) box(f, u, 0, 0, 0.12, h, 0.04, t);
  }
  const win = (f, u, n, ww = 0.95) => {
    inst('win', f, u, 1.25, n + 0.02, ww, 1.9, 1, t);
    inst('glass', f, u, 1.25, n + 0.05, ww - 0.06, 1.84, 1, [1, 1, 1], (rnd() * 16) | 0);
    box(f, u, 1.13, n, ww + 0.25, 0.12, 0.14, t);
    box(f, u, 3.15, n, ww + 0.3, 0.14, 0.12, t);
  };
  for (const f of [R, L]) for (const u of [2.6, 6.4]) win(f, u, 0);
  win(B, W * 0.3, 0);
  win(B, W * 0.7, 0);
  // gabled bay beside a front verandah
  box(F, X(bw / 2), 0, 0, bw, h, bay, c);
  for (const g of [-0.55, 0.55]) win(F, X(bw / 2) + g, bay);
  slope(
    'iron',
    [
      [X(bw / 2), 3.4, h + 2.1],
      [X(bw / 2), -bay - 0.35, h + 2.1],
      [X(-0.3), -bay - 0.35, h - 0.05],
      [X(-0.3), 3.4, h - 0.05],
    ],
    iron,
  );
  slope(
    'iron',
    [
      [X(bw / 2), 3.4, h + 2.1],
      [X(bw / 2), -bay - 0.35, h + 2.1],
      [X(bw + 0.3), -bay - 0.35, h - 0.05],
      [X(bw + 0.3), 3.4, h - 0.05],
    ],
    iron,
  );
  inst('triped', F, X(bw / 2), h - 0.05, bay + 0.02, bw + 0.1, 2, 0.06, c);
  inst('tririm', F, X(bw / 2), h - 0.05, bay + 0.1, bw + 0.5, 2.15, 0.12, t);
  slope(
    'iron',
    [
      [X(bw), 0.1, 3.5],
      [X(W), 0.1, 3.5],
      [X(W), -1.75, 2.75],
      [X(bw), -1.75, 2.75],
    ],
    iron,
  );
  box(F, X((bw + W) / 2), v0 - 0.15, 0, W - bw, 0.14, 1.7, [0.5, 0.45, 0.38]);
  for (const u of [bw + 0.1, (bw + W) / 2, W - 0.06]) box(F, X(u), 0, 1.6, 0.11, 2.75, 0.11, t);
  box(F, X((bw + W) / 2), 2.5, 1.62, W - bw, 0.22, 0.05, t);
  inst('door', F, X(bw + 1), v0, 0, 1, 1, 1, pick(rnd, SIGN));
  win(F, X(W - 1.3), 0);
  // hipped roof
  const e = 0.45,
    r = Math.min(W, dd) * 0.42,
    hp = h + 2.75,
    a = [-e, -e, h - 0.05],
    b = [W + e, -e, h - 0.05],
    g = [W + e, dd + e, h - 0.05],
    k = [-e, dd + e, h - 0.05],
    m =
      W < dd
        ? [
            [W / 2, r, hp],
            [W / 2, dd - r, hp],
          ]
        : [
            [r, dd / 2, hp],
            [W - r, dd / 2, hp],
          ];
  if (W < dd) {
    slope('iron', [a, b, m[0]], iron);
    slope('iron', [b, g, m[1], m[0]], iron);
    slope('iron', [g, k, m[1]], iron);
    slope('iron', [k, a, m[0], m[1]], iron);
  } else {
    slope('iron', [a, b, m[1], m[0]], iron);
    slope('iron', [b, g, m[1]], iron);
    slope('iron', [g, k, m[0], m[1]], iron);
    slope('iron', [k, a, m[0]], iron);
  }
  box(F, W * 0.7, h + 0.6, -dd * 0.4, 0.6, 2.9, 0.9, BRICK[1]);
  if (!garden) return;
  // front garden
  const gk = kit(o, O, U, N, w, d);
  gk.slope(
    'grass',
    [
      [0, 0, 0.06],
      [w, 0, 0.06],
      [w, d, 0.06],
      [0, d, 0.06],
    ],
    [1, 1, 1],
  );
  for (let u = 0.3; u < w; u += 0.8)
    if (Math.abs(u - w * 0.6) > 0.7) {
      const q = gk.P(gk.F, u, 0.05, -0.45);
      o.at(rnd() < 0.5 ? 'bushA' : 'bushB', q[0], q[1], q[2], 1, 0, [1, 0.9, 1], [0.8, 0.95, 0.7]);
    }
}

/** one wall of a larger building: wall panels with open joints, a plinth, roller doors or a strip of windows, pipes and a lighter upper cladding */
function shed(o, { P, box, inst, quad }, f, l, h, c, r) {
  const n = Math.max(1, Math.round(l / 5.5)),
    w = l / n,
    z = r(),
    clad = z < 0.45,
    top = clad ? h * 0.58 : h,
    grey = [0.3, 0.31, 0.32],
    door = [
      [0.5, 0.52, 0.53],
      [0.13, 0.2, 0.28],
      [0.42, 0.42, 0.38],
    ][(z * 99) % 3 | 0];
  box(
    f,
    l / 2,
    -0.3,
    0,
    l,
    0.65,
    0.05,
    c.map(v => v * 0.55),
  );
  if (clad) {
    const k = c.map(v => v * 0.55 + 0.16);
    corrugated(o, 'sheet', f, 0.04, l - 0.04, [0.05, h - 0.16], [0.05, top], () => k, {
      pitch: 0.25,
      amp: 0.025,
      rows: 1,
    });
    box(f, l / 2, top - 0.06, 0, l, 0.1, 0.1, grey);
  }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * w,
      k = r();
    if (i)
      box(
        f,
        i * w,
        0.35,
        -0.02,
        0.035,
        top - 0.5,
        0.03,
        c.map(v => v * 0.3),
      );
    if (k < 0.24 && l > 9) {
      const W = Math.min(3.4, w - 1.2),
        H = Math.min(3.1, top - 0.5);
      box(f, u, 0, 0, W + 0.3, H + 0.18, 0.03, grey);
      for (let y = 0.02; y < H - 0.1; y += 0.24) box(f, u, y, 0.01, W, 0.22, 0.045, door);
      box(
        f,
        u,
        H - 0.05,
        0,
        W + 0.2,
        0.3,
        0.28,
        door.map(v => v * 0.8),
      );
    } else if (k < 0.6) {
      const W = Math.min(2.4, w - 1),
        y = clad ? 1.3 : h * 0.52,
        H = Math.min(1.15, top - y - 0.25);
      if (H > 0.5) {
        box(f, u, y - 0.07, 0, W + 0.2, 0.07, 0.1, grey);
        inst('win2', f, u, y, 0.0, W, H, 1, [0.42, 0.43, 0.44]);
        inst('glass', f, u, y, 0.03, W - 0.06, H - 0.06, 1, [1, 1, 1], (r() * 16) | 0);
      }
    }
    if (i % 2) {
      const x = i * w + 0.35;
      rod(o, P(f, x, 0, 0.09), P(f, x, h - 0.35, 0.09), 0.05, grey);
      box(f, x, h - 0.45, 0, 0.28, 0.26, 0.2, grey);
    }
  }
}

/** the real houses, larger buildings, streets and trees behind the shops */
function aklMap(o, R, r) {
  const { path, bl } = R,
    c = R.cross.find(c => c.name === 'Valley Road'),
    at = (x, z) => path.nearest(x, z),
    lat = (x, z) => {
      const n = at(x, z),
        f = path.at(n.s),
        q = path.pos(n.s, 0),
        ex = (x - q[0]) * f.tx + (z - q[1]) * f.tz;
      return [n.s + ex, (x - q[0]) * -f.tz + (z - q[1]) * f.tx];
    },
    lines = [];
  for (const [name, w, P] of ROADS) {
    const arm = R.cross.some(q => q.name === name) || /Walters|Carrick/.test(name);
    for (let i = 0; i < P.length - 1; i++) {
      const [a, b] = [P[i], P[i + 1]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(l / 7),
        u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      if (l < 0.5) continue;
      lines.push([a, b]);
      for (let k = 0; k < n; k++) {
        const f = [(k / n) * l - (k ? 0 : w * 0.2), ((k + 1) / n) * l + (k === n - 1 ? w * 0.2 : 0)],
          m = [a[0] + (u[0] * (f[0] + f[1])) / 2, a[1] + (u[1] * (f[0] + f[1])) / 2],
          X = Math.abs(lat(...m)[1]);
        if (X < bl + 5 || (arm && X < bl + 93)) continue;
        for (const [h, y, mat] of [
          [w / 2 + 3, 0.0, 'flags'],
          [w / 2, 0.03, 'asphalt'],
        ]) {
          const v = (t, e) => [a[0] + u[0] * t - u[1] * h * e, y, a[1] + u[1] * t + u[0] * h * e];
          o.quad(
            mat,
            v(f[0], -1),
            v(f[0], 1),
            v(f[1], 1),
            v(f[1], -1),
            [0, 1, 0],
            [-h, f[0], h, f[0], h, f[1], -h, f[1]],
          );
        }
      }
    }
  }
  const near = (x, z) => {
    let m = 1e9,
      q;
    for (const [a, b] of lines) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))),
        px = a[0] + dx * t,
        pz = a[1] + dz * t,
        d = Math.hypot(x - px, z - pz);
      if (d < m) ((m = d), (q = [(px - x) / d, (pz - z) / d]));
    }
    return [q, m];
  };
  for (const [x, z, w, d, an, big] of BUILDINGS) {
    const [s, X] = lat(x, z);
    if (Math.abs(X) < bl + 9) continue;
    let U = [Math.cos(an), -Math.sin(an)],
      N = [-U[1], U[0]],
      W = w,
      D = d;
    const dist = Math.hypot(x, z);
    if (big) {
      const h = 4.6 + r() * 2.4,
        O = [x - (U[0] * W) / 2 + (N[0] * D) / 2, z - (U[1] * W) / 2 + (N[1] * D) / 2],
        K = kit(o, O, U, N, W, D),
        c = pick(r, PLASTER);
      o.seat(
        { O, U, N, w: W, d: D },
        () => {
          for (const [f, l] of [
            [K.F, W],
            [K.R, D],
            [K.L, D],
            [K.B, W],
          ]) {
            K.quad('precast', f, 0, 0, l, h, 0, paint(c));
            K.box(f, l / 2, h - 0.15, -0.1, l, 0.3, 0.25, [0.62, 0.62, 0.59]);
            if (dist < 260) shed(o, K, f, l, h, c, r);
          }
          K.slope(
            'roof',
            [
              [0, 0, h],
              [W, 0, h],
              [W, D, h],
              [0, D, h],
            ],
            [0.33, 0.34, 0.34],
          );
          if (dist < 260)
            for (let i = 0; i < (W * D) / 130; i++) {
              const u = 2 + r() * (W - 4),
                v = -2 - r() * (D - 5),
                a = r();
              if (Math.abs(lat(...K.P(K.F, u, h, v).filter((_, i) => i !== 1))[1]) < bl + 19) continue;
              /* would poke through the shops in front */ a < 0.5
                ? K.inst('hvac', K.F, u, h, v, 0.7, 0.7, 0.7, [0.66, 0.67, 0.68])
                : K.box(K.F, u, h, v, 1, 0.35, 2.2, [0.55, 0.6, 0.62]);
            }
        },
        true,
      );
      o.boxes.push({
        x: x - (U[0] * W) / 2 + (N[0] * D) / 2,
        z: z - (U[1] * W) / 2 + (N[1] * D) / 2,
        ux: U[0],
        uz: U[1],
        w: W,
        d: D,
        h,
        c: [0.5, 0.5, 0.48],
      });
      continue;
    }
    const [q] = near(x, z);
    for (let k = 0; k < 4 && N[0] * q[0] + N[1] * q[1] < 0.7; k++) {
      [U, N] = [N, [-N[1], N[0]]];
      [W, D] = [D, W];
    }
    if (dist < 185 && W > 6.5 && D > 7 && W < 20)
      house(o, {
        O: [x - U[0] * (W / 2 + 1.1) + (N[0] * D) / 2, z - U[1] * (W / 2 + 1.1) + (N[1] * D) / 2],
        U,
        N,
        w: W + 2.2,
        d: D,
        rnd: r,
        set: 0,
        garden: 0,
      });
    else o.at('farhouse', x, 0, z, N[0], N[1], [W, W * D > 90 ? 1 : 0.8, D], pick(r, IRON));
    if (r() < 0.55) {
      const e = D / 2 + 4 + r() * 3,
        a = (r() - 0.5) * W,
        tx = x - N[0] * e + U[0] * a,
        tz = z - N[1] * e + U[1] * a;
      if (
        near(tx, tz)[1] > 9 &&
        Math.abs(lat(tx, tz)[1]) > bl + 26 &&
        !BUILDINGS.some(b => Math.hypot(b[0] - tx, b[1] - tz) < Math.max(b[2], b[3]) * 0.6 + 1)
      ) {
        if (dist < 140)
          o.at(gardenTree(r()), tx, 0, tz, Math.sin(a), Math.cos(a), 0.8 + r() * 0.5, [1, 1, 1]);
        else {
          const k = 2 + r() * 2.2;
          o.at(
            distant('blob', tx, tz),
            tx,
            0,
            tz,
            Math.sin(a),
            Math.cos(a),
            [k, k * (0.9 + r() * 0.4), k],
            [0.9 + r() * 0.3, 1, 0.8 + r() * 0.3],
          );
        }
      }
    }
  }
  // sealed yards and customer parking behind the shops
  for (const [sd, a, b, x1] of [
    [1, -112, -14, 74],
    [1, 14, 128, 66],
    [-1, -133, -26, 50],
    [-1, 36, 128, 46],
  ]) {
    const C = c.s + c.arms[1].o;
    for (let s = a; s < b - 1; s += 14) {
      const e = Math.min(b, s + 14),
        v = (s, x) => {
          const p = path.pos(C + s, sd * x);
          return [p[0], 0.008, p[1]];
        };
      const n = o.G ? Math.ceil((x1 - bl - 19) / 7) : 1;
      for (let j = 0; j < n; j++) {
        const a = bl + 19 + ((x1 - bl - 19) * j) / n,
          b = bl + 19 + ((x1 - bl - 19) * (j + 1)) / n,
          Q = [v(s, a), v(s, b), v(e, b), v(e, a)];
        o.quad('asphalt', ...(sd > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), [0, 1, 0], [a, s, b, s, b, e, a, e]);
      }
    }
    for (const x of [bl + 27, bl + 33, bl + 47, bl + 53])
      if (x < x1 - 2)
        for (let s = a + 3; s < b - 3; s += 2.7) {
          const p = path.pos(C + s, sd * x),
            f = path.at(C + s);
          if (
            r() < 0.6 &&
            !BUILDINGS.some(q => {
              const ex = p[0] - q[0],
                ez = p[1] - q[1],
                ca = Math.cos(q[4]),
                sa = -Math.sin(q[4]);
              return (
                Math.abs(ex * ca + ez * sa) < q[2] / 2 + 3 && Math.abs(-ex * sa + ez * ca) < q[3] / 2 + 3
              );
            })
          ) {
            const g = r() * 0.7 + 0.05;
            o.at(
              r() < 0.4 ? 'suv' : r() < 0.6 ? 'sedan' : 'hybrid',
              p[0],
              0.01,
              p[1],
              -f.tz,
              f.tx,
              1,
              r() < 0.2 ? [0.3, 0.03, 0.03] : r() < 0.2 ? [0.05, 0.1, 0.25] : [g, g, g * 1.03],
            );
          }
        }
  }
  for (const [x, z] of TREES)
    if (Math.abs(lat(x, z)[1]) > bl + 2) o.at(gardenTree(r()), x, 0, z, 0, 1, 0.9 + r() * 0.5, [1, 1, 1]);
}

/** Low roofs and trees around, and two of the volcanic cones. The Sky Tower and the city centre come from real/landmarks.js. */
export function aklBackdrop(o, R, r) {
  const map = R.st.lots === 'valley',
    J = R.cross.find(c => c.name === 'Valley Road');
  if (map) aklMap(o, R, r);
  const { path, L, bl } = R,
    clear = (s, x) =>
      !R.cross.some(c => {
        const a = c.arms[x < 0 ? 0 : 1];
        return a && Math.abs(s - c.s - a.o - a.k * (Math.abs(x) - bl)) < a.hw + 24;
      });
  for (const side of [-1, 1])
    for (let x = bl + 34; x < 420; x += 19)
      for (let s = -330; s < L + 330; s += 17 + r() * 5) {
        if (x < bl + 96 && !clear(s, side * x)) continue;
        const p = path.pos(s, side * (x + r() * 5)),
          f = path.at(s),
          k = r();
        if (map && Math.hypot(p[0], p[1]) < 350) continue;
        const mid = s > -70 && s < L + 70;
        if (mid && x < bl + 74) {
          const t = [f.tx * side, f.tz * side],
            w = 12 + r() * 2,
            O = path.pos(s, side * (x - 6));
          if (r() < 0.75)
            house(o, {
              O: [O[0] - (t[0] * w) / 2, O[1] - (t[1] * w) / 2],
              U: t,
              N: [-t[1], t[0]],
              w,
              d: 17,
              rnd: r,
            });
          if (r() < 0.8) {
            const q = path.pos(s + 8, side * (x + 9)),
              z = 0.8 + r() * 0.5;
            o.at(gardenTree(r()), q[0], 0, q[1], Math.sin(k * 9), Math.cos(k * 9), z, [
              0.85 + r() * 0.3,
              1,
              0.9,
            ]);
          }
          continue;
        }
        if (k < 0.55) {
          const w = 9 + r() * 4,
            l = 10 + r() * 4,
            yaw = r() < 0.5;
          o.at(
            'farhouse',
            p[0],
            0,
            p[1],
            yaw ? f.tx : -f.tz,
            yaw ? f.tz : f.tx,
            [w, 1 + (r() < 0.2 ? 0.7 : 0), l],
            pick(r, IRON),
          );
        }
        if (k > 0.4 || r() < 0.4) {
          const z = 2.2 + r() * 3,
            q = path.pos(s + 9, side * x);
          o.at(
            distant('blob', q[0], q[1]),
            q[0],
            0,
            q[1],
            Math.sin(k * 9),
            Math.cos(k * 9),
            [z, z * (0.9 + r() * 0.5), z],
            [0.8 + r() * 0.5, 0.9 + r() * 0.3, 0.7 + r() * 0.4],
          );
        }
      }
  for (const [s0, d] of [
    [-205, -1],
    [L + 205, 1],
  ])
    for (let j = 0; j < 5; j++)
      for (let i = -2; i <= 2; i++) {
        const q = path.pos(s0 + d * j * 24, i * 9 + r() * 4);
        o.at(
          distant('blob', q[0], q[1]),
          q[0],
          0,
          q[1],
          1,
          0,
          [4, 4.6 + r() * 2, 4],
          [0.8 + r() * 0.4, 1, 0.8],
        );
      }
  const G = o.G,
    put = (k, s, x, sc, c) => {
      const p = path.pos(s, x);
      o.at(k, p[0], -1, p[1], 0, 1, sc, c);
    };
  if (G?.real) {
    // the real volcanoes are in the ground itself: roofs and trees out to them, thinning on the steep slopes
    for (let i = 0; i < 9000; i++) {
      const x = -1500 + r() * 3000,
        z = -1500 + r() * 3000,
        k = r(),
        n = path.nearest(x, z);
      if (Math.hypot(x, z) < 350 || n.d < (Math.abs(x) < 420 && n.s > 0 && n.s < L ? 420 : 28)) continue;
      if (Math.abs(n.x) < bl + 6) continue;
      const g = Math.hypot(...G.grad(x, z)),
        a = Math.floor(r() * 2) * 1.571 + 0.24;
      if (g < 0.15 && k < 0.5)
        o.at(
          'farhouse',
          x,
          0,
          z,
          Math.sin(a),
          Math.cos(a),
          [9 + r() * 5, 1 + (r() < 0.2 ? 0.7 : 0), 10 + r() * 5],
          pick(r, IRON),
        );
      else if (k < (g > 0.2 ? 0.3 : 1)) {
        const q = 2.4 + r() * 3.2;
        o.at(
          distant('farblob', x, z),
          x,
          0,
          z,
          Math.sin(k * 99),
          Math.cos(k * 99),
          [q, q * (0.9 + r() * 0.5), q],
          [0.8 + r() * 0.5, 0.9 + r() * 0.3, 0.7 + r() * 0.4],
        );
      }
    }
  } else {
    put('cone', -640, -60, [300, 34, 260], [0.95, 1, 0.85]);
    put('cone', 90, 560, [230, 62, 250], [1, 1, 0.85]);
    put('cone', -420, 620, [260, 22, 240], [1, 1, 0.9]);
  }
  for (const [s, x, w, d] of [
    [150, -345, 78, 16],
    [212, -345, 78, 16],
  ])
    (put('fartower', s, x, [w, 15, d], [0.72, 0.74, 0.75]),
      put('fartower', s, x, [w + 4, 16.4, d * 0.6], [0.9, 0.9, 0.9]));
  for (const s of [120, 244])
    for (const x of [-300, -390])
      (put('fartower', s, x, [1.1, 31, 1.1], [0.5, 0.52, 0.53]),
        put('fartower', s, x, [5, 33, 1.5], [0.5, 0.52, 0.53]));
  for (const [s, x, z] of [
    [150, 74, 0.8],
    [318, -62, 0.85],
    [420, 64, 0.8],
    [505, -58, 0.9],
  ])
    put('norfolk', s, x, z, [1, 1, 1]);
}
