// What is chalked on the boards outside shops. Each board is written for the shop it stands nearest to.

const WHITE = '#f4efdf', GOLD = '#f2c86a', CORAL = '#f0a78a', MINT = '#a9d6c0', SKY = '#a8c8e0';

/** [kinds of shop it suits, heading, its colour, lines, a small drawing under them, the font of the heading if it is not English] */
export const CHALK = [
  [/cafe/, 'Coffee', WHITE, ['flat white  5', 'long black  4.5', 'chai  6'], 'cup'],
  [/cafe|food/, 'TODAY', GOLD, ['soup + bread', 'pie of the day', 'ginger slice'], 'dots'],
  [/food/, 'LUNCH', CORAL, ['any two  15', 'dumplings  12', 'noodles  14'], 'bowl'],
  [/^/, 'OPEN', MINT, ['come on in', 'dogs welcome'], 'arrow'],
  [/cafe/, 'Brunch', CORAL, ['eggs your way', 'corn fritters', 'till 3 pm'], 'sun'],
  [/food|bar/, 'Tonight', SKY, ['tables free', 'from 5.30', 'walk right in'], 'moon'],
  [/food/, 'NEW!', GOLD, ['hand-pulled', 'noodles', 'hot + spicy'], 'chilli'],
  [/bar/, 'Happy Hour', GOLD, ['4 to 6 pm', 'every weekday', 'wine  9'], 'glass'],
  [/barber/, 'Walk-ins', WHITE, ['cut  35', 'beard  20', 'kids  25'], 'scissors'],
  [/market/, 'In season', MINT, ['avocados 3 for 5', 'plums', 'sweetcorn'], 'leaf'],
  [/books/, 'Read more', SKY, ['buy two', 'get one free', 'poetry inside'], 'book'],
  [/dairy/, 'Ice cream', CORAL, ['single  3', 'double  5', 'real fruit  6'], 'cone'],
  [/dairy/, 'Hot today', GOLD, ['mince + cheese pie', 'sausage roll', 'coffee  4'], 'sun'],
  [/food/, '今日特餐', GOLD, ['beef noodles  16', 'wontons  12', 'tofu + rice  14'], 'bowl', 'brush'],
  [/food/, '早茶', CORAL, ['yum cha', '10 till 2.30', 'every day'], 'dots', 'brush'],
  [/cafe|market/, 'Fresh', CORAL, ['baked at 6 am', 'sourdough', 'cheese scones'], 'loaf'],
];

/** the design for a board: n from 0 to 1 picks among those that suit the kind of shop */
export function chalkFor(kind, n) {
  const fit = CHALK.map((c, i) => i).filter(i => CHALK[i][0].test(kind || ''));
  return fit[(n * fit.length) | 0];
}

