// The clean-up at the end of a path-traced picture is told the colour and direction of what each pixel shows, so that it keeps edges. Behind
// glass those are grainy themselves, as each ray either mirrors or passes through, and the clean-up then keeps that grain as if it were detail.
// So they are smoothed first, but only as far as they are grainy. How grainy is measured: halfway through the picture they are noted, and where
// the halfway mark and the end disagree, that is grain. Tile joints and lettering come out the same both times, and stay as they are.

const REACH = 3; // pixels each way
const CLEAN = 0.0015; // disagreement too small to matter

/** one number for three, to compare them by */
export const gist = (r, g, b) => r + g * 0.7 + b * 0.5;

/** notes one guide, p, times k, into the halfway mark */
export function note(half, p, k) {
  for (let i = 0; i < half.length; i++) half[i] += gist(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) * k;
}

/** how grainy a guide is at each pixel: from the finished one and its halfway mark, which was made with this share of the samples. Uses up the mark */
function grain(a, half, W, H, share, each, from) {
  const o = new Float32Array(W * H);
  const k = 1 / (1 / share - 1);
  for (let i = 0; i < half.length; i++) {
    const c = i * each + from;
    half[i] = (gist(a[c], a[c + 1], a[c + 2]) - half[i]) ** 2 * k;
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0;
      let n = 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(H - 1, y + 2); j++)
        for (let i = Math.max(0, x - 2); i <= Math.min(W - 1, x + 2); i++) {
          s += Math.min(half[j * W + i], 0.01);
          n++;
        }
      o[y * W + x] = Math.sqrt(s / n);
    }
  return o;
}

/**
 * takes the grain out of one guide, in place. a: each numbers for every pixel, with the guide's three starting at from;
 * half: its halfway mark, which is used up; share: of the samples in that
 */
export function steady(a, half, W, H, share, each = 4, from = 0) {
  if (!(share > 0 && share < 1)) return;
  const noise = grain(a, half, W, H, share, each, from);
  // rows as they were before smoothing: this one, those above that it still reaches, and those below
  const rows = new Map();
  const row = y => {
    const r = new Float32Array(W * 3);
    for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) r[x * 3 + c] = a[(y * W + x) * each + from + c];
    return r;
  };
  for (let y = 0; y < H; y++) {
    for (let j = Math.max(0, y - REACH); j <= Math.min(H - 1, y + REACH); j++) if (!rows.has(j)) rows.set(j, row(j));
    rows.delete(y - REACH - 1);
    const here = rows.get(y);
    for (let x = 0; x < W; x++) {
      const at = y * W + x;
      if (noise[at] < CLEAN) continue;
      const c = x * 3;
      const q = -1 / (2 * (2.5 * noise[at]) ** 2);
      let r = 0;
      let g = 0;
      let b = 0;
      let t = 0;
      for (let j = Math.max(0, y - REACH); j <= Math.min(H - 1, y + REACH); j++) {
        const near = rows.get(j);
        for (let i = Math.max(0, x - REACH); i <= Math.min(W - 1, x + REACH); i++) {
          const n = i * 3;
          const w = Math.exp(((near[n] - here[c]) ** 2 + (near[n + 1] - here[c + 1]) ** 2 + (near[n + 2] - here[c + 2]) ** 2) * q);
          r += near[n] * w;
          g += near[n + 1] * w;
          b += near[n + 2] * w;
          t += w;
        }
      }
      const to = at * each + from;
      a[to] = r / t;
      a[to + 1] = g / t;
      a[to + 2] = b / t;
    }
  }
}
