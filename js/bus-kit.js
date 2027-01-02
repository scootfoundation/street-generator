// Parts for a real operator's bus: lettering in round strokes, a dot-matrix destination sign, heavy steel wheels and
// wheel arches. Used by places/auckland-bus.js. Everything is laid on the body with the tools in bus.js.
import * as T from 'three';

const arc = (x, y, r, a, b, n = 18) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * Math.PI) / 180;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r];
  });
/** a stroke of width w bent round an arc, as a closed outline */
const bend = (x, y, r, w, a, b) => [...arc(x, y, r + w / 2, a, b), ...arc(x, y, r - w / 2, b, a)];
const bar = (x, y, w, h) => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

const W = 0.2; // how thick a stroke is, for capitals 1 high
const R = 0.275; // the round letters, measured to the middle of the stroke
const BOWL = R + W / 2;
/** letters for capitals 1 high: [how wide, filled outlines, [outline, hole] pairs] */
const LETTERS = {
  M: [
    1.02,
    [
      bar(0, 0, W, 1),
      bar(0.82, 0, W, 1),
      [
        [0, 1],
        [0.22, 1],
        [0.51, 0.53],
        [0.51, 0.2],
      ],
      [
        [1.02, 1],
        [0.8, 1],
        [0.51, 0.53],
        [0.51, 0.2],
      ],
    ],
  ],
  e: [0.75, [bend(BOWL, BOWL, R, W, 0, 312), bar(0.12, BOWL - 0.075, 0.6, 0.15)]],
  t: [0.5, [bar(0.13, 0.12, W, 0.82), bar(0, 0.58, 0.47, 0.16), bend(0.4, 0.17, 0.17, W * 0.9, 180, 275)]],
  r: [0.5, [bar(0, 0, W, 0.74), bend(0.36, 0.4, 0.25, W, 80, 180)]],
  o: [0.75, [], [[arc(BOWL, BOWL, BOWL, 0, 352, 28), arc(BOWL, BOWL, BOWL - W, 0, 352, 28)]]],
};
const GAP = 0.09;

/** outlines of a word: [outline, hole?][], and how wide it is */
function spell(text) {
  const shapes = [];
  let x = 0;
  for (const ch of text) {
    const [wide, solid, holed = []] = LETTERS[ch];
    const move = p => p.map(([a, b]) => [a + x, b]);
    for (const p of solid) shapes.push([move(p)]);
    for (const [p, h] of holed) shapes.push([move(p), move(h)]);
    x += wide + GAP;
  }
  return { shapes, wide: x - GAP };
}
/** the round badge, 1.5 high, for when it is asked for: a ring with A and T in it */
function badge() {
  const shapes = [[arc(0.75, 0.5, 0.75, 0, 352, 40), arc(0.75, 0.5, 0.62, 0, 352, 40)]];
  const leg = [
    [0.24, 0.17],
    [0.42, 0.17],
    [0.66, 0.84],
    [0.5, 0.84],
  ];
  shapes.push([leg], [bar(0.58, 0.17, 0.16, 0.67)], [bar(0.38, 0.3, 0.3, 0.13)]);
  shapes.push([bar(0.8, 0.7, 0.46, 0.14)], [bar(0.95, 0.17, 0.16, 0.6)]);
  return { shapes, wide: 1.5 };
}
/** the operator's name with its middle at [mid, y], capitals h high. on: 'side' writes it on both sides, 'front' on the front */
export function nameOn(k, on, mid, y, h, col, withBadge) {
  const word = spell('Metro');
  const shapes = word.shapes.map(s => s.map(p => p.map(([a, b]) => [a + (withBadge ? 1.62 : 0), b])));
  if (withBadge) shapes.unshift(...badge().shapes);
  const wide = word.wide + (withBadge ? 1.62 : 0);
  for (const s of on === 'side' ? [1, -1] : [-1]) {
    const at = ([a, b]) => [mid - s * (a - wide / 2) * h, y + b * h];
    for (const [p, hole] of shapes) k.lay(on, on === 'side' ? s : 1, p.map(at), 'gloss', col, 0.016, hole ? [hole.map(at)] : []);
  }
}

