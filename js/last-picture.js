// A page that opens a street only to make one finished picture (trace.html) needs much less memory than the app: it never shows the
// live view, and nobody looks at the street again afterwards. These let go of what only those need.
import { release } from './spare.js';

/** lets go of a drawing's pixels */
export const shrink = image => {
  if (image?.getContext) image.width = image.height = 0;
};

/** the live street's shapes and the pictures only it wears, once the picture has its own. Where everything stands is kept, as people and traffic still move */
export function dropLive(view, S) {
  const own = new Set();
  const arrays = g => [...Object.values(g.attributes), g.index].filter(a => a?.array);
  S.traverse(m => m.geometry && arrays(m.geometry).forEach(a => own.add(a.array.buffer)));
  dropPictures(view, S);
  view.world.traverse(m => {
    if (!m.geometry) return;
    for (const a of arrays(m.geometry)) {
      const { buffer, byteLength } = a.array;
      if (a.isInstancedBufferAttribute || own.has(buffer) || byteLength < 4096) continue;
      a.array = new a.array.constructor(0);
      release(buffer);
    }
  });
}

const images = materials => {
  const found = new Set();
  for (const q of materials) for (const k in q || {}) if (q[k]?.isTexture && q[k].image) found.add(q[k].image);
  return found;
};
const worn = root => {
  const all = new Set();
  root.traverse(m => [m.material].flat().forEach(q => all.add(q)));
  return all;
};

/** the surface pictures that only the live view uses. Those the finished picture uses too go as the card takes them, see inBatches() */
function dropPictures(view, S) {
  const needed = images(worn(S));
  for (const i of images([...worn(view.scene), ...Object.values(view.M)])) if (!needed.has(i)) shrink(i);
}
