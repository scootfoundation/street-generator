// The page nobody sees. It builds one street after another with the browser app's own code and hands each to the renderer,
// so that the editing page never has to wait. What to build comes from the desk (app/src/desk.rs): see order() in app/desk.js.
import { resolve } from './js/model.js';
import { handOver, skyFrom } from './js/native.js';
import { addPlace } from './js/real/store.js';
import { traced } from './js/still.js';
import { View, loadAssets } from './js/view3d.js';

const slow = new URLSearchParams(location.search).has('slow'); // no graphics card: the app draws the sky of a finished picture. The live one needs it all round, from here
const wait = ms => new Promise(f => setTimeout(f, ms));

/** the renderer's half of each piece: it says 410 once nobody wants this street any more */
class Unwanted extends Error {}
const send = async (path, body) => {
  const r = await fetch(path, { method: 'POST', body });
  if (r.status === 410) throw new Unwanted();
  if (!r.ok) throw Error(`The renderer did not take ${path}`);
  return r;
};
const giver = id => (name, bytes, more) => send(`/hand/${name}?job=${id}${more ? '&more' : ''}`, bytes);
const drawn = async about => (await send('/sky', about)).arrayBuffer();

/** handing over listens in on the browser's graphics calls. This puts them back however it ends, or the next street would be listened to twice */
function untouched() {
  const was = [GPUDevice, GPUTexture, GPUCommandEncoder, GPUComputePassEncoder].map(C => [C.prototype, Object.getOwnPropertyDescriptors(C.prototype)]);
  return () => was.forEach(([p, d]) => Object.defineProperties(p, d));
}

async function build(view, job) {
  const t0 = performance.now();
  if (job.geo) addPlace(job.st.real, job.geo);
  await view.ready(job.st);
  const key = JSON.stringify([job.st, job.st.real]);
  if (view.forKey !== key) view.build(resolve(job.st));
  view.forKey = key;
  view.cam.position.fromArray(job.from);
  view.ctl.target.fromArray(job.at);
  view.cam.lookAt(view.ctl.target);
  view.ctl.update();
  const t1 = performance.now();
  const putBack = untouched();
  try {
    await traced(view, {
      width: job.w,
      height: job.h,
      samples: job.samples || 1,
      people: job.people || undefined,
      fov: job.fov,
      tod: job.tod,
      native: handOver(giver(job.id), slow && job.picture && (sky => skyFrom(sky, drawn))),
    });
  } finally {
    putBack();
  }
  await send('/note', `${job.picture ? 'picture' : 'street'} ${job.id}: built ${Math.round(t1 - t0)} ms, handed over ${Math.round(performance.now() - t1)} ms`);
}

const canvas = document.getElementById('c');
const assets = await loadAssets(() => {});
await Promise.race([document.fonts.load('700 40px Overpass').catch(() => {}), wait(2500)]); // what signs are written in
const view = new View(canvas, assets);
Object.assign(view, { paused: true, unseen: true, motion: false });
view.resize();
await send('/note', `the builder is ready after ${Math.round(performance.now())} ms`);
for (;;) {
  const job = await fetch('/job').then(r => r.json()).catch(() => null);
  if (!job) await wait(500);
  if (!job?.id) continue;
  await build(view, job).catch(e => {
    const body = e instanceof Unwanted ? '' : e.stack || String(e);
    if (body) console.error(e);
    view.forKey = null;
    return fetch('/failed', { method: 'POST', body }); // no reason: it was stopped
  });
}