/* ---- the sign ---- */
/** letters 5 dots wide and 7 high, a row at a time from the top; each row is a number whose bits are the dots */
const DOTS = {
  2: [14, 17, 1, 6, 8, 16, 31],
  5: [31, 16, 30, 1, 1, 17, 14],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  R: [30, 17, 17, 30, 20, 18, 17],
  d: [1, 1, 15, 17, 17, 17, 15],
  i: [4, 0, 12, 4, 4, 4, 14],
  m: [0, 0, 26, 21, 21, 21, 21],
  n: [0, 0, 30, 17, 17, 17, 17],
  o: [0, 0, 14, 17, 17, 17, 14],
  t: [8, 8, 28, 8, 8, 9, 6],
  y: [0, 0, 17, 17, 15, 1, 14],
};
/** amber dots on a front or back sign: x is where the text starts, y its foot, h its height */
export function dots(k, on, text, x, y, h, col) {
  const d = h / 7;
  const way = on === 'back' ? -1 : 1;
  [...text].forEach((ch, i) =>
    (DOTS[ch] || []).forEach((row, j) => {
      for (let a = 0; a < 5; a++) {
        if (!(row & (16 >> a))) continue;
        let n = 1;
        while (a + n < 5 && row & (16 >> (a + n))) n++; // dots side by side are one strip
        const x0 = x + way * (i * 6 + a) * d;
        const y0 = y + (6 - j) * d;
        k.lay(on, 1, bar(x0, y0, way * (n - 0.2) * d, d * 0.8), 'gloss', col, 0.02);
        a += n;
      }
    }),
  );
}

/* ---- wheels ---- */
/** a steel lorry wheel: a deep tyre, a bright dished disc with holes round it, wheel nuts and a hub. Called as wheel() in bus.js is */
export function steelWheel(X, G, x, z, r, _, lo) {
  const s = Math.sign(x);
  const h = 0.15; // half the width
  const rim = r * 0.6;
  const turn = new T.Matrix4().makeRotationZ((-s * Math.PI) / 2).setPosition(x - s * 0.04, r, z);
  const lathe = (pts, col, to = X) => to.add(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), lo ? 14 : 32), col, turn);
  lathe(
    [
      [rim, -h],
      [r * 0.95, -h],
      [r, -h + 0.03],
      [r, h - 0.035],
      [r * 0.965, h - 0.008],
      [r * 0.82, h],
      [rim + 0.01, h - 0.02],
    ],
    '#151617',
  );
  const steel = '#9da1a3';
  lathe(
    [
      [rim + 0.014, h - 0.02],
      [rim + 0.004, h - 0.004],
      [rim - 0.018, h - 0.012],
      [rim - 0.03, h - 0.075],
      [rim - 0.075, h - 0.07],
      [rim * 0.55, h - 0.03],
      [rim * 0.5, h - 0.035],
    ],
    steel,
    G,
  );
  lathe(
    [
      [rim * 0.5, h - 0.035],
      [0.1, h - 0.035],
      [0.095, h + 0.02],
      [0.07, h + 0.032],
      [0.001, h + 0.034],
    ],
    '#6d7173',
    G,
  );
  if (lo) return;
  const put = (radius, a, y, g, col) => {
    g.translate(Math.cos(a) * radius, y, Math.sin(a) * radius);
    g.applyMatrix4(turn);
    X.add(g, col);
  };
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * Math.PI;
    put(rim * 0.74, a, h - 0.046, new T.CylinderGeometry(0.024, 0.024, 0.012, 8), '#17191a');
    put(rim * 0.52, a + 0.3, h - 0.03, new T.CylinderGeometry(0.014, 0.014, 0.022, 6), '#c3c6c7');
  }
}
/** the outline of a panel low on the side from z = back to front, y = foot to top, cut away round any wheel at its ends */
export function panel(back, front, foot, top, axles, r) {
  const gap = r + 0.1;
  const edge = (z, way) => {
    const q = axles.find(a => Math.abs(a - z) < 1e-6);
    if (q === undefined)
      return [
        [z, foot],
        [z, top],
      ];
    return Array.from({ length: 9 }, (_, i) => {
      const y = foot + ((top - foot) * i) / 8;
      return [q + way * Math.sqrt(Math.max(0, gap * gap - (y - r) ** 2)), y];
    });
  };
  return [...edge(back, 1), ...edge(front, -1).reverse()];
}
/** the dark lip round a wheel */
export const lip = (z, r) => bend(z, r, r + 0.085, 0.055, -12, 192);
