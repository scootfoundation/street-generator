// Auckland's buses as most of them look today: navy with a silver skirt that sweeps up into silver windscreen pillars, windows tinted
// nearly black, yellow mirrors and "Metro" in white over the back. One electric single decker on two axles and one double decker on three.
// Colours, door and window positions follow Auckland Transport's bus services design guide (December 2026) and photographs; the shapes
// are our own. The carved patterns AT puts on its newest buses are an artist's work, so they are left off.
// Built with the tools in bus.js, which explains the outlines, and bus-kit.js.
import * as T from 'three';
import { done, finish, make } from '../bus.js';
import { dots, lip, nameOn, panel, steelWheel } from '../bus-kit.js';
import { place } from '../figures.js';

/** the round AT badge beside "Metro", which Scott asked for; false leaves just the word */
const BADGE = true;
const NAVY = '#0b1836',
  DEEP = '#070f22',
  SILVER = '#8f9497',
  YELLOW = '#f2cf05',
  WHITE = '#eef1f2',
  AMBER = '#ffb02e',
  BLACK = '#0a0c0e',
  LINES = '#7f93b3',
  PLATE = '#e9e2c4'; // plates.js finds the blank plates by this colour
const rect = (a, y, b, z) => [
  [a, y],
  [b, y],
  [b, z],
  [a, z],
];
const mirror = p => [
  ...p,
  ...p
    .slice()
    .reverse()
    .filter(q => q[0] > 1e-6)
    .map(([x, y]) => [-x, y]),
];
/** panes side by side from a back to b, in n equal parts */
const panes = (a, b, n) => Array.from({ length: n }, (_, i) => [a - ((a - b) * i) / n - 0.02, a - ((a - b) * (i + 1)) / n + 0.02]);

/** the body seen from above and ahead, for a bus l long and h high: the front is well rounded, the back nearly square */
const shape = (l, h) => ({
  l,
  w: 2.55,
  r: 0.49,
  belt: 1.3,
  taper: 0,
  crown: 0.02,
  core: h / 2,
  round: 0.18,
  seg: 0.3,
  rays: 76, // enough to round the edges of the roof
  cut: 0.45,
  bend: 1.3,
  mat: 'paint',
  col: NAVY,
  lining: '#3d4146',
  wheel: steelWheel,
  plan: [
    [0, l / 2],
    [0.5, l / 2 - 0.03],
    [0.85, l / 2 - 0.13],
    [1.08, l / 2 - 0.34],
    [1.21, l / 2 - 0.66],
    [1.265, l / 2 - 1.05],
    [1.275, l / 2 - 1.7],
    [1.275, 0.55 - l / 2],
    [1.26, 0.2 - l / 2],
    [1.15, 0.05 - l / 2],
    [0.8, -l / 2],
    [0, -l / 2],
  ],
  front: [
    [0, 0.12],
    [1.15, 0.12],
    [1.25, 0.32],
    [1.275, 0.7],
    [1.275, h - 1.3],
    [1.26, h - 0.6],
    [1.235, h - 0.3],
    [1.17, h - 0.13],
    [1.04, h - 0.03],
    [0.8, h + 0.01],
    [0, h + 0.03],
  ],
});

const DECKER = {
  ...shape(12.6, 4.2),
  ax: [3.5, -2.15, -3.58],
  doors: [
    [5.72, 4.6],
    [0.94, -0.3],
  ],
  lintel: 2.28, // top of the doors
  waist: 0.95, // top of the silver skirt
  screen: [1.4, 2.38], // foot and top of the windscreen
  sign: [2.44, 2.98], // and of the black panel the destination is on
  name: [-4.75, 2.62, 0.42], // middle, foot and height
  side: [
    [6, 0.21],
    [6.2, 0.29],
    [6.28, 0.6],
    [6.3, 1],
    [6.28, 1.5],
    [6.22, 2.4],
    [6.13, 3.2],
    [5.99, 3.85],
    [5.78, 4.12],
    [5.3, 4.2],
    [-5.9, 4.2],
    [-6.16, 4.13],
    [-6.26, 3.9],
    [-6.3, 2.4],
    [-6.3, 0.7],
    [-6.23, 0.46],
    [-6.05, 0.4],
    [-4.3, 0.24],
    [0, 0.21],
  ],
};
const SINGLE = {
  ...shape(12.3, 3.05),
  ax: [3.35, -2.85],
  doors: [
    [5.55, 4.4],
    [0.35, -0.9],
  ],
  lintel: 2.45,
  waist: 0.9,
  screen: [1.25, 2.46],
  sign: [2.5, 2.83],
  name: [-4.6, 1.5, 0.42],
  side: [
    [5.85, 0.21],
    [6.05, 0.29],
    [6.13, 0.6],
    [6.15, 0.95],
    [6.11, 1.4],
    [6.01, 2.2],
    [5.93, 2.66],
    [5.84, 2.88],
    [5.64, 3.01],
    [5.2, 3.05],
    [-5.7, 3.05],
    [-6, 2.99],
    [-6.1, 2.8],
    [-6.15, 1.6],
    [-6.15, 0.7],
    [-6.08, 0.5],
    [-5.9, 0.42],
    [-3.7, 0.24],
    [0, 0.21],
  ],
};

