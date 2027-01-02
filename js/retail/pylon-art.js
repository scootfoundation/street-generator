// The tall signs at the road, drawn: a petrol station's with its prices, a shopping centre's with its shops, and a plain one. Each
// fills a w by h canvas, twice as tall as wide. put (fits text in a box) and rect come from js/signs.js.

export const pylonLooks = ({ put, rect }) => ({
  /** t: [name, then pairs of a fuel and its price, last the line at the foot] */
  prices: (c, w, h, { t, p, k }) => {
    rect(c, 0, 0, w, h, p[0]);
    put(c, k[0], t[0], w / 2, h * 0.14, w * 0.8, h * 0.13, p[1]);
    rect(c, 0, h * 0.27, w, h * 0.012, p[2]);
    const rows = (t.length - 2) / 2;
    for (let i = 0; i < rows; i++) {
      const y = h * (0.37 + (i * 0.5) / rows);
      rect(c, w * 0.06, y - h * 0.062, w * 0.88, h * 0.135, '#16191b');
      put(c, k[1], t[1 + i * 2], w * 0.2, y + h * 0.005, w * 0.2, h * 0.055, '#e9e7df');
      put(c, k[1], t[2 + i * 2], w * 0.62, y + h * 0.005, w * 0.5, h * 0.09, '#f2c98a');
    }
    put(c, k[1], t[t.length - 1], w / 2, h * 0.93, w * 0.7, h * 0.05, p[1], { sp: 0.1 });
  },
  /** t: [name of the centre, then its shops] tones: a colour for each shop's panel */
  tenants: (c, w, h, { t, p, k, tones }) => {
    rect(c, 0, 0, w, h, p[0]);
    put(c, k[0], t[0], w / 2, h * 0.11, w * 0.84, h * 0.1, p[1]);
    const rows = t.length - 1,
      tall = (h * 0.74) / rows;
    for (let i = 0; i < rows; i++) {
      const y = h * 0.22 + i * tall,
        [back, ink] = tones[i];
      rect(c, w * 0.06, y, w * 0.88, tall - h * 0.012, back);
      put(c, k[1], t[i + 1], w / 2, y + tall / 2 - h * 0.004, w * 0.72, tall * 0.42, ink, { sp: 0.05 });
    }
  },
  /** one name, the word under it, and a band of colour at the foot */
  post: (c, w, h, { t, p, k }) => {
    rect(c, 0, 0, w, h, p[0]);
    put(c, k[0], t[0], w / 2, h * 0.27, w * 0.8, h * 0.18, p[1]);
    put(c, k[0], t[1], w / 2, h * 0.47, w * 0.8, h * 0.18, p[1]);
    rect(c, 0, h * 0.64, w, h * 0.36, p[2]);
    put(c, k[1], t[2], w / 2, h * 0.76, w * 0.7, h * 0.07, p[1], { sp: 0.06 });
    put(c, k[1], t[3], w / 2, h * 0.88, w * 0.7, h * 0.07, p[1], { sp: 0.06 });
  },
});
