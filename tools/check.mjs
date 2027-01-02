// Runs every check that needs no browser, side by side, and prints the full output of any that fail.
// `node tools/check.mjs real clashes` runs only those whose name starts with one of the words; `-v` prints everything.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// longest first, so that none is left running alone at the end. Add a new check here.
const ALL = [
  ['real', 'nz', 'us'],
  ['real', 'fr', 'jp'],
  ['real', 'rest'],
  ['placement'],
  ['clashes'],
  ['crossers'],
  ['generate'],
  ['traffic'],
  ['kerbs'],
  ['signs'],
  ['pots'],
  ['suits'],
  ['view'],
  ['room'],
  ['city'],
  ['bikes'],
  ['rails'],
  ['lapse'],
  ['landmarks'],
  ['around'],
  ['same'],
  ['cars'],
  ['fleet'],
  ['trucks'],
  ['sheds'],
  ['yards'],
  ['models'],
  ['people'],
  ['mapdata'],
  ['regions'],
  ['preload'],
  ['roof-edges'],
  ['spare'],
  ['tangents'],
  ['glare'],
  ['arterial'],
  ['roundabouts'],
  ['motorway'],
  ['busway'],
  ['crossings'],
  ['credits'],
  ['where'],
  ['area'],
  ['homes'],
  ['local-shops'],
  ['flats'],
  ['names'],
  ['cameras'],
  ['carparks'],
  ['humps'],
  ['shared'],
  ['coast'],
  ['bus-stops'],
  ['stores'],
];

const here = dirname(fileURLToPath(import.meta.url));
const words = process.argv.slice(2);
const wanted = words.filter(w => w !== '-v');
const all = words.includes('-v');
const jobs = ALL.filter(j => !wanted.length || wanted.some(w => j[0].startsWith(w)));
if (!jobs.length) {
  console.log('no check is called ' + wanted.join(' '));
  process.exit(1);
}

const t0 = performance.now();
const secs = t => ((performance.now() - t) / 1000).toFixed(1) + ' s';
let bad = 0;

function run([name, ...args]) {
  return new Promise(done => {
    const t = performance.now();
    const child = spawn(process.execPath, [join(here, `check-${name}.mjs`), ...args]);
    let out = '';
    child.stdout.on('data', d => (out += d));
    child.stderr.on('data', d => (out += d));
    child.on('close', code => {
      if (code !== 0) bad++;
      console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${[name, ...args].join(' ').padEnd(14)} ${secs(t)}`);
      if (code !== 0 || all) console.log(out);
      done();
    });
  });
}

const queue = [...jobs];
const worker = async () => {
  while (queue.length) await run(queue.shift());
};
await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, worker));
console.log(bad ? `${bad} of ${jobs.length} checks failed` : `all ${jobs.length} checks passed`, 'in', secs(t0));
process.exit(bad ? 1 : 0);
