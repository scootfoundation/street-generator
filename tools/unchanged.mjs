// Did a tidy-up change anything? Builds the same streets from this folder and from main, and compares them piece by piece.
//   node tools/unchanged.mjs                  every shape, object, person and vehicle of six streets, about 20 seconds
//   node tools/unchanged.mjs look             also the live picture, dot by dot, in a browser: about a minute more
//   node tools/unchanged.mjs --base=abc123    against another commit
// Use it after moving or rewriting code that should give the same result. It names what differs, so after a change that is meant
// to be seen it also shows whether anything else moved with it.
import { createHash } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = fileURLToPath(new URL('..', import.meta.url));
const words = process.argv.slice(2);

if (words[0] === '--print') {
  await print(words[1], words[2]);
  process.exit();
}

const base = words.find(w => w.startsWith('--base='))?.slice(7) || 'origin/main';
const git = (...a) => execFileSync('git', a, { cwd: HERE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const from = git('merge-base', 'HEAD', base); // not main itself: what others have merged since is not this branch's doing
const there = mkdtempSync(join(tmpdir(), 'unchanged-'));
git('worktree', 'add', '--detach', '--force', there, from);
let bad = 0;
try {
  const PARTS = ['samples', 'places'];
  const run = (root, part) =>
    new Promise((done, fail) =>
      execFile(process.execPath, [fileURLToPath(import.meta.url), '--print', root, part], { maxBuffer: 1e8 }, (e, out) =>
        e ? fail(e) : done(JSON.parse(out.slice(out.lastIndexOf('\n{') + 1))),
      ),
    );
  const all = await Promise.all(PARTS.flatMap(p => [run(there, p), run(HERE, p)]));
  for (let i = 0; i < all.length; i += 2)
    for (const street in all[i]) {
      const a = all[i][street],
        b = all[i + 1][street],
        names = [...new Set([...Object.keys(a), ...Object.keys(b)])],
        off = names.filter(k => a[k] !== b[k]);
      if (off.length) bad++;
      console.log(off.length ? 'DIFFERS' : 'same   ', street.padEnd(18), off.length ? off.join(', ') : `${names.length} kinds of thing`);
    }
  if (words.includes('look')) bad += await look(there, HERE);
} finally {
  git('worktree', 'remove', '--force', there);
  rmSync(there, { recursive: true, force: true });
}
console.log(bad ? `not the same as ${from.slice(0, 7)}` : `nothing changed since ${from.slice(0, 7)}`);
process.exit(bad ? 1 : 0);

/** one short code for every kind of thing in each street, built by the code in folder root */
async function print(root, part) {
  const js = f => import(pathToFileURL(join(root, 'js', f)));
  const [M, { generate }, { Sim }, { readPlace }, { addPlace }, { PACKS, apply }] = await Promise.all(
    ['model.js', 'generate.js', 'sim.js', 'real/osm.js', 'real/store.js', 'real/packages.js'].map(js),
  );
  const code = v => createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 10);
  const streets = {};
  if (part === 'samples')
    for (const name of ['first', 'dominion'])
      for (const ver of ['before', 'after']) streets[`${name} ${ver}`] = [M.sample(name === 'first' ? '' : name), ver];
  else
    for (const cc of ['nz', 'us']) {
      const { st, geo, error } = readPlace(town(), { lat: -41, lon: 174, cc });
      if (error) throw Error(error);
      st.real = addPlace('unchanged-' + cc, geo);
      apply(st, geo, PACKS[cc === 'nz' ? 'tram' : 'bike'].o);
      streets['town ' + cc] = [st, 'after'];
    }
  const out = {};
  for (const [name, [st, ver]] of Object.entries(streets)) {
    st.active = ver;
    const R = M.resolve(st),
      o = generate(R),
      sim = new Sim(R),
      list = (out[name] = {});
    sim.steer(o);
    for (let i = 0; i < 60; i++) sim.step(0.05);
    for (const k in o.mesh) list['mesh:' + k] = code(o.mesh[k]);
    for (const k in o.inst) list[k] = code({ ...o.inst[k], fix: [...(o.inst[k].fix || [])] });
    for (const k of ['veh', 'walk', 'cross']) list['moving:' + k] = code(sim[k].map(({ c, ...q }) => q));
    const { mesh, inst, G, ...rest } = o;
    for (const k in rest) list['also:' + k] = code(rest[k]);
  }
  console.log('\n' + JSON.stringify(out));
}

/** a small made-up town, in the form map data comes in */
function town() {
  let n = 1;
  const els = [],
    seen = new Map(),
    kx = 111320 * Math.cos((-41 * Math.PI) / 180),
    at = ([x, z]) => ({ lat: -41 - z / 110540, lon: 174 + x / kx }),
    node = p => seen.get(p.join()) || seen.set(p.join(), n++).get(p.join()),
    way = (tags, ...p) => els.push({ type: 'way', id: n++, tags, nodes: p.map(node), geometry: p.map(at) });
  const Z = [350, 200, 50, -100, -250, -400];
  way({ highway: 'secondary', name: 'Main Street', lanes: '2', 'parking:both': 'parallel' }, [0, 420], ...Z.map(z => [0, z]), [0, -450]);
  for (const z of Z) way({ highway: 'residential', name: `Cross ${z}` }, [-300, z], [0, z], [300, z]);
  els.push({ type: 'node', id: n++, ...at([0, 50]), tags: { highway: 'traffic_signals' } });
  for (const s of [-1, 1])
    for (const z of Z)
      for (let k = 0; k < 11; k++) {
        const a = z + 9 + k * 12,
          [x0, x1] = [s * 11, s * 26];
        way({ building: 'retail', 'building:levels': String(1 + ((k * 7 + z) % 3 + 3) % 3) }, [x0, a], [x1, a], [x1, a + 12], [x0, a + 12], [x0, a]);
      }
  way({ leisure: 'park' }, [60, 60], [120, 60], [120, 140], [60, 140], [60, 60]);
  return els;
}

/** the same still view of each sample street drawn by both folders. Returns how many differ */
async function look(a, b) {
  const { serve, launch } = await import('./browser.mjs');
  let differ = 0;
  const shots = [
    ['first', 'v=after'],
    ['dominion', 'st=dominion&v=after&l=road'],
  ];
  const browser = await launch();
  try {
    for (const [name, query] of shots) {
      const got = await Promise.all(
        [a, b].map(async root => {
          const site = await serve(root),
            page = await browser.newPage({ viewport: { width: 480, height: 270 } });
          page.on('pageerror', e => console.log('  ', e.message));
          await page.goto(`${site.url}/dev.html?${query}`, { waitUntil: 'commit' });
          await page.waitForFunction('window.done', null, { timeout: 120000 });
          const picture = createHash('sha1').update(await page.screenshot()).digest('hex');
          await page.close();
          site.close();
          return picture;
        }),
      );
      if (got[0] !== got[1]) differ++;
      console.log(got[0] === got[1] ? 'same   ' : 'DIFFERS', `picture of ${name}`);
    }
  } finally {
    await browser.close();
  }
  return differ;
}
