// Shapes and pictures for the upper fronts of Auckland's shops (see auckland-fronts.js): casement windows, leaded glass, raised letters.
import * as T from 'three';
import { Bld } from '../geoms.js';
import { wrap } from '../textures.js';
import { PLATES, SHAPE, isDate } from './auckland-fronts.js';

const LIGHTS = 3;
const TRANSOM = 0.69; // how far up the window the casements end and the leaded lights begin

/** 1 wide and 1 high, stretched to about 2.8 by 1.7 m */
function frame(lo) {
  const B = new Bld();
  const bar = (x, y, w, h, z, d) => {
    if (lo) B.add(new T.PlaneGeometry(w, h), '#fff', new T.Matrix4().makeTranslation(x, y, 0.07));
    else B.box(x, y, z, w, h, d, '#fff');
  };
  for (const y of [0.018, 0.982]) bar(0, y, 1, 0.036, 0.045, 0.12);
  bar(0, TRANSOM, 1, 0.034, 0.05, 0.11);
  for (let i = 0; i <= LIGHTS; i++) bar(-0.489 + (i / LIGHTS) * 0.978, 0.5, 0.022, 1, 0.045, 0.11);
  if (lo) return B.geo();
  // the moving part of each light, set back a little
  for (let i = 0; i < LIGHTS; i++) {
    const c = -0.489 + ((i + 0.5) / LIGHTS) * 0.978;
    const half = 0.489 / LIGHTS - 0.011;
    for (const [y0, y1, t] of [
      [0.036, TRANSOM - 0.017, 0.016],
      [TRANSOM + 0.017, 0.964, 0.01],
    ]) {
      for (const s of [-1, 1]) B.box(c + s * (half - t / 2), (y0 + y1) / 2, 0.03, t, y1 - y0, 0.05, '#fff');
      for (const y of [y0 + t * 0.8, y1 - t * 0.8]) B.box(c, y, 0.03, half * 2, t * 1.6, 0.05, '#fff');
    }
  }
  return B.geo();
}

/** glazing bars for the upper half of a sash window: three panes wide and two high. Stretched with the window */
function sashBars() {
  const B = new Bld();
  for (const x of [-0.145, 0.145]) B.box(x, 0.74, 0.07, 0.026, 0.46, 0.03, '#fff');
  B.box(0, 0.74, 0.07, 0.86, 0.014, 0.03, '#fff');
  return B.geo();
}
/** a steel window, three panes wide and four high */
function steelWindow() {
  const B = new Bld();
  for (let i = 0; i <= 3; i++) B.box((i / 3 - 0.5) * 0.96, 0.5, 0.045, i % 3 ? 0.022 : 0.04, 1, 0.08, '#fff');
  for (let i = 0; i <= 4; i++) B.box(0, 0.012 + (i / 4) * 0.976, 0.045, 1, i % 4 ? 0.014 : 0.024, 0.08, '#fff');
  return B.geo();
}
/** a stone urn with a pointed lid, 0.95 m high */
function urn() {
  const line = [[0.16, 0], [0.16, 0.06], [0.07, 0.1], [0.06, 0.22], [0.1, 0.27], [0.2, 0.36], [0.24, 0.5], [0.22, 0.56], [0.27, 0.59], [0.27, 0.63], [0.16, 0.68], [0.09, 0.76], [0.05, 0.8], [0.08, 0.86], [0.05, 0.93], [0, 0.95]];
  return new Bld().add(new T.LatheGeometry(line.map(p => new T.Vector2(...p)), 12), '#fff').geo();
}

export function frontProps(P) {
  const flat = () => new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  P.glassrail = [
    { g: new T.PlaneGeometry(1, 0.9).translate(0, 0.48, 0), m: 'clear' },
    { g: new Bld().box(0, 1, 0, 1, 0.05, 0.05, '#fff').geo(), m: 'tint' },
  ];
  P.casement = [{ g: frame(), m: 'tint' }];
  P.casement_lo = [{ g: frame(true), m: 'tint' }];
  P.leadlight = [{ g: flat(), m: 'leadlight' }];
  P.sashbars = [{ g: sashBars(), m: 'tint' }];
  P.steelwin = [{ g: steelWindow(), m: 'tint' }];
  P.urn = [{ g: urn(), m: 'tint' }];
  P.boss = [{ g: new Bld().add(new T.SphereGeometry(0.5, 12, 5, 0, 6.2832, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.16), '#fff').geo(), m: 'tint' }];
  P.plaque = [{ g: flat(), m: 'plaque' }];
}