/** windows: one black band with panes in it. each pane is [front, back, foot, top] */
function band(k, c, s, area, list) {
  const cut = list.map(([a, b, y0, y1]) => k.fillet(rect(a, y0, b, y1), 0.05));
  k.lay('side', s, k.fillet(area, 0.1), 'plain', BLACK, 0.005, c.lo ? [] : cut);
  for (const p of cut) k.glaze('side', s, p, null, 'busglass');
}
/** glass doors in black frames, a white strip across each leaf and yellow rails behind */
function doorway(k, c, [a, b]) {
  const s = c.door,
    m = (a + b) / 2,
    leaves = [
      [a - 0.07, m + 0.04],
      [m - 0.04, b + 0.07],
    ].map(([p, q]) => k.fillet(rect(p, 0.46, q, c.lintel - 0.13), 0.04));
  k.lay('side', s, rect(a, 0.3, b, c.lintel), 'plain', BLACK, 0.01, c.lo ? [] : leaves);
  for (const p of leaves) k.glaze('side', s, p, null, 'busglass');
  if (c.lo) return;
  for (const [p, q] of [
    [a - 0.09, m + 0.06],
    [m - 0.06, b + 0.09],
  ])
    k.lay('side', s, rect(p, 1.28, q, 1.33), 'gloss', WHITE, 0.017);
  for (const z of [m + 0.12, m - 0.12]) k.out.plain.box(s * 1.13, 1.2, z, 0.025, 1, 0.025, YELLOW);
}
/** silver along the foot of both sides, sweeping up at the front into the windscreen pillars, and round the nose */
function silver(k, c) {
  const { lay, sides, corner, half } = k,
    [front] = c.ax,
    ax = c.ax,
    L = c.l / 2,
    roof = c.side.reduce((m, p) => Math.max(m, p[1]), 0),
    S = (p, s) => (s ? lay('side', s, p, 'gloss', SILVER, 0.012) : sides(p, 'gloss', SILVER, 0.012));
  const [[, d0], [d1, d2]] = c.doors;
  for (let i = 1; i < ax.length - 1; i++) S(panel(ax[i + 1], ax[i], 0.3, c.waist, ax, c.r));
  S(panel(-L + 0.5, ax.at(-1), 0.44, c.waist, ax, c.r));
  S(panel(ax[1], front, 0.3, c.waist, ax, c.r), -c.door);
  S(panel(front, L - 0.64, 0.3, c.waist, ax, c.r), -c.door);
  // the doors interrupt it on their side
  S(panel(ax[1], d2, 0.3, c.waist, ax, c.r), c.door);
  S(panel(d1, front, 0.3, c.waist, ax, c.r), c.door);
  S(panel(front, d0, 0.3, c.waist, ax, c.r), c.door);
  // the sweep, on the driver's side only: across the other there is a door
  const z0 = front + 0.95,
    z1 = L - 0.5,
    up = c.screen[0] + 0.5;
  S(
    [
      [z0, c.waist - 0.01],
      ...[0.2, 0.4, 0.6, 0.8, 0.92, 1].map(t => [z0 + (z1 - z0) * t, c.waist + (up - c.waist) * t ** 2.6]),
      [z1, c.waist - 0.01],
    ],
    -c.door,
  );
  // pillars, seen turning round the corner; the nose below them; and the edge of the roof
  lay('nose', -c.door, rect(1.13, 0.3, 1.46, roof - 0.12), 'gloss', SILVER, 0.014);
  lay('nose', c.door, rect(1.13, 0.3, Math.atan2(1.2, c.doors[0][0] - L + 0.84), roof - 0.12), 'gloss', SILVER, 0.014); // as far as the door
  const foot = c.screen[0] - 0.12;
  corner(
    'nose',
    [
      [0.3, 0.3],
      [1.16, 0.3],
      [1.16, foot + 0.1],
      [1.08, foot - 0.12],
      [0.9, foot - 0.42],
      [0.62, foot - 0.62],
      [0.3, foot - 0.69],
    ],
    'gloss',
    SILVER,
    0.014,
  );
  half('front', rect(0, 0.3, 0.42, foot - 0.7), 'gloss', SILVER, 0.008);
  corner('tail', rect(0.95, 0.44, 1.52, c.waist), 'gloss', SILVER, 0.014);
  for (const z of ax) sides(lip(z, c.r), 'plain', BLACK, 0.017);
  // a dark liner behind the edge of each wheel opening, or the seats show through the gap
  for (const z of ax)
    for (const s of [-1, 1]) {
      const g = new T.CylinderGeometry(c.r + 0.075, c.r + 0.075, 0.2, 20, 1, true, 0.06, Math.PI - 0.12);
      g.index.array.reverse();
      g.rotateZ(Math.PI / 2);
      k.out.plain.add(g, BLACK, new T.Matrix4().makeTranslation(s * (c.w / 2 - 0.12), c.r, z));
    }
  return roof;
}
/** thin lines that run forward from the name, and on the double decker turn down and under like a railway map */
function tracks(k, c) {
  const [mid, y, h] = c.name,
    from = mid + h * (BADGE ? 2.95 : 2.15);
  for (const s of [1, -1])
    for (let i = 0; i < 4; i++) {
      const t = i * 0.075;
      let path;
      if (!c.tall)
        path = [
          [-5.5, 1.2 - t],
          [-3.2, 1.2 - t],
          [-2.9, 1.17 - t],
          [-2.55, 1.02 - t * 0.7],
        ];
      else {
        const r = 0.9 - t,
          turn = s === c.door ? 50 : 175;
        path = [[from, y + 0.38 - t]];
        for (let a = 0; a <= turn; a += 6.25) path.push([1.35 + Math.sin((a * Math.PI) / 180) * r, y + 0.38 - 0.9 + Math.cos((a * Math.PI) / 180) * r]);
      }
      k.lay('side', s, k.ribbon(path, 0.013), 'gloss', LINES, 0.008);
    }
}
/** windscreen, sign, lamps, wipers, plate and mirrors */
function face(k, c) {
  const { half, corner, glaze, lay, fillet, ribbon } = k,
    { gloss: Q, plain: X } = k.out,
    L = c.l / 2,
    [y0, y1] = c.screen,
    [s0, s1] = c.sign;
  const pane = [
    [0, y1],
    [1.05, y1 - 0.01],
    [1.07, y0 + 0.16],
    [0.98, y0 + 0.07],
    [0.55, y0 + 0.02],
    [0, y0],
  ];
  glaze(
    'front',
    1,
    mirror(pane),
    mirror([
      [0, s0 + 0.02],
      [1.13, s0 + 0.02],
      [1.14, y0 + 0.12],
      [1.03, y0 - 0.01],
      [0.57, y0 - 0.06],
      [0, y0 - 0.08],
    ]),
    'busglass',
  );
  half('front', rect(0, s0, 1.13, s1), 'gloss', BLACK, 0.008);
  const big = (s1 - s0) * (c.tall ? 0.38 : 0.52),
    small = big * 0.56,
    sy = (s0 + s1) / 2 - big / 2;
  if (!c.lo) {
    dots(k, 'front', 'City', -0.84, sy + small * 0.9, small, AMBER);
    dots(k, 'front', 'Dominion Rd', -0.84, sy - small * 0.3, small * 0.8, AMBER);
    dots(k, 'front', '25B', 0.36, sy, big, AMBER);
    for (const [x, d] of [
      [-0.75, 0.62],
      [0.12, 0.62],
    ])
      lay('front', 1, ribbon([[x, y0 + 0.03], [x + d, y0 + 0.3]], 0.03), 'plain', '#050607', 0.03);
    nameOn(k, 'front', 0, y0 - 0.38, 0.12, WHITE, BADGE);
  }
  // black lamp clusters that follow the edge of the silver
  const e = y0 - 0.12;
  corner(
    'nose',
    fillet(
      [
        [0.52, e - 0.63],
        [0.98, e - 0.4],
        [1.1, e - 0.14],
        [1.02, e - 0.12],
        [0.74, e - 0.34],
        [0.5, e - 0.5],
      ],
      0.03,
    ),
    'gloss',
    '#0b0c0e',
    0.018,
  );
  if (!c.lo)
    for (const [t, y] of [
      [0.62, e - 0.5],
      [0.78, e - 0.4],
      [0.93, e - 0.29],
    ])
      for (const [size, col, lift] of [
        [1, '#7d858a', 0.024],
        [0.62, '#f6f8f8', 0.03],
      ])
        corner('nose', Array.from({ length: 12 }, (_, i) => [t + Math.cos(i / 1.91) * 0.052 * size, y + Math.sin(i / 1.91) * 0.048 * size]), 'gloss', col, lift);
  else corner('nose', rect(0.66, e - 0.5, 0.94, e - 0.36), 'gloss', '#f4f6f6', 0.02);
  half('front', rect(0, 0.27, 0.9, 0.32), 'plain', '#17191b', 0.012);
  half('front', rect(0, 0.42, 0.2, 0.54), 'gloss', PLATE, 0.018);
  // mirrors: yellow shells on black arms
  const my = y1 - 0.42;
  for (const s of [-1, 1]) {
    const arm = [
      [1.1, y1 + 0.03, L - 0.42],
      [1.36, y1 + 0.04, L - 0.12],
      [1.45, y1 - 0.08, L + 0.02],
      [1.45, my + 0.1, L + 0.03],
    ].map(([x, y, z]) => new T.Vector3(s * x, y, z));
    X.add(new T.TubeGeometry(new T.CatmullRomCurve3(arm), c.lo ? 4 : 10, 0.018, 6), '#15181c');
    const face = new T.Shape(k.fillet(rect(-0.09, -0.15, 0.09, 0.15), 0.05).map(p => new T.Vector2(...p)));
    const shell = new T.ExtrudeGeometry(face, { depth: 0.07, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: c.lo ? 1 : 3 });
    Q.add(shell, YELLOW, new T.Matrix4().makeTranslation(s * 1.45, my, L + 0.01));
    X.box(s * 1.45, my, L - 0.022, 0.18, 0.31, 0.012, '#22272b');
  }
}
/** the back: lamps down each side, louvres over the motor, a plate */
function rear(k, c, top) {
  const { half, pair, fillet, glaze } = k;
  glaze('back', 1, mirror([[0, top], [0.9, top], [0.9, top - 0.62], [0, top - 0.62]]), mirror([[0, top + 0.08], [1.02, top + 0.08], [1.02, top - 0.7], [0, top - 0.7]]), 'busglass');
  half('back', fillet(rect(0.01, 1.02, 0.78, 1.72), 0.04), 'gloss', DEEP, 0.006);
  if (!c.lo) {
    for (let i = 0; i < 7; i++) half('back', rect(0, 1.1 + i * 0.08, 0.7, 1.13 + i * 0.08), 'plain', '#030509', 0.01);
    dots(k, 'back', '25B', 0.3, top - 0.86, 0.13, AMBER);
  }
  for (const [y, col] of [
    [1.42, '#8a0b09'],
    [1.2, '#8a0b09'],
    [0.98, '#e08a1e'],
  ])
    pair('back', fillet(rect(0.93, y - 0.09, 1.11, y + 0.09), 0.07), 'gloss', col, 0.012);
  half('back', rect(0, 0.44, 1, 0.56), 'gloss', '#14171a', 0.01);
  half('back', rect(0, 0.64, 0.2, 0.76), 'gloss', PLATE, 0.012);
}
/** what shows through the glass: dark floors, seats with a few passengers, yellow poles, ceiling lights, the dashboard and the driver */
function inside(k, c, floors) {
  const X = k.out.plain,
    L = c.l / 2,
    SEAT = '#1f4a78';
  k.shell(0.04);
  const seat = (x, y, z) =>
    X.box(x, y - 0.02, z, 0.41, 0.09, 0.42, SEAT)
      .box(x, y + 0.27, z - 0.22, 0.41, 0.54, 0.06, SEAT, -0.12)
      .box(x, y - 0.22, z, 0.06, 0.4, 0.3, '#5b6166');
  for (const { y, from, to, ceiling } of floors) {
    X.box(0, y - 0.03, -0.3, 2.38, 0.08, c.l - 1.2, '#2d3136'); // stops short of the rounded nose
    for (const s of [-1, 1]) X.box(s * 0.5, ceiling, 0, 0.12, 0.02, c.l - 2.2, '#f5f2df');
    const ground = y < 1;
    for (let z = from; z < to; z += 0.84)
      for (const s of [-1, 1]) {
        if (ground && s === c.door && c.doors.some(([p, q]) => z < p + 0.35 && z > q - 0.5)) continue;
        for (const q of [0.55, 0.98]) {
          if (ground && q > 0.9 && c.ax.some(a => Math.abs(a - z) < c.r + 0.3)) continue; // the wheels are there
          seat(s * q, y + 0.42, z);
          place(X, s * (q - 0.14), y, z - 0.03, 1, 0.3, 0, 0.94); // clear of the side, or a knee comes through it
        }
        if (ground) X.add(new T.CylinderGeometry(0.016, 0.016, 1.8, 6), YELLOW, new T.Matrix4().makeTranslation(s * 0.33, 1.35, z - 0.25));
      }
  }
  const w = -c.door * 0.62; // the driver sits away from the doors
  X.box(0, c.screen[0] - 0.2, L - 0.62, 2.1, 0.34, 0.5, '#8b8e8c')
    .box(w, c.screen[0] - 0.02, L - 0.7, 0.7, 0.12, 0.34, '#1d1f22')
    .box(w, 0.9, L - 1.4, 0.5, 0.1, 0.48, '#1b1d20')
    .box(w, 1.26, L - 1.65, 0.5, 0.7, 0.1, '#1b1d20')
    .box(w, 1.3, L - 1.85, 1, 1.6, 0.03, '#3a3e42');
  X.add(new T.TorusGeometry(0.23, 0.018, 6, 20), '#101113', new T.Matrix4().makeRotationX(-1.05).setPosition(w, 1.2, L - 0.95));
  place(X, w, 0.5, L - 1.37);
}
/** red and white emergency exit labels at the top of some windows */
const exits = (k, c, list) => {
  if (c.lo) return;
  for (const [z, y] of list) {
    k.sides(rect(z + 0.27, y - 0.1, z - 0.27, y), 'gloss', '#e9dedd', 0.017);
    k.sides(rect(z + 0.23, y - 0.075, z - 0.14, y - 0.025), 'gloss', '#b3342f', 0.02);
  }
};
const seams = (k, c, list) => {
  if (!c.lo) for (const z of list) k.sides(k.ribbon([[z, c.waist], [z, 0.36]], 0.012), 'plain', '#5f6468', 0.015);
};

