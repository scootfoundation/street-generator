// Run when the site is published: node tools/preload.mjs _site/index.html
// Lists the files the app needs at the top of the page. Without it a browser finds them one layer at a time, waiting for a reply
// from the server at each of about eight layers. What the first screen needs is asked for at once. What only the 3D street needs
// waits until that screen is showing (fetchStreet, called in js/main.js), unless the address goes straight to a street.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const page = process.argv[2],
  root = dirname(page);

/** adds a file and everything it imports to `seen`; later: also what it asks for with import('...') */
function follow(file, seen, later) {
  if (seen.has(file)) return seen;
  seen.add(file);
  const text = readFileSync(file, 'utf8');
  for (const [, a, b] of text.matchAll(/^\s*(?:import|export)\b[^'"]*?['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]\s*\)/gm)) {
    const name = a || b;
    if (b && !later) continue;
    if (name === 'three') follow(join(root, 'vendor/three.module.js'), seen, later);
    else if (name.startsWith('.')) {
      const f = join(dirname(file), name);
      if (!LATER.test(f)) follow(f, seen, later);
    }
  }
  return seen;
}
const LATER = /maplibre|pathtracer|denois|js\/(trace|still)\.js/; // only for the globe or the Render button
const first = follow(join(root, 'js/screens.js'), follow(join(root, 'js/main.js'), new Set()));
const street = [...follow(join(root, 'js/main.js'), new Set(), true)].filter(f => !first.has(f)).map(f => relative(root, f));
const data = ['models.bin', 'cars.bin', 'cars.json', 'buses.bin', 'buses.json', 'people.json', 'trees.json', 'cafe.json', 'cafe_lo.json'].map(f => 'assets/' + f);

const tags = [...first].map(f => `<link rel="modulepreload" href="${relative(root, f)}">`);
tags.push(`<script>
function fetchStreet() {
  fetchStreet = () => {}
  const add = (o) => document.head.append(Object.assign(document.createElement('link'), o))
  for (const href of ${JSON.stringify(street)}) add({ rel: 'modulepreload', href })
  for (const href of ${JSON.stringify(data)}) add({ rel: 'preload', as: 'fetch', crossOrigin: '', href })
}
if (/[?&](sample|place|old)\\b/.test(location.search)) fetchStreet()
</script>`);
const html = readFileSync(page, 'utf8'),
  mark = '<script type="module"';
if (!html.includes(mark)) throw Error('index.html has no module script to put the list before');
writeFileSync(page, html.replace(mark, () => tags.join('\n') + '\n' + mark));
console.log(first.size + ' files for the first screen, then ' + (street.length + data.length) + ' for the street');
