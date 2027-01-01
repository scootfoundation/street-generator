// Path-traced still: turns the live scene into plain meshes and materials, lights it with one physical
// sun and sky, and follows light from surface to surface. Needs WebGPU; loaded only when a render starts.
import * as T from 'three';
import { WebGPURenderer, WebGPUPathTracer, loadDenoiser } from '../vendor/pathtracer.js';

/* ---- sky: light scattered by air and haze on its way through the atmosphere ---- */
const RE = 6360e3, RA = 6420e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], OZ = [.65e-6, 1.881e-6, .085e-6];
const top = (y, dy) => { const b = y * dy, c = y * y - RA * RA; return -b + Math.sqrt(Math.max(0, b * b - c)) };
function depth(h, mu, haze) { // optical depth from height h along a direction with cosine mu
  const y = RE + h, l = top(y, mu), n = 12, o = [0, 0]; for (let i = 0; i < n; i++) { const t = (i + .5) / n * l, q = Math.sqrt(y * y + t * t + 2 * y * t * mu) - RE; o[0] += Math.exp(-q / 8000); o[1] += Math.exp(-q / 1200) } return [o[0] * l / n, o[1] * l / n] }
const pass = (d, haze) => [0, 1, 2].map(k => Math.exp(-(BR[k] * d[0] + OZ[k] * d[0] * .9 + 4.4e-6 * haze * d[1])));
export function sky({ sun, haze = 2.5, size = 3.5, strength = .5, w = 1024 }) {
  const h = w / 2, D = new Float32Array(w * h * 4), s = new T.Vector3(...sun).normalize(), g = .76, E = 20, sunT = pass(depth(10, Math.max(.01, s.y), haze), haze), r = size * Math.PI / 360, om = 2 * Math.PI * (1 - Math.cos(r)), d = new T.Vector3(), W2 = w / 8, H2 = h / 8, lo = new Float32Array(W2 * (H2 + 1) * 3);
  const at = (o, i) => { const mu = Math.max(.004, d.y), y = RE + 10, l = top(y, mu), c = d.dot(s), pr = .0597 * (1 + c * c), pm = .0796 * (1 - g * g) * 1.5 * (1 + c * c) / ((2 + g * g) * (1 + g * g - 2 * g * c) ** 1.5) * 2; let a = 0, b = 0; const n = 20, S = [0, 0, 0];
    for (let q = 0; q < n; q++) { const t0 = (q / n) ** 2 * l, t1 = ((q + 1) / n) ** 2 * l, t = (t0 + t1) / 2, dt = t1 - t0, ht = Math.sqrt(y * y + t * t + 2 * y * t * mu) - RE, er = Math.exp(-ht / 8000) * dt, em = Math.exp(-ht / 1200) * dt; a += er / 2; b += em / 2; const x = (t * mu + y) / (RE + ht), ms = Math.max(-.05, x * s.y + Math.sqrt(1 - Math.min(1, x * x)) * 0), ds = depth(ht, ms, haze), tr = pass([a + ds[0], b + ds[1]], haze); for (let k = 0; k < 3; k++) S[k] += tr[k] * (BR[k] * er * (pr + .035) + 4e-6 * haze * em * (pm + .03)); a += er / 2; b += em / 2 }
    for (let k = 0; k < 3; k++) o[i + k] = S[k] * E };
  for (let j = 0; j <= H2; j++) for (let i = 0; i < W2; i++) { const th = Math.min(.499, j / H2) * Math.PI, ph = (i / W2) * 2 * Math.PI; d.set(Math.cos(ph - Math.PI) * Math.sin(th), Math.cos(th), Math.sin(ph - Math.PI) * Math.sin(th)); if (j <= H2 / 2) at(lo, (j * W2 + i) * 3) }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const th = (j + .5) / h * Math.PI, ph = (i + .5) / w * 2 * Math.PI, o = ((h - 1 - j) * w + i) * 4; d.set(Math.cos(ph - Math.PI) * Math.sin(th), Math.cos(th), Math.sin(ph - Math.PI) * Math.sin(th)); const fy = Math.min(H2 / 2 - .001, (j + .5) / 8), y0 = fy | 0, v = fy - y0, fx = (i + .5) / 8, x0 = fx | 0, u = fx - x0, x1 = (x0 + 1) % W2;
    for (let k = 0; k < 3; k++) { const q = (x, y) => lo[(y * W2 + x % W2) * 3 + k]; let c = (q(x0, y0) * (1 - u) + q(x1, y0) * u) * (1 - v) + (q(x0, y0 + 1) * (1 - u) + q(x1, y0 + 1) * u) * v; if (d.y < 0) c *= .35; if (d.angleTo(s) < r) c += E * sunT[k] * strength / om; D[o + k] = c } D[o + 3] = 1 }
  const t = new T.DataTexture(D, w, h, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t;
}

