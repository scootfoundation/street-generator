// Things that give off light, and how strongly at each time of day. Lit parts are found by the colour they
// are modelled in, so any prop can carry a lamp. Shared by the live view and the path tracer.
import * as T from 'three';
import { TRADES, DEPTH, SHOP, shopCell, repaint } from './shops.js';
// One scale for dusk and night: a footpath under a street lamp receives 1 (about 20 lux), so a brightness of 1 is about 20 cd/m2.
// From measured streets: lamp heads 20,000 cd/m2, lit shops 60, illuminated signs 100, curtained rooms 10 to 40. Daylight has its own scale.
// [day, dusk, night]
const K = {
  lamp: [[1, .72, .44], [0, 1000, 1000]], head: [[1, .93, .8], [0, 220, 220]], tail: [[1, .006, .002], [0, 3, 3]],
  // signals sit just below where the film bleaches a colour, or red turns salmon
  red: [[1, .004, 0], [1, .5, .42]],
  green: [[0, 1, .22], [.9, .45, .38]],
  amber: [[1, .3, 0], [1.2, .6, .5]],
  lantern: [[1, .09, .03], [0, 5, 5]], screen: [[.5, .8, 1], [1, 7, 7]], cab: [[1, .8, .45], [0, 9, 9]]
};
/** brightness of other lit things after dark: ceiling lights in shops, signs, the picture of a room behind a window */
export const LIT = { shop: 55, sign: 1.5, room: .8, tube: 40 };
const BY = { '#f5f2df': 'lamp', '#f1f4f4': 'head', '#f6f8f6': 'head', '#f4f6f4': 'head', '#f3f5f3': 'head', '#740a08': 'tail', '#a01a16': 'tail', '#b21d18': 'tail', '#21e08a': 'green', '#27d98a': 'green', '#ff3a2c': 'red', '#ffb52e': 'amber', '#d3261c': 'lantern', '#7fb7d6': 'screen', '#f5f2e2': 'cab' };
const REF = Object.entries(BY).map(([h, k]) => [new T.Color(h).toArray(), k]);
export const TIMES = ['day', 'dusk', 'night'], at = tod => Math.max(0, TIMES.indexOf(tod));
// Street lights, as a camera set for night sees them. Auckland Transport specifies 4000 K for most of its lights, close to neutral;
// New York fits 3000 K, which is warmer.
const LAMP = { auckland: [1, 0.9, 0.75] };
/** colour and strength of one kind of light at a time of day */
export const glow = (k, tod, place) => ({
  color: (k === 'lamp' && LAMP[place]) || K[k][0],
  power: K[k][1][at(tod)],
});
/** the glowing faces of a prop, as { kind: geometry }, lifted slightly off the surface they belong to */
export function glowing(g) {
  const c = g.attributes.color, p = g.attributes.position, n = g.attributes.normal, out = {}; if (!c || !n) return out; const ix = g.index ? g.index.array : [...Array(p.count).keys()];
  for (let i = 0; i < ix.length; i += 3) { const a = ix[i], hit = REF.find(([v]) => Math.abs(v[0] - c.getX(a)) + Math.abs(v[1] - c.getY(a)) + Math.abs(v[2] - c.getZ(a)) < .004); if (!hit) continue; const o = out[hit[1]] ||= { p: [], n: [] }; for (let k = 0; k < 3; k++) { const v = ix[i + k]; o.p.push(p.getX(v) + n.getX(v) * .004, p.getY(v) + n.getY(v) * .004, p.getZ(v) + n.getZ(v) * .004); o.n.push(n.getX(v), n.getY(v), n.getZ(v)) } }
  for (const k in out) { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(out[k].p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(out[k].n, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(out[k].p.length / 3 * 2), 2)); out[k] = q } return out;
}
/** whether the room behind a window is lit, 0 if dark: the same answer for the same window every time */
export const litRoom = (x, y, z, tod) => { const t = at(tod); if (!t) return 0; const r = Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) % 1; return r < [0, .26, .3][t] ? .5 + r * 2.4 % 1 : 0 };
/** do these corners turn the way that makes N the front? */
const facing = ([a, b, c], N) => {
  const u = b.map((v, i) => v - a[i]);
  const w = c.map((v, i) => v - a[i]);
  return (u[1] * w[2] - u[2] * w[1]) * N[0] + (u[2] * w[0] - u[0] * w[2]) * N[1] + (u[0] * w[1] - u[1] * w[0]) * N[2] > 0;
};
/** a shop for the path tracer, 1 wide and 1 high: { box: floor, walls, ceiling and any side shelves, lamps, layers: [back wall, furniture, window display, on the glass] } (see shops.js) */
export function shopRoom(t, hue = 0) {
  const D = DEPTH[0], [, , wc, fc, side] = TRADES[t], hex = c => new T.Color(c).toArray(), mk = () => ({ p: [], n: [], u: [], c: [] }), A = mk(), L = mk(), quad = (o, P, N, c, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => { for (const i of facing(P, N) ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { o.p.push(...P[i]); o.n.push(...N); o.u.push(...uv[i]); o.c.push(...c, 1) } };
  const wall = repaint(hue, hex(wc)), board = wall.map(v => v * .45); quad(A, [[-.5, .002, 0], [.5, .002, 0], [.5, .002, -D], [-.5, .002, -D]], [0, 1, 0], hex(fc)); quad(A, [[-.5, .99, 0], [.5, .99, 0], [.5, .99, -D], [-.5, .99, -D]], [0, -1, 0], [.62, .6, .56]);
  for (const s of [-1, 1]) { const x = s * .497; quad(A, [[x, 0, 0], [x, 0, -D], [x, 1, -D], [x, 1, 0]], [-s, 0, 0], wall); if (!side) continue; for (let r = 0; r < 5; r++) { const y = .03 + r * .15, b = s * .43; quad(A, [[x, y, -.7], [b, y, -.7], [b, y, -D + .2], [x, y, -D + .2]], [0, 1, 0], board); quad(A, [[b, y - .012, -.7], [b, y, -.7], [b, y, -D + .2], [b, y - .012, -D + .2]], [-s, 0, 0], board); for (let k = 0; k < 15; k++) { const h = Math.abs(Math.sin(k * 91.7 + r * 37.1 + s * 5 + t) * 9973) % 1, z = -.75 - k * .165, e = y + .05 + h * .05, x2 = s * (.44 + h * .01), c = [.1 + h * .5, .1 + h * 7 % 1 * .42, .08 + h * 13 % 1 * .4]; quad(A, [[x2, y, z], [x2, e, z], [x2, e, z - .12], [x2, y, z - .12]], [-s, 0, 0], c); quad(A, [[x2, y, z], [x2, e, z], [x, e, z], [x, y, z]], [0, 0, 1], c.map(v => v * .8)); quad(A, [[x2, e, z], [x2, e, z - .12], [x, e, z - .12], [x, e, z]], [0, 1, 0], c) } } }
  for (const z of [-.8, -1.5, -2.8]) for (const x of [-.24, .24]) quad(L, [[x - .1, .982, z - .09], [x + .1, .982, z - .09], [x + .1, .982, z + .09], [x - .1, .982, z + .09]], [0, -1, 0], [1, 1, 1]);
  const layers = DEPTH.map((z, l) => { const o = mk(), [c, q] = shopCell(t, l), N = SHOP.N, e = .006, u0 = (c + e) / N, u1 = (c + 1 - e) / N, v0 = 1 - (q + 1 - e) / N, v1 = 1 - (q + e) / N; quad(o, [[-.5, 0, -z], [.5, 0, -z], [.5, 1, -z], [-.5, 1, -z]], [0, 0, 1], [1, 1, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); return o });
  const made = o => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(o.c, 4)); return g }; return { box: made(A), lamps: made(L), layers: layers.map(made) };
}
/** what stands just behind an upstairs window: the picture of the room set back from the glass, and the sides of the opening */
export function windowRoom() { const D = .32, q = (P, N, U) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(i => P[i]), 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 2, 3, 4, 5].flatMap(() => N), 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(i => U[i]), 2)); return g }, a = .5, join = l => { const g = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, new T.Float32BufferAttribute(l.flatMap(x => [...x.attributes[k].array]), l[0].attributes[k].itemSize)); return g };
  const back = []; for (let s = 0; s < 2; s++) for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const x0 = i / 4, x1 = (i + 1) / 4, e = .0005, y0 = s / 2 + j / 6 + (s && !j ? e : 0), y1 = s / 2 + (j + 1) / 6 - (!s && j === 2 ? e : 0); back.push(q([[x0 - a, y0, -D], [x1 - a, y0, -D], [x1 - a, y1, -D], [x0 - a, y1, -D]], [0, 0, 1], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]])) }
  return join([...back, q([[-a, 0, 0], [-a, 0, -D], [-a, 1, -D], [-a, 1, 0]], [1, 0, 0], [[0, 0], [.02, 0], [.02, 1], [0, 1]]), q([[a, 0, -D], [a, 0, 0], [a, 1, 0], [a, 1, -D]], [-1, 0, 0], [[.98, 0], [1, 0], [1, 1], [.98, 1]]), q([[-a, 0, 0], [a, 0, 0], [a, 0, -D], [-a, 0, -D]], [0, 1, 0], [[0, 0], [1, 0], [1, .02], [0, .02]]), q([[-a, 1, -D], [a, 1, -D], [a, 1, 0], [-a, 1, 0]], [0, -1, 0], [[0, .98], [1, .98], [1, 1], [0, 1]])]) }