function decker(o) {
  const c = { ...DECKER, ...o, tall: true },
    k = make(c),
    { gloss: Q } = k.out,
    L = c.l / 2;
  const roof = silver(k, c);
  for (const s of [-1, 1]) {
    band(k, c, s, rect(L - 0.66, 3.14, -L + 0.24, 4.02), panes(L - 0.72, -L + 0.34, 8).map(([a, b]) => [a, b, 3.2, 3.95]));
    if (s === c.door) {
      const [[, d0], [d1, d2]] = c.doors;
      band(k, c, s, rect(d0, 1.28, d1, 2.28), panes(d0 - 0.08, d1 + 0.06, 3).map(([a, b]) => [a, b, 1.36, 2.2]));
      band(k, c, s, rect(d2, 1.28, -5.5, 2.28), panes(d2 - 0.06, -5.35, 4).map(([a, b]) => [a, b, 1.5, 2.2]));
    } else {
      band(k, c, s, rect(0.75, 1.28, -5.5, 2.28), panes(0.68, -5.35, 5).map(([a, b]) => [a, b, 1.5, 2.2]));
      band(k, c, s, rect(L - 0.66, 1.36, 4.1, 2.3), [[L - 0.72, 4.18, 1.44, 2.22]]);
    }
  }
  for (const d of c.doors) doorway(k, c, d);
  face(k, c);
  // upstairs at the front, one wide curved window that runs down to the sign
  k.glaze(
    'front',
    1,
    mirror([
      [0, 3.9],
      [0.98, 3.86],
      [1.06, 3.08],
      [0, 3.05],
    ]),
    mirror([
      [0, 3.98],
      [1.05, 3.94],
      [1.13, 2.96],
      [0, 2.96],
    ]),
    'busglass',
  );
  k.half('front', rect(0, 3.96, 1.12, 4.15), 'gloss', SILVER, 0.016);
  rear(k, c, 3.86);
  seams(k, c, [4.45, 2.3, 0.95, -1.05, -5.1]);
  exits(k, c, [
    [4.3, 3.92],
    [-3.9, 3.92],
  ]);
  if (!c.lo) {
    tracks(k, c);
    nameOn(k, 'side', ...c.name, WHITE, BADGE);
    // bright rails that keep branches off the front corners
    for (const s of [-1, 1]) {
      const rail = [
        [1.16, roof - 0.02, L - 1.05],
        [1.17, roof + 0.02, L - 0.86],
        [1.18, roof - 0.01, L - 0.6],
        [1.18, roof - 0.16, L - 0.37],
        [1.17, 3.6, L - 0.24],
        [1.15, 3, L - 0.17],
        [1.11, 2.8, L - 0.26],
      ].map(([x, y, z]) => new T.Vector3(s * x, y, z));
      Q.add(new T.TubeGeometry(new T.CatmullRomCurve3(rail), 22, 0.02, 7), '#b9bdbf');
    }
    for (const [y, w] of [
      [3.38, 2],
      [3.2, 1.9],
    ])
      k.out.plain.box(0, y, L - 0.5, w, 0.03, 0.03, YELLOW); // the rail before the front seats
    inside(k, c, [
      { y: 0.44, from: -5.3, to: 2.9, ceiling: 2.2 },
      { y: 2.36, from: -5.3, to: 5, ceiling: 4.08 },
    ]);
    k.out.plain.box(0, 2.28, -0.4, 2.38, 0.1, 11.2, '#3d4146');
  }
  finish(k, c);
  return done(k);
}

