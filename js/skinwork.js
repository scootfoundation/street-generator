// Runs on the page or in a worker (skinworker.js); skins.js is what the rest of the app asks.
// Pictures of materials: colour, roughness and relief for each entry in matter.js, worked out from a scan or drawn here.
// They tile, keep real sizes, and are ordinary textures, so the live view and path-traced pictures show the same surface.
import { noise } from './grain.js';
import { DIRT } from './matter.js';
import { tiltslab, tray } from './retail/skins.js';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t) };
const sheet = N => {
  if (typeof document === 'undefined') return new OffscreenCanvas(N, N);
  const c = document.createElement('canvas');
  c.width = c.height = N;
  return c;
};
const tex = (D, N, size, srgb) => ({ D, N, size, srgb }); // skins.js turns it into a texture

/* ---- from scans ---- */
/** brick: joints are rougher than faces, and paint hides the colour except where it has chipped */
function scanned(a, { scan, paint, joint, vary = 1 }) {
  const t = a[scan], N = paint ? 512 : t.image.width, c = sheet(N), x = c.getContext('2d', { willReadFrequently: true }), size = 1 / t.repeat.x; x.drawImage(t.image, 0, 0, N, N); const d = x.getImageData(0, 0, N, N), p = d.data, r = new ImageData(N, N), L = new Float32Array(N * N); let m = 0; for (let i = 0; i < L.length; i++) m += L[i] = p[i * 4] * .3 + p[i * 4 + 1] * .6 + p[i * 4 + 2] * .1; m /= L.length;
  const wave = (i, f, s) => Math.sin(i / N * 6.2832 * f + s), put = (D, i, ...v) => { for (let k = 0; k < 3; k++) D[i * 4 + k] = v[k] ?? v[0]; D[i * 4 + 3] = 255 };
  for (let i = 0; i < L.length; i++) { const u = i % N, v = i / N | 0, q = L[i] / m - 1, patch = wave(u, 2, wave(v, 3, 1) * 1.4) * wave(v, 2, wave(u, 3, 2) * 1.7), chip = paint && patch > .45 && q < -.16 - (1 - patch) * .25; put(r.data, i, Math.max(150, Math.min(255, paint ? chip ? 255 : 205 + q * 90 : 222 + q * 110)));
    if (paint) { const z = chip ? 92 : 247 - Math.max(-6, Math.min(44, q * 170)); /* the joints of this scan are paler than its bricks, and under paint they are the darker part */ put(p, i, z, chip ? z * .86 : z, chip ? z * .78 : z * .99) } else if (joint) { const o = i * 4, k = Math.min(1, Math.max(0, (p[o + 2] - p[o]) / 50)); [184, 226, 226].forEach((w, j) => { p[o + j] += (w * (1 + q * .25) - p[o + j]) * k * .85 }) } }
  if (!paint && vary > 1) tones(p, N, size, vary);
  return { map: paint || joint || vary > 1 ? tex(d, N, size, 1) : t, rough: tex(r, N, size), normal: a[scan + '_n'] };
}

