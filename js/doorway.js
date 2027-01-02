// Shop doors: a painted frame you see the shop through, a solid panel at the foot and a pull handle, with an open sign, the hours and
// what cards they take on the glass. The shop itself is drawn behind by shops.js. No renderer in here.
import { chance } from './strewn.js';

/** the cards stuck on door glass: [what it is, its colours] */
const CARDS = [
  ['open', '#c8342b', '#fffaf0'],
  ['open', '#f4efdf', '#24505e'],
  ['open', '#1d201f', '#f2c86a'],
  ['open', '#2f6244', '#f4efdf'],
  ['hours', '#f7f5ee', '#2a2d30', [['Mon – Fri', '9 – 5.30'], ['Saturday', '9 – 4'], ['Sunday', '10 – 3']]],
  ['hours', '#1d201f', '#f2eee2', [['Tue – Thu', '11 – 9'], ['Fri – Sat', '11 – 10'], ['Sunday', '11 – 8']]],
  ['hours', '#f7f5ee', '#8a2c22', [['Every day', '7 – 7'], ['Holidays', '9 – 4'], ['', 'see you soon']]],
  ['pay', '#f7f5ee', '#2a2d30'],
];
/** where they are on the poster sheet (see BILLS in inuse.js), starting at pixel row y: eight in one row */
export const cardsAt = y => [0, y, 128, 128, CARDS.length, 8];
export const CARD_COUNT = CARDS.length;

/** draw card i, w by h */
export function drawCard(x, i, w, h, font) {
  const [what, paper, ink, rows] = CARDS[i];
  const text = (s, a, y, size, weight = 700, align = 'center', max = w - 16) => {
    x.font = `${weight} ${size}px ${font}`;
    x.textAlign = align;
    x.fillText(s, a, y, max);
  };
  // the open sign and the payment strip are wider than they are tall, so they fill only the middle of their square
  const band = { open: [28, 72], pay: [40, 48], hours: [2, h - 4] }[what];
  x.fillStyle = paper;
  x.fillRect(2, band[0], w - 4, band[1]);
  x.fillStyle = ink;
  if (what === 'open') {
    x.strokeStyle = ink;
    x.lineWidth = 2.5;
    x.strokeRect(8, band[0] + 6, w - 16, band[1] - 12);
    text('OPEN', w / 2, 78, 40, 900, 'center', w - 28);
  } else if (what === 'hours') {
    text('HOURS', w / 2, 28, 22, 900);
    x.fillRect(12, 38, w - 24, 2);
    rows.forEach(([day, time], k) => {
      text(day, 10, 62 + k * 24, 15, 600, 'left', 62);
      text(time, w - 10, 62 + k * 24, 15, 600, 'right', day ? 50 : w - 20);
    });
  } else
    ['#2b6cb0', '#c8342b', '#2f8a4b', '#e0a81e'].forEach((c, k) => {
      x.fillStyle = c;
      x.fillRect(9 + k * 28, 50, 25, 28);
      x.fillStyle = '#ffffff';
      x.fillRect(13 + k * 28, 57 + (k % 2) * 8, 17, 5);
    });
}

/** the door, 1.1 m wide: b makes an empty builder */
export function shopDoor(b) {
  const frame = b();
  for (const s of [-1, 1]) {
    frame.box(s * 0.515, 1.1, 0.04, 0.07, 2.2, 0.1, '#fff'); // what it hangs in
    frame.box(s * 0.43, 1.09, 0.05, 0.085, 2.14, 0.045, '#fff');
  }
  frame.box(0, 2.24, 0.04, 1.1, 0.09, 0.1, '#fff');
  frame.box(0, 2.115, 0.05, 0.8, 0.09, 0.045, '#fff');
  frame.box(0, 0.27, 0.045, 0.8, 0.5, 0.04, '#fff');
  frame.box(0, 0.5, 0.05, 0.8, 0.07, 0.05, '#fff');
  const metal = b();
  metal.box(0, 0.12, 0.069, 0.76, 0.16, 0.006, '#a9adac'); // against scuffs
  metal.box(0.43, 1.12, 0.115, 0.024, 0.46, 0.024, '#c4c7c6');
  for (const s of [-1, 1]) metal.box(0.43, 1.12 + s * 0.19, 0.095, 0.02, 0.02, 0.05, '#c4c7c6');
  metal.box(-0.3, 2.12, 0.085, 0.24, 0.05, 0.05, '#8d9190'); // the closer
  return [
    { g: frame.geo(), m: 'tint' },
    { g: metal.geo(), m: 'metal' },
  ];
}

/** put the cards on every shop door of a street. paste: see inuse.js */
export function dressDoors(o, paste) {
  const M = o.inst.shopdoor?.m || [];
  for (let i = 0; i < M.length; i += 16) {
    const at = (x, y, z, w = 1) => [0, 1, 2].map(j => M[i + j] * x + M[i + 4 + j] * y + M[i + 8 + j] * z + w * M[i + 12 + j]);
    const c = k => chance(M[i + 12], M[i + 14], 140 + k);
    const [r, n] = [at(1, 0, 0, 0), at(0, 0, 1, 0)];
    const card = (k, x, y, size, turn = 0) => paste(o, 'card', k, at(x, y, 0.05), r, n, size, size, { turn });
    if (c(0) < 0.75) card((c(1) * 4) | 0, 0, 1.58, 0.34, (c(2) - 0.5) * 0.08);
    if (c(3) < 0.7) card(4 + ((c(4) * 3) | 0), -0.24, 1.22, 0.24);
    if (c(5) < 0.6) card(7, 0.24, 1.0, 0.2);
  }
}
