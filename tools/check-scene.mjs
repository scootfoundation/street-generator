// Opens both sample streets in a browser, draws the live view once, and builds the scene a traced picture is made from.
// It catches what the other checks cannot see: an error while building, a shader that no longer compiles, a picture
// without its skyline, and light stand-in shapes left in a picture. It does not judge how anything looks.
// `check-scene.mjs first` or `check-scene.mjs dominion` opens only that street; GitHub runs the two on separate machines.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const need = createRequire(import.meta.url);
let pw;
try { pw = need('playwright-core') } catch { pw = need('playwright') }

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const PAGE = `<!doctype html><div style="width:320px;height:200px"><canvas id=c></canvas></div>
<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script>
<script>globalThis.bareDrawing = true</script>
<script type="module">
import { openStreet } from './js/open.js';
import { traceScene } from './js/trace.js';
import { SEATS } from './js/tables.js';
const HALF = { tram: 1.3, bus: 1.25 }; // half their width, less the skin
const times = {}, lap = name => { const t = performance.now(); times[name] = Math.round(t - lap.t); lap.t = t }; lap.t = 0;
const v = await openStreet(c, new URLSearchParams(location.search)); lap('open');
v.placeMoving(); v.cull(); v.live(); v.draw();
// how much of the live view is black, in hundredths. One undefined pixel spreads through the reflections to everything.
const small = Object.assign(document.createElement('canvas'), { width: 160, height: 100 }), pen = small.getContext('2d');
pen.drawImage(v.R.domElement, 0, 0, 160, 100);
const px = pen.getImageData(0, 0, 160, 100).data;
let black = 0;
for (let i = 0; i < px.length; i += 4) if (px[i] + px[i + 1] + px[i + 2] < 15) black++;
black = Math.round(black / 160);
lap('draw');
const light = v.dual.filter(([q, g]) => q.geometry !== g).length;
const S = traceScene(v); lap('picture');
// Layers on the road are pressed together in a picture. One left a few millimetres down has the surface under it showing through.
let sunk = 0;
S.traverse(m => {
  const a = m.isMesh && !m.isInstancedMesh && m.geometry.attributes, eye = v.cam.position;
  if (!a?.normal) return;
  for (let i = 0; i < a.position.count; i++) {
    if (a.normal.getY(i) < .9) continue;
    const x = a.position.getX(i), z = a.position.getZ(i);
    if (Math.hypot(x - eye.x, z - eye.z) > 40) continue;
    const up = a.position.getY(i) - v.H(x, z);
    if (up < -.0025 && up > -.006) sunk++;
  }
});
// Fluorescent tubes hang over the street. One further out is something pale taken for a tube.
let glowing = 0;
S.traverse(m => {
  if (!m.isInstancedMesh || !(m.material.emissiveIntensity > 20) || m.material.emissive.getHex() === 0) return;
  for (let i = 0; i < m.count; i++) {
    const q = v.S.path.nearest(m.instanceMatrix.array[i * 16 + 12], m.instanceMatrix.array[i * 16 + 14]);
    if (q.d > 60) glowing++;
  }
});
// how high the seat of a café chair is off the ground: they were once too low for the people on them
const tops = [];
const [seatX, seatZ] = SEATS[0];
for (const part of v.as.cafe) {
  if (part.k !== 'chair') continue;
  const p = part.g.attributes.position;
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - seatX, p.getZ(i) - seatZ) < 0.17) tops.push(p.getY(i));
}
// the views with a button of their own, over the next half minute: how close anybody comes to the camera
const close = { n: 0, least: 99, where: '' };
for (const q of v.S.st.ver[v.S.st.active])
  for (const kind of ['road', 'eye', 'balcony']) {
    v.look(kind, q.u * v.S.L);
    const e = v.cam.position;
    for (let t = 0; t < 30; t++) {
      v.placeMoving();
      for (const { im, far } of v.crowd)
        for (const g of [im, far].filter(Boolean))
          for (let i = 0, a = g.instanceMatrix.array; i < g.count; i++) {
            const d = Math.hypot(a[i * 16 + 12] - e.x, a[i * 16 + 13] + 1.6 - e.y, a[i * 16 + 14] - e.z);
            close.n++;
            if (d < close.least) Object.assign(close, { least: +d.toFixed(2), where: [kind, q.u.toFixed(2), t].join(' ') });
          }
      for (let i = 0; i < 20; i++) v.sim.step(0.05);
    }
  }
lap('views');
// people riding in a tram or bus: how far the widest one reaches through its side, in metres
let poke = -9, riding = 0;
for (const { p, l } of v.crowd)
  for (const q of l) {
    if (!q.in || !HALF[q.v.k]) continue;
    riding++;
    const P = p.pt.image.data, n = p.m.v, pose = q.in.sit === 2 ? 18 : q.in.sit ? 16 : 14, k = (0.96 + q.r * 0.07) * (q.in.size || 1), c = Math.cos(q.in.face), s = Math.sin(q.in.face);
    for (let i = pose * n; i < (pose + 2) * n; i++) poke = Math.max(poke, Math.abs(q.x + ((P[i * 4] * c + P[i * 4 + 2] * s) / 1e4) * k) - HALF[q.v.k]);
  }
window.result = {
  glowing,
  close,
  riding,
  poke: +poke.toFixed(3),
  seat: +Math.max(...tops).toFixed(2),
  black,
  sunk,
  times, // ms
  meshes: S.children.length,
  skyline: S.userData.far.length,
  light, // stand-ins in the live view, which are meant to be there
  left: v.dual.filter(([q, g]) => q.geometry !== g).length, // and those still there in a picture
};
</script>`;

