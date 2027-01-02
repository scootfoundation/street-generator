// The people painted into the pictures of shop interiors: some eating at tables, some working behind the counter. They are seen through
// glass from a few metres away, so what matters is a natural outline and a little light and shade, not their faces.

const HAIR = ['#17130f', '#17130f', '#2a1c12', '#4a3220', '#8a6a3c', '#6b6864'];
const SKIN = ['#dcb08e', '#cb9870', '#b67f58', '#83543a', '#e2bb9c'];
const TOPS = ['#2e3f55', '#a5503a', '#cdbfa4', '#5b6b4a', '#2b2b30', '#8c3b4a', '#b9b3a6', '#3f6f8a', '#c8943a', '#70757d', '#6a4a6c'];
const LEGS = ['#23262c', '#2b3547', '#3a342d', '#1c1d20'];

/** x: the canvas; of: pick one of a list; r: random numbers from 0 to 1. Metres, y up */
export function patrons({ x, r, of }) {
  /** a smooth closed outline through points, lit from above and from the right */
  const shape = (points, colour, shade = 0.34) => {
    const n = points.length;
    const mid = i => [0, 1].map(j => (points[i % n][j] + points[(i + 1) % n][j]) / 2);
    const trace = () => {
      x.beginPath();
      x.moveTo(...mid(n - 1));
      for (let i = 0; i < n; i++) x.quadraticCurveTo(...points[i], ...mid(i));
      x.closePath();
    };
    trace();
    x.fillStyle = colour;
    x.fill();
    const xs = points.map(p => p[0]);
    const ys = points.map(p => p[1]);
    const g = x.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    g.addColorStop(0, `rgba(10,8,14,${shade})`);
    g.addColorStop(0.6, 'rgba(10,8,14,0)');
    g.addColorStop(1, 'rgba(255,246,225,.14)');
    trace();
    x.fillStyle = g;
    x.fill();
  };
  /** a limb that narrows from w0 to w1, with a darker edge so that it stands out from the body behind it */
  const limb = (points, w0, w1, colour) => {
    for (const [grow, c] of [[0.016, 'rgba(10,8,14,.3)'], [0, colour]])
      for (let i = 1; i < points.length; i++) {
        x.strokeStyle = c;
        x.lineCap = 'round';
        x.lineWidth = w0 + ((w1 - w0) * (i - 1)) / Math.max(1, points.length - 2) + grow;
        x.beginPath();
        x.moveTo(...points[i - 1]);
        x.lineTo(...points[i]);
        x.stroke();
      }
  };

  /** someone sitting at a table, seen from the side: way = 1 looks to the right. a: where they sit; y: the floor */
  const diner = (a, way, y = 0) => {
    const [top, skin, hair, legs] = [of(TOPS), of(SKIN), of(HAIR), of(LEGS)];
    const style = r();
    const hunch = r() * 0.05;
    const tall = 0.96 + r() * 0.08;
    x.save();
    x.translate(a, y);
    x.scale(way, tall);
    limb([[0.3, 0.5], [0.3, 0.08]], 0.1, 0.08, '#15161a');
    limb([[0, 0.5], [0.36, 0.52], [0.34, 0.07]], 0.155, 0.1, legs);
    shape([[0.28, 0.07], [0.28, 0], [0.48, 0], [0.48, 0.04], [0.38, 0.09]], '#1a1714');
    // back, shoulder, chest and lap
    shape([[-0.13, 0.42], [-0.15, 0.62], [-0.13 + hunch, 0.86], [-0.06 + hunch, 1], [0.06 + hunch, 1.03], [0.13 + hunch, 0.9], [0.12, 0.7], [0.15, 0.5], [0.12, 0.41]], top);
    const lean = 0.03 + hunch;
    shape([[lean - 0.05, 0.97], [lean - 0.045, 1.12], [lean + 0.045, 1.1], [lean + 0.06, 0.98]], skin, 0.5);
    const [hx, hy] = [lean + 0.035, 1.18];
    if (style > 0.62) shape([[hx - 0.1, hy + 0.06], [hx - 0.13, hy - 0.08], [hx - 0.11, hy - 0.26], [hx - 0.03, hy - 0.24], [hx - 0.01, hy]], hair); // long
    shape([[hx - 0.085, hy + 0.06], [hx - 0.07, hy - 0.06], [hx + 0.02, hy - 0.125], [hx + 0.07, hy - 0.115], [hx + 0.085, hy - 0.05], [hx + 0.112, hy - 0.02], [hx + 0.085, hy + 0.03], [hx + 0.08, hy + 0.12], [hx - 0.04, hy + 0.13]], skin, 0.4);
    shape([[hx + 0.09, hy + 0.09], [hx + 0.03, hy + 0.155], [hx - 0.07, hy + 0.14], [hx - 0.12, hy + 0.05], [hx - 0.1, hy - 0.06], [hx - 0.045, hy - 0.04], [hx - 0.02, hy + 0.04], [hx + 0.03, hy + 0.07]], hair, 0.2);
    if (style > 0.45 && style < 0.62) shape([[hx - 0.16, hy + 0.1], [hx - 0.15, hy + 0.01], [hx - 0.08, hy + 0.02], [hx - 0.08, hy + 0.12]], hair); // tied up
    // the near arm, its elbow by the table's edge
    limb([[0.01 + hunch, 0.93], [0.1, 0.7]], 0.095, 0.085, top);
    limb([[0.1, 0.7], [0.3, 0.79]], 0.075, 0.065, top);
    limb([[0.32, 0.8], [0.4, 0.84]], 0.048, 0.045, skin);
    x.restore();
  };

  /** someone at work behind a counter h high, facing us; hat: its colour, if they wear one */
  const cook = (a, h, hat, top = '#e9e7e0') => {
    const [skin, hair] = [of(SKIN), of(HAIR)];
    const style = r();
    const turn = (r() - 0.5) * 0.035;
    x.save();
    x.beginPath();
    x.rect(a - 1, h, 2, 3); // the counter hides the rest
    x.clip();
    x.translate(a, h > 1.3 ? 0.12 : 0);
    const apron = top === '#e9e7e0' ? '#3a4a52' : '#d8d0bf';
    if (style > 0.6 && !hat) shape([[-0.12, 1.66], [-0.14, 1.44], [0.14, 1.44], [0.12, 1.66]], hair);
    shape([[-0.17, 0.7], [-0.17, 1.05], [-0.22, 1.28], [-0.19, 1.41], [-0.06, 1.47], [0.06, 1.47], [0.19, 1.41], [0.22, 1.28], [0.17, 1.05], [0.17, 0.7]], top, 0.28);
    shape([[-0.12, 0.6], [-0.13, 1.1], [-0.08, 1.27], [0.08, 1.27], [0.13, 1.1], [0.12, 0.6]], apron, 0.25);
    for (const e of [-1, 1]) limb([[e * 0.07, 1.25], [e * 0.055, 1.44]], 0.022, 0.022, apron);
    shape([[-0.055, 1.42], [-0.045, 1.54], [0.045, 1.54], [0.055, 1.42], [0, 1.39]], skin, 0.55);
    for (const e of [-1, 1]) {
      limb([[e * 0.185, 1.36], [e * 0.245, 1.14]], 0.1, 0.09, top);
      limb([[e * 0.245, 1.13], [e * 0.1, 0.98]], 0.062, 0.05, skin);
    }
    shape([[turn - 0.09, 1.66], [turn - 0.085, 1.55], [turn - 0.03, 1.475], [turn + 0.03, 1.475], [turn + 0.085, 1.55], [turn + 0.09, 1.66], [turn, 1.75]], skin, 0.3);
    x.fillStyle = 'rgba(30,18,14,.5)';
    for (const e of [-1, 1]) x.fillRect(turn * 1.5 + e * 0.034 - 0.013, 1.605, 0.026, 0.013);
    x.fillStyle = 'rgba(120,50,40,.4)';
    x.fillRect(turn * 1.5 - 0.022, 1.527, 0.044, 0.01);
    shape([[turn - 0.1, 1.6], [turn - 0.105, 1.7], [turn - 0.05, 1.775], [turn + 0.05, 1.775], [turn + 0.105, 1.7], [turn + 0.1, 1.6], [turn + 0.075, 1.675], [turn - 0.06, 1.69]], hair, 0.15);
    if (hat) shape([[turn - 0.105, 1.665], [turn - 0.115, 1.76], [turn - 0.07, 1.82], [turn + 0.07, 1.82], [turn + 0.115, 1.76], [turn + 0.105, 1.665]], hat, 0.25);
    x.restore();
  };
  return { diner, cook };
}
