// Run when the site is published: node tools/preload.mjs _site/index.html
// Lists every file the app is sure to need at the top of the page. Without it a browser finds them one layer at a time,
// waiting for a reply from the server at each of about eight layers.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const page = process.argv[2],
  root = dirname(page),
  seen = new Set();

/** a file and everything it imports, including parts it asks for later with import('...') */
function follow(file) {
  if (seen.has(file)) return;
  seen.add(file);
  const text = readFileSync(file, 'utf8');
  for (const [, a, b] of text.matchAll(/^\s*(?:import|export)\b[^'"]*?['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/gm)) {
    const name = a || b;
    if (name === 'three') follow(join(root, 'vendor/three.module.js'));
    else if (name.startsWith('.')) {
      const f = join(dirname(file), name);
      if (!LATER.test(f)) follow(f);
    }
  }
}
const LATER = /maplibre|pathtracer|denois|js\/(trace|still)\.js/; // only for the globe or the Render button
follow(join(root, 'js/main.js'));

const tags = [...seen].map(f => `<link rel="modulepreload" href="${relative(root, f)}">`);
for (const f of ['models.bin', 'cars.bin', 'cars.json', 'people.json', 'trees.json', 'cafe.json', 'cafe_lo.json'])
  tags.push(`<link rel="preload" as="fetch" crossorigin href="assets/${f}">`);
tags.push('<link rel="preload" as="fetch" crossorigin href="assets/cars.bin">');
const html = readFileSync(page, 'utf8'),
  mark = '<script type="module"';
if (!html.includes(mark)) throw Error('index.html has no module script to put the list before');
writeFileSync(page, html.replace(mark, () => tags.join('\n') + '\n' + mark));
console.log(tags.length + ' files listed');
