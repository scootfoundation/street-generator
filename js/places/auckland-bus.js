// Auckland's buses: navy with yellow doors and corners, a grey skirt, white lettering and amber route numbers. One electric single decker
// and one double decker 12.6 m long on three axles. Colours follow Auckland Transport's bus services design guide (navy, PMS 296, and
// signal yellow, RAL 1003) and photographs; the makers' shapes are our own. Built with the tools in bus.js, which explains the outlines.
import * as T from 'three';
import { bus, done, finish, make, word } from '../bus.js';
import { GLYPH } from '../glyphs.js';
import { place } from '../figures.js';

const NAVY = '#101f47',
  DEEP = '#0b1733',
  SHORE = '#1f74b5',
  YELLOW = '#e8a812',
  SKIRT = '#868b90',
  WHITE = '#eef1f2',
  AMBER = '#ffb52e',
  BLACK = '#0c0e11',
  PLATE = '#e9e2c4'; // plates.js finds the blank plates by this colour
const rect = (a, y, b, z) => [
  [a, y],
  [b, y],
  [b, z],
  [a, z],
];

/** amber letters on the front, starting at x and y their foot */
function amber(k, text, x0, y0, h) {
  [...text].forEach((ch, i) => {
    for (const [a, b, d, e] of GLYPH[ch] || []) {
      const u = h / 6,
        at = (x, y) => [x0 + (i * 5.6 + x) * u, y0 + y * u];
      k.lay('front', 1, k.ribbon([at(a, b), at(d, e)], h * 0.15), 'gloss', AMBER, 0.018);
    }
  });
}
/** yellow frames round both doors, over the black surround. s: the side the doors are on */
function doorFrames(k, s, doors, top) {
  for (const [a, b] of doors) {
    const m = (a + b) / 2;
    for (const [p, q] of [
      [a + 0.02, a - 0.05],
      [m + 0.04, m - 0.04],
      [b + 0.05, b - 0.02],
    ])
      k.lay('side', s, rect(p, 0.37, q, top), 'gloss', YELLOW, 0.014);
    for (const y of [0.4, top - 0.06]) k.lay('side', s, rect(a, y - 0.03, b, y + 0.05), 'gloss', YELLOW, 0.014);
  }
}
/** grey skirt between the wheels and behind them, yellow on the back corners, and the thin lines that sweep up towards the back */
function paintwork(k, c, y) {
  const [front, , last] = [c.ax[0], 0, c.ax.at(-1)],
    L = c.l / 2;
  k.sides(rect(front - 0.66, 0.34, c.ax[1] + 0.66, 0.62), 'gloss', SKIRT, 0.007);
  k.sides(rect(last - 0.66, 0.4, -L + 0.34, 0.66), 'gloss', SKIRT, 0.007);
  k.corner('tail', rect(0.72, 0.45, 1.3, 1.15), 'gloss', YELLOW, 0.008);
  k.corner('nose', rect(0.98, 0.4, 1.3, 0.72), 'gloss', YELLOW, 0.008);
  if (c.lo) return;
  for (const [i, col] of [SHORE, '#8fc4e6', SHORE].entries())
    k.sides(
      k.ribbon(
        [
          [-0.95, y - 0.08 + i * 0.045],
          [-1.5, y - 0.07 + i * 0.05],
          [-2.1, y - 0.02 + i * 0.06],
          [-3.45, y + i * 0.07],
        ],
        0.02,
      ),
      'gloss',
      col,
      0.006,
    );
}

const LOOK = {
  back: NAVY,
  skirt: SKIRT,
  seams: DEEP,
  pods: NAVY,
  vents: DEEP,
  grille: DEEP,
  seat: '#27508c',
  route(k) {
    if (k.lo) return;
    amber(k, '25', -0.72, 2.69, 0.15);
    amber(k, 'CITY', -0.15, 2.7, 0.13);
  },
  draw(k, c) {
    paintwork(k, c, 0.86);
    doorFrames(
      k,
      c.door,
      [
        [4.95, 4.1],
        [0.62, -0.72],
      ],
      2.68,
    );
    if (c.lo) return;
    word(k, 'METRO', -4.55, 0.76, 0.26, 0.05, WHITE);
  },
};

