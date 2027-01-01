// Pictures of materials: colour, roughness and relief for each entry in matter.js, worked out from a scan or drawn here.
// They tile, keep real sizes, and are ordinary textures, so the live view and path-traced pictures show the same surface.
import * as T from 'three';
import { noise } from './textures.js';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t) };
const sheet = N => { const c = document.createElement('canvas'); c.width = c.height = N; return c };
const tex = (D, N, size, srgb) => { const c = sheet(N); c.getContext('2d').putImageData(D, 0, 0); const o = new T.CanvasTexture(c); o.wrapS = o.wrapT = T.RepeatWrapping; o.repeat.set(1 / size, 1 / size); o.anisotropy = 8; if (srgb) o.colorSpace = T.SRGBColorSpace; return o };

/* ---- from scans ---- */
/** brick: joints are rougher than faces, and paint hides the colour except where it has chipped */
function scanned(a, { scan, paint, joint }) {
  const t = a[scan], N = paint ? 512 : t.image.width, c = sheet(N), x = c.getContext('2d', { willReadFrequently: true }), size = 1 / t.repeat.x; x.drawImage(t.image, 0, 0, N, N); const d = x.getImageData(0, 0, N, N), p = d.data, r = new ImageData(N, N), L = new Float32Array(N * N); let m = 0; for (let i = 0; i < L.length; i++) m += L[i] = p[i * 4] * .3 + p[i * 4 + 1] * .6 + p[i * 4 + 2] * .1; m /= L.length;
  const wave = (i, f, s) => Math.sin(i / N * 6.2832 * f + s), put = (D, i, ...v) => { for (let k = 0; k < 3; k++) D[i * 4 + k] = v[k] ?? v[0]; D[i * 4 + 3] = 255 };
  for (let i = 0; i < L.length; i++) { const u = i % N, v = i / N | 0, q = L[i] / m - 1, patch = wave(u, 2, wave(v, 3, 1) * 1.4) * wave(v, 2, wave(u, 3, 2) * 1.7), chip = paint && patch > .45 && q < -.16 - (1 - patch) * .25; put(r.data, i, Math.max(150, Math.min(255, paint ? chip ? 255 : 205 + q * 90 : 222 + q * 110)));
    if (paint) { const z = chip ? 92 : 246 + Math.max(-38, Math.min(9, q * 70)); put(p, i, z, chip ? z * .86 : z, chip ? z * .78 : z * .99) } else if (joint) { const o = i * 4, k = Math.min(1, Math.max(0, (p[o + 2] - p[o]) / 50)); [184, 226, 226].forEach((w, j) => { p[o + j] += (w * (1 + q * .25) - p[o + j]) * k * .85 }) } }
  return { map: paint || joint ? tex(d, N, size, 1) : t, rough: tex(r, N, size), normal: a[scan + '_n'] };
}