/* ---- scene ---- */
const f32 = a => { const r = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) r[i * a.itemSize + k] = a.getComponent(i, k); return r };
const EARTH = /^(flags|plaza|white|pavers|kerb)$/, ROAD = /^(asphalt|bike|bus|tactile)$/;
export function traceScene(v) {
  const S = new T.Scene(), M = new Map(), G = new Map(), tex = new Map();
  const map = t => { if (!t) return null; if (!tex.has(t)) { const c = t.clone(); c.needsUpdate = true; tex.set(t, c) } return tex.get(t) };
  const mat = (m, k) => { if (M.has(k)) return M.get(k); const q = new T.MeshPhysicalMaterial({ color: m.color, map: map(m.map), roughness: Math.max(.05, m.roughness), metalness: m.metalness, vertexColors: m.vertexColors, side: k === 'blade' ? T.FrontSide : T.DoubleSide }); if (m.normalMap) { q.normalMap = map(m.normalMap); q.normalScale.copy(m.normalScale) }
    if (EARTH.test(k)) q.color.multiplyScalar(.62); else if (ROAD.test(k)) q.color.multiplyScalar(.8); if (/^(paint|prius)$/.test(k)) { q.clearcoat = 1; q.clearcoatRoughness = .06 }
    if (/^leaf/.test(k)) { q.alphaTest = .4; q.roughness = .6; q.specularIntensity = .4; q.color.set(.95, .88, .72) } else if (m.alphaTest) q.alphaTest = .5; if (m.transparent) { q.transparent = true; q.opacity = m.opacity } M.set(k, q); return q };
  const geo = (g, fn, key = '') => { const id = g.uuid + key; if (G.has(id)) return G.get(id); const r = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) { const a = g.attributes[k]; if (a) { let d = f32(a), n = a.itemSize; if (k === 'color' && n === 3) { const e = new Float32Array(a.count * 4).fill(1); for (let i = 0; i < a.count; i++) e.set(d.subarray(i * 3, i * 3 + 3), i * 4); d = e; n = 4 } r.setAttribute(k, new T.BufferAttribute(d, n)) } } if (!r.attributes.color) r.setAttribute('color', new T.BufferAttribute(new Float32Array(r.attributes.position.count * 4).fill(1), 4)); r.setIndex(new T.BufferAttribute(Uint32Array.from(g.index ? g.index.array : [...Array(g.attributes.position.count).keys()]), 1)); fn?.(r); G.set(id, r); return r };
  const inst = (g, m, A, n, C) => { const q = new T.InstancedMesh(g, m, n); q.instanceMatrix.array.set(A.subarray ? A.subarray(0, n * 16) : A); if (C) q.instanceColor = new T.InstancedBufferAttribute(new Float32Array(C.buffer ? C.subarray(0, n * 3) : C), 3); S.add(q); return q };
  const from = S.userData.from = [];
  const list = []; v.world.traverse(m => { if (m.isMesh && m.visible && !v.crowd.some(c => c.im === m)) list.push(m) }); v.signT ||= {};
  for (const m of list) { const k = m.material.name_ || 'gnd'; if (!m.isInstancedMesh) { S.add(new T.Mesh(geo(m.geometry), mat(m.material, k))); continue } const n = m.count; if (!n) continue; const A = m.instanceMatrix.array, C = m.instanceColor?.array, cell = m.geometry.attributes.aCell;
    if (!cell) { from.push([inst(geo(m.geometry), mat(m.material, k), A, n, C), A]); continue }
    const by = new Map(), kind = /cell(\d)(true)?/.exec(m.material.customProgramCacheKey?.() || ''), N = k === 'shopglass' ? 2 : +(kind?.[1] || 4), ink = !!kind?.[2]; for (let i = 0; i < n; i++) { const c = cell.getX(i), id = c + (ink ? '|' + [...C.subarray(i * 3, i * 3 + 3)].map(x => x.toFixed(3)) : ''); (by.get(id) || by.set(id, []).get(id)).push(i) }
    for (const [id, ix] of by) { const c = +String(id).split('|')[0]; let g = geo(m.geometry, r => { const u = r.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (c % N + Math.min(.99, Math.max(.01, u.getX(i)))) / N, (N - 1 - Math.floor(c / N) + Math.min(.99, Math.max(.01, u.getY(i)))) / N) }, 'c' + k + c); const a = new Float32Array(ix.length * 16), cc = ink ? null : C && new Float32Array(ix.length * 3); ix.forEach((i, j) => { a.set(A.subarray(i * 16, i * 16 + 16), j * 16); cc?.set(C.subarray(i * 3, i * 3 + 3), j * 3) });
      let q; if (ink) { const col = id.split('|')[1], key = k + id; if (!M.has(key)) { const i = m.material.map.image, e = document.createElement('canvas'), sw = i.width / N, sh = i.height / N, z = Math.min(1, 640 / Math.max(sw, sh)), w = e.width = sw * z | 0, h = e.height = sh * z | 0, x = e.getContext('2d', { willReadFrequently: true }); x.drawImage(i, c % N * sw, Math.floor(c / N) * sh, sw, sh, 0, 0, w, h); const im = x.getImageData(0, 0, w, h), p = im.data, rgb = col.split(',').map(Number), lu = rgb[0] * .3 + rgb[1] * .6 + rgb[2] * .1, o = new T.Color(...rgb).convertLinearToSRGB().toArray().map(x => x * 255), f = lu > .3 ? [45, 45, 45] : [246, 244, 235]; for (let y = 0; y < p.length; y += 4) { const t = p[y] / 255; for (let b = 0; b < 3; b++) p[y + b] = o[b] + (f[b] - o[b]) * t } x.putImageData(im, 0, 0); const t = new T.CanvasTexture(e); t.colorSpace = T.SRGBColorSpace; M.set(key, new T.MeshPhysicalMaterial({ map: t, roughness: .5, side: T.FrontSide })) } q = M.get(key); g = geo(m.geometry) }
      else { q = mat(m.material, k); if (k === 'shopglass') { q.emissive.set(1, 1, 1); q.emissiveMap = q.map; q.emissiveIntensity = .5 } } inst(g, q, a, ix.length, cc) } }
  for (const c of v.crowd) { const n = c.im?.count; if (!n) continue; const V = c.p.m.v, P = c.p.pt.image.data, N = c.p.nt.image.data, A = c.im.instanceMatrix.array, pos = new Map(), m = mat(c.p.mat, 'p' + c.p.m.n); // everyone in the same pose shares a shape
    for (let i = 0; i < n; i++) { const f0 = c.f.getX(i), f1 = c.f.getY(i), t = Math.round(c.f.getZ(i) * 4) / 4, k = f0 + ',' + f1 + ',' + t; (pos.get(k) || pos.set(k, []).get(k)).push(i) }
    for (const [k, ix] of pos) { const [f0, f1, t] = k.split(',').map(Number), p = new Float32Array(V * 3), nn = new Float32Array(V * 3); for (let j = 0; j < V; j++) for (let r = 0; r < 3; r++) { const a = P[(f0 * V + j) * 4 + r]; p[j * 3 + r] = a + (P[(f1 * V + j) * 4 + r] - a) * t; nn[j * 3 + r] = N[(f0 * V + j) * 4 + r] / 127 } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nn, 3)); g.setAttribute('uv', new T.BufferAttribute(f32(c.p.g.attributes.uv), 2)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(V * 4).fill(1), 4)); g.setIndex(new T.BufferAttribute(Uint32Array.from(c.p.g.index.array), 1)); const a = new Float32Array(ix.length * 16); ix.forEach((i, j) => a.set(A.subarray(i * 16, i * 16 + 16), j * 16)); from.push([inst(g, m, a, ix.length), A, ix]) } }
  return S;
}

