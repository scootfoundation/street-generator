// Builds a street with the browser app's own code, and hands it to the renderer.
import { handOver } from './js/native.js';
import { openStreet } from './js/open.js';
import { traced } from './js/still.js';

const to = async (name, bytes, more) => {
  const r = await fetch(`/hand/${name}${more ? '?more' : ''}`, { method: 'POST', body: bytes });
  if (!r.ok) throw Error(`The renderer did not take ${name}`);
};

export async function give(q, tell) {
  const t0 = performance.now();
  tell('Building the street');
  const box = document.createElement('div');
  box.style = 'position:fixed;left:-700px;width:600px;height:400px';
  box.append(document.createElement('canvas'));
  document.body.append(box);
  q.set('st', q.get('street'));
  const v = await openStreet(box.firstChild, q, { s: 100, lens: 45, unseen: true });
  const t1 = performance.now();
  tell('Handing it to the renderer');
  const r = await traced(v, { width: 600, height: 400, samples: 1, fov: v.cam.fov, tod: q.get('tod') || 'day', once: true, native: handOver(to) });
  const said = `built ${Math.round(t1 - t0)} ms, handed over ${Math.round(performance.now() - t1)} ms: ${JSON.stringify(r)}`;
  console.log(said);
  await fetch('/note', { method: 'POST', body: said });
  tell('Putting it on the card');
}
