// Trees and shrubs grown branch by branch with every leaf modelled, for the path-traced picture.
// Same footprint and height as the simpler trees in the live view, so one can stand in for the other.
import * as T from 'three';
const GOLD = 2.39996;
const KIND = {
  locust: { H: 10.5, clear: .24, R: 3.5, N: 30, shape: t => Math.sin(Math.PI * Math.min(1, .24 + t * .72)) ** .6, el: [.2, .85], leaf: [.135, .056], per: 17, twig: .42, sub: .36, droop: .25, col: [.12, .2, .05], tip: .35 },
  elm: { H: 11, clear: .24, R: 3.6, N: 28, shape: t => Math.sin(Math.PI * Math.min(1, .26 + t * .68)) ** .6, el: [.5, 1], leaf: [.135, .08], per: 11, twig: .36, sub: .36, droop: .12, col: [.09, .165, .048], tip: .2 },
  plane: { H: 10.8, clear: .2, R: 3.9, N: 32, shape: t => Math.sin(Math.PI * Math.min(1, .28 + t * .68)) ** .6, el: [.05, .9], leaf: [.17, .15], per: 10, twig: .4, sub: .38, droop: .3, col: [.1, .175, .045], tip: .25 },
  pear: { H: 5.5, clear: .28, R: 1.7, N: 26, shape: t => (1 - t * .75) * Math.min(1, .5 + t * 2), el: [.65, 1.2], leaf: [.1, .07], per: 13, twig: .28, sub: .3, droop: .1, col: [.1, .17, .045], tip: .3 }
};
export const SPECIES = { locustA: 'locust', locustB: 'elm', oakA: 'plane', young: 'pear', titoki: 'titoki', pohutukawa: 'pohutukawa', planetree: 'planetree' }; // the last three grow in places/auckland-trees.js
const rand = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
class Wood { // tapering tubes
  constructor() { this.p = []; this.n = []; this.u = []; this.i = [] }
  tube(P, r0, r1, sides) { const b = this.p.length / 3; let prev = V(1, 0, 0); P.forEach((q, k) => { const d = (P[k + 1] || q).clone().sub(P[k - 1] || q).normalize(), a = prev.clone().addScaledVector(d, -prev.dot(d)); if (a.lengthSq() < 1e-4) a.set(d.y, -d.x, 0); a.normalize(); prev = a; const c = V().crossVectors(d, a), r = r0 + (r1 - r0) * k / (P.length - 1); for (let j = 0; j <= sides; j++) { const t = j / sides * 6.28319, n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(c, Math.sin(t)); this.p.push(q.x + n.x * r, q.y + n.y * r, q.z + n.z * r); this.n.push(n.x, n.y, n.z); this.u.push(j / sides, k * .4) } });
    for (let k = 0; k < P.length - 1; k++) for (let j = 0; j < sides; j++) { const a = b + k * (sides + 1) + j, c = a + sides + 1; this.i.push(a, a + 1, c, a + 1, c + 1, c) } }
  geo() { const g = new T.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 4).fill(1), 4)); g.setIndex(new T.BufferAttribute(Uint32Array.from(this.i), 1)); return g }
}
class Leaves { // each leaf is two triangles folded along its rib
  constructor(r, k) { this.r = r; this.k = k; this.p = []; this.n = []; this.c = []; this.i = [] }
  add(at, dir, up, size = 1, young = 0) {
    const r = this.r, [L, W] = this.k.leaf, l = L * size * (.75 + r() * .5), w = W * size * (.75 + r() * .5) / 2, d = dir.clone().normalize(), s = V().crossVectors(d, up).normalize(), n = V().crossVectors(s, d).normalize(), a = at, t = a.clone().addScaledVector(d, l), m = a.clone().addScaledVector(d, l * .42).addScaledVector(n, w * .35), e = m.clone().addScaledVector(s, w), f = m.clone().addScaledVector(s, -w), q = .78 + r() * .44, y = Math.min(1, young * (.5 + r())), [R, G, B] = this.k.col, c = [R * q * (1 + y * .75), G * q * (1 + y * .45), B * q * (1 + y * .1), 1];
    // four corners, not three for each half: the rib faces straight up and the edges lean out, which shades it as folded
    const N = (A, C, D) => { const N = C.clone().sub(A).cross(D.clone().sub(A)).normalize(); return N.dot(n) < 0 ? N.negate() : N }, E = N(a, e, t), F = N(a, t, f), M = E.clone().add(F).normalize(), b = this.p.length / 3;
    for (const [v, q] of [[a, M], [e, E], [t, M], [f, F]]) { this.p.push(v.x, v.y, v.z); this.n.push(q.x, q.y, q.z); this.c.push(...c) } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  geo() { const g = new T.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 4)); g.setIndex(new T.BufferAttribute(Uint32Array.from(this.i), 1)); return g }
}
/** a path that starts along d and bends by `lift` towards the sky, wandering a little */
function grow(r, a, d, len, n, lift, wander) { const P = [a.clone()], q = a.clone(), v = d.clone().normalize(); for (let i = 0; i < n; i++) { v.y += lift / n; v.x += (r() - .5) * wander; v.y += (r() - .5) * wander * .7; v.z += (r() - .5) * wander; v.normalize(); q.addScaledVector(v, len / n); P.push(q.clone()) } return P }
const along = (P, t) => { const x = Math.min(P.length - 1.001, t * (P.length - 1)), i = x | 0; return [P[i].clone().lerp(P[i + 1], x - i), P[i + 1].clone().sub(P[i]).normalize()] };
function twig(r, k, W, L, at, dir, len, young) { // a shoot with leaves either side
  const P = grow(r, at, dir, len, 3, .12 - k.droop * .8, .35); W?.tube([P[0], P[3]], .005, .002, 3); const up = V(0, 1, 0), m = Math.round(k.per * len / k.twig); for (let i = 0; i < m; i++) { const [q, d] = along(P, (i + .6) / m), s = V().crossVectors(d, up).normalize(), g = i % 2 ? 1 : -1, v = d.clone().multiplyScalar(.45 + r() * .5).addScaledVector(s, g * (.6 + r() * .6)); v.y -= k.droop * (.4 + r() * .9); const n = V((r() - .5) * 1.1, 1, (r() - .5) * 1.1).normalize(); L.add(q, v, n, 1, young) }
}
export function tree(name, seed) {
  const k = KIND[name], r = rand(seed * 977 + 13), W = new Wood(), L = new Leaves(r, k), H = k.H * .93, big = H > 7;
  const T0 = [V()]; for (let i = 1; i <= 12; i++) { const t = i / 12; T0.push(V(Math.sin(t * 3 + seed) * .16 * t * (big ? 1.4 : .6) + (r() - .5) * .07, H * t, Math.cos(t * 2.4 + seed * 2) * .14 * t * (big ? 1.4 : .6) + (r() - .5) * .07)) } const r0 = big ? .19 : .075; W.tube(T0, r0, .018, 9); W.tube([V(0, -.05, 0), V(0, .35, 0)], r0 * 1.5, r0 * .97, 9);
  let az = r() * 6.28; for (let i = 0; i < k.N; i++) {
    const f = (i + r() * .7) / k.N, h = k.clear + (1 - k.clear) * f ** .92; if (h > .985) continue; az += GOLD + (r() - .5) * .5; const el = k.el[0] + (k.el[1] - k.el[0]) * f + (r() - .5) * .25, len = k.R * k.shape(f) * (.72 + r() * .45) / Math.max(.55, Math.cos(el) * .9 + .1) * (1 - f * .2), [a] = along(T0, h), d = V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), n = Math.max(5, Math.round(len * 2)), P = grow(r, a, d, len, n, .18, .3), rb = Math.min(r0 * .5, .018 + len * .011) * (1 - h * .3); W.tube(P, rb, .008, 6);
    const gap = k.sub * .62; for (let s = len * .2, j = 0; s < len; s += gap * (.7 + r() * .6), j++) { const t = s / len, [b, v] = along(P, t), side = V().crossVectors(v, V(0, 1, 0)).normalize().applyAxisAngle(v, (r() - .5) * 1.7), g = j % 2 ? 1 : -1, w = v.clone().multiplyScalar(.75).addScaledVector(side, g * (.7 + r() * .4)), sl = (.3 + Math.sin(Math.PI * (.3 + t * .6)) * len * .3) * (.65 + r() * .6), Q = grow(r, b, w, sl, 4, .15, .35); W.tube(Q, .006 + sl * .007, .004, 4);
      for (let x = .1, q = 0; x < sl; x += k.twig * .42 * (.7 + r() * .6), q++) { const [c, e] = along(Q, x / sl), z = V().crossVectors(e, V(0, 1, 0)).normalize().applyAxisAngle(e, (r() - .5) * 2), y = e.clone().multiplyScalar(.7).addScaledVector(z, q % 2 ? .8 : -.8); twig(r, k, null, L, c, y, k.twig * (.7 + r() * .6), t * k.tip) } twig(r, k, null, L, Q[4], Q[4].clone().sub(Q[3]), k.twig, t * k.tip * 1.6) }
    twig(r, k, W, L, P[n], P[n].clone().sub(P[n - 1]), k.twig * 1.2, k.tip * 1.8)
  } return { b: W.geo(), l: L.geo() };
}
/** a shrub about 1.2 m high and wide */
export function bush(kind, seed) {
  const k = kind === 'bushA' ? { leaf: [.1, .055], per: 11, twig: .2, droop: .1, col: [.085, .15, .04], tip: .4 } : { leaf: [.13, .042], per: 11, twig: .22, droop: .25, col: [.1, .165, .05], tip: .5 }, r = rand(seed * 331 + 7), L = new Leaves(r, k), W = new Wood(), n = 46; for (let i = 0; i < n; i++) { const a = i * GOLD, f = Math.sqrt((i + .5) / n), el = 1.45 - f * 1.05, d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), len = (.62 + r() * .35) * (1.15 - f * .25), P = grow(r, V(Math.cos(a) * f * .12, 0, Math.sin(a) * f * .12), d, len, 4, -.1, .35); W.tube(P, .008, .003, 3); for (let s = .25; s < 1; s += .11) { const [q, v] = along(P, s), z = V(r() - .5, .25, r() - .5).normalize(); twig(r, k, null, L, q, v.clone().multiplyScalar(.6).addScaledVector(z, .9), k.twig * (.7 + r() * .6), s * k.tip) } twig(r, k, null, L, P[4], P[4].clone().sub(P[3]), k.twig, k.tip * 1.5) } return { b: W.geo(), l: L.geo() };
}
