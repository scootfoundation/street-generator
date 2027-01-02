// Draws the picture shared by New Zealand road signs (auckland-signage.js says where each sits in it). The street names are those of the
// street being shown, so it is drawn again when they change. The banners are our own designs.
import { wrap } from '../textures.js';
import { SHEET, NAMES, CELLS, GUIDE } from './auckland-signage.js';

const FONT = 'Overpass, "Highway Gothic", "Arial Narrow", Arial, sans-serif';
const BLUE = '#1f5fb0';
const RED = '#b8252b';
const WHITE = '#eef0ee';
const INK = '#16181a';

function round(c, x, y, w, h, r, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
/** one line of text, squeezed to fit w */
function text(c, s, x, y, size, w, fill, weight = 700, font = FONT) {
  c.fillStyle = fill;
  c.font = `${weight} ${size}px ${font}`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillText(s, x, y, w);
}
function poly(c, pts, fill) {
  c.fillStyle = fill;
  c.beginPath();
  pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
  c.closePath();
  c.fill();
}

function name(c, s, w, h) {
  round(c, 0, 0, w, h, 0, BLUE);
  const wide = w - 120;
  text(c, s, w / 2, h * 0.7, 66, wide, '#f4f6f6');
  c.strokeStyle = '#f4f6f6';
  c.lineWidth = 9;
  for (const d of [-1, 1]) {
    const x = w / 2 + d * (w / 2 - 22);
    c.beginPath();
    c.moveTo(x - d * 14, 24);
    c.lineTo(x, h / 2);
    c.lineTo(x - d * 14, h - 24);
    c.stroke();
  }
}

/** a motorway direction sign: white on green, the places one under the other, and an arrow on the left or in front of them */
function guide(c, { to, arrow }, w, h) {
  const GREEN = '#0b6b3f';
  round(c, 0, 0, w, h, 0, GREEN);
  c.strokeStyle = '#f2f5f2';
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(8, 8, w - 16, h - 16, 16);
  c.stroke();
  const n = to.length,
    size = n > 1 ? 62 : 78,
    step = size * 1.2;
  to.forEach((s, i) => text(c, s, 120 + (w - 145) / 2, h / 2 + size * 0.36 + (i - (n - 1) / 2) * step, size, w - 150, '#f2f5f2', 600));
  c.save();
  c.translate(66, h / 2);
  c.rotate(arrow === 'left' ? -Math.PI / 4 : 0);
  c.lineWidth = 15;
  c.beginPath();
  c.moveTo(0, 56);
  c.lineTo(0, -48);
  c.moveTo(-32, -14);
  c.lineTo(0, -50);
  c.lineTo(32, -14);
  c.stroke();
  c.restore();
}

/** white with a red edge, as signs that give an order are */
function order(c, w, h) {
  round(c, 0, 0, w, h, 0, WHITE);
  c.strokeStyle = RED;
  c.lineWidth = 9;
  c.beginPath();
  c.roundRect(9, 9, w - 18, h - 18, 16);
  c.stroke();
}
function bus(c, x, y, w) {
  const h = w * 0.34;
  round(c, x, y, w, h, 8, INK);
  for (let i = 0; i < 6; i++) round(c, x + w * (0.035 + i * 0.145), y + h * 0.16, w * 0.12, h * 0.34, 2, WHITE);
  round(c, x + w * 0.915, y + h * 0.16, w * 0.06, h * 0.34, 2, WHITE);
  for (const k of [0.2, 0.78]) {
    c.fillStyle = WHITE;
    c.beginPath();
    c.arc(x + w * k, y + h, h * 0.27, 0, 7);
    c.fill();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(x + w * k, y + h, h * 0.2, 0, 7);
    c.fill();
  }
}
const busLane = hours => (c, w, h) => {
  order(c, w, h);
  bus(c, 34, 34, 188);
  text(c, 'LANE', w / 2, 166, 62, 180, INK);
  text(c, hours, w / 2, 205, 36, 190, INK);
  text(c, 'MON – FRI', w / 2, 234, 24, 150, INK, 600);
};

function turning(c, w, h) {
  order(c, w, h);
  ['TURNING', 'TRAFFIC', 'GIVE WAY', 'TO', 'PEDESTRIANS'].forEach((s, i) => text(c, s, w / 2, 60 + i * 42, 38, 214, INK, 600));
}
function giveway(c, w, h) {
  round(c, 0, 0, w, h, 0, RED);
  poly(c, [[w * 0.17, h * 0.1], [w * 0.83, h * 0.1], [w * 0.5, h * 0.78]], WHITE);
  text(c, 'GIVE', w / 2, h * 0.28, 42, 110, INK);
  text(c, 'WAY', w / 2, h * 0.47, 42, 90, INK);
}
function parking(c, w, h) {
  round(c, 0, 0, w, h, 0, '#1b5fb4');
  c.strokeStyle = '#e9eeee';
  c.lineWidth = 4;
  for (const [y, l] of [[6, 292], [310, 164]]) {
    c.beginPath();
    c.roundRect(6, y, w - 12, l, 12);
    c.stroke();
  }
  round(c, 0, 301, w, 6, 0, '#c9cdcc');
  text(c, 'P', w / 2, 122, 124, 110, WHITE);
  text(c, '30', w / 2, 232, 92, 110, WHITE);
  text(c, '←  →', w / 2, 280, 34, 110, WHITE);
  ['Mon – Fri', '10am – 4pm', 'Sat – Sun', '8am – 6pm'].forEach((s, i) => text(c, s, w / 2, 348 + i * 34, 25, 132, WHITE, 600));
}
function carpark(c, w, h) {
  round(c, 0, 0, w, h, 0, BLUE);
  poly(c, [[w - 70, 18], [w - 16, h / 2], [w - 70, h - 18], [w - 92, h - 18], [w - 42, h / 2], [w - 92, 18]], WHITE);
  text(c, 'Shoppers', w * 0.4, 56, 46, 300, WHITE, 600);
  text(c, 'Car Park', w * 0.4, 105, 46, 300, WHITE, 600);
}

/** banner for the shops: a name up its length over a plain picture */
const BANNERS = [
  ['#7a1f3c', '#f2c14e', 'DOMINION', 'RD', (c, w) => { // a bowl, with steam
    c.beginPath();
    c.arc(w / 2, 392, 58, 0, Math.PI);
    c.fill();
    c.lineWidth = 7;
    for (const d of [-26, 0, 26]) {
      c.beginPath();
      c.moveTo(w / 2 + d, 376);
      c.bezierCurveTo(w / 2 + d - 16, 358, w / 2 + d + 16, 344, w / 2 + d, 326);
      c.stroke();
    }
  }],
  ['#12525a', '#f1e6c8', 'EAT', 'SHOP', (c, w) => { // a fern frond
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(w / 2, 462);
    c.lineTo(w / 2, 318);
    c.stroke();
    for (let i = 0; i < 7; i++)
      for (const d of [-1, 1]) {
        const l = 62 - i * 7;
        c.beginPath();
        c.moveTo(w / 2, 450 - i * 19);
        c.quadraticCurveTo(w / 2 + d * l * 0.6, 440 - i * 19, w / 2 + d * l, 418 - i * 19);
        c.stroke();
      }
  }],
  ['#e07a2f', '#fff4dc', 'MT', 'EDEN', (c, w) => { // the mountain
    poly(c, [[14, 448], [70, 352], [92, 366], [112, 350], [w - 14, 448]], '#fff4dc');
  }],
  ['#25355f', '#f4b7a6', 'OPEN', 'LATE', (c, w) => { // a moon
    c.beginPath();
    c.arc(w / 2, 396, 54, 0, 7);
    c.fill();
    c.fillStyle = '#25355f';
    c.beginPath();
    c.arc(w / 2 + 24, 382, 46, 0, 7);
    c.fill();
  }],
];
const banner = ([ground, ink, a, b, picture]) => (c, w, h) => {
  round(c, 0, 0, w, h, 0, ground);
  text(c, a, w / 2, 112, 84, w - 32, ink, 800);
  text(c, b, w / 2, 204, 84, w - 32, ink, 800);
  round(c, 24, 236, w - 48, 8, 0, ink);
  c.fillStyle = c.strokeStyle = ink;
  c.lineCap = 'round';
  picture(c, w);
  const shade = c.createLinearGradient(0, 0, w, 0); // cloth hangs in a slight fold
  shade.addColorStop(0, 'rgba(0,0,0,.14)');
  shade.addColorStop(0.35, 'rgba(255,255,255,.08)');
  shade.addColorStop(0.7, 'rgba(0,0,0,.1)');
  shade.addColorStop(1, 'rgba(255,255,255,.05)');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
};
/** nobody but buses may stop: the crossed out P, the front of a bus and the words, all in red */
function busstop(c, w, h) {
  round(c, 0, 0, w, h, 0, WHITE);
  c.strokeStyle = RED;
  c.lineWidth = 6;
  c.beginPath();
  c.roundRect(7, 7, w - 14, h - 14, 14);
  c.stroke();
  text(c, 'P', w / 2, 76, 50, 60, INK);
  c.lineWidth = 7;
  c.beginPath();
  c.arc(w / 2, 58, 34, 0, 7);
  c.moveTo(w / 2 - 24, 34);
  c.lineTo(w / 2 + 24, 82);
  c.stroke();
  const x = w / 2 - 42;
  round(c, x, 108, 84, 78, 12, RED);
  round(c, x + 16, 114, 52, 9, 3, WHITE);
  round(c, x + 9, 129, 66, 30, 4, WHITE);
  for (const e of [13, 71]) {
    c.fillStyle = WHITE;
    c.beginPath();
    c.arc(x + e, 172, 6, 0, 7);
    c.fill();
  }
  for (const e of [8, 60]) round(c, x + e, 186, 16, 11, 2, RED);
  text(c, 'Bus Stop', w / 2, 234, 34, w - 40, RED);
}
/** the board with the routes and times */
function times(c, w, h) {
  round(c, 0, 0, w, h, 0, '#15295a');
  text(c, 'Dominion Road', w / 2, 30, 19, w - 20, WHITE);
  text(c, '25', 34, 66, 30, 50, '#e8a812');
  text(c, 'City Centre', 104, 62, 17, 96, WHITE, 400);
  round(c, 10, 80, w - 20, h - 92, 3, WHITE);
  for (let row = 0; row < 15; row++)
    for (let k = 0; k < 6; k++) round(c, 17 + k * 22, 88 + row * 10, 15, 4, 0, k ? '#8b929b' : '#39414d');
}
const back = (c, w, h) => round(c, 0, 0, w, h, 0, '#9b9f9f');

const DRAW = {
  busAM: busLane('7AM – 10AM'),
  busPM: busLane('4PM – 7PM'),
  turning,
  giveway,
  parking,
  carpark,
  busstop,
  times,
  back,
  ...Object.fromEntries(BANNERS.map((b, i) => ['banner' + i, banner(b)])),
};

export function roadsignMats(M, std) {
  M.roadsign = std({ vertexColors: true, roughness: 0.42 });
}
/** draw the signs for the street about to be shown */
export function drawRoadsigns(M, names = []) {
  const m = M.roadsign;
  const key = names.join('|');
  if (m.map && m.userData.names === key) return;
  const e = document.createElement('canvas');
  e.width = SHEET.w;
  e.height = SHEET.h;
  const c = e.getContext('2d');
  c.fillStyle = '#9b9f9f';
  c.fillRect(0, 0, SHEET.w, SHEET.h);
  const into = ([x, y, w, h], f) => {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    f(c, w, h);
    c.restore();
  };
  names.forEach((s, i) => {
    if (!s.startsWith('guide:')) return;
    const at = [(i % GUIDE.row) * GUIDE.w, Math.floor(i / GUIDE.row) * GUIDE.h, GUIDE.w, GUIDE.h];
    into(at, (c, w, h) => guide(c, JSON.parse(s.slice(6)), w, h));
  });
  names.forEach((s, i) =>
    s.startsWith('guide:') ||
    into([(i % NAMES.row) * NAMES.w, Math.floor(i / NAMES.row) * NAMES.h, NAMES.w, NAMES.h], (c, w, h) => name(c, s, w, h)),
  );
  for (const k in CELLS) into(CELLS[k], DRAW[k]);
  m.map?.dispose();
  m.map = wrap(e);
  m.map.anisotropy = 8;
  m.userData.names = key;
  m.needsUpdate = true;
}
