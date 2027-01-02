// What a traced picture is gathered into, and what is done with it once the last sample is in. At 3000 pixels wide every full-size list is
// around 100 MB, so nothing here is held twice: the light, colour and direction of each pixel go side by side in one list, which is the very
// form the clean-up (the denoiser in vendor/pathtracer.js) wants them in, and each thing goes as soon as it has been used.
import { loadDenoiser } from '../vendor/pathtracer.js';
import { note, steady } from './guides.js';
import { release } from './spare.js';
import { whole } from './whole.js';

export const EACH = 9; // numbers for each pixel: light, colour, direction, three of each

export class Gathered {
  constructor(W, H) {
    this.W = W;
    this.H = H;
    this.all = new Float32Array(W * H * EACH);
    this.cover = new Float32Array(W * H); // how much of each pixel is street and not sky
    this.half = [1, 2].map(() => new Float32Array(W * H)); // the halfway marks, see guides.js
  }

  /** adds k times p, a picture of rgba. kind: 0 light, 1 colour, 2 direction. mark: how much of it goes into the halfway mark */
  add(kind, p, k, mark) {
    const { all, cover } = this;
    const n = cover.length;
    if (k)
      for (let i = 0; i < n; i++) {
        const to = i * EACH + kind * 3;
        all[to] += p[i * 4] * k;
        all[to + 1] += p[i * 4 + 1] * k;
        all[to + 2] += p[i * 4 + 2] * k;
        if (!kind) cover[i] += p[i * 4 + 3] * k;
      }
    if (mark) note(this.half[kind - 1], p, mark);
  }

  /** shares it all out between the moments it was added up from, and mends pixels that are not numbers. Returns how many there were */
  settle(moments, marks) {
    for (const list of [this.all, this.cover]) for (let i = 0; i < list.length; i++) list[i] /= moments;
    if (marks) for (const h of this.half) for (let i = 0; i < h.length; i++) h[i] /= marks;
    return whole([[this.all, EACH], [this.cover, 1]], this.W, this.H);
  }

  /** the picture as rgba, cleaned up if asked. share: of the samples in the halfway mark. Everything but cover goes */
  async picture({ denoise, share, day }) {
    const { W, H, all } = this;
    const n = W * H;
    let px;
    if (denoise) {
      this.half.forEach((h, i) => {
        steady(all, h, W, H, share, EACH, 3 + i * 3);
        release(h.buffer);
      });
      const d = await loadDenoiser(new URL('../vendor/denoise.tza', import.meta.url), { hdr: true });
      const im = { data: all, width: W, height: H };
      d._session.tiles.processImageData = () => all; // it would otherwise make this same list again
      px = (await d.denoise({ color: im, albedo: im, normal: im })).output.data;
      d.dispose();
      d.getDevice().destroy();
      // the denoiser shifts the colour of very bright lamps and dims the sun's reflections to a fifth. Neither is grainy: take those as traced, but
      // not stray bright specks, which it has removed
      for (let i = 0; i < n; i++) {
        const a = i * EACH;
        const to = i * 4;
        if ((day ? all[a + 1] : Math.min(all[a], all[a + 1], all[a + 2])) > 60 && Math.max(px[to], px[to + 1], px[to + 2]) > 30)
          for (let c = 0; c < 3; c++) px[to + c] = all[a + c];
      }
    } else {
      px = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < 3; c++) px[i * 4 + c] = all[i * EACH + c];
        px[i * 4 + 3] = this.cover[i];
      }
    }
    release(all.buffer);
    return px;
  }

  /** how much of the picture is street, not sky, from 0 to 1 */
  street() {
    return this.cover.reduce((s, a) => s + Math.min(1, a) / this.cover.length, 0);
  }

  /** the sky behind the street, drawn sharp instead of traced, a few rows at a time */
  behind(px, air, cam) {
    const { W, H, cover } = this;
    air.rows(cam, W, H, (y, row) => {
      for (let x = 0; x < W; x++) {
        const k = 1 - Math.min(1, cover[y * W + x]);
        if (k > 0) for (let c = 0; c < 3; c++) px[(y * W + x) * 4 + c] += row[x * 4 + c] * k;
      }
    });
  }
}
