// The sea's surface: small waves as a picture of which way each spot leans, which repeats without a seam.
import * as T from 'three';

const N = 256;
/** metres of water one picture covers */
export const WAVES = 26;

/** waves of many lengths, most of them running with the wind */
export function waves() {
  const set = [];
  for (let i = 0; i < 46; i++) {
    const h = k => {
      const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const n = 3 + Math.floor(h(1) ** 1.6 * 34); // whole waves across the picture, so that its edges meet
    const a = 0.7 + (h(2) - 0.5) * 2.2;
    const [u, v] = [Math.round(Math.cos(a) * n), Math.round(Math.sin(a) * n)];
    set.push([u, v, h(3) * 6.283, 0.07 / (1 + n * 0.03)]);
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let [sx, sy] = [0, 0];
      for (const [u, v, p, lean] of set) {
        const c = Math.cos(((u * x + v * y) / N) * 6.28318 + p) * lean;
        const l = Math.hypot(u, v) || 1;
        sx += (c * u) / l;
        sy += (c * v) / l;
      }
      const l = Math.hypot(sx, sy, 1);
      // the third number is a height, as in the other pictures (relief.js): water has no bumps that shade others
      d.set([127.5 - (sx / l) * 127.5, 127.5 - (sy / l) * 127.5, 128, 255], (y * N + x) * 4);
    }
  const t = new T.DataTexture(d, N, N);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
