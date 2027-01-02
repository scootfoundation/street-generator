// Who made the data a street is drawn from, and where that is said. Pictures are clean: the credit is in the app, and beside a
// finished picture as text to copy, which people can also have printed on the image. A new data source gets a line in creditsFor().
// Each source's own terms were read in January 2027: none asks for the credit on the picture itself, only with it.
//   OpenStreetMap  osmfoundation.org/wiki/Licence/Attribution_Guidelines (its address must be written out where it cannot be a link)
//   LINZ           linz.govt.nz/products-services/data/licensing-and-using-data/attributing-linz-data
//   heights        github.com/tilezen/joerd/blob/master/docs/attribution.md
import { placeOf } from './real/store.js';
import { regionAt } from './real/regions.js';

/** the published list of everything in the app, with licences. Written out in full, as pictures travel without the app */
export const FULL = 'https://scootfoundation.github.io/street-generator/CREDITS.txt';
const LINZ_HEIGHTS = 'Heights © Crown copyright, LINZ, CC BY 3.0 NZ';

/** one line for each source of data in this street. None for a street that is made up */
export function creditsFor(st) {
  const geo = placeOf(st),
    l = [];
  if (geo || st.lots || st.place === 'auckland') l.push('Map data © OpenStreetMap contributors, openstreetmap.org/copyright');
  if (geo?.heights) {
    const us = regionAt(geo.lat, geo.lon)?.id === 'nyc' || geo.cc === 'us',
      nz = !us && (geo.cc === 'nz' || !!regionAt(geo.lat, geo.lon));
    l.push(nz ? LINZ_HEIGHTS + ', via Mapzen' : us ? 'Heights courtesy of the U.S. Geological Survey, via Mapzen' : 'Heights from Mapzen Terrain Tiles');
  }
  if (st.lots) {
    l.push(LINZ_HEIGHTS + ', via Mapzen');
    l.push('Roofs and trees contain data sourced from LINZ and Auckland Council, CC BY 4.0');
  }
  return l;
}

/** the credit that goes with a picture of this street */
export const creditText = st => [...creditsFor(st), 'Made with Street generator, full credits: ' + FULL].join('. ');

/** the same as HTML, with its addresses as links */
export const linked = text =>
  text
    .replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
    .replace(/(https:\/\/)?[\w-]+(\.[\w-]+)*\.(org|io)\/[\w./-]*\w/g, a => {
      const to = a.startsWith('http') ? a : 'https://www.' + a;
      return `<a href="${to}" target="_blank" rel="noopener">${a}</a>`;
    });

/** text broken into lines no wider than room, in the font g has now */
export function wrap(g, text, room) {
  const out = [];
  let now = '';
  for (const w of text.split(' ')) {
    const next = now ? now + ' ' + w : w;
    if (now && g.measureText(next).width > room) {
      out.push(now);
      now = w;
    } else now = next;
  }
  return [...out, now];
}

/** a copy of a picture with the credit printed along its foot */
export async function stamp(blob, text) {
  const im = await createImageBitmap(blob),
    c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = im.width;
  c.height = im.height;
  g.drawImage(im, 0, 0);
  im.close();
  const z = Math.max(11, Math.round(c.width / 130));
  g.font = `600 ${z}px Overpass, Arial, sans-serif`;
  const lines = wrap(g, text, c.width - z * 2),
    wide = Math.max(...lines.map(t => g.measureText(t).width)) + z * 1.2,
    high = (lines.length * 1.35 + 0.5) * z;
  g.fillStyle = 'rgba(255,255,255,.78)';
  g.fillRect(c.width - wide, c.height - high, wide, high);
  g.fillStyle = '#222';
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  lines.forEach((t, i) => g.fillText(t, c.width - z * 0.6, c.height - high + (i * 1.35 + 0.95) * z));
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(Error('picture too large'))), 'image/png'));
}

async function copy(text, from) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // not allowed here: select it, so that it can be copied by hand if the older way fails too
    getSelection().selectAllChildren(from);
    return document.execCommand('copy');
  }
}

let stamped = false;
/** the line under a finished picture: its credit, a button to copy it, and a box to have it on the image */
export function creditBar(el, text) {
  el.innerHTML =
    '<span>When you share this picture, put this credit beside it: <span data-k="text"></span></span>' +
    '<button type="button">Copy credit</button><label><input type="checkbox">Print it on saved images</label>';
  const t = el.querySelector('[data-k=text]'),
    b = el.querySelector('button'),
    i = el.querySelector('input');
  t.textContent = text;
  i.checked = stamped;
  i.onchange = () => (stamped = i.checked);
  b.onclick = async () => {
    b.textContent = (await copy(text, t)) ? 'Copied' : 'Select the text to copy it';
    setTimeout(() => (b.textContent = 'Copy credit'), 2500);
  };
}
/** the picture to save: as it is, or with the credit if that box is ticked */
export const toSave = (blob, text) => (stamped ? stamp(blob, text) : blob);

/** the small link in the corner of the live view, and the panel it opens. note: anything else people should know about the place */
export function creditLink(el, st, note) {
  const l = creditsFor(st);
  el.innerHTML = '<span></span><button type="button">Credits</button>';
  el.querySelector('span').textContent = note;
  el.querySelector('button').onclick = () => {
    const d = document.createElement('dialog');
    d.id = 'credits';
    d.innerHTML =
      `<h2>Credits</h2>${l.map(t => `<p>${linked(t)}.</p>`).join('') || '<p>This street is made up, so it uses no map data.</p>'}` +
      '<p><a href="CREDITS.txt" target="_blank" rel="noopener">Everything else in the app</a>, such as vehicles, people and trees.</p>' +
      '<form method="dialog"><button class="go">Close</button></form>';
    d.onclose = () => d.remove();
    d.onclick = e => {
      if (e.target === d) d.close(); // a press outside it. Returning false here would stop the Close button
    };
    d.onkeydown = e => e.stopPropagation();
    document.body.append(d);
    d.showModal();
  };
}
