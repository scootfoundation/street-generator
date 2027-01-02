// Landmarks that people know by heart, each modelled here in place of its mapped shape. The spot and the ground still come from
// the map. To add one: make a file with a function build(kit), see kit.js, and give it a line in OWN.
import { kit } from './kit.js';
import { skyTower } from './sky-tower.js';

/** name on the map: [latitude, longitude, build]. Only the one within NEAR of that spot is replaced */
const OWN = {
  'Sky Tower': [-36.84847, 174.76231, skyTower],
};
const NEAR = 0.004; // degrees, some 400 m

/** the model of a landmark's own, or undefined where its mapped shape will do */
export function ownModel(name, lat, lon) {
  const q = OWN[name];
  return q && Math.abs(q[0] - lat) < NEAR && Math.abs(q[1] - lon) < NEAR ? q[2] : undefined;
}

/** draws q.own into out, see shape() in real/landmarks.js. The model stands on the middle of what the map shows there */
export function drawOwn(out, q, y0) {
  const r = q.parts.reduce((a, p) => (p[1] > a[1] ? p : a))[8];
  let x = 0,
    z = 0;
  for (let i = 0; i < r.length; i += 2) {
    x += r[i] / 10;
    z += r[i + 1] / 10;
  }
  const n = r.length / 2,
    c = Math.cos(q.turn || 0),
    s = Math.sin(q.turn || 0);
  x /= n;
  z /= n;
  q.own(kit(out, q.x + x * c - z * s, y0, q.z + x * s + z * c, q.turn || 0));
}
