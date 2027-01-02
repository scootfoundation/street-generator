// Keeps a bus, tram, truck or very close car beside the camera from hiding the street when a picture is rendered. Nothing is added or taken away: the vehicle changes
// places with its neighbours in the queue, or if it is on its own it waits a little further along its lane. Pure numbers, no renderer.
import { BULK } from './truck-sizes.js';
export const TALL = { ...BULK, bus: [2.55, 3.2], busnz: [2.55, 3.2], busnz2: [2.55, 4.3], tram: [2.65, 3.4], truck: [2.4, 3.1], van: [2.1, 2.4], workvan: [1.95, 2] }, CAR = [1.85, 1.5], LOW = { car: CAR, taxi: CAR, cab: CAR, hybrid: CAR, sedan: CAR, suv: [1.95, 1.75], pickup: [1.95, 1.8], ute: [1.9, 1.85], compact: CAR, wagon: CAR, mover: [1.9, 1.8] }, NX = 32, NY = 20;
export const MOST = .1; // share of the picture one tall vehicle may cover
export const NEAR = .07; // and one car: only a car right beside the camera covers more, and it hides the lanes
export const EDGE = .02; // and a car within 8 m, which the edge of the picture cuts off
/** the share a vehicle may cover. R and cam: say where it stands, for the stricter limit on cars right beside the camera */
export const limit = (q, R, cam) => { if (TALL[q.k]) return MOST; if (!cam) return NEAR; const c = R.path.pos(q.s, q.x); return Math.hypot(c[0] - cam.p[0], c[1] - cam.p[2]) < 8 ? EDGE : NEAR };

/** share of the picture a vehicle covers. cam: { p: position, m: rotation as three column vectors right, up, back, tx, ty: half the width and height one metre ahead } */
export function covers(R, q, cam, H = () => 0) {
  const k = TALL[q.k] || LOW[q.k]; if (!k || q.hid) return 0; const c = R.path.pos(q.s, q.x), f = R.path.at(q.s), h = H(c[0], c[1]), rel = [cam.p[0] - c[0], cam.p[1] - h, cam.p[2] - c[1]]; if (Math.hypot(rel[0], rel[2]) > (TALL[q.k] ? 70 : 11)) return 0; // a car further off is too small to matter
  const half = [q.len / 2, k[0] / 2], a = [rel[0] * f.tx + rel[2] * f.tz, rel[2] * f.tx - rel[0] * f.tz]; let n = 0;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const u = ((i + .5) / NX * 2 - 1) * cam.tx, v = ((j + .5) / NY * 2 - 1) * cam.ty, d = [0, 1, 2].map(r => cam.m[0][r] * u + cam.m[1][r] * v - cam.m[2][r]), D = [d[0] * f.tx + d[2] * f.tz, d[2] * f.tx - d[0] * f.tz, d[1]]; let t0 = 0, t1 = 1e9;
    for (const [o, e, lo, hi] of [[a[0], D[0], -half[0], half[0]], [a[1], D[1], -half[1], half[1]], [rel[1], D[2], 0, k[1]]]) { if (Math.abs(e) < 1e-9) { if (o < lo || o > hi) t1 = -1; continue } const p = (lo - o) / e, r = (hi - o) / e; t0 = Math.max(t0, Math.min(p, r)); t1 = Math.min(t1, Math.max(p, r)) } if (t0 < t1) n++ }
  return n / NX / NY;
}
const place = (sim, q, s) => { const l = sim.lane(q, s); if (!l) return false; q.s = s; q.x = q.px = q.tx = (l.x0 + l.x1) / 2 + q.j; q.far = undefined; return true };
const clear = (sim, q) => sim.R.cross.every(c => c.minor || Math.abs(q.s - c.s) >= c.hw + 5.6 + q.len / 2);

/** move vehicles that cover too much of the picture. Returns how many were moved */
export function clearView(sim, cam, H) {
  const { R } = sim, memo = new Map(), seen = q => { const k = q.k + q.len + '|' + q.s + '|' + q.x; if (!memo.has(k)) memo.set(k, covers(R, q, cam, H)); return memo.get(k) }, over = () => sim.veh.reduce((n, q) => n + Math.max(0, seen(q) - limit(q, R, cam)) * (TALL[q.k] ? 4 : 1), 0); let moved = 0;
  for (const q of sim.veh.filter(q => seen(q) > limit(q, R, cam) && !q.still).sort((a, b) => seen(b) - seen(a))) {
    if (q.k === 'tram' && q.dwell !== undefined || seen(q) <= limit(q, R, cam)) continue; // a tram at its stop stays there
    const all = sim.veh, keep = all.map(o => [o.s, o.x, o.px, o.tx, o.v]), back = k => all.forEach((o, i) => { [o.s, o.x, o.px, o.tx, o.v] = k[i]; o.far = undefined }), snap = () => all.map(o => [o.s, o.x, o.px, o.tx, o.v]); let best = null; const was = over(), offer = cost => { const left = over(), sc = left * 1000 + cost; if (left < was - .01 && (!best || sc < best.sc)) best = { sc, at: snap() } };
    for (const way of [-1, 1]) { back(keep); // -1: let the one behind go ahead
      for (let n = 1; n <= 6; n++) { const next = all.filter(o => o !== q && o.t === q.t && o.d === q.d && !o.hid && Math.abs(o.x - q.x) < 1.6 && (o.s - q.s) * q.d * way > 0).sort((a, b) => Math.abs(a.s - q.s) - Math.abs(b.s - q.s))[0]; if (!next || next.k === 'tram') break;
        const e = q.d * way, near = q.s - e * q.len / 2, far = next.s + e * next.len / 2, v = q.v; if (!place(sim, q, far - e * q.len / 2) || !place(sim, next, near + e * next.len / 2)) break; q.v = next.v; next.v = v; if (clear(sim, q) && clear(sim, next)) offer(n) } } // the two together take up the same length of road as before
    if (!best || best.sc >= 1000 * .02) for (let d = 2; d <= 60; d += 2) for (const e of [-1, 1]) { back(keep); const s = q.s + d * e; if (s < sim.lo || s > sim.hi || !place(sim, q, s) || !clear(sim, q) || all.some(o => o !== q && o.t === q.t && !o.hid && Math.abs(o.x - q.x) < 1.6 && Math.abs(o.s - s) < (o.len + q.len) / 2 + 1.6)) continue; offer(7 + d / 4) }
    back(best ? best.at : keep); if (best) moved++ }
  return moved;
}
/** the same for a View (see view3d.js), with the camera as it stands and the picture's own shape */
export function clearFor(v, shape = v.cam.aspect) { const c = v.cam; c.updateMatrixWorld(); const e = c.matrixWorld.elements, ty = Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1); return clearView(v.sim, { p: [e[12], e[13], e[14]], m: [[e[0], e[1], e[2]], [e[4], e[5], e[6]], [e[8], e[9], e[10]]], tx: ty * shape, ty }, (x, z) => v.H(x, z)) }
