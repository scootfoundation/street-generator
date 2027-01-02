// A finished picture of a street on a computer without a graphics card.
//   node native/picture.mjs "st=dominion&v=after&cam=207.6,9,1.7,215,3,1.9&fov=40&people=soft" out.png [--w 1500] [--h 1000] [--n 16] [--keep <folder>] [--say] [--profile]
//   node native/picture.mjs <folder> out.png ...   a street that --keep wrote down: no building, for work on the renderer alone
// --profile: what the page spent its time on, second by second, and by function.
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
const n = +take('--n', Math.max(4, Math.min(16, Math.round(24e6 / (w * h))))); // a large picture needs fewer for each dot: it is looked at from as far off
const keep = take('--keep');
const loud = args.includes('--say');
const profile = args.includes('--profile');
const [what, out = 'picture.png'] = args.filter(a => !['--say', '--profile'].includes(a));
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
    (profile ? tell() : Promise.resolve()).then(() => browser.close());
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

let probe;
async function tell() {
  const { profile: f } = await probe.send('Profiler.stop');
  const nodes = new Map(f.nodes.map(n => [n.id, n]));
  const up = new Map(f.nodes.flatMap(n => (n.children || []).map(k => [k, n.id])));
  const name = n => `${n.callFrame.functionName || '·'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`;
  const self = new Map();
  const all = new Map();
  const seconds = [];
  let t = 0;
  f.samples.forEach((s, i) => {
    const d = f.timeDeltas[i] / 1e6;
    t += d;
    const row = (seconds[Math.floor(t)] ||= new Map());
    const add = (m, k) => m.set(k, (m.get(k) || 0) + d);
    add(self, name(nodes.get(s)));
    add(row, name(nodes.get(s)));
    new Set([...(function* () { for (let n = s; n; n = up.get(n)) yield name(nodes.get(n)); })()]).forEach(k => add(all, k));
  });
  const most = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(2)} ${k}`);
  console.log('SECOND BY SECOND\n' + seconds.map((m, i) => `${i}: ${most(m, 3).join(' | ')}`).join('\n'));
  console.log('BY ITSELF\n' + most(self, 30).join('\n') + '\nWITH ALL IT CALLS\n' + most(all, 80).join('\n'));
}

async function open(url) {
  browser = await launch(['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog', '--js-flags=--max-old-space-size=8000']);
  const page = await browser.newPage({ viewport: { width: 320, height: 240 } });
  page.on('pageerror', stop);
  if (loud) page.on('console', m => /ClusteredBVH|GL Driver|Canvas2D/.test(m.text()) || console.log(at(), ' page:', m.text().slice(0, 1500)));
  if (profile) {
    probe = await page.context().newCDPSession(page);
    await probe.send('Profiler.enable');
    await probe.send('Profiler.setSamplingInterval', { interval: 2000 });
    await probe.send('Profiler.start');
  }
  await page.goto(`${url}?${what}&own&w=${w}&h=${h}`);
}

app.on('exit', async code => {
  if (code) stop(`the renderer stopped (${code})`);
  await browser?.close();
  console.log(at(), `${w} x ${h}, ${n} samples a pixel: ${out}`);
  process.exit();
});
