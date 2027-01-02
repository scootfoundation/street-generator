// The cars make-cars.mjs builds: which file each comes from, how long it is in metres, and what each of its parts is made of.
// A finish is 'paint', 'glass', '#colour' (shiny), '-colour' (matt), 'own' or 'bright' (the file's own colour, matt or shiny),
// 'dull' or 'tex' (from its picture, matt or shiny), 'lamp' or 'body' (from its picture, sorted into the app's lamp colours or paint).
import { GLYPH } from '../js/glyphs.js';

/** colours other code looks for: js/glow.js finds lamps by theirs, js/plates.js finds blank plates */
export const PALETTE = { head: '#f1f4f4', tail: '#740a08', amber: '#e59a2c', plate: '#e9e2c4' };
const INK = '#131417';

/** a line of [z, y] points, w wide */
function stroke(k, s, [a, b, c, d], w, col, lift) {
  const l = Math.hypot(c - a, d - b) || 1;
  const x = ((d - b) / l) * (w / 2);
  const y = ((c - a) / l) * (w / 2);
  const steps = Math.max(1, Math.ceil(l / 0.06));
  const at = t => [a + (c - a) * t, b + (d - b) * t];
  for (let i = 0; i < steps; i++) {
    const [p, q] = at(i / steps);
    const [r, e] = at((i + 1) / steps);
    k.side(s, [[p - x, q + y], [r - x, e + y], [r + x, e - y], [p + x, q - y]], col, lift);
  }
}
function word(k, text, z0, y0, h, w) {
  const u = h / 6;
  for (const s of [1, -1])
    [...text].forEach((ch, i) => {
      const at = (x, y) => [z0 - s * (i * 5.6 + x - (text.length * 5.6 - 1.6) / 2) * u, y0 + y * u];
      for (const [a, b, c, d] of GLYPH[ch]) stroke(k, s, [...at(a, b), ...at(c, d)], w, INK, 0.005);
    });
}
function badge(k, z, y, r) {
  for (const s of [1, -1]) {
    for (let i = 0; i < 20; i++) {
      const p = a => [z + Math.cos((a * Math.PI) / 10) * r, y + Math.sin((a * Math.PI) / 10) * r];
      k.side(s, [[z, y], p(i), p(i + 1)], INK, 0.005);
    }
    stroke(k, s, [z - r * 0.54, y + r * 0.35, z + r * 0.54, y + r * 0.35], r * 0.28, '#f0b323', 0.009);
    stroke(k, s, [z, y + r * 0.35, z, y - r * 0.6], r * 0.28, '#f0b323', 0.009);
  }
}
const taxi = ({ sign, name, mark }) => k => {
  const y = k.roof(sign);
  k.box(0, y + 0.02, sign, 0.62, 0.05, 0.17, 'plain', '#16181a');
  k.box(0, y + 0.1, sign, 0.46, 0.12, 0.13, 'gloss', '#f5f2e2');
  for (const s of [1, -1]) k.box(s * 0.265, y + 0.1, sign, 0.07, 0.13, 0.14, 'plain', '#16181a');
  word(k, 'NYC', ...name, 0.15, 0.034);
  badge(k, ...mark);
};

/** who may sit where: the driver always, others now and then. Each is [x, y of the feet, z, sitting, how often, facing, size] */
const seats = (front, back, cab) => [
  [0.37, ...front, 1, 1, 0, 0.93],
  [-0.37, ...front, 1, cab ? 0 : 0.2, 0, 0.93],
  ...(back ? [-0.37, 0.37].map(x => [x, ...back, 1, cab ? 0.35 : 0.08, 0, 0.93]) : []),
];

const SALOON = {
  file: '7fd6e15785fa4aa9bfd6e31eb7c97ba6', turn: 90, l: 4.62, sill: 0.86, bright: 0.25, // Kiri '10
  wheel: /^wheels/, inside: /^interior/, plates: [0.46, 0.8],
  mats: { '^wheels.*tier': '-#17181a', '^wheels': 'rim', '^interior': '-#26282b', solar_body: 'paint', 'solar_glass$': 'glass', glass_rim: '#0c0d0e', headlights: 'lamp', bottom: 'dull', '07_|07 ': '#55595c', plastic: '-#141517' },
  seats: seats([0.04, 0.14], [0.04, -0.86]),
};
const ESTATE = {
  file: '2866efdfa943484391ef8313768e074d', turn: 90, l: 4.5, sill: 1, // Urban '10
  wheel: /^wheels/, inside: /^interior/, plates: [0.55, 0.82],
  mats: { '^wheels.*tier': '-#17181a', '^wheels': 'rim', '^interior': '-#26282b', dust_body: 'paint', 'dust_glass$': 'glass', glass_rim: '#0c0d0e', headlights: 'lamp', bottom: 'dull' },
  seats: seats([0.1, 0.24], [0.12, -0.77]),
};

/** one of the ten cars in Comrade1280's pack, on the saloon's wheels */
const packed = (among, turn, l, more) => ({
  file: '20f9af9b8a404d5cb022ac6fe87f21f5', among, turn, l,
  wheel: /^Whe/, wheels: 'sedan', inside: /nothing/, bright: 0.3,
  mats: { Optics: 'lamp', Glass: 'glass', Body: 'hue' },
  ...more,
});
const maroon = (r, g, b) => r > g * 1.5 && r > b * 1.3;
const MOVER = { sill: 1.05, plates: [0.48, 0.62], hue: maroon };

