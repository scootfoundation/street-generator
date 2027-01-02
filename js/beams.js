// The beam of a tram's headlights in a finished picture after dark. The lamps themselves are in glow.js; they are seen, but so small that
// hardly any of their light is found on the ground, and a real one gathers it into a beam. Dipped, as in a street: on the track just ahead.
import * as T from 'three';

const REACH = 9; // metres ahead where the middle of the beam meets the track
const FROM = 2.2; // higher than the lamps are: from there the near edge of the pool is soft, as that of two wide lamps is
const FAR = 150; // metres from the camera beyond which nobody would see it
const POWER = 75; // on the scale of glow.js, where a footpath under a street lamp receives 1

/** lights for the scene S, one for the front of every tram in view v */
export function beams(v, S, dark) {
  if (!dark) return;
  for (const { l: trams, im } of v.trams || [])
    for (const [i, at] of im[0].at.entries()) {
      if (!at || trams[i].off) continue;
      const [x, z, fx, fz] = at, l = Math.hypot(fx, fz) || 1, [u, w] = [fx / l, fz / l], y = v.H(x, z);
      if (Math.hypot(x - v.cam.position.x, z - v.cam.position.z) > FAR) continue;
      const ahead = d => [x + u * d, z + w * d];
      const light = new T.SpotLight(new T.Color(1, 0.95, 0.86), POWER, 30, 0.55, 1, 2);
      const a = ahead(4.35), b = ahead(4.35 + REACH);
      light.position.set(a[0], y + FROM, a[1]);
      light.target.position.set(b[0], v.H(...b), b[1]);
      S.add(light, light.target);
    }
}
