// Glare from the sun caught in glass and glossy paint. Such a glint is hundreds of times brighter than the street and only a few pixels wide,
// so on its own it shows as a white dot. In a lens or an eye, light like that spreads: bright close by, fading with the square of the distance.
// Only light far brighter than any sunlit wall or cloud spreads here, so an ordinary day stays clear.

const OVER = 15; // brightness that counts as a glint; a sunlit white wall is about 1, a cloud 3
const SHARE = 0.25; // of its light that spreads
const WIDE = 0.08; // how far, as a share of the picture's width
const MOST = 3000; // glints at once, the strongest first

/** adds the glare to a picture of light, in place. px: W x H x rgba. across: width of the whole picture, if this is a part of it */
export function glint(px, W, H, across = W) {
  // glints close together are taken as one, so a big picture costs little more than a small one
  const s = Math.max(1, Math.round(across / 750));
  const found = new Map();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const top = Math.max(px[i], px[i + 1], px[i + 2]);
      if (!(top > OVER)) continue;
      const k = 1 - OVER / top;
      const e = top * k;
      const id = Math.floor(y / s) * W + Math.floor(x / s);
      let g = found.get(id);
      if (!g) found.set(id, (g = { x: 0, y: 0, e: 0, c: [0, 0, 0] }));
      g.x += x * e;
      g.y += y * e;
      g.e += e;
      for (let j = 0; j < 3; j++) g.c[j] += px[i + j] * k;
    }
  const list = [...found.values()].sort((a, b) => b.e - a.e).slice(0, MOST);
  const R = across * WIDE;
  const core = (across / 1000) ** 2 * 2;
  const k = SHARE / (Math.PI * (Math.log(1 + (R * R) / core) - 1));
  for (const g of list) {
    const X = g.x / g.e;
    const Y = g.y / g.e;
    // no further than it can be seen
    const r = Math.min(R, Math.sqrt((Math.max(...g.c) * k) / 0.0004));
    for (let y = Math.max(0, Math.ceil(Y - r)); y <= Math.min(H - 1, Y + r); y++)
      for (let x = Math.max(0, Math.ceil(X - r)); x <= Math.min(W - 1, X + r); x++) {
        const d = (x - X) ** 2 + (y - Y) ** 2;
        if (d >= r * r) continue;
        const w = (k / (d + core)) * (1 - d / (r * r)) ** 2;
        const i = (y * W + x) * 4;
        for (let j = 0; j < 3; j++) px[i + j] += g.c[j] * w;
      }
  }
  return list.length;
}