export const CARS = {
  sedan: SALOON,
  taxi: { ...SALOON, seats: seats([0.04, 0.14], [0.04, -0.86], 1), extra: taxi({ sign: -0.1, name: [0.42, 0.62], mark: [-0.58, 0.7, 0.13] }) },
  suv: ESTATE,
  cab: { ...ESTATE, seats: seats([0.1, 0.24], [0.12, -0.77], 1), extra: taxi({ sign: 0.05, name: [0.42, 0.72], mark: [-0.55, 0.8, 0.14] }) },
  hybrid: {
    file: '055ff8a21b8d4d279debca089e2fafcd', turn: 90, l: 4.06, sill: 0.88, bright: 0.3, // Ace '11
    wheel: /^wheel_/, wheels: 'suv', inside: /INTERIOR/, plates: [0.42, 0.8],
    mats: { GLASS: 'glass', INTERIOR: 'dull', '^headlights': 'lamp', body: 'body' },
    seats: seats([0.06, 0.02], [0.08, -0.91]),
  },
  pickup: {
    file: '20f9af9b8a404d5cb022ac6fe87f21f5', among: /^Pickup Body/, turn: 0, l: 5.35, sill: 1, // Generic passenger car pack
    wheel: /^Wheel/, wheels: 'suv', tyre: 0.39, inside: /nothing/, plates: [0.6, 0.62], hue: (r, g, b, t) => g > r * 1.5 || (t.n[0][2] < -0.8 && t.p[0][2] < -2.3 && t.p[0][1] > 0.68),
    mats: { Optics: 'lamp', Glass: 'glass', Body: 'hue' },
    seats: seats([0.3, 0.42], [0.3, -0.3]),
  },
  van: {
    file: '8ff2a13f30914932a70c7950cfa58465', among: /^postvan/, drop: /decal/, turn: -110, l: 5.3, sill: 1, // Generic civil service vehicles pack
    wheel: /^nothing/, inside: /nothing/, plates: [0.5, 0.74], hue: (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) > 0.05,
    mats: { optics: 'lamp', glass: 'glass', postvan: 'hue' },
    seats: seats([0.45, 0.82]),
  },
  truck: {
    file: '3be03b6a43aa41898c9ca806b8787052', turn: 90, l: 6.7, sill: 1.1, wide: 0.95, // LCT 3000 '07
    wheel: /RIM|TIRE/, inside: /^interior/, plates: [0.55, 0.62],
    mats: { RIM: 'rim', TIRE: '-#17181a', VOID: '-#1d1f21', BODY: 'paint', LIGHTS_GLASS: 'glass', LIGHT: 'lamp', GLASS: 'glass', BOTTOM: 'dull', PLASTIC: '-#17191b', METALL: 'own', '07': '-#101112' },
    seats: seats([0.5, 2.27]),
  },
  // the ones below are for New Zealand
  compact: packed(/^Compact Body/, 216.8, 3.72, {
    sill: 0.92, tread: 0.9, plates: [0.42, 0.66], hue: (r, g, b) => b > r * 1.3,
    seats: seats([0.12, 0.05], [0.12, -0.8]),
  }),
  wagon: packed(/^Wagon Body/, 144.7, 4.6, {
    sill: 0.9, plates: [0.42, 0.55], hue: (r, g, b) => b > r * 1.25,
    seats: seats([0.05, 0.1], [0.05, -0.8]),
  }),
  mover: packed(/^minivan body/, -71.3, 4.7, { ...MOVER, seats: seats([0.25, 0.55], [0.25, -0.4]) }),
  // the people mover as a tradesperson's van: longer and taller, no rails, and panels where its back windows were
  workvan: packed(/^minivan body/, -71.3, 4.95, {
    ...MOVER, wheels: 'suv', tall: 1.06, loose: b => b.min.y > 1.6 && b.max.z - b.min.z > 1,
    look: t => (Math.abs(t.n[0][0]) > 0.6 && t.p.every(p => p[1] > 0.95 && p[2] < 0.3) && !/Optics/.test(t.mat) ? 'paint' : null),
    seats: seats([0.28, 0.58]),
  }),
  // the pickup with a ute's proportions: more cab, less tray, narrower and taller, and a plain dark grille
  ute: {
    file: '20f9af9b8a404d5cb022ac6fe87f21f5', among: /^Pickup Body/, turn: 0, l: 5.3, sill: 1.1, wide: 0.93, tall: 1.06,
    along: [[-2.65, -2.65], [-1.96, -2.1], [-1.07, -1.21], [-0.72, -0.97], [0, -0.1], [1.2, 1.2], [2.65, 2.65]],
    wheel: /^Wheel/, wheels: 'suv', tyre: 0.38, inside: /nothing/, plates: [0.62, 0.66],
    hue: (r, g, b, t) => g > r * 1.5 || (t.n[0][2] < -0.8 && t.p[0][2] < -2.3 && t.p[0][1] > 0.75),
    look: t => (/Body/.test(t.mat) && t.srgb && !(t.srgb[1] > t.srgb[0] * 1.5) && t.p.every(p => p[2] > 2.2 && Math.abs(p[0]) < 0.6 && p[1] > 0.66) ? '#15171a' : null),
    mats: { Optics: 'lamp', Glass: 'glass', Body: 'hue' },
    seats: seats([0.33, 0.42], [0.33, -0.42]),
  },
};