/** push each brick's own tone away from the average: the picture is averaged over about one brick, and that difference is made larger */
function tones(p, N, size, vary) {
  const H = N >> 1, n = H * H, rx = Math.round(.05 / size * H), ry = Math.round(.014 / size * H), box = (A, r, step, other) => { const o = new Float32Array(n), w = 1 / (2 * r + 1); for (let j = 0; j < H; j++) { let t = 0; for (let i = -r; i <= r; i++) t += A[j * other + (i + H) % H * step]; for (let i = 0; i < H; i++) { o[j * other + i * step] = t * w; t += A[j * other + (i + r + 1) % H * step] - A[j * other + (i - r + H) % H * step] } } return o };
  for (let k = 0; k < 3; k++) { let A = new Float32Array(n), m = 0; for (let i = 0; i < n; i++) m += A[i] = p[((i / H | 0) * 2 * N + i % H * 2) * 4 + k]; m /= n; A = box(box(A, rx, 1, H), ry, H, 1); for (let i = 0; i < N * N; i++) p[i * 4 + k] *= cl(1 + (A[((i / N | 0) >> 1) * H + (i % N >> 1)] / m - 1) * (vary - 1), .45, 1.5) }
}
/** ground: the picture as it is, with joints and cracks lower and rougher than worn faces, read from how dark they are */
function trodden(t) {
  const N = Math.min(1024, t.image.width), c = sheet(N), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(t.image, 0, 0, N, N); const p = x.getImageData(0, 0, N, N).data, at = (X, Y) => { const i = ((Y + N) % N * N + (X + N) % N) * 4; return p[i] * .3 + p[i + 1] * .6 + p[i + 2] * .1 }; let m = 0; for (let i = 0; i < N * N; i++) m += p[i * 4 + 1]; m /= N * N;
  const q = drawn(N, 1 / t.repeat.x, (u, v, i) => { const L = at(i % N, i / N | 0) / m - 1; return [1, 0, .93 - cl(L, -.5, .4) * .4, cl(L, -.6, .5) * 6] }); return { map: t, rough: q.rough, normal: q.normal };
}

