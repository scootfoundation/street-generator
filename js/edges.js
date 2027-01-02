// Where two surfaces meet. Dirt, damage and wear gather at edges, so every kerb, wall foot and change of surface gets a transition laid
// over the join, drawn from one picture (`edge` in textures.js). Widths and phases follow position, so Today and Proposed agree. No renderer in here.
import { hash } from './noise.js';
import { WEAR } from './matter.js';
/** columns of the edge picture (grime is for pale surfaces, dust for asphalt): [from, to] across it. Each starts at the join and fades outwards. They repeat every 3 m along */
export const EDGE = { grime: [0, .25], dust: [.25, .5], broken: [.5, .75], face: [.75, .9], seam: [.9, 1] };
const IN = .004, NZ = [.44, .445, .44];
/** the drains on a street: about 28 m apart on each side */
export const drains = (s0, s1) => { const r = []; for (const side of [-1, 1]) for (let i = Math.ceil(s0 / 28 - .5); ; i++) { const s = i * 28 + 9 + side * 3 + hash(i, side + 4) * 6; if (s > s1) break; if (s >= s0) r.push({ s, side }) } return r };
/** points [x, z] with unit normals, no more than step apart */
function fine(P, N, step) { const Q = [], M = [], D = []; let d = 0; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-4) continue; const n = Math.max(1, Math.ceil(l / step)); for (let k = Q.length ? 1 : 0; k <= n; k++) { const t = k / n, x = N[i][0] + (N[i + 1][0] - N[i][0]) * t, z = N[i][1] + (N[i + 1][1] - N[i][1]) * t, q = Math.hypot(x, z) || 1; Q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); M.push([x / q, z / q]); D.push(d + l * t) } d += l } return { Q, M, D } }
/** a strip along a line, from a to b metres to its side (+ is along the normals); a and b may depend on the point. col may too */
function strip(o, mat, { Q, M, D }, a, b, y, [u0, u1], col, per = 3) {
  if (Q.length < 2) return; const m = o.m(mat), v0 = m.p.length / 3, ph = mat === 'edge' ? hash(Math.round(Q[0][0]), Math.round(Q[0][1])) : 0, f = (k, i) => typeof k === 'function' ? k(Q[i], i) : k, left = (Q[1][0] - Q[0][0]) * M[0][1] - (Q[1][1] - Q[0][1]) * M[0][0] > 0, ccw = f(a, 0) < f(b, 0) === left; // faces up whichever side of the line it is on, and whichever way the line runs
  Q.forEach((q, i) => { for (const [w, u] of [[f(a, i), u0], [f(b, i), u1]]) { m.p.push(q[0] + M[i][0] * w, y, q[1] + M[i][1] * w); m.n.push(0, 1, 0); m.uv.push(u, D[i] / per + ph); m.c.push(...col) } if (i) { const k = v0 + i * 2 - 2; ccw ? m.i.push(k, k + 1, k + 3, k, k + 3, k + 2) : m.i.push(k, k + 3, k + 1, k, k + 2, k + 3) } });
}
const ins = ([a, b]) => [a + IN, b - IN], W1 = [1, 1, 1];
/**
 * A kerb between road and footway. P: points along its face, N: normals towards the footway, y1: its height. channel: a concrete channel
 * 0.3 m wide runs beside it, as in New Zealand; without one the asphalt runs up to the kerb. narrow: what it edges is a thin separator.
 * grass: that is what lies behind it, which hides the joint and the dirt.
 * built: new in a proposal, so only the joints show, with no damage or dirt yet.
 */
export function gutter(o, P, N, y1, { channel, narrow, built, grass } = {}) {
  const L = fine(P, N, 1.2), { Q, M, D } = L; if (Q.length < 2 || !WEAR) return; const h = (q, k) => hash(Math.round(q[0] * .8) + k * 17, Math.round(q[1] * .8)), w = channel ? .3 : 0;
  if (channel) strip(o, 'kerb', L, -w, 0, .003, [0, w], NZ, 1);
  if (built) { strip(o, 'edge', L, .02 - w, q => -.06 - w - .05 * h(q, 1), .006, ins(EDGE.seam), W1); if (y1 > .1) strip(o, 'edge', L, .165, .23, y1 + .006, ins(EDGE.seam), W1); return }
  if (channel) { strip(o, 'edge', L, -w + .03, q => -w - .18 - .22 * h(q, 1) * WEAR, .006, ins(EDGE.broken), W1) }
  else strip(o, 'edge', L, 0, q => -.14 - .34 * h(q, 2) * WEAR, .0055, ins(EDGE.broken), W1);
  if (channel) strip(o, 'edge', L, 0, q => -.24 - .16 * h(q, 3), .0065, ins(EDGE.grime), W1);
  strip(o, 'edge', L, channel ? -.29 : 0, q => -(channel ? .5 : .55) - .5 * h(q, 3) * WEAR, .007, ins(EDGE.dust), W1);
  if (y1 > .1 && !grass) { strip(o, 'edge', L, .165, .26, y1 + .006, ins(EDGE.seam), W1); strip(o, 'edge', L, .17, q => narrow ? .32 : .3 + .4 * h(q, 5) * WEAR, y1 + .005, ins(EDGE.grime), W1) } // the joint behind the kerbstone
  // the face: soot low down, rubber where tyres scrape, chips along the top edge, which carry on over onto the top
  const m = o.m('edge'), [u0, u1] = ins(EDGE.face), um = u0 + (u1 - u0) * .72, ph = hash(Math.round(Q[0][0]), Math.round(Q[0][1])), t = y1 + .004;
  for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], n = M[i - 1], r = M[i], e = -.002, p = (q, n, d, y) => [q[0] + n[0] * d, y, q[1] + n[1] * d], v = D[i - 1] / 3 + ph, z = D[i] / 3 + ph;
    o.quad('edge', p(a, n, e, 0), p(a, n, e, t), p(b, r, e, t), p(b, r, e, 0), [-n[0], 0, -n[1]], [u0, v, um, v, um, z, u0, z]); o.quad('edge', p(a, n, 0, t + .0015), p(a, n, .06, t + .0015), p(b, r, .06, t + .0015), p(b, r, 0, t + .0015), [0, 1, 0], [um, v, u1, v, u1, z, um, z]) }
}
/**
 * Where asphalt meets paving at the same level, such as the setts of a tramway: a flush concrete edging with a joint on each side and a little dust on the asphalt. P: points along the join, N: normals towards the paving.
 */
export function join(o, P, N, y = .002) {
  const L = fine(P, N, 1.2); if (L.Q.length < 2) return; const h = (q, k) => hash(Math.round(q[0] * .8) + k * 17, Math.round(q[1] * .8)), w = .16; strip(o, 'kerb', L, -w, 0, y, [.04, .04 + w], [.52, .515, .5], 1); if (!WEAR) return;
  strip(o, 'edge', L, .02 - w, q => -w - .05 - .05 * h(q, 1), y + .0015, ins(EDGE.seam), W1); strip(o, 'edge', L, -.012, q => .04 + .03 * h(q, 5), y + .0015, ins(EDGE.seam), W1); strip(o, 'edge', L, .01 - w, q => -w - .2 - .2 * h(q, 3) * WEAR, y + .002, ins(EDGE.dust), W1);
}
/** a join between two flat surfaces, or the foot of a wall. N points to the side it spreads to */
export function seam(o, P, N, y, kind = 'seam', width = .1) { if (WEAR) strip(o, 'edge', fine(P, N, 1.5), 0, q => width * (.75 + .5 * hash(Math.round(q[0]), Math.round(q[1]))), y, ins(EDGE[kind]), W1) }