/* ---- drawn ---- */
/** thin branching lines that carry on over the edges of the picture, as darkness 0 to 1 */
function cracks(N, n, len, seed, steep = .5) {
  const c = sheet(N), x = c.getContext('2d', { willReadFrequently: true }); let s = seed; const r = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 1 | 0; s ^= s >>> 13; return (s >>> 0) / 4294967296 }; x.strokeStyle = '#fff'; x.lineCap = 'round';
  const run = (u, v, a, l, w) => { const P = [[u, v]], a0 = a; for (let i = 0; i < l; i++) { a += (r() - .5) * 1.1 + (a0 - a) * .2; u += Math.cos(a) * 7; v += Math.sin(a) * 7; P.push([u, v]); if (w > .6 && r() < .05) run(u, v, a + (r() < .5 ? 1 : -1) * (.6 + r() * .6), l * .4, w * .7) } x.lineWidth = w; x.globalAlpha = cl(w * .8); for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { x.beginPath(); P.forEach(([p, q], i) => x[i ? 'lineTo' : 'moveTo'](p + dx, q + dy)); x.stroke() } };
  for (let i = 0; i < n; i++) run(r() * N, r() * N, r() < steep ? Math.PI / 2 * (r() < .5 ? 1 : -1) : r() * 6.3, len * (.4 + r()), .7 + r() * .8); const d = x.getImageData(0, 0, N, N).data, o = new Float32Array(N * N); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] * d[i * 4 + 3] / 65025; return o;
}
/** f(u, v, i) in metres gives [brightness, warmth, roughness, height in mm, rust]; rust is optional. Everything is relative to the surface's own colour. */
function drawn(N, size, f) {
  const c = new ImageData(N, N), r = new ImageData(N, N), n = new ImageData(N, N), h = new Float32Array(N * N), mm = size * 1000 / N;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const [b, w, q, z, k] = f(x / N * size, (N - 1 - y) / N * size, i), o = i * 4, L = cl(b) * 250; h[i] = z; c.data[o] = L * (1 + w * .5); c.data[o + 1] = L; c.data[o + 2] = L * (1 - w); if (k) { c.data[o] += (128 - c.data[o]) * k; c.data[o + 1] += (74 - c.data[o + 1]) * k; c.data[o + 2] += (44 - c.data[o + 2]) * k } r.data[o] = r.data[o + 1] = r.data[o + 2] = cl(q) * 255; c.data[o + 3] = r.data[o + 3] = 255 }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const R = y * N, dx = (h[R + (x + 1) % N] - h[R + (x + N - 1) % N]) / (2 * mm), dy = (h[(y + N - 1) % N * N + x] - h[(y + 1) % N * N + x]) / (2 * mm), l = 1 / Math.hypot(dx, dy, 1), o = i * 4; n.data[o] = 127.5 - dx * l * 127.5; n.data[o + 1] = 127.5 - dy * l * 127.5; n.data[o + 2] = 127.5 + l * 127.5; n.data[o + 3] = 255 }
  return { map: tex(c, N, size, 1), rough: tex(r, N, size), normal: tex(n, N, size) };
}
const DRAW = {
  /** painted render: trowelled unevenness, hairline cracks, mended patches, paint gone chalky in places */
  plaster(size) {
    const N = 1024, a = noise(N, 5, 1), b = noise(N, 17, 2), c = noise(N, 70, 3), d = noise(N, 330, 4), k = cracks(N, 9, 42, 77), mend = [[.14, .3, .09, .06], [.62, .72, .05, .1], [.82, .18, .11, .045]];
    return drawn(N, size, (u, v, i) => { const x = u / size, y = v / size; let p = 0; for (const [X, Y, w, h] of mend) { const e = Math.max(Math.abs(x - X) / w, Math.abs(y - Y) / h) + (b[i] - .5) * .25; p = Math.max(p, 1 - ss(.94, 1.02, e)) }
      const chalk = ss(.5, .8, a[i] * .7 + b[i] * .3), soil = ss(.58, .85, b[i] * .55 + c[i] * .45), pit = ss(.8, .92, d[i] * .7 + c[i] * .3); return [.93 + (c[i] - .5) * .05 + (d[i] - .5) * .05 + chalk * .05 - soil * .13 - k[i] * .34 - pit * .1 + p * .03, soil * .07 - chalk * .02, .8 + chalk * .14 + (c[i] - .5) * .14 - p * .1 + k[i] * .2, a[i] * 5 + b[i] * 3 + c[i] * .9 * (1 - p * .7) + d[i] * .5 - k[i] * 1.1 - pit * .7 + p * .6] });
  },
  /** painted mouldings, pilasters and sills: brush marks, small chips and grime in the hollows */
  trim(size) {
    const N = 1024, a = noise(N, 6, 11), b = noise(N, 26, 12), c = noise(N, 120, 13), d = noise(N, 400, 14), k = cracks(N, 7, 26, 31, .2);
    return drawn(N, size, (u, v, i) => { const chip = ss(.78, .82, c[i] * .5 + b[i] * .5 + (a[i] - .5) * .14), soil = ss(.52, .85, a[i] * .5 + b[i] * .5), z = d[(i % N >> 3) + (i / N | 0) * N]; return [.94 + (z - .5) * .05 + (d[i] - .5) * .035 - soil * .09 - chip * .14 - k[i] * .18, soil * .05 + chip * .04, .66 + a[i] * .16 + (c[i] - .5) * .16 + chip * .25, b[i] * 1.6 + c[i] * .5 + z * .25 - chip * .5 - k[i] * .7] });
  },
};
const made = new Map();
/** { map, rough, normal } for an entry in matter.js; a holds the loaded scans */
export function skin(a, q) { const id = q.draw ? q.draw + q.size : q.scan + !!q.paint; if (!made.has(id)) made.set(id, q.draw ? DRAW[q.draw](q.size) : scanned(a, q)); return made.get(id) }
