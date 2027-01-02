// The textures of a material: colour, roughness and relief. The pictures are worked out in skinwork.js, which takes a good tenth of
// a second for each, so the usual ones are made in workers while the files download. Any other is made here when a street asks.
import * as T from 'three';
import { pictures, skinId } from './skinwork.js';
import { drawn } from './skinahead.js';

const made = new Map();

function texture({ D, N, size, srgb, deep }) {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  c.getContext('2d').putImageData(D.data ? D : new ImageData(new Uint8ClampedArray(D), N, N), 0, 0);
  const o = new T.CanvasTexture(c);
  o.wrapS = o.wrapT = T.RepeatWrapping;
  o.repeat.set(1 / size, 1 / size);
  o.anisotropy = 8;
  o.userData.deep = deep; // metres from the lowest spot to the highest, for a picture of relief
  if (srgb) o.colorSpace = T.SRGBColorSpace;
  return o;
}

/** { map, rough, normal } for an entry in matter.js; a holds the loaded scans, t the textures drawn in textures.js */
export function skin(a, q, t) {
  const id = skinId(q);
  if (!made.has(id)) {
    const r = { ...(drawn.get(id) || pictures(a, q, t)) };
    drawn.delete(id);
    for (const k in r) r[k] = r[k].D ? texture(r[k]) : r[k].scan ? a[r[k].scan] : r[k];
    made.set(id, r);
  }
  return made.get(id);
}