/* ---- the double decker ---- */
const DECKER = {
  l: 12.6,
  w: 2.55,
  r: 0.5,
  ax: [3.65, -2.65, -4.1],
  belt: 1.3,
  taper: 0,
  crown: 0.02,
  core: 2.15,
  round: 0.18,
  seg: 0.3,
  cut: 0.45,
  mat: 'paint',
  col: NAVY,
  lining: '#a9adb0',
  side: [
    [6, 0.3],
    [6.2, 0.38],
    [6.28, 0.6],
    [6.3, 1.2],
    [6.28, 2.3],
    [6.2, 3.3],
    [6.02, 3.95],
    [5.75, 4.16],
    [5.2, 4.2],
    [-5.9, 4.2],
    [-6.16, 4.13],
    [-6.26, 3.9],
    [-6.3, 2.4],
    [-6.3, 0.7],
    [-6.23, 0.42],
    [-6.05, 0.32],
    [0, 0.29],
  ],
  plan: [
    [0, 6.3],
    [0.6, 6.27],
    [1, 6.12],
    [1.2, 5.76],
    [1.27, 5.2],
    [1.275, 4],
    [1.275, -5.75],
    [1.26, -6.1],
    [1.15, -6.25],
    [0.8, -6.3],
    [0, -6.3],
  ],
  front: [
    [0, 0.12],
    [1.15, 0.12],
    [1.25, 0.32],
    [1.275, 0.7],
    [1.275, 2.6],
    [1.255, 3.5],
    [1.22, 3.95],
    [1.1, 4.3],
    [0, 4.42],
  ],
};
/** panes side by side from a back to b, in n equal parts */
const panes = (a, b, n) =>
  Array.from({ length: n }, (_, i) => [a - ((a - b) * i) / n - 0.035, a - ((a - b) * (i + 1)) / n + 0.035]);

