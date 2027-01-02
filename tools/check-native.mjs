// The renderer in native/ against the browser's own tracer: both make a small picture of one street, which has to come out the same.
// A painted lane and the dirt by kerbs came out solid black for a while, because nothing compared the two.
//   node tools/check-native.mjs [folder]    the two pictures are kept there. About two minutes. Build native/ first: see native/README.md
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, serve, ROOT } from './browser.mjs';

const VIEW = 'v=after&cam=6,9.2,2.1,2,6.2,0&fov=60&warm=5'; // low over a painted lane, far from the middle of the map: that is where rounding shows
const [W, H] = [240, 160];
const BLOCK = 16; // grain differs, so what is compared is the usual colour of each square of so many dots
const MOST = 40; // out of 255, in any one square: 16 when all is well, 133 when that lane was black

const PAGE = `<!doctype html><div style="width:600px;height:400px"><canvas id=c></canvas></div>
<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script>
<script>globalThis.bareDrawing = true</script>
<script type="module">
import { openStreet } from './js/open.js';
import { traced } from './js/still.js';
const q = new URLSearchParams(location.search);
const v = await openStreet(c, q, { s: 100, lens: 45, unseen: true }); // as native/page/give.js
for (let i = 0; i < +q.get('warm') * 20; i++) v.sim.step(0.05);
const r = await traced(v, { width: ${W}, height: ${H}, samples: 4, fov: v.cam.fov, budget: 200000, once: true });
window.picture = r.url || await new Promise(f => { const a = new FileReader(); a.onload = () => f(a.result); a.readAsDataURL(r.blob || r); });
</script>`;

const dir = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'native-')));
fs.mkdirSync(dir, { recursive: true });
const [ours, theirs] = ['native.png', 'browser.png'].map(f => path.join(dir, f));
const t0 = performance.now();
execFileSync('node', [path.join(ROOT, 'native/picture.mjs'), VIEW, ours, '--w', W, '--h', H, '--n', 24], { stdio: 'inherit' });

const site = await serve(undefined, { '/picture': PAGE });
const browser = await launch(['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog']);
let faults = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 420 } });
  const failed = new Promise((_, no) => page.on('pageerror', no));
  await page.goto(`${site.url}/picture?${VIEW}`, { waitUntil: 'commit' });
  const url = await Promise.race([failed, page.waitForFunction('window.picture', null, { timeout: 300000 }).then(h => h.jsonValue())]);
  fs.writeFileSync(theirs, Buffer.from(url.split(',')[1], 'base64'));
  const blocks = await page.evaluate(
    async ([a, b, B]) => {
      const means = async u => {
        const i = await createImageBitmap(await (await fetch(u)).blob());
        const c = new OffscreenCanvas(i.width / B, i.height / B).getContext('2d');
        const full = new OffscreenCanvas(i.width, i.height).getContext('2d');
        full.drawImage(i, 0, 0);
        const d = full.getImageData(0, 0, i.width, i.height).data,
          out = new Float64Array(c.canvas.width * c.canvas.height * 3);
        for (let y = 0; y < c.canvas.height * B; y++)
          for (let x = 0; x < c.canvas.width * B; x++)
            for (let k = 0; k < 3; k++) out[(((y / B) | 0) * c.canvas.width + ((x / B) | 0)) * 3 + k] += d[(y * i.width + x) * 4 + k] / (B * B);
        return [...out];
      };
      return [await means(a), await means(b)];
    },
    [url, `data:image/png;base64,${fs.readFileSync(ours, 'base64')}`, BLOCK],
  );
  const off = blocks[0].map((v, i) => Math.abs(v - blocks[1][i]));
  const worst = off.indexOf(Math.max(...off)), across = Math.floor(W / BLOCK), at = Math.floor(worst / 3);
  const mean = off.reduce((a, b) => a + b) / off.length;
  console.log(`native against the browser: ${mean.toFixed(1)} apart on average, ${off[worst].toFixed(1)} at most, of 255`);
  if (off[worst] > MOST) faults.push(`round ${(at % across + 0.5) * BLOCK}, ${(Math.floor(at / across) + 0.5) * BLOCK} the two pictures differ by ${off[worst].toFixed(0)}: it should be under ${MOST}. Compare ${ours} and ${theirs}`);
} catch (e) {
  faults.push(e.stack || String(e));
} finally {
  await browser.close();
  site.close();
}
console.log(faults.length ? 'FAIL' : 'ok  ', 'native', ((performance.now() - t0) / 1000).toFixed(1) + ' s');
for (const f of faults) console.log('    ', f);
process.exit(faults.length ? 1 : 0);