/* ---- drawn ---- */
/** thin branching lines that carry on over the edges of the picture, as darkness 0 to 1 */
function cracks(N, n, len, seed, steep = .5) {
  const c = sheet(N), x = c.getContext('2d', { willReadFrequently: true }); let s = seed; const r = () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 1 | 0; s ^= s >>> 13; return (s >>> 0) / 4294967296 }; x.strokeStyle = '#fff'; x.lineCap = 'round';
  const run = (u, v, a, l, w) => { const P = [[u, v]], a0 = a; for (let i = 0; i < l; i++) { a += (r() - .5) * 1.1 + (a0 - a) * .2; u += Math.cos(a) * 7; v += Math.sin(a) * 7; P.push([u, v]); if (w > .6 && r() < .05) run(u, v, a + (r() < .5 ? 1 : -1) * (.6 + r() * .6), l * .4, w * .7) } x.lineWidth = w; x.globalAlpha = cl(w * .8); for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { x.beginPath(); P.forEach(([p, q], i) => x[i ? 'lineTo' : 'moveTo'](p + dx, q + dy)); x.stroke() } };
  for (let i = 0; i < n; i++) run(r() * N, r() * N, r() < steep ? Math.PI / 2 * (r() < .5 ? 1 : -1) : r() * 6.3, len * (.4 + r()), .7 + r() * .8); const d = x.getImageData(0, 0, N, N).data, o = new Float32Array(N * N); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] * d[i * 4 + 3] / 65025; return o;
}
/** the lowest of some heights, and how far it is to the highest */
const span = h => {
  let a = Infinity,
    b = -Infinity;
  for (const v of h) {
    a = Math.min(a, v);
    b = Math.max(b, v);
  }
  return [a, b - a || 1];
};
/** f(u, v, i) in metres gives [brightness or a colour as [r, g, b] from 0 to 255, warmth, roughness, height in mm, rust]; rust is optional. holes: the colour has a fourth number, how much of the surface is left, 0 to 1. Everything is relative to the surface's own colour. */
function drawn(N, size, f, holes) {
  const c = new ImageData(N, N), r = new ImageData(N, N), n = new ImageData(N, N), a = holes && new ImageData(N, N), h = new Float32Array(N * N), mm = size * 1000 / N;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const [b, w, q, z, k] = f(x / N * size, (N - 1 - y) / N * size, i), o = i * 4; h[i] = z; if (a) { const v = cl(b[3]) * 255; a.data[o] = a.data[o + 1] = a.data[o + 2] = v; a.data[o + 3] = 255 } if (b.length) for (let j = 0; j < 3; j++) c.data[o + j] = b[j]; else { const L = cl(b) * 250; c.data[o] = L * (1 + w * .5); c.data[o + 1] = L; c.data[o + 2] = L * (1 - w) } if (k) { c.data[o] += (205 - c.data[o]) * k; c.data[o + 1] += (118 - c.data[o + 1]) * k; c.data[o + 2] += (78 - c.data[o + 2]) * k } r.data[o] = r.data[o + 1] = r.data[o + 2] = cl(q) * 255; c.data[o + 3] = r.data[o + 3] = 255 }
  const [low, deep] = span(h);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const R = y * N, dx = (h[R + (x + 1) % N] - h[R + (x + N - 1) % N]) / (2 * mm), dy = (h[(y + N - 1) % N * N + x] - h[(y + 1) % N * N + x]) / (2 * mm), l = 1 / Math.hypot(dx, dy, 1), o = i * 4; n.data[o] = 127.5 - dx * l * 127.5; n.data[o + 1] = 127.5 - dy * l * 127.5; n.data[o + 2] = (h[i] - low) / deep * 255; n.data[o + 3] = 255 }
  return { map: tex(c, N, size, 1), rough: tex(r, N, size), normal: { ...tex(n, N, size), deep: deep / 1000 }, ...(a && { holes: tex(a, N, size) }) };
}
/** asphalt as [r, g, b, stone] for each point, at N across 8 m. Shared by roads, patches, lanes and lines, so worn paint shows the very road beneath it */
const roads = new Map();
function tarmac(a, N) {
  if (roads.has(N)) return roads.get(N); const c = sheet(N), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(a.road.image, 0, 0, N, N); const p = x.getImageData(0, 0, N, N).data, o = new Float32Array(N * N * 4), big = noise(N, 7, 71), T = [.68, .695, .725]; let s = 12345;
  for (let i = 0; i < N * N; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; let q = Math.imul(s ^ s >>> 15, 2246822519); q ^= q >>> 13; const r = (q >>> 8) / 16777216 /* stirred again: the plain sequence falls into step from row to row and draws short stripes */, stone = r > .9 ? (r - .9) * 10 : 0, pit = r < .14 ? 1 - r / .14 : 0, f = (.92 + (big[i] - .5) * .2) * (1 + stone * .34 - pit * .26); for (let k = 0; k < 3; k++) o[i * 4 + k] = p[i * 4 + k] * T[k] * f; o[i * 4 + 3] = stone - pit * .5 } roads.set(N, o); return o;
}
const RGB = [0, 0, 0, 1], wears = {};
/** where paint goes first, 0 to 1: the same for every colour, so it is worked out once for lines and once for lanes */
const worn = (N, line) => wears[line || 0] ||= (() => { const b = noise(N, 9, 61), c = noise(N, 52, 62), d = noise(N, 300, 63), e = noise(N, 128, 64), k = line ? cracks(N, 46, 22, 91, .5) : cracks(N, 10, 40, 17), w = new Float32Array(N * N); for (let i = 0; i < w.length; i++) w[i] = b[i] * .2 + e[i % N + (i / N >> 4) * N] * .22 + c[i] * .22 + d[i] * .3 + k[i] * .2; return { w, b, c, d } })();
const DRAW = {
  /** warning tiles: 300 mm square, five domes each way, grey where feet and wheels have rubbed the colour off the tops, dirt between */
  domes(size, { coat, age }) {
    const N = 512, a = noise(N, 3, 111), b = noise(N, 18, 112), d = noise(N, 200, 113), P = size / 10;
    return drawn(N, size, (u, v, i) => { const x = (u / P % 1 - .5) * P * 1000, y = (v / P % 1 - .5) * P * 1000, r = Math.hypot(x, y), dome = 1 - ss(11, 17.5, r), foot = ss(15, 18, r) * (1 - ss(18, 25, r)), j = Math.min(u % .3, .3 - u % .3, v % .3, .3 - v % .3) * 1000, gap = 1 - ss(1, 2.6, j), soil = ss(.35, .75, a[i] * .5 + b[i] * .5), rub = dome * ss(.42, .62, b[i] * .5 + d[i] * .3 + a[i] * .2) * .25 * age, k = (.9 + (d[i] - .5) * .16) * (1 - foot * (.16 + soil * .3 * DIRT) * age) * (1 - (1 - dome) * soil * .22 * DIRT) * (1 - gap * .45);
      for (let q = 0; q < 3; q++) RGB[q] = (coat[q] * (1 - rub) + [150, 146, 138][q] * rub) * k; return [RGB, 0, .82 - dome * .16 + soil * .1, dome * 5 + d[i] * .25 - gap * 2] });
  },
  /** sawn stone paving in courses, each half a stone along from the last: flat faces that differ a little in tone, tight sanded joints, grey-brown marks where people walk */
  sawn(size, { stone: [long, deep], coat, spread }) {
    const N = 1024;
    const [a, b, c, d] = [noise(N, 3, 141), noise(N, 20, 142), noise(N, 120, 143), noise(N, 420, 144)];
    const cols = Math.round(size / long);
    const lot = (i, j, k) => Math.abs(Math.sin(i * 53.7 + j * 19.3 + k * 11.9 + 2) * 5273.1) % 1;
    return drawn(N, size, (u, v, i) => {
      const row = (v / deep) | 0;
      const x = u / long + (row % 2) * .5;
      const col = (x | 0) % cols;
      const near = Math.min(x % 1, 1 - (x % 1)) * long * 1000; // mm in from the end, and then from the side
      const edge = Math.min(near, Math.min((v / deep) % 1, 1 - ((v / deep) % 1)) * deep * 1000);
      const face = ss(1.5, 4, edge);
      const soil = ss(.5, .85, a[i] * .6 + b[i] * .4);
      const tone = (1 + (lot(col, row, 1) - .5) * spread * 2 + (d[i] - .5) * .2 + (c[i] - .5) * .08 + (a[i] - .5) * .08) * (1 - soil * .12 * DIRT);
      const joint = .5 + (b[i] - .5) * .2;
      const warm = (lot(col, row, 2) - .5) * .03 + soil * .02;
      for (let q = 0; q < 3; q++) RGB[q] = coat[q] * (tone * face + joint * (1 - face)) * (1 + warm * (1 - q));
      return [RGB, 0, .84 + (c[i] - .5) * .1 - face * .06, face * 1.5 + (lot(col, row, 3) - .5) * .8 * face + d[i] * .25];
    });
  },
  /** setts: each a little different in tone and height, worn round at the edges, with dirt and sand in the joints, oil and a few cracked or replaced ones */
  setts(size) {
    const N = 1024, a = noise(N, 4, 101), b = noise(N, 24, 102), c = noise(N, 110, 103), d = noise(N, 400, 104), R = (x, y, k) => { let h = Math.imul(x * 374761 + y * 668265 + k * 9176 | 0, 1274126177); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296 };
    return drawn(N, size, (u, v, i) => { const y = v / size * 32, J = Math.floor(y), x = u / size * 16 + (J % 2) * .5, I = Math.floor(x) % 16, r = k => R(I, J, k), X = (x - Math.floor(x)) * 225, Y = (y - J) * 112.5, near = Math.min(X, 225 - X, Y, 112.5 - Y) + (c[i] - .5) * 7 + (b[i] - .5) * 3, f = ss(1.6, 5, near), worn = ss(4, 16, near), fresh = r(1) > .955, old = r(2);
      const sand = ss(.5, .68, a[i] * .6 + b[i] * .4), soil = ss(.45, .78, a[(i + N * 300) % (N * N)] * .55 + b[i] * .45), crack = r(3) > .97 ? ss(3, 1, Math.abs(X - 70 - r(4) * 85 + (b[i] - .5) * 60)) : 0, pit = ss(.72, .84, c[i] * .5 + d[i] * .5);
      const t = (fresh ? 1.1 : .9 + old * .18) * (1 + (d[i] - .5) * .24 + (c[i] - .5) * .12) * (1 - (1 - worn) * .2) * (1 - soil * .2 * DIRT) * (1 - pit * .12) * (1 - crack * .35), w = (r(5) - .5) * .06 + soil * .03 * DIRT, j = .33 + sand * .08 + (d[i] - .5) * .1; return [(t * .54) * f + j * (1 - f), .02 + w * f, .9 - worn * .2 + (c[i] - .5) * .12, f * 3.2 + worn * 1.1 + r(6) * 1.2 + c[i] * .7 + d[i] * .35 - pit * .5 - crack * 1.5] });
  },
  /** worn asphalt: the scan, with the stones in it showing as light and dark grit */
  asphalt(size, q, a) { const N = 1536, A = tarmac(a, N); return drawn(N, size, (u, v, i) => [(RGB[0] = A[i * 4], RGB[1] = A[i * 4 + 1], RGB[2] = A[i * 4 + 2], RGB), 0, .86 - A[i * 4 + 3] * .12, A[i * 4 + 1] * .03 + A[i * 4 + 3] * 1.6]) },
  /** an asphalt footpath: fine stones rolled flat and bleached by the sun, with broad faint unevenness and a few hair cracks. No wheel marks, so not the road's scan */
  seal(size) {
    const N = 1024, a = noise(N, 3, 121), b = noise(N, 22, 122), c = noise(N, 130, 123), d = noise(N, 420, 124), k = cracks(N, 5, 26, 127, .3);
    return drawn(N, size, (u, v, i) => {
      const stone = ss(.66, .86, d[i]), pit = ss(.34, .16, d[i]);
      const t = 80 * (1 + (a[i] - .5) * .14 + (b[i] - .5) * .1 + (c[i] - .5) * .16) * (1 + stone * .26 - pit * .24) * (1 - k[i] * .35);
      RGB[0] = t; RGB[1] = t * 1.003; RGB[2] = t * 1.01;
      return [RGB, 0, .92 - stone * .1, c[i] * .5 + stone * .9 - pit * .7 - k[i] * 1.5];
    });
  },
  /** paint or a coloured surface over that same asphalt. Lines are cut through where they have worn away, so whatever they cross shows, be it asphalt, a patch or paving: first lost off the tops of the stones, then in flakes drawn out along the line of travel. Lines also craze */
  coated(size, { coat, gone, line, age }, a) {
    const N = 1024, A = tarmac(a, N), { w, b, c, d } = worn(N, line), t = .66 - gone * age * .5;
    return drawn(N, size, (u, v, i) => { const g = A[i * 4 + 3], q = w[i] + Math.max(0, g) * .09, m = (1 - ss(t, t + .05, q)) * (1 - ss(t - .2, t, q) * .34), k = .84 + A[i * 4 + 1] / 105 * .16 + (b[i] - .5) * .14 + (d[i] - .5) * .1; const f = line ? 1 - ss(t - .2, t, q) * .3 : m; for (let j = 0; j < 3; j++) RGB[j] = line ? coat[j] * k * f : A[i * 4 + j] * (1 - m) + coat[j] * k * m; RGB[3] = 1 - ss(t, t + .05, q); return [RGB, 0, .86 - m * .14 + (c[i] - .5) * .1, A[i * 4 + 1] * .03 + g * 1.4 * (1 - m * .5) + m * (line ? 1.6 : .8)] }, line);
  },
  /** painted render: trowelled unevenness, hairline cracks, mended patches, paint gone chalky in places */
  plaster(size) {
    const N = 1024, a = noise(N, 5, 1), b = noise(N, 17, 2), c = noise(N, 70, 3), d = noise(N, 330, 4), k = cracks(N, 9, 42, 77), mend = [[.14, .3, .09, .06], [.62, .72, .05, .1], [.82, .18, .11, .045]];
    return drawn(N, size, (u, v, i) => { const x = u / size, y = v / size; let p = 0; for (const [X, Y, w, h] of mend) { const e = Math.max(Math.abs(x - X) / w, Math.abs(y - Y) / h) + (b[i] - .5) * .25; p = Math.max(p, 1 - ss(.94, 1.02, e)) }
      const chalk = ss(.5, .8, a[i] * .7 + b[i] * .3), soil = ss(.58, .85, b[i] * .55 + c[i] * .45), pit = ss(.8, .92, d[i] * .7 + c[i] * .3); return [.91 + (b[i] - .5) * .1 + (c[i] - .5) * .09 + (d[i] - .5) * .06 + chalk * .05 - soil * .05 - k[i] * .3 - pit * .12 + p * .05, soil * .035 - chalk * .02, .8 + chalk * .14 + (c[i] - .5) * .14 - p * .1 + k[i] * .2, a[i] * 14 + b[i] * 10 + c[i] * 2.4 * (1 - p * .7) + d[i] * .4 - k[i] * 1.4 - pit * .6 + p * 1.2] });
  },
  /** painted mouldings, pilasters and sills: brush marks, small chips and grime in the hollows */
  // nearly smooth: sun that skims a pilaster turns even 3 mm of unevenness into pebbledash
  trim(size) {
    const N = 1024, a = noise(N, 6, 11), b = noise(N, 26, 12), c = noise(N, 120, 13), d = noise(N, 400, 14), k = cracks(N, 7, 26, 31, .2);
    return drawn(N, size, (u, v, i) => { const chip = ss(.78, .82, c[i] * .5 + b[i] * .5 + (a[i] - .5) * .14), soil = ss(.52, .85, a[i] * .5 + b[i] * .5), z = d[(i % N >> 3) + (i / N | 0) * N]; return [.92 + (b[i] - .5) * .07 + (c[i] - .5) * .06 + (z - .5) * .05 + (d[i] - .5) * .035 - soil * .035 - chip * .07 - k[i] * .14, soil * .02 + chip * .03, .66 + a[i] * .16 + (c[i] - .5) * .16 + chip * .25, a[i] * 3 + b[i] * 1.5 + c[i] * .3 + z * .25 - chip * .5 - k[i] * .7] });
  },
  /** concrete cast in panels: pores, tie holes, water stains below the joints */
  precast(size) {
    const N = 1024, a = noise(N, 4, 21), b = noise(N, 22, 22), c = noise(N, 90, 23), d = noise(N, 380, 24), e = noise(N, 48, 25);
    return drawn(N, size, (u, v, i) => { const ju = Math.min(u, size - u), jv = Math.min(v, size - v), j = 1 - ss(.006, .014, Math.min(ju, jv)), hole = [.2, .8].some(X => [.2, .8].some(Y => Math.hypot(u / size - X, v / size - Y) * size < .022)) ? 1 : 0, run = ss(.5, .8, e[Math.min(N - 1, (i % N)) + (i / N >> 4) * N]) * ss(1.6, 0, size - v), pore = ss(.8, .9, d[i] * .75 + c[i] * .25); return [.88 + (a[i] - .5) * .16 + (b[i] - .5) * .09 + (c[i] - .5) * .05 - j * .5 - hole * .4 - run * .15 - pore * .13, run * .05 + (a[i] - .5) * .04, .84 + (b[i] - .5) * .2, b[i] * 2 + c[i] * .7 - j * 9 - hole * 9 - pore * 1.4] });
  },
  /** weatherboards: each lower edge stands proud of the board below and shades it; grime gathers under the laps */
  boards(size) {
    const N = 1024, n = 16, a = noise(N, 6, 41), b = noise(N, 30, 42), c = noise(N, 200, 43), g = noise(N, 128, 44), lot = k => Math.abs(Math.sin(k * 91.7) * 4375.5) % 1;
    return drawn(N, size, (u, v, i) => { const y = v / size * n, k = y | 0, t = y - k, x = i % N, end = Math.abs(((u / size + lot(k)) % .5) - .25) * size < .002 ? 1 : 0, grain = g[x + ((y * 23 | 0) % N) * N] * .6 + c[i] * .4, lap = ss(.9, .955, t), soil = ss(.55, .95, t) * ss(.4, .8, b[i]), flake = ss(.79, .83, c[i] * .35 + b[i] * .45 + a[i] * .2); return [.93 + (lot(k + 7) - .5) * .05 + (grain - .5) * .05 - lap * .42 - soil * .14 - end * .3 - flake * .2, soil * .05 + flake * .08, .74 + (a[i] - .5) * .2 + (grain - .5) * .14, (1 - t) * 13 + grain * .5 - end * 2 - flake * .5] });
  },
  /** glazed tiles: each fired a little differently and set a little out of true, so they catch the light one by one; joints are dull and darker */
  tiles(size) {
    const N = 1024, cols = 6, rows = 12, a = noise(N, 9, 61), b = noise(N, 90, 62), d = noise(N, 300, 63);
    const lot = (i, j, k) => Math.abs(Math.sin(i * 41.3 + j * 17.9 + k * 7.7 + 1) * 6173.3) % 1;
    const w = size / cols, t = size / rows;
    return drawn(N, size, (u, v, i) => {
      const r = v / t | 0, x0 = u / w + (r % 2) * .5, c = (x0 | 0) % cols;
      const x = (x0 % 1 - .5) * w, y = (v / t % 1 - .5) * t;
      const edge = Math.min(w / 2 - Math.abs(x), t / 2 - Math.abs(y)); // metres in from the side of the tile
      const chipped = lot(c, r, 5) > .965 ? ss(.02, .012, Math.hypot(w / 2 - Math.abs(x), t / 2 - Math.abs(y)) + (b[i] - .5) * .01) : 0;
      const face = ss(.0012, .0022, edge), round = ss(.006, .0015, edge), pool = ss(.3, .8, a[i]);
      const tone = .84 + lot(c, r, 1) * .13 + pool * .04 - round * .1 - chipped * .12 + (d[i] - .5) * .03;
      const tilt = (lot(c, r, 2) - .5) * x * 9 + (lot(c, r, 3) - .5) * y * 14; // mm
      return [tone * face + (.5 + (b[i] - .5) * .2) * (1 - face), (lot(c, r, 4) - .5) * .06 * face, (.13 + (b[i] - .5) * .06 + chipped * .6) * face + .88 * (1 - face), face * (1.6 - round * .7 + tilt + (a[i] - .5) * .25) - chipped * .5];
    });
  },
  /** painted tongue and groove boards: even paint, a groove at each join, and a board end here and there */
  lining(size) {
    const N = 1024, n = 12, a = noise(N, 5, 71), b = noise(N, 28, 72), c = noise(N, 220, 73);
    const lot = k => Math.abs(Math.sin(k * 77.1 + 2) * 5381.7) % 1;
    return drawn(N, size, (u, v, i) => {
      const y = v / size * n, k = y | 0, t = Math.abs(y - k - .5) * 2, groove = ss(.93, .985, t);
      const end = Math.abs(u / size - lot(k)) * size < .0015 ? 1 : 0, grain = c[(i % N >> 4) + (i / N | 0) * N];
      return [.94 + (lot(k + 5) - .5) * .05 + (grain - .5) * .04 + (a[i] - .5) * .03 - groove * .36 - end * .25, 0, .56 + (b[i] - .5) * .16 + (grain - .5) * .1, (grain - .5) * .35 - groove * 3.5 - end * 1.5 + (lot(k + 9) - .5) * .6];
    });
  },
  /** mown grass: blades too fine to see one by one, tufts, clover and dry straw. Brings its own colour */
  turf(size) {
    const N = 1024, a = noise(N, 4, 81), b = noise(N, 22, 82), c = noise(N, 120, 83), d = noise(N, 420, 84), e = noise(N, 60, 85);
    return drawn(N, size, (u, v, i) => {
      const blade = d[i] * .6 + c[i] * .4, tuft = ss(.5, .8, b[i]), dry = ss(.55, .8, a[i] * .6 + e[i] * .4), clover = ss(.62, .72, e[i] * .7 + c[i] * .3) * (1 - dry);
      const k = .53 + blade * .7 - tuft * .1, mix3 = (p, q, t) => p.map((w, j) => w + (q[j] - w) * t);
      const col = mix3(mix3([94, 114, 58], [132, 130, 80], dry * .75), [74, 102, 54], clover * .6);
      return [col.map(w => w * k), 0, .93, blade * 9 + tuft * 12];
    });
  },
  /** roof tiles in courses 330 mm deep: a rounded roll and a flat pan, each lower edge over the tile below, lichen where it stays damp */
  pantile(size) {
    const N = 1024, n = 10, m = 11, a = noise(N, 6, 91), b = noise(N, 40, 92), c = noise(N, 200, 93);
    const lot = (i, j) => Math.abs(Math.sin(i * 31.7 + j * 57.1 + 3) * 7919.3) % 1;
    return drawn(N, size, (u, v, i) => {
      const y = v / size * n, r = y | 0, t = y - r, x = u / size * m, k = x | 0, f = x - k;
      const roll = Math.sin(f * 6.2832) * .5 + .5, lap = ss(.1, .0, t), moss = ss(.62, .82, a[i] * .5 + b[i] * .5), side = ss(.035, .0, Math.min(f, 1 - f));
      const tone = .86 + (lot(r, k) - .5) * .12 + roll * .07 - lap * .42 - side * .12 + (c[i] - .5) * .1 - moss * .12;
      return [tone, moss * -.02 + (a[i] - .5) * .04, .78 + c[i] * .15, roll * 16 + (1 - t) * 14 - side * 3 + (c[i] - .5) * .8];
    });
  },
  tiltslab: size => tiltslab({ noise, ss, drawn }, size),
  tray: size => tray({ noise, ss, drawn }, size),
  iron(size) { return metal(size, 40) },
  sheet(size) { return metal(size, 0) },
};
/** painted or galvanised roofing in sheets 0.76 m wide: each faded differently, rust at the laps and around the screws */
function metal(size, ribs) {
  const N = 1024, a = noise(N, 7, 51), b = noise(N, 34, 52), c = noise(N, 150, 53), lot = k => Math.abs(Math.sin(k * 57.3 + 1) * 9731.7) % 1;
  return drawn(N, size, (u, v, i) => { const s = u / size * 4, k = s | 0, e = Math.min(s - k, 1 - s + k) * .76, lay = (v + lot(k) * 1.2) % size, lap = ss(.02, .004, Math.min(lay, size - lay)), su = ((u / .152) % 1 - .5) * .152, sv = ((v / .76) % 1 - .5) * .76, screw = Math.hypot(su, sv), worn = a[i] * .5 + b[i] * .35 + c[i] * .15;
    const rust = ss(.7, .9, worn + ss(.35, 0, lay) * .2 + ss(.06, 0, e) * .09 + ss(.03, .008, screw) * .22 + lot(k + 3) * .06), wave = ribs ? Math.sin(u / size * ribs * 6.2832) : 0; return [.86 + (lot(k) - .5) * .12 + (b[i] - .5) * .1 + wave * .05 - lap * .3 - (screw < .006 ? .3 : 0), 0, .52 + b[i] * .2 + rust * .35, wave * 9 + (c[i] - .5) * .4 - lap * 1, ribs ? rust * .7 : 0] }); // where the ribs are real, the builder colours the rust itself
}
/** two entries of matter.js with the same id have the same pictures */
export const skinId = q => q.draw ? q.draw + q.size + (q.coat || q.draw === 'setts' ? q.coat + 'x' + q.age : '') : q.scan + !!q.paint;
/** the pictures for an entry in matter.js. a: the loaded scans, t: the textures drawn in textures.js, each with its image and repeat */
export const pictures = (a, q, t) => q.draw ? DRAW[q.draw](q.size, q, a) : q.lies ? trodden(a[q.scan]?.image && q.scan !== 'conc' ? a[q.scan] : t[q.scan]) : scanned(a, q);