function decker(o) {
  const c = { ...DECKER, ...o },
    k = make(c),
    { gloss: Q, plain: X } = k.out,
    D = c.door,
    { lay, sides, half, pair, corner, glaze, fillet, ribbon } = k,
    mirror = p => [
      ...p,
      ...p
        .slice()
        .reverse()
        .filter(q => q[0] > 1e-6)
        .map(([x, y]) => [-x, y]),
    ];
  const doors = [
      [5.95, 4.6],
      [0.45, -0.85],
    ],
    top = 2.1;
  for (const s of [-1, 1]) {
    const holes = [],
      pane = (a, b, y0, y1) => {
        const p = fillet(rect(a, y0, b, y1), 0.05);
        holes.push(p);
        glaze('side', s, p);
      };
    for (const [a, b] of panes(5.85, -5.95, 7)) pane(a, b, 3.02, 3.9);
    const low = s === D ? [...panes(4.45, 0.55, 3), ...panes(-0.95, -5.3, 3)] : panes(5.6, -5.3, 7);
    for (const [a, b] of low) pane(a, b, 1.3, 2.06);
    const dark = (a, b, y0, y1) =>
      lay('side', s, fillet(rect(a, y0, b, y1), 0.1), 'plain', BLACK, 0.005, c.lo ? [] : holes.filter(p => p[0][1] > y0 - 0.1 && p[0][1] < y1 + 0.1 && p[0][0] < a + 0.1 && p[0][0] > b - 0.1));
    dark(5.92, -6.02, 2.96, 3.97);
    if (s === D) {
      dark(4.5, 0.5, 1.23, 2.13);
      dark(-0.9, -5.4, 1.23, 2.13);
    } else dark(5.68, -5.4, 1.23, 2.13);
    if (s !== D) continue;
    for (const [a, b] of doors) {
      const m = (a + b) / 2,
        leaves = [
          [a - 0.06, m + 0.05],
          [m - 0.05, b + 0.06],
        ].map(([p, q]) => fillet(rect(p, 0.48, q, top - 0.12), 0.04));
      lay('side', s, rect(a, 0.36, b, top), 'plain', BLACK, 0.008, c.lo ? [] : leaves);
      for (const p of leaves) glaze('side', s, p);
    }
  }
  doorFrames(k, D, doors, top);
  paintwork(k, c, 2.5);
  sides(rect(5.9, 2.9, -6.1, 2.925), 'gloss', '#a5413a', 0.007);
  if (!c.lo) {
    word(k, 'METRO', -4.55, 2.34, 0.36, 0.07, WHITE);
    for (const z of [4.7, 2.4, 0.7, -1.4, -5.3]) sides(ribbon([[z, 1.2], [z, 0.64]], 0.012), 'plain', DEEP, 0.005);
  }
  // front: a windscreen on each deck with the route between them
  glaze(
    'front',
    1,
    mirror([
      [0, 2.06],
      [1.06, 2.04],
      [1.1, 1.14],
      [1.02, 1.05],
      [0, 1.02],
    ]),
    mirror([
      [0, 2.12],
      [1.14, 2.1],
      [1.18, 1.06],
      [1.1, 0.97],
      [0, 0.94],
    ]),
  );
  glaze(
    'front',
    1,
    mirror([
      [0, 3.92],
      [1, 3.88],
      [1.08, 3.05],
      [0, 3.02],
    ]),
    mirror([
      [0, 3.98],
      [1.06, 3.94],
      [1.15, 2.99],
      [0, 2.96],
    ]),
  );
  half('front', rect(0, 2.3, 0.95, 2.72), 'plain', '#101113', 0.01);
  if (!c.lo) {
    amber(k, '25', -0.82, 2.38, 0.25);
    amber(k, 'CITY', -0.1, 2.42, 0.2);
    for (const x of [-0.55, 0.35]) lay('front', 1, ribbon([[x, 1.05], [x + 0.5, 1.28]], 0.025), 'plain', '#08090a', 0.02);
  }
  corner('nose', fillet(rect(0.76, 0.66, 1.02, 0.86), 0.03), 'gloss', '#f1f4f4', 0.012);
  half('front', rect(0, 0.36, 0.95, 0.54), 'gloss', '#121416', 0.008);
  half('front', rect(0, 0.6, 0.2, 0.72), 'gloss', PLATE, 0.012);
  // back: a window upstairs, the engine behind louvres below
  glaze('back', 1, mirror([[0, 3.85], [0.92, 3.85], [0.92, 3.1], [0, 3.1]]), mirror([[0, 3.92], [1, 3.92], [1, 3.03], [0, 3.03]]));
  half('back', rect(0, 0.85, 0.72, 1.75), 'gloss', DEEP, 0.006);
  if (!c.lo) for (let i = 0; i < 9; i++) half('back', rect(0, 0.92 + i * 0.09, 0.66, 0.95 + i * 0.09), 'plain', '#04070f', 0.01);
  for (const [y, col] of [
    [1.75, '#740a08'],
    [1.5, '#e59a2c'],
    [1.25, '#740a08'],
  ])
    pair('back', fillet(rect(0.92, y - 0.09, 1.1, y + 0.09), 0.04), 'gloss', col, 0.01);
  half('back', rect(0, 0.62, 0.2, 0.74), 'gloss', PLATE, 0.012);
  // mirrors
  for (const s of [-1, 1]) {
    const arm = [
      [1.15, 2.6, 5.95],
      [1.36, 2.55, 6.3],
      [1.44, 2.3, 6.42],
    ].map(([x, y, z]) => new T.Vector3(s * x, y, z));
    X.add(new T.TubeGeometry(new T.CatmullRomCurve3(arm), 8, 0.022, 6), YELLOW);
    X.add(
      new T.SphereGeometry(1, 12, 8),
      '#15181c',
      new T.Matrix4().compose(new T.Vector3(s * 1.45, 2.05, 6.42), new T.Quaternion(), new T.Vector3(0.11, 0.28, 0.08)),
    );
  }
  if (!c.lo) inside(k, D, doors);
  finish(k, { ...c, spokes: 10 });
  return done(k);
}
/** two floors of seats with a few passengers, yellow poles, lights and the driver */
function inside(k, D, doors) {
  const X = k.out.plain;
  k.shell(0.04);
  X.box(0, 0.42, 0, 2.3, 0.04, 12.1, '#4b5056');
  X.box(0, 2.24, 0, 2.38, 0.12, 12, '#8e9397');
  for (const y of [2.17, 4.08]) for (const s of [-1, 1]) X.box(s * 0.5, y, 0, 0.12, 0.02, 10.5, '#f5f2df');
  const seat = (x, y, z) => {
    X.box(x, y - 0.02, z, 0.41, 0.09, 0.42, LOOK.seat)
      .box(x, y + 0.24, z - 0.22, 0.41, 0.48, 0.06, LOOK.seat, -0.12)
      .box(x, y - 0.22, z, 0.06, 0.4, 0.3, '#777d81');
  };
  for (const [floor, a, b] of [
    [0.44, -5, 3],
    [2.3, -5.2, 5.1],
  ])
    for (let z = a; z < b; z += 0.84)
      for (const s of [-1, 1]) {
        if (floor < 1 && s === D && doors.some(([p, q]) => z < p + 0.35 && z > q - 0.5)) continue;
        for (const q of [0.55, 0.98]) {
          seat(s * q, floor + 0.42, z);
          place(X, s * (q - 0.14), floor, z - 0.03, 1, 0.3, 0, 0.94); // clear of the side, or a knee comes through it
        }
        if (floor < 1) X.add(new T.CylinderGeometry(0.016, 0.016, 1.8, 6), '#e0b52c', new T.Matrix4().makeTranslation(s * 0.33, 1.35, z - 0.25));
      }
  const w = -D * 0.62; // the driver sits away from the doors
  X.box(0, 0.86, 5.75, 2.2, 0.3, 0.5, '#1d1f22')
    .box(w, 0.9, 4.95, 0.5, 0.1, 0.48, '#26282c')
    .box(w, 1.26, 4.7, 0.5, 0.7, 0.1, '#26282c');
  X.add(new T.TorusGeometry(0.23, 0.018, 6, 20), '#101113', new T.Matrix4().makeRotationX(-1.05).setPosition(w, 1.14, 5.42));
  place(X, w, 0.5, 4.98);
}

/** both buses near to and, as name_lo, from a distance. The doors are on the left of the vehicle */
export const aklBuses = () => ({
  busnz: bus({ door: 1, col: NAVY, look: LOOK }),
  busnz_lo: bus({ door: 1, col: NAVY, look: LOOK, lo: 1 }),
  busnz2: decker({ door: 1 }),
  busnz2_lo: decker({ door: 1, lo: 1 }),
});
