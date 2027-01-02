// Bounced and blocked light at street scale. Buildings are treated as plain boxes; a grid of
// points records how much sky each one sees and how much sunlight bounces to it from walls and
// ground. Six directions are kept per point. No renderer in here.
const N = 96, DIR = []; for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996323; DIR.push([Math.cos(a) * r, y, Math.sin(a) * r]) }
const GROUND = [.3, .285, .26];
export const skyRadiance = (y, warm, o = []) => { const g = Math.sqrt(Math.max(0, y)), w = warm * .7; o[0] = .86 + w * .2 - g * .32; o[1] = .92 - g * .26; o[2] = .99 - w * .24 - g * .14; return o };

/** boxes: {x,z,ux,uz,w,d,h,c}: front-left corner, direction along the front, size, colour. Depth runs to the back. */
export class Bounce {
  constructor(boxes, inside, bounds, cell = 6) {
    this.boxes = boxes; this.cell = cell; const [x0, z0, x1, z1] = bounds, nx = this.nx = Math.min(96, Math.ceil((x1 - x0) / cell) + 1), nz = this.nz = Math.min(96, Math.ceil((z1 - z0) / cell) + 1), ny = this.ny = 8; this.o = [x0, 1.2, z0]; const n = nx * ny * nz;
    this.sky = new Float32Array(n * 18); this.sun = new Float32Array(n * 18); this.ok = new Uint8Array(n); this.pr = [];
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const x = x0 + i * cell, z = z0 + k * cell; if (!inside(x, z)) continue; for (let j = 0; j < ny; j++) { const y = 1.2 + j * cell; if (!boxes.some(b => this.within(b, x, y, z))) this.pr.push([this.ix(i, j, k), x, y, z]) } }
    this.T = new Float32Array(this.pr.length * N); this.B = new Int16Array(this.pr.length * N); this.F = new Uint8Array(this.pr.length * N);
  }
  ix(i, j, k) { return (k * this.ny + j) * this.nx + i }
  within(b, x, y, z) { const a = x - b.x, c = z - b.z, u = a * b.ux + c * b.uz, v = a * b.uz - c * b.ux; return y < b.h && u > -.3 && u < b.w + .3 && v > -.3 && v < b.d + .3 }
  near(x, z, r) { return this.boxes.filter(b => { const cx = b.x + b.ux * b.w / 2 + b.uz * b.d / 2, cz = b.z + b.uz * b.w / 2 - b.ux * b.d / 2; return Math.hypot(cx - x, cz - z) < r + Math.hypot(b.w, b.d) / 2 }) }
  hit(L, x, y, z, d, max = 1e9) { // nearest box along d -> [t, box, face]; face 0 u-,1 u+,2 v-,3 v+,4 top
    let t = max, B = null, F = 0; for (const b of L) {
      const a = x - b.x, c = z - b.z, u = a * b.ux + c * b.uz, v = a * b.uz - c * b.ux, du = d[0] * b.ux + d[2] * b.uz, dv = d[0] * b.uz - d[2] * b.ux;
      let t0 = 0, t1 = t, f = -1, p, q, g; if (Math.abs(du) > 1e-6) { p = -u / du; q = (b.w - u) / du; g = 0; if (p > q) { const s = p; p = q; q = s; g = 1 } if (p > t0) { t0 = p; f = g } if (q < t1) t1 = q } else if (u < 0 || u > b.w) continue;
      if (t0 > t1) continue; if (Math.abs(dv) > 1e-6) { p = -v / dv; q = (b.d - v) / dv; g = 2; if (p > q) { const s = p; p = q; q = s; g = 3 } if (p > t0) { t0 = p; f = g } if (q < t1) t1 = q } else if (v < 0 || v > b.d) continue;
      if (t0 > t1) continue; if (d[1] > 1e-6) { q = (b.h - y) / d[1]; if (q < t1) t1 = q } else if (d[1] < -1e-6) { p = (b.h - y) / d[1]; if (p > t0) { t0 = p; f = 4 } } else if (y > b.h) continue;
      if (t0 <= t1 && f >= 0 && t0 < t) { t = t0; B = b; F = f }
    } this.h = [t, B, F]; return B
  }
  add(A, i, d, r, g, b) { const w = 12.566 / N, k = i * 18; for (let a = 0; a < 3; a++) { const v = d[a] * w; if (v > 0) { A[k + a * 6] += r * v; A[k + a * 6 + 1] += g * v; A[k + a * 6 + 2] += b * v } else { A[k + a * 6 + 3] -= r * v; A[k + a * 6 + 4] -= g * v; A[k + a * 6 + 5] -= b * v } } }
  face(A, x, y, z, n, o) { // light arriving on a surface with normal n, from the nearest grid point
    const c = this.cell, q = (v, m) => Math.max(0, Math.min(m - 1, Math.round(v))), i = this.ix(q((x + n[0] * 3 - this.o[0]) / c, this.nx), q((y + n[1] * 3 - this.o[1]) / c, this.ny), q((z + n[2] * 3 - this.o[2]) / c, this.nz)) * 18; o[0] = o[1] = o[2] = 0;
    for (let a = 0; a < 3; a++) { const w = n[a] * n[a], k = i + a * 6 + (n[a] > 0 ? 0 : 3); o[0] += A[k] * w; o[1] += A[k + 1] * w; o[2] += A[k + 2] * w } return o
  }
  /** everything that does not depend on the sun; run as steps so the page stays responsive */
  *trace() {
    const id = new Map(this.boxes.map((b, i) => [b, i])), pr = this.pr; let L, lx = 1e9, lz; for (let p = 0; p < pr.length; p++) {
      const [, x, y, z] = pr[p]; if (x !== lx || z !== lz) { L = this.near(x, z, 110); lx = x; lz = z } for (let r = 0; r < N; r++) { const d = DIR[r], g = d[1] < -1e-4 ? -y / d[1] : 1e9, b = this.hit(L, x, y, z, d, g), q = p * N + r; if (b) { this.T[q] = this.h[0]; this.B[q] = id.get(b); this.F[q] = this.h[2] } else if (g < 1e8) { this.T[q] = g; this.B[q] = -1 } else this.B[q] = -2 } if (p % 40 === 39) yield
    }
  }
  *light(sun, sunE, warm, skyK) { // sunE: sunlight colour x strength
    const pr = this.pr, c = [], nn = [], e = [], g = []; this.sky.fill(0); for (let p = 0; p < pr.length; p++) for (let r = 0; r < N; r++) if (this.B[p * N + r] === -2) { skyRadiance(DIR[r][1], warm, c); this.add(this.sky, pr[p][0], DIR[r], c[0] * skyK, c[1] * skyK, c[2] * skyK) } this.fill(this.sky); yield;
    const V = this.V = new Uint8Array(pr.length * N); let prev = this.sun.slice().fill(0);
    for (let pass = 0; pass < 3; pass++) { const A = new Float32Array(prev.length); let L, lx = 1e9, lz; for (let p = 0; p < pr.length; p++) { const [i, x, y, z] = pr[p]; if (x !== lx || z !== lz) { L = this.near(x, z, 150); lx = x; lz = z }
      for (let r = 0; r < N; r++) { const q = p * N + r, b = this.B[q]; if (b === -2) continue; const d = DIR[r], t = this.T[q], hx = x + d[0] * t, hy = y + d[1] * t, hz = z + d[2] * t, f = this.F[q], B = b < 0 ? null : this.boxes[b]; if (b < 0 || f === 4) { nn[0] = nn[2] = 0; nn[1] = 1 } else { const s = f & 1 ? 1 : -1; nn[1] = 0; if (f < 2) { nn[0] = B.ux * s; nn[2] = B.uz * s } else { nn[0] = B.uz * s; nn[2] = -B.ux * s } }
        const cs = nn[0] * sun[0] + nn[1] * sun[1] + nn[2] * sun[2]; if (!pass && cs > 0) V[q] = this.hit(L, hx + nn[0] * .05, hy + nn[1] * .05, hz + nn[2] * .05, sun) ? 0 : 1; const k = cs > 0 && V[q] ? cs : 0; this.face(this.sky, hx, hy, hz, nn, e); this.face(prev, hx, hy, hz, nn, g); const al = B ? B.c : GROUND;
        this.add(A, i, d, al[0] * .3183 * (sunE[0] * k + e[0] + g[0]), al[1] * .3183 * (sunE[1] * k + e[1] + g[1]), al[2] * .3183 * (sunE[2] * k + e[2] + g[2])) } if (p % 40 === 39) yield } this.fill(A); prev = A } this.sun = prev;
  }
  /** grid points inside buildings or off the street copy the nearest good one, so edges do not go dark */
  fill(A) {
    const { nx, ny, nz } = this, ok = new Uint8Array(nx * ny * nz); for (const p of this.pr) ok[p[0]] = 1; const D = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
    for (let it = 0; it < 96; it++) { const set = []; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = this.ix(i, j, k); if (ok[c]) continue; let n = 0; for (const [a, b, d] of D) { const I = i + a, J = j + b, K = k + d; if (I < 0 || J < 0 || K < 0 || I >= nx || J >= ny || K >= nz) continue; const s = this.ix(I, J, K); if (!ok[s]) continue; n++; for (let m = 0; m < 18; m++) A[c * 18 + m] += A[s * 18 + m] } if (n) { for (let m = 0; m < 18; m++) A[c * 18 + m] /= n; set.push(c) } } if (!set.length) break; for (const c of set) ok[c] = 1 }
  }
  /** RGBA half-float-friendly volume: six direction slabs stacked in depth */
  pack(A, f) { const { nx, ny, nz } = this, n = nx * ny * nz, o = new (f ? Uint16Array : Float32Array)(n * 6 * 4); for (let s = 0; s < 6; s++) for (let c = 0; c < n; c++) for (let m = 0; m < 3; m++) { const v = A[c * 18 + s * 3 + m]; o[(s * n + c) * 4 + m] = f ? f(v) : v } return o }
}
