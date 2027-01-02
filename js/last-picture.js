// A page that opens a street only to make one finished picture (trace.html) needs much less memory than the app: it never shows the
// live view, and nobody looks at the street again afterwards. These let go of what only those need.
import { release } from './spare.js';

const shrink = image => {
  if (image?.getContext) image.width = image.height = 0;
};

/** the live street's shapes, once the picture has its own. Where everything stands is kept, as people and traffic still move */
export function dropLive(view, S) {
  const own = new Set();
  const arrays = g => [...Object.values(g.attributes), g.index].filter(a => a?.array);
  S.traverse(m => m.geometry && arrays(m.geometry).forEach(a => own.add(a.array.buffer)));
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

/** every surface picture: the card has them all on its one large sheet by now */
export function dropPictures(view, S) {
  const scrap = root =>
    root.traverse(m => {
      for (const q of [m.material].flat()) for (const k in q || {}) if (q[k]?.isTexture) shrink(q[k].image);
    });
  scrap(S);
  scrap(view.scene);
  for (const k in view.M) for (const j in view.M[k]) if (view.M[k][j]?.isTexture) shrink(view.M[k][j].image);
}