function single(o) {
  const c = { ...SINGLE, ...o },
    k = make(c),
    { gloss: Q, plain: X } = k.out,
    L = c.l / 2;
  silver(k, c);
  for (const s of [-1, 1]) {
    if (s === c.door) {
      const [[, d0], [d1, d2]] = c.doors;
      band(k, c, s, rect(d0, 1.27, d1, 2.72), panes(d0 - 0.08, d1 + 0.06, 3).map(([a, b]) => [a, b, 1.34, 2.5]));
      band(k, c, s, rect(d2, 1.27, -5.75, 2.72), panes(d2 - 0.06, -5.6, 4).map(([a, b]) => [a, b, 1.34, 2.5]));
    } else
      band(k, c, s, rect(L - 0.62, 1.27, -5.75, 2.72), [
        [L - 0.7, 4.35, 1.34, 2.5],
        ...panes(4.3, -5.6, 7).map(([a, b]) => [a, b, 1.34, 2.5]),
      ]);
  }
  for (const d of c.doors) doorway(k, c, d);
  face(k, c);
  k.half('front', rect(0, c.sign[1] + 0.01, 1, 3), 'gloss', NAVY, 0.008);
  rear(k, c, 2.55);
  seams(k, c, [4.3, 1.6, 0.4, -0.95, -4.4]);
  exits(k, c, [
    [1.6, 2.48],
    [-3.5, 2.48],
  ]);
  // on the roof, the batteries under a long navy hood with sloping ends, and two coolers
  const hood = (z, l, w, h, slope) => {
    const g = new T.BoxGeometry(w, h, l, 1, 1, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0) {
        p.setX(i, p.getX(i) * 0.88);
        p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * slope);
      }
    const f = g.toNonIndexed();
    f.computeVertexNormals();
    Q.add(f, NAVY, new T.Matrix4().makeTranslation(0, 3.02 + h / 2, z));
  };
  hood(2.1, 3.9, 2.1, 0.36, 0.7);
  hood(-1.6, 1.4, 1.7, 0.22, 0.2);
  if (!c.lo) {
    X.box(0, 3.06, -3.6, 1.2, 0.04, 1, '#14213f');
    tracks(k, c);
    nameOn(k, 'side', ...c.name, WHITE, BADGE);
    inside(k, c, [{ y: 0.42, from: -5.2, to: 3.2, ceiling: 2.82 }]);
  }
  finish(k, c);
  return done(k);
}

/** both buses near to and, as name_lo, from a distance. The doors are on the left of the vehicle */
export const aklBuses = () => ({
  busnz: single({ door: 1 }),
  busnz_lo: single({ door: 1, lo: 1 }),
  busnz2: decker({ door: 1 }),
  busnz2_lo: decker({ door: 1, lo: 1 }),
});
