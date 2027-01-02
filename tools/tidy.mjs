// Lays out the busiest shared files one step per line, so that two threads editing the same function rarely collide.
// `node tools/tidy.mjs` tidies them in place and changes nothing about what they do. `--check` only says which need it.
//
// `node tools/tidy.mjs catch-up` is for a branch started before main was tidied. Commit your work first. It merges main as
// it was just before the tidy, tidies your copy the same way, and then merges the rest of main. If the branch has no copy of
// this script: git fetch origin main && git show origin/main:tools/tidy.mjs > /tmp/tidy.mjs && node /tmp/tidy.mjs catch-up
import { execFileSync } from 'node:child_process';

export const FILES = [
  'js/view3d.js',
  'js/view/*.js',
  'js/generate.js',
  'js/street/*.js',
  'js/materials.js',
  'js/surfaces.js',
  'js/sim.js',
  'js/trace.js',
  'js/main.js',
  'js/model.js',
  'js/section.js',
  'js/real/city.js',
  'js/real/osm.js',
  'js/real/packages.js',
  'js/places/auckland.js',
  'js/places/auckland-around.js',
  'js/places/auckland-buildings.js',
  'js/places/auckland-kit.js',
  'js/places/auckland-lots.js',
  'js/places/auckland-marks.js',
  'js/places/auckland-road.js',
  'js/places/auckland-shopfront.js',
  'js/places/auckland-shops.js',
  'js/places/auckland-villas.js',
];
const SUBJECT = 'Lay out the busiest files one step per line';
const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim(); // not where this file is: an older branch runs a copy from elsewhere
const STYLE = ['--no-config', '--print-width', '110', '--single-quote', '--arrow-parens', 'avoid'];

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const prettier = how => execFileSync('npx', ['--yes', 'prettier@3.6.2', ...STYLE, how, ...FILES], { cwd: ROOT, stdio: 'inherit' });

const word = process.argv[2];
if (!word) prettier('--write');
else if (word === '--check') prettier('--check');
else if (word === 'catch-up') {
  const main = process.argv[3] || 'origin/main';
  if (git('status', '--porcelain', '--untracked-files=no')) throw Error('commit your work first');
  const tidied = git('log', main, '--no-merges', '--format=%H', '--fixed-strings', '--grep', SUBJECT, '-1');
  if (!tidied) throw Error(`${main} has not been tidied yet: fetch it first`);
  const has = git('merge-base', 'HEAD', tidied) === tidied;
  if (has) console.log('this branch already has the tidy');
  else {
    const step = (what, ...a) => {
      try { git(...a) } catch { throw Error(`${what} has conflicts: resolve and commit them, then run this again`) }
    };
    step('main before the tidy', 'merge', '--no-edit', tidied + '^');
    prettier('--write');
    if (git('status', '--porcelain', '--untracked-files=no')) git('commit', '-qam', 'Tidy this branch the same way as main');
    git('merge', '--no-edit', '-s', 'ours', tidied); // the same tidy is already applied to this branch's own version
  }
  step2(main);
} else throw Error('say nothing, --check or catch-up');

function step2(main) {
  try { git('merge', '--no-edit', main) } catch { throw Error('the newest main has conflicts: resolve and commit them as usual') }
  console.log('caught up with ' + main);
}
