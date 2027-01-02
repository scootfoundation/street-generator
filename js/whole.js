// A traced pixel can come out as no number at all, for instance where light meets a sliver of a shape with no area. One such
// pixel is nothing to look at, but the clean-up that follows mixes each pixel with those around it, and turned whole streets black.

/** fills every pixel that is not a number from the good ones nearest to it. pictures: each a list, and how many numbers it has for a pixel. Returns how many there were */
export function whole(pictures, W, H) {
  const bad = [];
  for (let i = 0; i < W * H; i++) {
    let sum = 0;
    for (const [p, n] of pictures) for (let k = 0; k < n; k++) sum += p[i * n + k];
    if (!Number.isFinite(sum)) bad.push(i);
  }
  const holes = new Set(bad);
  const mends = bad.map(i => {
    const x = i % W,
      y = (i / W) | 0;
    for (let r = 1; r < 12; r++) {
      const near = [];
      for (let b = Math.max(0, y - r); b <= Math.min(H - 1, y + r); b++)
        for (let a = Math.max(0, x - r); a <= Math.min(W - 1, x + r); a++) if (!holes.has(b * W + a)) near.push(b * W + a);
      if (near.length) return near;
    }
    return [];
  });
  bad.forEach((i, n) => {
    for (const [p, each] of pictures)
      for (let k = 0; k < each; k++) {
        let s = 0;
        for (const j of mends[n]) s += p[j * each + k];
        p[i * each + k] = mends[n].length ? s / mends[n].length : 0;
      }
  });
  return bad.length;
}