/** small drawings, about 80 wide round 0,0 */
const DRAW = {
  dots: x => [GOLD, CORAL, MINT].forEach((c, k) => ring(x, k * 30 - 30, 0, 8 - k, c, true)),
  cone: x => {
    line(x, [[-16, -2], [0, 32], [16, -2], [-16, -2]], GOLD);
    for (const [a, b, c] of [[-9, -10, CORAL], [9, -10, WHITE], [0, -24, MINT]]) ring(x, a, b, 9, c);
  },
  cup: x => {
    line(x, [[-22, -12], [-16, 18], [16, 18], [22, -12], [-22, -12]], WHITE);
    ring(x, 26, 0, 8, WHITE);
    for (const a of [-8, 6]) line(x, [[a, -20], [a + 5, -27], [a, -34]], WHITE);
  },
  bowl: x => {
    line(x, [[-34, -6], [-22, 18], [22, 18], [34, -6], [-34, -6]], CORAL);
    line(x, [[6, -8], [34, -36]], WHITE);
    line(x, [[14, -8], [42, -32]], WHITE);
  },
  arrow: x => line(x, [[-36, 0], [36, 0], [20, -14], [36, 0], [20, 14]], MINT, 5),
  sun: x => {
    ring(x, 0, 0, 13, GOLD);
    for (let i = 0; i < 8; i++) line(x, [[Math.cos(i * 0.785) * 20, Math.sin(i * 0.785) * 20], [Math.cos(i * 0.785) * 30, Math.sin(i * 0.785) * 30]], GOLD);
  },
  moon: x => {
    x.beginPath();
    x.arc(0, 0, 20, 0.6, 4.4);
    x.quadraticCurveTo(-6, 4, 16.5, 11.3);
    x.stroke();
    for (const [a, b] of [[22, -14], [34, 4]]) ring(x, a, b, 2, WHITE, true);
  },
  chilli: x => [-26, 0, 26].forEach(a => {
    line(x, [[a - 12, 14], [a + 2, 8], [a + 9, -8]], '#e86a50', 8);
    line(x, [[a + 9, -10], [a + 13, -20]], MINT);
  }),
  glass: x => {
    line(x, [[-14, -28], [-12, -8], [0, 0], [12, -8], [14, -28], [-14, -28]], GOLD);
    line(x, [[0, 0], [0, 20], [-12, 20], [12, 20]], GOLD);
  },
  scissors: x => {
    for (const s of [-1, 1]) {
      line(x, [[-16, s * 9], [34, -s * 14]], WHITE);
      ring(x, -24, s * 13, 8, WHITE);
    }
  },
  leaf: x => {
    line(x, [[-34, 12], [-10, -14], [30, -14], [10, 12], [-34, 12], [30, -14]], MINT);
  },
  book: x => {
    for (const s of [-1, 1]) line(x, [[0, -12], [s * 34, -18], [s * 34, 14], [0, 20], [0, -12]], SKY);
  },
  loaf: x => {
    line(x, [[-34, 16], [-34, -2], [-24, -14], [24, -14], [34, -2], [34, 16], [-34, 16]], CORAL);
    for (const a of [-14, 2, 18]) line(x, [[a, -12], [a - 7, 2]], CORAL);
  },
};

function line(x, pts, colour, width = 3) {
  x.strokeStyle = colour;
  x.lineWidth = width;
  x.beginPath();
  for (const p of pts) x.lineTo(...p);
  x.stroke();
}

function ring(x, a, b, r, colour, full) {
  x.beginPath();
  x.arc(a, b, r, 0, 7);
  x.strokeStyle = x.fillStyle = colour;
  x.lineWidth = 3;
  if (full) x.fill();
  else x.stroke();
}

/** draw design i, w by h. r: random numbers; font: the family */
export function drawChalk(x, i, w, h, r, font) {
  const [, heading, colour, lines, what, hand] = CHALK[i];
  x.fillStyle = '#1d201f';
  x.fillRect(0, 0, w, h);
  for (let k = 0; k < 60; k++) {
    x.fillStyle = `rgba(230,230,220,${r() * 0.05})`;
    x.beginPath();
    x.ellipse(r() * w, r() * h, 10 + r() * 50, 4 + r() * 14, r() * 3, 0, 7);
    x.fill();
  }
  x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = '#d9d5c6';
  x.lineWidth = 3;
  x.strokeRect(12, 12, w - 24, h - 24);
  x.textAlign = 'center';
  x.save();
  x.translate(w / 2, 86);
  x.rotate(-0.05);
  x.fillStyle = colour;
  x.font = hand ? `64px sg-${hand}, ${font}` : `italic 800 56px ${font}`;
  x.fillText(heading, 0, 0, w - 50);
  x.restore();
  line(x, [[50, 105], [w - 50, 105 - r() * 4]], '#d9d5c6');
  x.fillStyle = '#e9e5d8';
  x.font = `italic 500 29px ${font}`;
  lines.forEach((s, k) => x.fillText(s, w / 2 + (r() - 0.5) * 8, 150 + k * 42, w - 44));
  x.save();
  x.translate(w / 2, 298);
  DRAW[what](x);
  x.restore();
}
