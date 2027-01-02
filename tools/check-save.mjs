// Presses Render and then every Save button, in the one-screen app and the separate screens, and checks that a picture is saved under the right name.
// The 3D view is swapped for a stand-in that returns a tiny picture at once: this tests the buttons, not the rendering.
import fs from 'node:fs';
import path from 'node:path';
import { launch, ROOT, serve } from './browser.mjs';

const site = await serve();
const VIEW = `const v = () => ({ x: 0, y: 2, z: 0, clone() { return { ...this } }, copy(o) { this.x = o.x } });
export const loadAssets = async () => ({});
export class View { constructor() { this.cam = { position: v() }; this.ctl = { target: v() }; this.R = { capabilities: { maxTextureSize: 4096 } } } build() { this.S = {} } look() {} resize() {} setSun() {} frame() {}
  async render({ on }) { on(1, 1); const c = document.createElement('canvas'); c.width = 30; c.height = 20; c.getContext('2d').fillRect(0, 0, 9, 9); return { W: 30, H: 20, blob: await new Promise(r => c.toBlob(r)) } } traced(o) { return this.render(o) } }
`, REAL = ['js/view3d.js', ...fs.readdirSync(path.join(ROOT, 'js/view')).map(f => 'js/view/' + f)].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n'), REST = `for (const k of ${JSON.stringify([...REAL.matchAll(/^  (?:async )?(\w+)\(/gm)].map(m => m[1]))}) if (!(k in View.prototype)) View.prototype[k] = () => {};`; // whatever else the real view can do, this one does nothing
const js = body => r => r.fulfill({ contentType: 'text/javascript', body });
const b = await launch(); let bad = 0, n = 0;
try {
  for (const app of ['old', 'new']) {
    const p = await b.newPage({ viewport: { width: 1200, height: 900 } }); p.setDefaultTimeout(15000); p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && console.log(app, m.text())); p.on('pageerror', e => { bad++; console.log('FAIL', app, e.message) });
    await p.route(/fonts\.googleapis/, r => r.abort()); await p.route(/js\/view3d\.js/, js(VIEW + REST)); await p.route(/js\/trace\.js/, js('export const able = async () => true'));
    await p.goto(`${site.url}/?${app}&sample=first`); await p.waitForFunction('window.appReady?.view.S && document.getElementById("load").hidden');
    const save = async (button, want) => { n++; try { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 4000 }), p.click(button)]), name = d.suggestedFilename(), png = fs.readFileSync(await d.path()).subarray(1, 4).toString() === 'PNG'; if (name !== want || !png) throw Error(`saved ${name}, ${png ? 'a' : 'not a'} PNG`) } catch (e) { bad++; console.log(`FAIL ${app}: ${want}: ${e.message.split('\n')[0]}`) } };
    for (const tod of ['day', 'golden', 'dusk', 'night']) for (const shot of ['before', 'after', 'both']) {
      if (shot !== 'both') await p.click(`[data-v=${shot}]`); await p.click('#go'); await p.selectOption('#rd', tod); await p.setChecked('#rb', shot === 'both'); await p.click('#rg'); await p.waitForSelector('#out:not([hidden])');
      const end = tod === 'day' ? '' : '-' + tod, name = v => `first-avenue-${v === 'before' ? 'today' : 'proposed'}${end}.png`; await save('#os', name(shot === 'before' ? 'before' : 'after')); if (shot === 'both') await save('#os2', name('before')); await p.click('#oc');
    }
    // a picture is saved as it was made, unless its credit is asked for
    const made = async () => { await p.click('#go'); await p.setChecked('#rb', false); await p.click('#rg'); await p.waitForSelector('#out:not([hidden])') };
    const saved = async () => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 4000 }), p.click('#os')]); return fs.readFileSync(await d.path()).length };
    await made(); n += 2;
    const own = await p.evaluate(() => fetch(document.querySelector('#pic img').src).then(r => r.blob()).then(b => b.size)), clean = await saved();
    await p.check('#ocr input'); const marked = await saved();
    if (clean !== own) { bad++; console.log(`FAIL ${app}: the saved picture is not the one that was made`) }
    if (marked === own) { bad++; console.log(`FAIL ${app}: no credit on the picture after asking for it`) }
    if (!/CREDITS\.txt/.test(await p.textContent('#ocr [data-k=text]'))) { bad++; console.log(`FAIL ${app}: no credit to copy under the picture`) }
    await p.close();
  }
} finally { await b.close(); site.close() }
console.log(bad ? `${bad} problems in ${n} saves` : `all ${n} saves gave a picture with the right name`); process.exit(bad ? 1 : 0);
