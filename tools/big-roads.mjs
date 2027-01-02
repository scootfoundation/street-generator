// Looks at real streets from saved map data, without a graphics card and without asking the map service again.
//   node tools/big-roads.mjs fetch te-irirangi -36.9663,174.9012     keeps the map round a pin in tools/.maps (not committed)
//   node tools/big-roads.mjs read te-irirangi                        prints the cross sections and junctions read from it
//   node tools/big-roads.mjs look te-irirangi 184,0,5,225,0.3,2.2    draws one view into tools/.maps, about 15 seconds. Cameras as in dev.html
// look takes more words: v=after, pack=bus (a package from packages.js), n=2 (a finished picture with 2 samples), out=name
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PACKS, apply } from '../js/real/packages.js';
import { query, readPlace } from '../js/real/osm.js';
import { ROOT, launch, serve } from './browser.mjs';
import { addPlace } from '../js/real/store.js';

const DIR = join(ROOT, 'tools/.maps');
mkdirSync(DIR, { recursive: true });
const [what, name, ...more] = process.argv.slice(2);
const opt = Object.fromEntries(more.filter(w => w.includes('=')).map(w => w.split('=')));

function street() {
  const { at, els } = JSON.parse(readFileSync(join(DIR, name + '.json')));
  const r = readPlace(els, { lat: at[0], lon: at[1], cc: 'nz', name });
  if (r.error) throw Error(r.error);
  return r;
}
if (what === 'fetch') {
  const at = more[0].split(',').map(Number);
  const r = await fetch('https://ovp.dresel.systems/api-oc/interpreter', {
    method: 'POST',
    body: 'data=' + encodeURIComponent(query(...at)),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal: AbortSignal.timeout(45000),
  });
  const { elements } = await r.json();
  writeFileSync(join(DIR, name + '.json'), JSON.stringify({ at, els: elements }));
  console.log(name, elements.length, 'things on the map');
} else if (what === 'read') {
  const { st, info } = street();
  console.log(info.name, info.width, 'm wide,', info.length, 'm long');
  for (const s of st.ver.before) console.log(' ', s.u.toFixed(2), s.strips.map(q => q.t + q.w + (q.d < 0 ? '<' : '>')).join(' '));
  for (const c of st.cross) console.log(' ', Math.round(c.u * info.length), 'm', c.name, c.minor ? 'give way' : 'signals', c.L?.cw ?? '-', c.R?.cw ?? '-');
} else if (what === 'look') {
  const { st, geo } = street();
  if (opt.pack) {
    st.real = addPlace('look', geo);
    apply(st, geo, PACKS[opt.pack].o);
    delete st.real;
  }
  const out = opt.out || name;
  writeFileSync(join(DIR, out + '-street.json'), JSON.stringify({ ...st, geo }));
  const site = await serve();
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
    page.on('pageerror', e => console.log('error:', e.message));
    const q = new URLSearchParams({ file: `tools/.maps/${out}-street.json`, v: opt.v || (opt.pack ? 'after' : 'before'), ...(opt.n ? { n: opt.n } : {}) });
    if (more[0] && !more[0].includes('=')) q.set('p', more[0]);
    await page.goto(`${site.url}/dev.html?${q}`);
    await page.waitForFunction('window.done', null, { timeout: 90000 });
    await page.screenshot({ path: join(DIR, out + '.png') });
    console.log(join(DIR, out + '.png'));
  } finally {
    await browser.close();
    site.close();
  }
} else console.log('say fetch, read or look');
