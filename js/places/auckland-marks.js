// What is on the ground of Dominion Road today besides its lanes: asphalt footpaths with their patches, two bus stops, the yellow box at
// Bellwood Avenue, the red raised table in Valley Road, and fire hydrants with the yellow triangle that points to them. In metres, measured
// from the middle of Valley Road, + is towards the city. No renderer in here: AKLPAINT is drawn by drawPaint, which is given a canvas.
import { hash } from '../noise.js';
import { piece } from '../footway.js';

const STOPS = [
  { side: -1, a: 33, b: 66.5 },
  { side: 1, a: -100, b: -69 },
];
const BOX = { minor: 'Bellwood Avenue', from: -15, to: 5.5 };
const HYDRANTS = [
  [-1, 104],
  [1, 12.5],
  [1, -128],
];
/** the raised table in Valley Road, from the edge of Dominion Road's footpath */
const TABLE = { from: 19, to: 24 };
const UP = [0, 1, 0];
const here = R => R.st.lots === 'valley' && R.ver === 'before' && !R.geo;
const origin = R => R.cross.find(c => !c.minor && !c.ghost).s;

/** are the footpaths asphalt? A rebuilt street gets paving instead */
export const sealed = here;
/** the bus stops on one side of the road: [from, to] along the street. d is the way its traffic goes */
export function busStops(R, side) {
  if (!here(R)) return [];
  const s = origin(R);
  return STOPS.filter(q => q.side === side).map(q => [s + q.a, s + q.b]);
}
/** square patches where an asphalt footpath was dug up and filled. paved(s, x): is it plain footpath there? */
export function patches(o, { s0, s1, bl, W, paved }) {
  for (const side of [-1, 1])
    for (let k = Math.floor(s0 / 5); k * 5 < s1; k++) {
      const h = n => hash(k * 2.9 + n * 7.3, side * 4.1 + n);
      if (h(1) > 0.62) continue;
      const l = 0.5 + h(2) ** 2 * 3.4,
        w = 0.45 + h(3) * 1.1,
        a = (k + h(4)) * 5,
        x = side * (bl - 0.35 - w / 2 - h(5) * 2.4);
      const ends = [x - w / 2, x + w / 2];
      if (![a, a + l / 2, a + l].every(s => ends.every(q => paved(s, q)))) continue;
      const t = h(6) < 0.4 ? 0.8 + h(7) * 0.1 : 1.02 + h(7) * 0.16;
      piece(o, 'repair', W, a, a + l, ...ends, [3, 3.6, 3.2, 2.8], [t, t, t * 1.01], [h(8) * 6, h(9) * 6]);
    }
}
/** turns the paving of every footpath into asphalt. Called once the whole street is laid */
export function sealFootpaths(o) {
  o.mesh.footseal = o.mesh.flags;
  delete o.mesh.flags;
}

/** where each picture is in the paint sheet, as a share of its width */
const CELL = { stop: 0, thirty: 1, hydrant: 2, point: 3 };
/** lays one picture flat. f: the way up is on the ground, w across and l along, in metres */
export function lay(o, cell, p, f, w, l) {
  const r = [-f[1], f[0]];
  const v = (a, b) => [
    p[0] + (r[0] * a * w + f[0] * b * l) / 2,
    p[1],
    p[2] + (r[1] * a * w + f[1] * b * l) / 2,
  ];
  const u = CELL[cell] / 4;
  o.quad('aklpaint', v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), UP, [u, 0, u + 0.25, 0, u + 0.25, 1, u, 1]);
}
const edges = (R, s, side, kind) => {
  const all = R.layout(s).filter(q => q.t === kind && q.x0 + q.x1 > 0 === side > 0);
  return side < 0 ? all[0] : all.at(-1);
};