/** red: how much the letters are painted. green: light and shade on the raised edges, 128 where the plaster is flat */
function drawPlates(x) {
  PLATES.forEach(([words, font, ink], i) => {
    const wide = 512 / (256 * (isDate(i) ? SHAPE.date : SHAPE.name));
    x.save();
    x.translate((i % 4) * 512, (i >> 2) * 256);
    x.beginPath();
    x.rect(0, 0, 512, 256);
    x.clip();
    x.fillStyle = 'rgb(0,122,0)';
    x.fillRect(0, 0, 512, 256);
    // the frame shades the top of the panel
    const shade = x.createLinearGradient(0, 0, 0, 40);
    shade.addColorStop(0, 'rgb(0,84,0)');
    shade.addColorStop(1, 'rgb(0,122,0)');
    x.fillStyle = shade;
    x.fillRect(0, 0, 512, 40);
    x.translate(256, 128);
    x.scale(wide, 1);
    x.textAlign = 'center';
    x.font = `170px sg-${font}, Overpass, Georgia, serif`;
    x.letterSpacing = isDate(i) ? '26px' : '12px';
    const m = x.measureText(words);
    const size = Math.min(170, (170 * 440) / wide / m.width);
    x.font = `${size}px sg-${font}, Overpass, Georgia, serif`;
    const t = x.measureText(words);
    const y = (t.actualBoundingBoxAscent - t.actualBoundingBoxDescent) / 2;
    const put = (dx, dy, colour) => {
      x.fillStyle = colour;
      x.fillText(words, dx, y + dy);
    };
    for (let k = 7; k > 0; k--) put(k * 0.8, k, `rgb(0,${52 + k * 8},0)`);
    for (let k = 3; k > 0; k--) put(-k, -k, 'rgb(0,178,0)');
    put(0, 0, `rgb(${(ink * 255) | 0},132,0)`);
    x.restore();
  });
}

const LEAD = '#2c3030';
const GLASS = ['#73827f', '#6b7b7c', '#7c8a84', '#66757a'];
/** four patterns of leaded glass, each for a row of three lights */
function drawLeads(x) {
  const W = 512 / 3;
  const H = 256;
  const shape = (pts, colour, line = 3) => {
    x.beginPath();
    pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p));
    x.closePath();
    x.fillStyle = colour;
    x.fill();
    x.strokeStyle = LEAD;
    x.lineWidth = line;
    x.stroke();
  };
  const grid = (nx, ny) => {
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const [a, b, c, d] = [(i * W) / nx, (j * H) / ny, ((i + 1) * W) / nx, ((j + 1) * H) / ny];
        shape([[a, b], [c, b], [c, d], [a, d]], GLASS[(i * 3 + j * 5) % 4]);
      }
  };
  const M = W / 2;
  const designs = [
    () => {
      // squares, with a coloured lozenge in the middle
      grid(4, 4);
      shape([[M, 50], [W - 34, 128], [M, 206], [34, 128]], '#8a7434');
      shape([[M, 92], [W - 62, 128], [M, 164], [62, 128]], '#7c2a26');
    },
    () => {
      // a tulip
      grid(3, 2);
      shape([[M - 4, 130], [M + 4, 130], [M + 4, 256], [M - 4, 256]], '#45654a');
      shape([[M, 215], [M + 52, 150], [M + 40, 205]], '#45654a');
      shape([[M, 215], [M - 52, 150], [M - 40, 205]], '#45654a');
      shape([[M - 34, 50], [M - 12, 80], [M, 132], [M - 28, 112]], '#86343a');
      shape([[M + 34, 50], [M + 12, 80], [M, 132], [M + 28, 112]], '#86343a');
      shape([[M, 40], [M + 14, 82], [M, 132], [M - 14, 82]], '#a5626a');
    },
    () => {
      // diamonds all over
      shape([[0, 0], [W, 0], [W, H], [0, H]], GLASS[0]);
      for (let i = -1; i < 4; i++)
        for (let j = -1; j < 9; j++) {
          const a = (i + (j % 2 ? 0.5 : 0)) * (W / 3);
          const b = j * 32;
          shape([[a, b], [a + W / 6, b + 32], [a, b + 64], [a - W / 6, b + 32]], (i * 7 + j * 3) % 11 === 0 ? '#8a7434' : GLASS[(i + j + 8) % 4]);
        }
    },
    () => {
      // a rising sun
      shape([[0, 0], [W, 0], [W, H], [0, H]], GLASS[1]);
      const rays = 7;
      for (let i = 0; i < rays; i++) {
        const [a, b] = [Math.PI - (i * Math.PI) / rays, Math.PI - ((i + 1) * Math.PI) / rays];
        const p = t => [M + Math.cos(t) * 260, H - Math.sin(t) * 330];
        shape([[M, H], p(a), p(b)], i % 2 ? GLASS[2] : '#8f7a3c');
      }
      x.beginPath();
      x.ellipse(M, H, 44, 66, 0, 0, 7);
      x.fillStyle = '#9a5a2a';
      x.fill();
      x.stroke();
    },
  ];
  designs.forEach((draw, i) => {
    for (let k = 0; k < 3; k++) {
      x.save();
      x.translate((i % 2) * 512 + k * W, (i >> 1) * H);
      x.beginPath();
      x.rect(0, 0, W, H);
      x.clip();
      draw();
      x.restore();
    }
  });
}

const picture = (w, h, draw, srgb) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  return wrap(c, srgb);
};
export function frontMats(M, std, cell) {
  M.plaque = std({ map: picture(2048, 1024, drawPlates, false), roughness: 0.85 }, cell(4, 1));
  M.leadlight = std({ map: picture(1024, 512, drawLeads, true), roughness: 0.16, metalness: 0.25, envMapIntensity: 1.2 }, cell(2));
}
