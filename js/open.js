// Opens one street on its own, for the test pages (dev.html, trace.html) and the browser check (tools/check-scene.mjs).
// Anything a street needs before it can be looked at belongs here, so that no page forgets a step.
import * as M from './model.js';
import { View, loadAssets } from './view3d.js';
import { heights, mapData } from './real/fetch.js';
import { readPlace } from './real/osm.js';
import { addPlace } from './real/store.js';

/** six numbers for a camera: along, across and height in metres, for the eye and then for what it looks at */
export const shot = text => {
  const n = text.split(',').map(Number);
  if (n.length !== 6 || !n.every(isFinite)) throw Error('a camera is six numbers: along,across,height,along,across,height');
  return n;
};

/** the street at a pin, as the app lays it out */
async function realStreet(q) {
  const [lat, lon] = q.get('place').split(',').map(Number),
    els = q.get('map') ? (await (await fetch(q.get('map'))).json()).elements : await mapData(lat, lon),
    { st, geo, error } = readPlace(els, { lat, lon, cc: q.get('cc') || 'nz' });
  if (error) throw Error(error);
  if (q.get('hills') !== '0') geo.heights = await heights(lat, lon).catch(() => null);
  st.real = addPlace('page', geo);
  return st;
}

/**
 * Loads everything, waits for the skyline, builds the street and places the camera. Nothing moves until the page says so.
 * q: the page's address options: st (street), v (before | after), hills, l (named view), s (metres along), p or cam (camera), fov.
 * place: a real street instead, as latitude,longitude in New Zealand. map: where a saved answer of the map service is, to save asking again.
 * sun: time of day, 0 to 1 (0.98 is just before sunset). mix: the name of a cross section to use all along in place of the street's own.
 * unseen: only finished pictures are wanted, so the live view is never drawn and the card never holds it.
 * s and lens are what the page uses when its address gives no s or fov.
 */
export async function openStreet(canvas, q, { s = 70, lens, unseen = false } = {}) {
  const view = new View(canvas, await loadAssets(() => {})), st = q.get('place') ? await realStreet(q) : M.sample(q.get('st') || '');
  st.active = q.get('v') || 'after';
  if (q.get('mix')) st.ver[st.active] = [{ id: 'mix', u: 0.5, strips: M.preset(q.get('mix')) }]; // one cross section all along, by its name
  if (q.get('sun')) st.sun = +q.get('sun');
  if (q.get('hills') && !st.real) st.hills = JSON.parse(q.get('hills'));
  view.paused = true;
  view.unseen = unseen;
  view.motion = false;
  view.resize();
  await view.ready(st); // the skyline, or pictures come out without it
  const t = performance.now();
  view.build(M.resolve(st));
  console.log('build', (performance.now() - t) | 0);
  view.look(q.get('l') || 'balcony', +(q.get('s') || s));
  const cam = q.get('p') || q.get('cam');
  if (cam) {
    const [s1, x1, y1, s2, x2, y2] = shot(cam), P = view.S.path, a = P.pos(s1, x1), b = P.pos(s2, x2);
    view.cam.position.set(a[0], y1 + view.H(...a), a[1]);
    view.ctl.target.set(b[0], y2 + view.H(...b), b[1]);
    view.cam.lookAt(view.ctl.target);
    view.cam.fov = +(q.get('fov') || lens || view.cam.fov);
    view.cam.updateProjectionMatrix();
  }
  return view;
}