function stops(o, R, W, line) {
  for (const side of [-1, 1])
    for (const [a, b] of busStops(R, side)) {
      const kerb = s => (side < 0 ? edges(R, s, side, 'peak').x0 : edges(R, s, side, 'peak').x1);
      const off = d => s => kerb(s) - side * d;
      for (let s = a; s + 1 <= b + 0.01; s += 2)
        for (const d of [0.34, 2.5]) line('yellow', s, s + 1, off(d), 0.1);
      for (const s of [a, b]) line('yellow', s - 0.05, s + 0.05, off(1.42), 2.16);
      for (const s of [a + 4, b - 4]) {
        const f = R.path.at(s);
        lay(o, 'stop', W(s, off(1.42)(s), 0.014), [f.tx * -side, f.tz * -side], 1.9, 4.2);
      }
    }
}
/** yellow lines crossing in a box that must be kept clear, over the lane beside the side street */
function box(o, R, W, line) {
  const c = R.cross.find(q => q.name === BOX.minor);
  if (!c) return;
  const a = c.s + BOX.from,
    b = c.s + BOX.to,
    lane = s => edges(R, s, -1, 'lane'),
    at = (s, u) => W(s, lane(s).x0 + 0.2 + u * (lane(s).x1 - lane(s).x0 - 0.4), 0.0075);
  const w = lane(a).x1 - lane(a).x0 - 0.4;
  for (const u of [0, 1]) line('yellow', a, b, s => lane(s).x0 + 0.2 + u * w, 0.1, 0.0075);
  for (const s of [a, b]) line('yellow', s - 0.05, s + 0.05, q => lane(q).x0 + 0.2 + w / 2, w, 0.0075);
  for (const way of [1, -1])
    for (let s = a - w; s < b; s += 1.35) {
      const u0 = Math.max(0, (a - s) / w),
        u1 = Math.min(1, (b - s) / w);
      if (u1 - u0 < 0.05) continue;
      const p = u => at(s + u * w, way > 0 ? u : 1 - u),
        [A, B] = [p(u0), p(u1)],
        l = Math.hypot(B[0] - A[0], B[2] - A[2]),
        n = [(-(B[2] - A[2]) / l) * 0.05, ((B[0] - A[0]) / l) * 0.05],
        e = (q, k) => [q[0] + n[0] * k, q[1], q[2] + n[1] * k]; // anticlockwise from above
      o.quad('yellow', e(A, -1), e(A, 1), e(B, 1), e(B, -1), UP, [0.1, s, 0, s, 0, s + l, 0.1, s + l]);
    }
}
function hydrants(o, R, W) {
  for (const [side, ds] of HYDRANTS) {
    const s = origin(R) + ds,
      f = R.path.at(s),
      across = [-f.tz * side, f.tx * side],
      kerb = edges(R, s, side, 'foot'),
      lane = edges(R, s, side, 'lane');
    if (!kerb || !lane) continue;
    lay(o, 'hydrant', W(s, (side < 0 ? kerb.x1 : kerb.x0) + side * 0.75, 0.158), [f.tx, f.tz], 0.7, 0.7);
    lay(o, 'point', W(s, (side < 0 ? lane.x1 : lane.x0) + side * 0.5, 0.013), across, 0.42, 0.7);
  }
}
/** everything painted on this street that a general New Zealand street does not have. line is the one in generate.js */
export function localMarks(o, R, W, line) {
  if (!here(R)) return;
  stops(o, R, W, line);
  box(o, R, W, line);
  hydrants(o, R, W);
}
/** the red table across Valley Road with its speed limit. flat and P are those of the side street being drawn */
export function raisedTable(o, R, c, side, { flat, P, hw, bl }) {
  if (!here(R) || c.minor || side < 0) return;
  const x = [bl + TABLE.from, bl + TABLE.to];
  flat('bus', -hw + 0.1, hw - 0.1, x, 0.004);
  for (const e of [-1, 1]) {
    const p = P((e * hw) / 2, (x[0] + x[1]) / 2, 0.013),
      q = P((e * hw) / 2, x[0], 0.013),
      l = Math.hypot(p[0] - q[0], p[2] - q[2]);
    lay(o, 'thirty', p, [((p[0] - q[0]) / l) * e, ((p[2] - q[2]) / l) * e], 1.9, 3.2);
  }
}

/** draws the sheet on a canvas of 1024 by 512. worn(c, w, h) scuffs it */
export function drawPaint(c, worn) {
  const YELLOW = '#d8a53f',
    WHITE = '#e9e8e2';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const word = (t, x, y, tall, px) => {
    c.save();
    c.translate(x, y);
    c.scale(1, tall);
    c.font = `700 ${px}px Overpass, Arial, sans-serif`;
    c.fillText(t, 0, 0, 236);
    c.restore();
  };
  c.fillStyle = YELLOW;
  word('STOP', 128, 130, 1.9, 92);
  word('BUS', 128, 385, 1.9, 92);
  c.strokeStyle = c.fillStyle = WHITE;
  c.lineWidth = 16;
  c.beginPath();
  c.ellipse(384, 256, 110, 236, 0, 0, 7);
  c.stroke();
  word('30', 384, 262, 2.3, 118);
  // hydrant: a yellow lid in a cast frame with a ring painted round it
  c.strokeStyle = YELLOW;
  c.save();
  c.translate(640, 256);
  c.scale(1, 2);
  c.lineWidth = 12;
  c.beginPath();
  c.arc(0, 0, 112, 0, 7);
  c.stroke();
  c.fillStyle = '#4a4a45';
  c.fillRect(-58, -46, 116, 92);
  c.fillStyle = YELLOW;
  c.fillRect(-50, -38, 100, 76);
  c.fillStyle = '#6d5526';
  c.font = '700 34px Overpass, Arial, sans-serif';
  c.fillText('FH', 0, 2);
  c.restore();
  c.fillStyle = YELLOW;
  c.beginPath();
  c.moveTo(896, 20);
  c.lineTo(1010, 492);
  c.lineTo(782, 492);
  c.fill();
  worn(c, 1024, 512);
}
