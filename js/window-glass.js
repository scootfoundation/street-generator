// How windows look from the street by day. Outdoors is a hundred times brighter than a lit shop, so glass mostly mirrors the sky, the shops
// opposite and whoever walks past, more so the flatter it is looked along, and the inside shows where the glass mirrors something dark or
// one stands close. After dark it is the other way round. Nothing here decides which: the shop is given the brightness it really has.
import * as T from 'three';

/**
 * lamps: the ceiling lights of a shop by day, on the scale where a sunlit white wall is about 1.5: about 2500 lux on the
 *   floor. That is a well-lit window display rather than a whole shop, as darker ones showed nothing from above or across the road.
 * room: how much light the picture of a room upstairs sends back by day, as little daylight reaches the back of one.
 */
export const BY_DAY = { lamps: 2.5, room: 0.45 };

/** shop glass is laminated or double: it mirrors about 15% head on, as two panes do, and half of what one sees when looked along. */
const PANES = 2.25; // index of refraction that gives that in a single sheet

/** the glass of a shop front. After dark it is a thin film that lets lamplight straight out onto the footpath, as there is little to mirror */
export function shopPane(dark) {
  if (dark)
    return new T.MeshPhysicalMaterial({
      color: '#e8f0f2',
      metalness: 1,
      roughness: 0.015,
      transparent: true,
      opacity: 0.13,
      side: T.DoubleSide,
    });
  const m = new T.MeshPhysicalMaterial({
    color: '#dfe9e4',
    roughness: 0,
    metalness: 0,
    ior: PANES,
    transmission: 1,
    side: T.DoubleSide,
  });
  m.thinWall = true; // the path tracer's own: a sheet, not a block
  return m;
}

/** the same for the live view: how bright its painted shops are beside what they were made for, and glass that mirrors as much as two panes.
 *  stuck: 1 where a notice on the glass covers it */
export const INSIDE = 0.4;
export const MIRROR = `#include <lights_physical_fragment>
material.specularColorBlended=mix(vec3(.15),material.specularColorBlended,stuck);`;

const ACROSS = 14;
const UP = 8;
/** a sheet of shop glass, 1 by 1, standing on y = 0. Big sheets are never quite flat, so what they mirror bends a little. c: which shop */
export function wavy(c) {
  const g = new T.PlaneGeometry(1, 1, ACROSS, UP).translate(0, 0.5, 0);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const r = k => {
    const s = Math.sin(c * 37.7 + k * 91.3) * 43758.5;
    return s - Math.floor(s);
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const a = Math.sin(x * 9 + r(1) * 6) * 0.005 + Math.sin(x * 21 + y * 5 + r(2) * 6) * 0.002;
    const b = Math.sin(y * 5 + r(3) * 6) * 0.004 + Math.sin(y * 11 + x * 7 + r(4) * 6) * 0.002;
    const l = Math.hypot(a, b, 1);
    n.setXYZ(i, a / l, b / l, 1 / l);
  }
  return g;
}
