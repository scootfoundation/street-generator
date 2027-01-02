// Builds a street with the browser app's own code, and hands it to the renderer.
import { handOver, skyFrom } from './js/native.js';
import { openStreet } from './js/open.js';
import { traced } from './js/still.js';

const send = async (path, body) => {
  const r = await fetch(path, { method: 'POST', body });
  if (!r.ok) throw Error(`The renderer did not take ${path}`);
  return r;
};
const to = (name, bytes, more) => send(`/hand/${name}${more ? '?more' : ''}`, bytes);
const drawn = async about => (await send('/sky', about)).arrayBuffer();

/** q: as for openStreet, and w, h: the picture's size. own: there is no graphics card, so the app draws the sky too. people: as for traced */
export async function give(q, tell) {
  const t0 = performance.now();
  tell('Building the street');
  const box = document.createElement('div');
  box.style = 'position:fixed;left:-700px;width:600px;height:400px';
  box.append(document.createElement('canvas'));
  document.body.append(box);
  if (q.get('street')) q.set('st', q.get('street'));
  const v = await openStreet(box.firstChild, q, { s: 100, lens: 45, unseen: true });
  for (let i = 0; i < +(q.get('warm') || 0) * 20; i++) v.sim.step(0.05);
  const t1 = performance.now();
  tell('Handing it to the renderer');
  const own = q.has('own');
  // nothing is traced here, so as small as the picture's shape allows
  const [w, h] = [+(q.get('w') || 600), +(q.get('h') || 400)];
  let k = Math.ceil(Math.min(w, h) / 64);
  while (w % k || h % k) k--;
  const r = await traced(v, {
    width: w / k,
    height: h / k,
    samples: q.get('people') ? 64 : 1, // as many moments as their look asks for
    people: q.get('people'),
    fov: v.cam.fov,
    tod: q.get('tod') || 'day',
    once: true,
    native: handOver(to, own && (sky => skyFrom(sky, drawn))),
  });
  const said = `built ${Math.round(t1 - t0)} ms, handed over ${Math.round(performance.now() - t1)} ms: ${JSON.stringify(r)}`;
  console.log(said);
  await send('/note', said);
  tell('Putting it on the card');
}
