// Auckland: older suburban shopping streets (Dominion Road, Mt Eden, Sandringham) and the villas behind them.
// Patterns only, not surveyed buildings, and no real shop names. The corner at Valley Road lists its buildings in the
// order, and with the dates and materials, given in published heritage records; colours and details are invented. No renderer in here.
import { rod } from '../lightrail.js';
import { nativeBed } from './auckland-flax.js';
import { H, pick } from './auckland-kit.js';
import { flush, greenBlock, kerbLane, noStopping } from './auckland-road.js';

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
  road: { back: 72, y: 2.2, to: -8, tx: 0, ty: 3.4, fov: 60 }, // standing in the road before a junction, both rows of shops in view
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
      st(0, 12.4, {
        name: 'Valley Road',
        minor: 0,
        L: { name: 'Walters Road', o: 2.6, k: 0.46, cw: 12 },
        R: { k: -0.02 },
      }),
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
/** a low bed of flax and other native plants inside a dark stone edge, from a to b along the street and h either side of x */
export function aklBed({ o, W, grid, rnd }, a, b, x, h, big = 1) {
  grid('soil', [a, b], () => [x - h, x + h], 0.25);
  const C = [0.16, 0.17, 0.17];
  for (const [p, q] of [
    [W(a, x - h, 0.22), W(b, x - h, 0.22)],
    [W(a, x + h, 0.22), W(b, x + h, 0.22)],
    [W(a, x - h, 0.22), W(a, x + h, 0.22)],
    [W(b, x - h, 0.22), W(b, x + h, 0.22)],
  ])
    rod(o, p, q, 0.07, C);
  // as many draws as when flowers grew here, so the rest of the street stays put
  const n = Math.max(1, Math.round((h * 2) / 0.45));
  for (let s = a + 0.3; s < b - 0.2; s += 0.42) for (let j = 0; j < n * 8; j++) rnd();
  nativeBed(o, W, a, b, () => x, h, 0.27, big); // leaves that droop lie over the stone edge, not through it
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
        if (here && B.free(s)) place(a, s, X(s) + (left ? -0.35 : 0.35), 0, q.d, 1, hexCar(b));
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
  },
};
export { aklTree, sideTree, kerbTree, lampSpot } from './auckland-planting.js';