/** film response: AgX-like shoulder in scene light, then a little contrast and colour */
function develop(px, W, H, { exposure = 1, haze } = {}) {
  const o = new ImageData(W, H), d = o.data, M = [[.8424, .0784, .0792], [.0423, .8786, .0791], [.0424, .0784, .8792]], I = [[1.1969, -.098, -.099], [-.0529, 1.1519, -.0989], [-.053, -.098, 1.1511]], f = x => { const a = x * x, b = a * a; return 15.5 * b * a - 40.14 * b * x + 31.96 * b - 6.868 * a * x + .4298 * a + .1191 * x - .00232 }, c = [0, 0, 0];
  for (let i = 0; i < W * H; i++) { const r = px[i * 4] * exposure, g = px[i * 4 + 1] * exposure, b = px[i * 4 + 2] * exposure; for (let k = 0; k < 3; k++) { const v = Math.max(1e-10, M[k][0] * r + M[k][1] * g + M[k][2] * b); c[k] = f(Math.min(1, Math.max(0, (Math.log2(v) + 12.47393) / 16.5))) } const l = c[0] * .2126 + c[1] * .7152 + c[2] * .0722; for (let k = 0; k < 3; k++) c[k] = l + (Math.max(0, c[k]) ** 1.12 - l) * 1.15; for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(1, Math.max(0, I[k][0] * c[0] + I[k][1] * c[1] + I[k][2] * c[2])) * 255; d[i * 4 + 3] = 255 }
  return o;
}

/** can this browser path trace? */
export const able = async () => { try { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); return !!a && !a.info?.isFallbackAdapter } catch { return false } };

