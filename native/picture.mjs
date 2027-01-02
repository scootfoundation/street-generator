// A finished picture of a street on a computer without a graphics card.
//   node native/picture.mjs "st=dominion&v=after&cam=207.6,9,1.7,215,3,1.9&fov=40&people=soft" out.png [--w 1500] [--h 1000] [--n 8] [--keep <folder>] [--say]
//   node native/picture.mjs <folder> out.png ...   a street that --keep wrote down: no building, for work on the renderer alone
// The options are those of dev.html. First: native/setup.sh, then cargo build --release in native/. What it took to make quick is in FASTER.md.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { launch, ROOT } from '../tools/browser.mjs';

const args = process.argv.slice(2);
const take = (k, or) => {
  const i = args.indexOf(k);
  return i < 0 ? or : args.splice(i, 2)[1];
};
const w = +take('--w', 1500);
const h = +take('--h', Math.round((w * 2) / 3));
const n = +take('--n', 8);
const keep = take('--keep');
const loud = args.includes('--say');
const [what, out = 'picture.png'] = args.filter(a => a !== '--say');
const folder = fs.existsSync(what);

const t0 = performance.now();
const at = () => `${((performance.now() - t0) / 1000).toFixed(1).padStart(6)} s `;
const bin = path.join(ROOT, 'native/target/release');
const size = ['--w', w, '--h', h, '--n', n, '--out', path.resolve(out), ...(keep ? ['--keep', keep] : [])].map(String);
const app = spawn(path.join(bin, 'street-render'), ['--cpu', ...(folder ? [what] : ['--browser']), ...size], { env: { ...process.env, LD_LIBRARY_PATH: bin }, stdio: ['ignore', 'pipe', 'pipe'] });
const log = [];
let browser;
let part = '';
const heard = l => {
  log.push(l);
  if (loud) console.log(at(), l.slice(0, 1500));
  const page = l.match(/^http:\S+/)?.[0];
  if (page) open(page).catch(stop);
  if (/ street here/.test(l)) {
    if (!loud) console.log(at(), 'street built and handed over');
    browser.close();
  }
};
for (const s of [app.stdout, app.stderr])
  s.on('data', d => {
    const lines = (part + d).split('\n');
    part = lines.pop();
    lines.forEach(heard);
  });
const stop = why => {
  console.log('FAILED', why?.stack || why, '\n' + log.slice(-15).join('\n'));
  app.kill();
  process.exit(1);
};
setTimeout(() => stop('took over 10 minutes'), 6e5).unref();

async function open(url) {
  browser = await launch(['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog', '--js-flags=--max-old-space-size=8000']);
  const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
  page.on('pageerror', stop);
  if (loud) page.on('console', m => console.log(at(), ' page:', m.text().slice(0, 300)));
  await page.goto(`${url}?${what}&own&w=${w}&h=${h}`);
}

app.on('exit', async code => {
  if (code) stop(`the renderer stopped (${code})`);
  await browser?.close();
  console.log(at(), `${w} x ${h}, ${n} samples a pixel: ${out}`);
  process.exit();
});
