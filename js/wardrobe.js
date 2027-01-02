// More clothes for the same people. A street has hundreds of people and 31 of them to go round, so some also come dressed in other
// colours. The shape, poses and face are shared; only the picture of the clothes is drawn again, with folds and seams kept.

/** who changes: [name, which cloth to take: a span of hues in degrees and a least colourfulness, or 'pale' or 'grey'; the new hue, colourfulness, how much lighter,
    and how far down the two sides of the picture to start, to miss the hands or trousers drawn there] */
const CHANGES = [
  ['Female_Adult_01', [320, 360, 0.25], 176, 0.5, 0.8],
  ['Female_Adult_02', 'pale', 42, 0.62, 0.85],
  ['Female_Adult_03', [270, 320, 0.3], 158, 0.5, 0.9],
  ['Female_Adult_05', [325, 378, 0.05], 212, 0.3, 0.92, 0.27],
  ['Female_Adult_08', 'grey', 14, 0.6, 1],
  ['Female_Adult_14', 'pale', 222, 0.22, 0.95],
  ['Female_Adult_17', [120, 170, 0.2], 8, 0.62, 1.05],
  ['Business_Female_02', [330, 382, 0.2], 218, 0.42, 1.3, 0.27],
  ['Male_Adult_06', [345, 365, 0.5], 152, 0.5, 0.72],
  ['Male_Adult_08', [195, 230, 0.2], 48, 0.14, 1.1],
  ['Male_Adult_14', 'grey', 112, 0.22, 0.95],
  ['Male_Adult_16', [200, 230, 0.35], 352, 0.58, 0.95, 0.42],
  ['Male_Adult_17', [205, 235, 0.6], 24, 0.75, 1.15],
  ['Delivery_Male_01', [345, 370, 0.5], 214, 0.6, 0.95],
];
const BODY = 2 / 3; // the clothes are on the left of every picture, the head and hair on the right

/** is this colour part of the cloth? h in degrees, s and v from 0 to 1 */
const picked = (rule, h, s, v) => {
  if (rule === 'pale') return v > 0.3 && s < 0.24 && !(h > 185 && h < 250 && s > 0.12);
  if (rule === 'grey') return v > 0.16 && s < 0.13;
  const [a, b, least] = rule;
  return s >= least && v > 0.08 && ((h >= a && h <= b) || h + 360 <= b);
};

/** repaint one picture (RGBA bytes, w wide) in place */
export function dye(d, w, [, rule, hue, sat, gain, from = 0]) {
  for (let i = 0; i < d.length; i += 4) {
    const across = ((i / 4) % w) / w / BODY;
    if (across >= 1 || (i < from * d.length && Math.abs(across - 0.5) > 0.19)) continue;
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    const v = Math.max(r, g, b) / 255;
    const c = v - Math.min(r, g, b) / 255;
    if (!v) continue;
    const s = c / v;
    const q = !c ? 0 : v * 255 === r ? (g - b) / 255 / c : v * 255 === g ? 2 + (b - r) / 255 / c : 4 + (r - g) / 255 / c;
    if (!picked(rule, (q * 60 + 360) % 360, s, v)) continue;
    const e = Math.min(1, v * gain);
    const at = n => {
      const k = (n + hue / 60) % 6;
      return e * (1 - sat * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
    };
    d[i] = at(5);
    d[i + 1] = at(3);
    d[i + 2] = at(1);
  }
}

/** the people again in other clothes. wrap makes a texture of a canvas, like the picture it is given */
export function inOtherClothes(people, wrap) {
  const more = [];
  for (const change of CHANGES) {
    const p = people.find(p => p.m.n === change[0]);
    if (!p) continue;
    const { width, height } = p.t.image;
    const e = document.createElement('canvas');
    e.width = width;
    e.height = height;
    const c = e.getContext('2d', { willReadFrequently: true });
    c.drawImage(p.t.image, 0, 0);
    const q = c.getImageData(0, 0, width, height);
    dye(q.data, width, change);
    c.putImageData(q, 0, 0);
    const other = { ...p, m: { ...p.m, n: p.m.n + '_b' }, t: wrap(e, p.t), twin: p };
    p.twin = other;
    more.push(other);
  }
  return more;
}

/** Drivers of buses and trams: a pale blue shirt with dark epaulettes, and a dark tie where the collar closes. Auckland's operators publish no
 * description of theirs, so this is a plain one that reads as a uniform through glass. [name, change of cloth or none, height of the shoulders on the picture, tie or not] */
const DRIVERS = [
  ['Male_Adult_08', null, 0.447, true],
  ['Female_Adult_05', [325, 378, 0.05], 0.395, false],
];
const NAVY = '#16203a', MID = 0.334; // the middle of the front
/** where things go on the picture of the clothes, as shares of its width and height: the front hangs from the collar down the middle */
function trim(c, w, h, top, tie) {
  const shape = (colour, l) => { c.fillStyle = colour; c.beginPath(); for (const [x, y] of l) c.lineTo(x * w, y * h); c.fill() };
  for (const s of [-1, 1]) shape(NAVY, [[MID + s * 0.055, top - 0.02], [MID + s * 0.115, top - 0.02], [MID + s * 0.115, top + 0.02], [MID + s * 0.055, top + 0.02]]);
  if (tie) shape(NAVY, [[-0.012, 0.49], [0.012, 0.49], [0.007, 0.525], [0.018, 0.77], [0, 0.805], [-0.018, 0.77], [-0.007, 0.525]].map(([x, y]) => [MID + x, y]));
}
/** people dressed for driving, marked job: 'driver' so that nobody in the street wears it */
export function inUniform(people, wrap) {
  return DRIVERS.flatMap(([name, cloth, top, tie]) => {
    const p = people.find(p => p.m.n === name);
    if (!p) return [];
    const { width, height } = p.t.image, e = document.createElement('canvas');
    e.width = width;
    e.height = height;
    const c = e.getContext('2d', { willReadFrequently: true });
    c.drawImage(p.t.image, 0, 0);
    if (cloth) {
      const q = c.getImageData(0, 0, width, height);
      dye(q.data, width, [name, cloth, 211, 0.24, 1, 0.27]);
      c.putImageData(q, 0, 0);
    }
    trim(c, width, height, top, tie);
    return [{ ...p, m: { ...p.m, n: name + '_driver', job: 'driver' }, t: wrap(e, p.t), twin: p }];
  });
}