const server = http.createServer((q, r) => {
  const name = new URL(q.url, 'http://x').pathname;
  if (name === '/scene') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGE) }
  const f = path.join(ROOT, path.normalize(name));
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(d) });
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));

const browser = await pw.chromium.launch({
  ...(process.env.CI ? { channel: 'chrome' } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

async function check(name, query, skyline) {
  const t = performance.now(), faults = [], page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  page.on('pageerror', e => faults.push(e.stack || e.message));
  page.on('console', m => { if (/no geometry for|no skyline|WebGLProgram|Shader Error/.test(m.text())) faults.push(m.text().slice(0, 1500)) });
  page.on('response', r => { if (r.status() > 399 && !/favicon/.test(r.url())) faults.push(`${r.status()} ${r.url()}`) });
  await page.goto(`http://127.0.0.1:${server.address().port}/scene?${query}`, { waitUntil: 'commit' }); // building the street holds up the load event, sometimes past its 30 s
  const failed = new Promise(r => page.once('pageerror', () => r(null)));
  const got = await Promise.race([failed, page.waitForFunction('window.result', null, { timeout: 120000 }).then(h => h.jsonValue(), e => { faults.push(e.message.split('\n')[0]); return null })]);
  if (got) {
    if (got.meshes < 100) faults.push(`only ${got.meshes} meshes in the picture`);
    if (skyline && !got.skyline) faults.push('the skyline is missing from the picture');
    if (!got.light) faults.push('the live view has no lighter shapes, so this check no longer tests anything');
    if (got.glowing) faults.push(`${got.glowing} things away from the street give off light in the picture`);
    if (got.sunk) faults.push(`${got.sunk} corners of road surfaces lie too low in the picture, so what is under them shows`);
    if (got.black > 10) faults.push(`${got.black}% of the live view is black: something in it has no direction or an undefined colour (js/sound-pixels.js)`);
    if (got.seat < .44 || got.seat > .56) faults.push(`the seats of café chairs are ${got.seat} m high, so people float above them or sink in`);
    if (!got.close.n) faults.push('nobody was found near the views, so this check no longer tests anything');
    if (got.close.least < 1.3) faults.push(`somebody comes within ${got.close.least} m of the camera of a view with its own button (view, section, second: ${got.close.where})`);
    if (got.riding && got.poke > 0) faults.push(`somebody riding in a tram or bus reaches ${got.poke} m through its side`);
    if (got.left) faults.push(`${got.left} light stand-in shapes are left in the picture`);
  }
  await page.close();
  console.log(faults.length ? 'FAIL' : 'ok  ', name, ((performance.now() - t) / 1000).toFixed(1) + ' s', JSON.stringify(got));
  for (const f of faults) console.log('    ', f);
  return faults.length;
}

let bad = 0;
try {
  const streets = [['first', 'v=after', false], ['dominion', 'st=dominion', true]], only = process.argv[2];
  const run = streets.filter(q => !only || q[0] === only);
  if (!run.length) throw Error('no street called ' + only);
  for (const q of run) bad += await check(...q); // one at a time: side by side they fight over the processor
} finally {
  await browser.close();
  server.close();
}
process.exit(bad ? 1 : 0);
