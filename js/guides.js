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

/** how grainy a guide is at each pixel: from the finished one and its halfway mark, which was made with this share of the samples */
function grain(a, half, W, H, share) {
  const d = new Float32Array(W * H);
  const o = new Float32Array(W * H);
  const k = 1 / (1 / share - 1);
  for (let i = 0; i < d.length; i++) d[i] = (gist(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]) - half[i]) ** 2 * k;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0;
      let n = 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(H - 1, y + 2); j++)
        for (let i = Math.max(0, x - 2); i <= Math.min(W - 1, x + 2); i++) {
          s += Math.min(d[j * W + i], 0.01);
          n++;
        }
      o[y * W + x] = Math.sqrt(s / n);
    }
  return o;
}

/** one guide with its grain gone. a: W x H x rgba; half: its halfway mark; share: of the samples in that */
export function steady(a, half, W, H, share) {
  if (!(share > 0 && share < 1)) return a;
  const noise = grain(a, half, W, H, share);
  const o = a.slice();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const at = y * W + x;
      if (noise[at] < CLEAN) continue;
      const c = at * 4;
      const q = -1 / (2 * (2.5 * noise[at]) ** 2);
      let r = 0;
      let g = 0;
      let b = 0;
      let t = 0;
      for (let j = Math.max(0, y - REACH); j <= Math.min(H - 1, y + REACH); j++)
        for (let i = Math.max(0, x - REACH); i <= Math.min(W - 1, x + REACH); i++) {
          const n = (j * W + i) * 4;
          const w = Math.exp(((a[n] - a[c]) ** 2 + (a[n + 1] - a[c + 1]) ** 2 + (a[n + 2] - a[c + 2]) ** 2) * q);
          r += a[n] * w;
          g += a[n + 1] * w;
          b += a[n + 2] * w;
          t += w;
        }
      o[c] = r / t;
      o[c + 1] = g / t;
      o[c + 2] = b / t;
    }
  return o;
}
