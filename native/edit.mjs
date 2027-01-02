// Drives the app's editing screens on a computer without a graphics card: opens a street, waits for the traced picture, changes a
// strip, waits for the change to be traced, adds a camera and renders it, or changes the light to night. Saves what shows at each step, and says how long each took.
//   node native/edit.mjs [folder for the pictures] [--size 900x600] [--only change|camera|night|pair] [--say]
// Build first: see native/README.md. The window itself needs Windows or a Mac; this shows the same page in a browser.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { launch, ROOT } from '../tools/browser.mjs';

const args = process.argv.slice(2);
const has = k => args.includes(k);
const only = args.includes('--only') && args.splice(args.indexOf('--only'), 2)[1];
const does = k => !only || only === k;
const at = args.indexOf('--size');
const [width, height] = (at < 0 ? '900x600' : args.splice(at, 2)[1]).split('x').map(Number);
const out = args.find(a => !a.startsWith('--')) || 'edit-pictures';
fs.mkdirSync(out, { recursive: true });

const port = await new Promise(f => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const p = s.address().port;
    s.close(() => f(p));
  });
});
const t0 = performance.now();
const say = (...a) => console.log(`${((performance.now() - t0) / 1000).toFixed(1).padStart(6)} s `, ...a);
const bin = path.join(ROOT, 'native/target/release');
const home = path.resolve(out); // finished pictures go to this person's Pictures folder, which here is this one
const app = spawn(path.join(bin, 'street-app'), ['--serve', String(port), '--slow'], { env: { ...process.env, LD_LIBRARY_PATH: bin, HOME: home }, stdio: ['ignore', 'pipe', 'pipe'] });
const log = [];
for (const s of [app.stdout, app.stderr])
  s.on('data', d => {
    log.push(String(d));
    if (has('--say')) say(String(d).trimEnd().slice(0, 400));
  });
let browser;
const stop = async why => {
  if (why) console.log('FAILED', why, '\n' + log.join('').split('\n').slice(-15).join('\n'));
  await browser?.close().catch(() => {});
  app.kill();
  process.exit(why ? 1 : 0);
};
setTimeout(() => stop('took over 8 minutes'), 4.8e5).unref();
app.on('exit', c => stop(`the app stopped (${c})`));

try {
  while (!log.join('').includes('http://')) await new Promise(f => setTimeout(f, 50));
  // two browsers, as one draws for all its pages in a single thread when there is no card
  const start = () => launch(['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog', '--js-flags=--max-old-space-size=8000']);
  const open = async (b, size) => {
    const p = await b.newPage({ viewport: size });
    await p.addInitScript(() => {
      Object.assign(globalThis, { skyWidth: 1024, nativeSky: 1024 });
      localStorage.setItem('street-app', JSON.stringify({ long: 600, samples: 8 }));
    }); // drawing the sky takes long without a card
    return p;
  };
  const browsers = await Promise.all([start(), start()]);
  browser = { close: () => Promise.all(browsers.map(b => b.close())) };
  const url = `http://127.0.0.1:${port}/`;
  const builder = await open(browsers[0], { width: 320, height: 240 }); // in the app this is the page nobody sees
  const page = await open(browsers[1], { width, height });
  for (const [p, n] of [[page, 'page'], [builder, 'builder']]) {
    p.on('pageerror', e => stop(`${n}: ${e.stack}`));
    p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && say(`${n}:`, m.text().slice(0, 400)));
  }
  await Promise.all([builder.goto(`${url}builder?slow`), page.goto(`${url}?sample=dominion#preview`)]);
  const shot = async name => {
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    say(name);
  };
  const until = (f, arg) => page.waitForFunction(f, arg, { timeout: 0, polling: 200 });
  const tracedTo = async n => {
    await until(n => window.native?.told.wrong || (window.native?.traced.covers && native.traced.still && native.traced.samples >= n), n);
    const wrong = await page.evaluate(() => native.told.wrong);
    if (wrong) throw Error(wrong.why);
  };

  await until(() => window.native);
  await page.evaluate(() => (native.app.view.motion = false)); // people walking about would take all there is
  if (does('change') || does('night')) {
    await tracedTo(1);
    await shot('traced');
  } else await shot('quick');

  if (does('change')) {
    // a wider footpath: it shows at once in the quick view, then traced
    await page.evaluate(() => native.app.edit(st => st.ver[st.active].forEach(q => (q.strips[0].w += 1.5))));
    await until(() => !native.traced.covers);
    await shot('changed');
    await tracedTo(1);
    await shot('change-traced');
  }
  if (does('night')) {
    await page.getByLabel('Light', { exact: true }).first().selectOption('night');
    await until(() => !native.traced.covers);
    await tracedTo(1);
    await shot('night');
  }
  if (does('pair')) {
    // today and proposed, at dusk, from each of two cameras
    for (const name of ['Balcony', 'Eye level']) {
      await page.getByRole('button', { name, exact: true }).click();
      await page.getByRole('button', { name: 'Add camera here' }).click();
      await page.locator('#camlist').getByLabel('Light').selectOption('dusk');
      await page.locator('#camlist').getByLabel('Street').selectOption('both');
    }
    await page.getByRole('button', { name: 'Render all 2' }).click();
    await until(() => native.told.pictures.length === 4 && native.told.pictures.every(q => /done|failed/.test(q.state)));
    const bad = await page.evaluate(() => native.told.pictures.find(q => q.state === 'failed'));
    if (bad) throw Error(`${bad.name}: ${bad.why}`);
    await shot('pair');
  }
  if (does('camera')) {
    await page.getByRole('button', { name: 'Add camera here' }).click();
    await page.getByLabel('Name of this camera').fill('Tram coming in');
    await page.getByLabel('Name of this camera').press('Enter');
    await shot('camera');
    await page.getByRole('button', { name: 'Balcony' }).click();
    await until(() => !document.getElementById('away').hidden);
    await shot('moved-away');
    await page.getByRole('button', { name: 'Back to camera' }).click();
    await until(() => document.getElementById('away').hidden);
    await page.getByRole('button', { name: 'Render', exact: true }).click();
    await until(() => native.told.pictures[0]?.state === 'building');
    await shot('rendering');
    await until(() => /done|failed/.test(native.told.pictures[0].state));
    const made = await page.evaluate(() => native.told.pictures[0]);
    if (made.state !== 'done') throw Error(made.why);
    await page.getByTitle('Open this picture').click();
    await page.waitForTimeout(500);
    await shot('finished');
    say('saved as', made.file);
  }
} catch (e) {
  await stop(e.stack);
}
await stop();