/** put everything that moves where the live view has it now */
function follow(S) { let c = 0; for (const [q, A, ix] of S.userData.from) { const a = q.instanceMatrix.array; for (let j = 0; j < q.count; j++) { const o = (ix ? ix[j] : j) * 16, p = j * 16, dx = A[o + 12] - a[p + 12], dz = A[o + 14] - a[p + 14], d = dx * dx + dz * dz; if (d && d < 4) { for (let k = 0; k < 16; k++) a[p + k] = A[o + k]; c++ } } } return c }

/** shutter: seconds the camera stays open. Anything moving is caught at `steps` moments through it, so it blurs by how far it really travelled. */
export async function trace(v, { width: W, height: H, samples = 64, shutter = 0, steps = 12, on, light = {}, exposure = 2 ** (v.S.st.place === 'auckland' ? .7 : 1.2), budget = 0, secs = 1e9, denoise = true, stop }) {
  const t0 = performance.now(), R = new WebGPURenderer({ canvas: new OffscreenCanvas(4, 4), antialias: false, trackTimestamp: true }); await R.init(); let lost = ''; R.backend.device.lost.then(i => { lost = i.message || i.reason || 'lost' });
  const S = traceScene(v); S.background = S.environment = sky({ sun: v.sunDir.toArray(), ...light }); S.updateMatrixWorld(true); const cam = v.cam.clone(); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); const t1 = performance.now();
  const N = shutter ? Math.min(steps, samples) : 1, per = Math.ceil(samples / N), P = new WebGPUPathTracer(R), rt = new T.RenderTarget(W, H, { type: T.FloatType, depthBuffer: false }), F = W * H * 4, sum = [0, 1, 2].map(() => new Float32Array(F));
  Object.assign(P, { maxBounces: 5, clampIndirect: 6, minSamples: 0, renderDelay: 0, fadeDuration: 0, dynamicLowRes: false, maxSamples: per, synchronizeRenderSize: false, renderToCanvas: false }); if (budget) { P.adaptiveFrameBudget = false; P.frameBudget = budget } P.setSize(W, H);
  P.setDenoiser({ useAuxiliaryBuffers: true, complete: true, running: false, texture: null, init() { }, reset() { }, update() { }, addEventListener() { }, removeEventListener() { } }); // keeps surface colour and direction for our own denoise at the end
  await P.setScene(S, cam); const t2 = performance.now(), read = async (i, k) => { const p = await R.readRenderTargetPixelsAsync(rt, 0, 0, W, H), s = sum[i]; for (let j = 0; j < F; j++) s[j] += p[j] * k }; let done = 0, moved = 0, late = false;
  for (let f = 0; f < N && !late; f++) {
    if (f) { v.sim.step(shutter / (N - 1)); v.placeMoving(); moved = follow(S); P.updateTransforms(); P.reset() }
    let n = 0, k = 0; while (n < per) { if (lost) throw Error('graphics card stopped: ' + lost); if (stop?.() || performance.now() - t2 > secs * 1000) { late = true; break } P.renderSample(); await new Promise(f => setTimeout(f)); if (!(k++ % 6)) { await R.backend.device.queue.onSubmittedWorkDone(); const s = await P.getSampleCountsAsync(); n = s.min || 0; on?.((f + Math.min(1, s.avg / per)) / N, { compiling: P.compiling, n: s.avg, f, moved, secs: (performance.now() - t2) / 1000 }) } }
    if (late && f) break; P.renderTo(rt, { output: 'accumulated' }); await read(0, 1); const set = R.setRenderTarget; for (const [i, b] of [[1, 'albedo'], [2, 'normal']]) { R.setRenderTarget = (q, ...a) => set.call(R, q || rt, ...a); P.renderAuxBuffer(b); R.setRenderTarget = set; await read(i, 1) } R.setRenderTarget(null); done++; // the library only draws these to the screen
  }
  for (const s of sum) for (let j = 0; j < F; j++) s[j] /= done; const t3 = performance.now(); let px = sum[0];
  if (denoise) { const d = await loadDenoiser(new URL('../vendor/denoise.tza', import.meta.url), { hdr: true }), im = data => ({ data, width: W, height: H }); px = (await d.denoise({ color: im(sum[0]), albedo: im(sum[1]), normal: im(sum[2]) })).output.data; d.dispose() }
  if (lost) throw Error('graphics card stopped: ' + lost);
  const free = () => { P.dispose(); rt.dispose(); R.dispose(); R.backend.device.destroy?.() };
  return { px, free, raw: sum, image: develop(px, W, H, { exposure }), P, R, S, develop, times: [t1 - t0, t2 - t1, t3 - t2, performance.now() - t3] };
}
