// Shop signs. Each place has one sheet of designed signs: long boards for the front of a shop, short ones that hang or
// stick out, round ones and tall ones. Every sign has its own colours, lettering and layout, and some are older than others.
// The shops are invented. Fonts are in assets/fonts, cut down to the letters used here (tools/sign-fonts.py).
import { painted } from './sign-paint.js';
import { plateLetters } from './places/auckland-fronts.js';
import { ALSO, MORE } from './places/auckland-signs.js';
import { RETAIL } from './retail/signs.js';
import { pylonLooks } from './retail/pylon-art.js';
import { asHanging } from './places/auckland-hung.js';
import { TRADES } from './places/auckland-trades.js';
export const SHEET = 2048;
export const KINDS = { long: [1024, 144, 2], hang: [400, 144, 5], tall: [126, 340, 16], round: [204, 204, 10], street: [256, 60, 8], pylon: [341, 682, 6] }; // cell width, height, how many in a row
const laid = {};
/** how a place's sheet is laid out: { where each kind's rows start, tall: how high the sheet is } */
export function layoutOf(place) {
  if (laid[place]) return laid[place];
  const L = { at: {}, tall: 0 };
  for (const kind in KINDS) {
    const [, h, row] = KINDS[kind];
    L.at[kind] = L.tall;
    L.tall += Math.ceil((SETS[place][kind] || []).length / row) * h;
  }
  return (laid[place] = L);
}
export const FONTS = { script: 'Pacifico', script2: 'Yellowtail', fat: 'Lobster', slab: 'Abril Fatface', serif: 'Playfair Display', tight: 'Anton', caps: 'Bebas Neue', thin: 'Josefin Sans', deco: 'Righteous', soft: 'Fredoka', west: 'Rye', type: 'Special Elite', neon: 'Monoton', pen: 'Permanent Marker', brush: 'Ma Shan Zheng', grass: 'Liu Jian Mao Cao', fun: 'ZCOOL KuaiLe', song: 'Noto Serif TC', hei: 'Noto Sans TC', han: 'Black Han Sans' };
export async function loadSignFonts() { const q = Object.entries(FONTS).map(async ([k, n]) => { const f = new FontFace('sg-' + k, `url(${new URL(`../assets/fonts/${n.replace(/ /g, '')}.woff2`, import.meta.url)})`); document.fonts.add(await f.load()) }); await Promise.allSettled(q) } // a missing font falls back to the browser's own

/* ---- drawing ---- */
const fam = k => `"sg-${k}", ${/brush|grass|fun|song|hei/.test(k) ? '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", ' : ''}Overpass, Arial, sans-serif`;
/** text fitted into a box centred on x, y; o: sp = letter spacing as a share of the size, al = left|right, line = outline colour, sh = shadow colour, up = vertical stack */
function put(c, k, s, x, y, w, h, col, o = {}) {
  c.save(); c.textBaseline = 'alphabetic'; c.fillStyle = col; c.lineJoin = 'round'; const sp = 'letterSpacing' in c ? o.sp || 0 : 0, set = z => { c.font = `${z}px ${fam(k)}`; if ('letterSpacing' in c) c.letterSpacing = sp * z + 'px' };
  if (o.up) { const g = [...s], z = Math.min(w, h / g.length * .96); set(z); c.textAlign = 'center'; g.forEach((t, i) => { const cy = y + (i - (g.length - 1) / 2) * h / g.length; if (o.line) { c.strokeStyle = o.line; c.lineWidth = z * .1; c.strokeText(t, x, cy + z * .36) } c.fillText(t, x, cy + z * .36) }); c.restore(); return }
  set(100); const m = c.measureText(s), tw = m.width - sp * 100, a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent, z = Math.min(w / tw, h / (a + d)) * 100; set(z); const W = tw * z / 100, by = y + (a - d) / 2 * z / 100, X = o.al === 'left' ? x : o.al === 'right' ? x - W : x - W / 2; c.textAlign = 'left';
  if (o.sh) { c.fillStyle = o.sh; c.fillText(s, X + z * .05, by + z * .06); c.fillStyle = col } if (o.line) { c.strokeStyle = o.line; c.lineWidth = z * .09; c.strokeText(s, X, by) } c.fillText(s, X, by); c.restore(); return W;
}
const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h) }, frame = (c, w, h, i, t, col) => { c.strokeStyle = col; c.lineWidth = t; c.strokeRect(i, i, w - 2 * i, h - 2 * i) }, disc = (c, x, y, r, col, line) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (line) { c.strokeStyle = col; c.lineWidth = line; c.stroke() } else { c.fillStyle = col; c.fill() } };
const planks = (c, w, h, a, b, r, v) => { const n = v ? Math.round(w / 26) : 4; for (let i = 0; i < n; i++) { rect(c, v ? i * w / n : 0, v ? 0 : i * h / n, v ? w / n : w, v ? h : h / n, r() < .5 ? a : b); rect(c, v ? i * w / n : 0, v ? 0 : i * h / n, v ? 1.5 : w, v ? h : 1.5, 'rgba(0,0,0,.4)') } c.strokeStyle = 'rgba(0,0,0,.1)'; c.lineWidth = 1; for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, l = 20 + r() * 80; c.beginPath(); c.moveTo(x, y); v ? c.lineTo(x + 1, y + l) : c.lineTo(x + l, y + 1); c.stroke() } };
const splash = (c, x, y, w, h, col, r) => { c.strokeStyle = col; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { c.lineWidth = h / 6; const q = y + (i / 8 - .5) * h * .8, a = (r() - .5) * w * .12; c.beginPath(); c.moveTo(x - w / 2 + a + w * .05, q); c.quadraticCurveTo(x, q - h * .06, x + w / 2 + a - w * .06, q + (r() - .5) * 6); c.stroke() } c.lineCap = 'butt' };
const ICON = {
  cup: (c, x, y, s, a) => { c.fillStyle = c.strokeStyle = a; c.lineWidth = s * .09; c.beginPath(); c.moveTo(x - s * .4, y - s * .15); c.lineTo(x + s * .3, y - s * .15); c.quadraticCurveTo(x + s * .28, y + s * .4, x - s * .05, y + s * .4); c.quadraticCurveTo(x - s * .38, y + s * .4, x - s * .4, y - s * .15); c.fill(); c.beginPath(); c.arc(x + s * .33, y + s * .05, s * .13, -1.4, 1.6); c.stroke(); for (const e of [-.2, .02]) { c.beginPath(); c.moveTo(x + e * s, y - s * .25); c.quadraticCurveTo(x + (e + .1) * s, y - s * .35, x + e * s, y - s * .48); c.stroke() } },
  leaf: (c, x, y, s, a) => { c.fillStyle = a; for (const [dx, r] of [[0, 0], [-.24, -.7], [.24, .7]]) { c.save(); c.translate(x + dx * s, y + s * .1); c.rotate(r); c.beginPath(); c.moveTo(0, s * .3); c.quadraticCurveTo(-s * .26, -s * .1, 0, -s * .5); c.quadraticCurveTo(s * .26, -s * .1, 0, s * .3); c.fill(); c.restore() } },
  fish: (c, x, y, s, a) => { c.fillStyle = a; c.beginPath(); c.ellipse(x - s * .05, y, s * .38, s * .2, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + s * .25, y); c.lineTo(x + s * .52, y - s * .22); c.lineTo(x + s * .52, y + s * .22); c.fill(); c.globalCompositeOperation = 'source-over'; disc(c, x - s * .25, y - s * .05, s * .035, '#fff') },
  bowl: (c, x, y, s, a) => { c.fillStyle = c.strokeStyle = a; c.beginPath(); c.arc(x, y, s * .42, 0, Math.PI); c.fill(); c.fillRect(x - s * .18, y + s * .38, s * .36, s * .08); c.lineWidth = s * .05; for (const e of [0, .09]) { c.beginPath(); c.moveTo(x - s * .1 + e * s, y - s * .02); c.lineTo(x + s * (.34 + e), y - s * .48); c.stroke() } for (const e of [-.26, -.14, -.02]) { c.beginPath(); c.arc(x + e * s, y - s * .05, s * .07, Math.PI, 0); c.stroke() } },
  cross: (c, x, y, s, a) => { rect(c, x - s * .14, y - s * .42, s * .28, s * .84, a); rect(c, x - s * .42, y - s * .14, s * .84, s * .28, a) },
  wheel: (c, x, y, s, a) => { disc(c, x, y, s * .4, a, s * .09); disc(c, x, y, s * .07, a); c.strokeStyle = a; c.lineWidth = s * .025; for (let i = 0; i < 10; i++) { const t = i * .628; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t) * s * .4, y + Math.sin(t) * s * .4); c.stroke() } },
  cut: (c, x, y, s, a) => { c.strokeStyle = a; c.lineWidth = s * .08; for (const e of [-1, 1]) { disc(c, x + e * s * .2, y + s * .3, s * .12, a, s * .07); c.beginPath(); c.moveTo(x + e * s * .13, y + s * .2); c.lineTo(x - e * s * .2, y - s * .45); c.stroke() } },
  star: (c, x, y, s, a) => { c.fillStyle = a; c.beginPath(); for (let i = 0; i < 10; i++) { const r = s * (i % 2 ? .19 : .46), t = i * Math.PI / 5 - Math.PI / 2; c.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r) } c.fill() },
  slice: (c, x, y, s, a) => { c.fillStyle = a; c.beginPath(); c.moveTo(x - s * .36, y - s * .3); c.quadraticCurveTo(x, y - s * .5, x + s * .36, y - s * .3); c.lineTo(x, y + s * .48); c.fill(); for (const [u, v] of [[-.1, -.15], [.12, -.08], [0, .12]]) disc(c, x + u * s, y + v * s, s * .06, '#b3261a') },
  cone: (c, x, y, s, a) => {
    c.fillStyle = '#c98c3c';
    c.beginPath();
    c.moveTo(x - s * .22, y - s * .02);
    c.lineTo(x + s * .22, y - s * .02);
    c.lineTo(x, y + s * .5);
    c.fill();
    disc(c, x - s * .12, y - s * .12, s * .17, a);
    disc(c, x + s * .13, y - s * .12, s * .17, '#f0d9a8');
    disc(c, x, y - s * .32, s * .17, '#8fc8a8');
  },
  flower: (c, x, y, s, a) => { for (let i = 0; i < 6; i++) disc(c, x + Math.cos(i * 1.047) * s * .24, y + Math.sin(i * 1.047) * s * .24, s * .17, a); disc(c, x, y, s * .12, '#f2c230') },
  key: (c, x, y, s, a) => { disc(c, x - s * .22, y, s * .17, a, s * .09); rect(c, x - s * .06, y - s * .05, s * .5, s * .1, a); rect(c, x + s * .28, y, s * .07, s * .18, a) },
  crab: (c, x, y, s, a) => { c.fillStyle = c.strokeStyle = a; c.beginPath(); c.ellipse(x, y + s * .08, s * .28, s * .19, 0, 0, 7); c.fill(); c.lineWidth = s * .06; for (const e of [-1, 1]) { disc(c, x + e * s * .36, y - s * .25, s * .1, a); for (const q of [0, .14, .28]) { c.beginPath(); c.moveTo(x + e * s * .2, y + q * s); c.lineTo(x + e * s * .46, y + (q + .1) * s); c.stroke() } c.beginPath(); c.moveTo(x + e * s * .2, y); c.lineTo(x + e * s * .36, y - s * .22); c.stroke() } }
};
const icon = (c, n, x, y, s, a) => { c.save(); ICON[n](c, x, y, s, a); c.restore() };

/* ---- layouts: each fills a w by h sign; t = its texts, p = its colours [board, lettering, accent], k = its fonts ---- */
const LOOK = {
  /** one line of big characters over a spaced line of small capitals */
  over: (c, w, h, { t, p, k, sp = .28 }) => { rect(c, 0, 0, w, h, p[0]); put(c, k[0], t[0], w / 2, h * .36, w * .84, h * .5, p[1], { sp }); put(c, k[1], t[1], w / 2, h * .74, w * .86, h * .15, p[2] || p[1], { sp: .12 }); if (t[2]) put(c, k[1], t[2], w / 2, h * .91, w * .3, h * .06, p[2] || p[1], { sp: .1 }) },
  /** two words stacked in heavy type at one end, a rule between, the rest left plain */
  stack: (c, w, h, { t, p, k, at = .16 }) => { rect(c, 0, 0, w, h, p[0]); const x = w * at, b = w * (w > h * 4 ? .2 : .8); put(c, k[0], t[0], x, h * .3, b, h * .32, p[1]); rect(c, x - b * .42, h * .485, b * .84, h * .03, p[2] || p[1]); put(c, k[0], t[1], x, h * .68, b, h * .28, p[1]); if (t[2]) put(c, k[1] || k[0], t[2], x, h * .9, b, h * .08, p[2] || p[1], { sp: .08 }); if (t[3]) put(c, k[2], t[3], w * .72, h / 2, w * .42, h * .44, p[2] || p[1]) },
  /** one name in the middle with room round it */
  plain: (c, w, h, { t, p, k, sp, f = .5, edge }) => { rect(c, 0, 0, w, h, p[0]); if (edge) frame(c, w, h, h * .07, h * .025, p[2] || p[1]); put(c, k[0], t[0], w / 2, t[1] ? h * .42 : h * .5, w * .84, h * f, p[1], { sp }); if (t[1]) put(c, k[1] || k[0], t[1], w / 2, h * .82, w * .7, h * .13, p[2] || p[1], { sp: .14 }) },
  /** picture at one end, name beside it */
  mark: (c, w, h, { t, p, k, i, sp }) => { rect(c, 0, 0, w, h, p[0]); const s = h * .8, W = w - s - h * .5; icon(c, i, h * .2 + s / 2, h / 2, s, p[2] || p[1]); const x = h * .3 + s + W / 2; put(c, k[0], t[0], x, t[1] ? h * .4 : h * .5, W, h * (t[1] ? .46 : .56), p[1], { sp }); if (t[1]) put(c, k[1] || k[0], t[1], x, h * .8, W * .92, h * .15, p[1], { sp: .1 }) },
  /** characters on the left, a second language on the right, divided by colour */
  halves: (c, w, h, { t, p, k }) => { rect(c, 0, 0, w, h, p[0]); rect(c, w * .5, 0, w * .5, h, p[2]); put(c, k[0], t[0], w * .25, h / 2, w * .42, h * .62, p[1], { sp: .08 }); put(c, k[1], t[1], w * .75, h * (t[2] ? .4 : .5), w * .42, h * .42, p[3] || p[0]); if (t[2]) put(c, k[1], t[2], w * .75, h * .8, w * .4, h * .16, p[3] || p[0], { sp: .05 }) },
  /** crowded corner-shop board: bright panels at both ends and a list of what it sells */
  busy: (c, w, h, { t, p, k }) => { rect(c, 0, 0, w, h, p[0]); rect(c, 0, h * .7, w, h * .3, p[2]); put(c, k[0], t[0], w / 2, h * .36, w * .52, h * .5, p[1], { line: p[3] }); put(c, k[1], t[1], w / 2, h * .85, w * .9, h * .16, p[3] || p[0], { sp: .06 }); for (const s of [.11, .89]) { disc(c, w * s, h * .36, h * .27, p[3] || p[2]); put(c, k[1], t[2], w * s, h * .36, h * .42, h * .2, p[0]) } },
  wood: (c, w, h, { t, p, k, r, v, sp = .1 }) => { planks(c, w, h, p[0], p[3] || p[0], r, v); put(c, k[0], t[0], w / 2, t[1] ? h * .42 : h * .5, w * .8, h * .44, p[1], { sp }); if (t[1]) put(c, k[1] || k[0], t[1], w / 2, h * .8, w * .6, h * .13, p[2] || p[1], { sp: .16 }) },
  brushed: (c, w, h, { t, p, k, r }) => { rect(c, 0, 0, w, h, p[0]); splash(c, w / 2, h * .42, w * .78, h * .62, p[2], r); put(c, k[0], t[0], w / 2, h * .42, w * .72, h * .5, p[1]); if (t[1]) put(c, k[1], t[1], w / 2, h * .87, w * .6, h * .1, p[2], { sp: .2 }); frame(c, w, h, h * .02, h * .045, p[2]) },
  /** lettering in tubes of light on a dark board */
  glow: (c, w, h, { t, p, k }) => { rect(c, 0, 0, w, h, p[0]); c.shadowColor = p[1]; c.shadowBlur = h * .16; put(c, k[0], t[0], w / 2, t[1] ? h * .4 : h * .5, w * .84, h * .5, p[1]); if (t[1]) { c.shadowColor = p[2]; put(c, k[1], t[1], w / 2, h * .82, w * .7, h * .16, p[2], { sp: .15 }) } c.shadowBlur = 0; frame(c, w, h, h * .06, h * .02, p[2] || p[1]) },
  stripes: (c, w, h, { t, p, k }) => { const n = Math.round(w / h * 4); for (let i = -2; i < n * 2; i++) { c.fillStyle = [p[0], p[2], p[0], p[3]][(i + 4) % 4]; c.beginPath(); const a = w / n; c.moveTo(i * a, 0); c.lineTo((i + 1) * a, 0); c.lineTo((i + 1) * a - h * .5, h); c.lineTo(i * a - h * .5, h); c.fill() } rect(c, w * .14, h * .16, w * .72, h * .68, p[0]); put(c, k[0], t[0], w / 2, h * .5, w * .64, h * .44, p[1]) },
  /** tall: characters from the top down, or a name turned on its side */
  down: (c, w, h, { t, p, k, edge, line }) => { rect(c, 0, 0, w, h, p[0]); if (edge) frame(c, w, h, w * .06, w * .035, p[2] || p[1]); const cap = t[1] ? .2 : .06; put(c, k[0], t[0], w / 2, h * (1 - cap + .06) / 2, w * .72, h * (1 - cap - .06), p[1], { up: 1, line }); if (t[1]) { rect(c, 0, h * .84, w, h * .16, p[2] || p[1]); put(c, k[1], t[1], w / 2, h * .92, w * .84, h * .08, p[0]) } },
  side: (c, w, h, { t, p, k, edge, i }) => { rect(c, 0, 0, w, h, p[0]); if (edge) frame(c, w, h, w * .06, w * .035, p[2] || p[1]); if (i) icon(c, i, w / 2, w * .5, w * .7, p[2] || p[1]); c.save(); c.translate(w / 2, i ? h * .6 : h / 2); c.rotate(Math.PI / 2); put(c, k[0], t[0], 0, 0, h * (i ? .64 : .84), w * .56, p[1], { sp: .03 }); c.restore() },
  /** street name: white on green inside a thin white line */
  street: (c, w, h, { t, p, k }) => { rect(c, 0, 0, w, h, p[1]); rect(c, 3, 3, w - 6, h - 6, p[0]); put(c, k[0], t[0], w / 2, h * .52, w * .8, h * .62, p[1]) },
  /** round: a picture or a letter inside a ring */
  badge: (c, w, h, { t, p, k, i, ring }) => { rect(c, 0, 0, w, h, p[0]); const m = w / 2; if (ring) { disc(c, m, m, w * .44, p[2], w * .03); disc(c, m, m, w * .31, p[2], w * .012) } if (i) icon(c, i, m, m - (t[0] && !ring ? h * .1 : 0), w * (ring ? .46 : .5), p[1]); if (t[0]) ring ? arc(c, k[0], t[0], m, m, w * .345, w * .082, p[2]) : put(c, k[0], t[0], m, i ? h * .78 : m, w * .72, h * (i ? .16 : .5), p[1]) }
};
function arc(c, k, s, x, y, r, z, col) { c.save(); c.font = `${z}px ${fam(k)}`; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const g = [...s], ws = g.map(q => c.measureText(q).width + z * .14), tot = ws.reduce((a, b) => a + b, 0) / r; let a = -tot / 2; for (let i = 0; i < g.length; i++) { const d = ws[i] / r; c.save(); c.translate(x, y); c.rotate(a + d / 2); c.fillText(g[i], 0, -r); c.restore(); a += d } c.restore() }

Object.assign(LOOK, pylonLooks({ put, rect }));

/** [layout, texts, fonts, colours, years out in the weather 0-1, extras] */
const AKL = {
  long: [
    ['over', ['金记砂锅面馆', 'GOLDEN KETTLE CLAYPOT NOODLE HOUSE', 'SINCE 1994'], ['brush', 'serif'], ['#f3f1ea', '#3c3a37'], .25],
    ['stack', ['NORTH', 'SOUTH', 'KITCHEN & BAR', 'small plates, big fire'], ['tight', 'caps', 'script2'], ['#141414', '#f2efe6', '#e8b04a'], 0],
    ['halves', ['四川火锅', 'SICHUAN HOT POT', '麻辣  ·  串串  ·  燒烤'], ['fun', 'hei'], ['#b81d18', '#ffd83a', '#ffd83a', '#a31611'], .3],
    ['plain', ['Valley Road Bakehouse', 'PIES  ·  SOURDOUGH  ·  CUSTARD SQUARES'], ['fat', 'thin'], ['#efe2c4', '#5b2f1a', '#a0602c'], .35, { f: .6 }],
    ['busy', ['亞洲鮮果超市', 'ASIAN FRUIT & VEGE MARKET  ·  SEAFOOD  ·  RICE  ·  FROZEN  ·  OPEN 7 DAYS', '7 天'], ['hei', 'hei'], ['#0f7a3d', '#fff04a', '#f4f2e4', '#0b5a2c'], .4],
    ['busy', ['EDEN DAIRY', 'MILK  ·  BREAD  ·  PAPERS  ·  ICE CREAM  ·  PHONE CARDS  ·  HOT PIES', 'OPEN'], ['soft', 'soft'], ['#f6f4ee', '#1a4aa8', '#1a4aa8', '#f6f4ee'], .7],
    ['plain', ['SECOND SPIN RECORDS', 'VINYL BOUGHT & SOLD'], ['deco', 'type'], ['#0f6e74', '#f6e7b8', '#f09a3a'], .15, { f: .5 }],
    ['wood', ['hemi & daughters', 'COFFEE ROASTERS'], ['thin', 'thin'], ['#8a5f3b', '#fbf7ec', '#fbf7ec', '#7b5232'], .1, { v: 1 }],
    ['halves', ['숯불갈비', 'EMBER KOREAN BBQ', '점심 특선  ·  LUNCH SPECIALS'], ['han', 'han'], ['#f5f3ee', '#1d1c1b', '#d4451d', '#fff'], .15],
    ['mark', ['Sunday Blooms', 'FLORIST & GARDEN'], ['script', 'thin'], ['#f0ece6', '#2e4a3a', '#c96a7f'], .05, { i: 'flower' }],
    ['mark', ['鴻運海鮮酒家', 'LUCKY TIDE SEAFOOD RESTAURANT  ·  YUM CHA DAILY'], ['song', 'serif'], ['#6d1016', '#f0cf7a', '#f0cf7a'], .3, { i: 'crab', sp: .2 }],
    ['plain', ['MOUNT EDEN HARDWARE', 'PAINT  ·  TIMBER  ·  KEYS CUT  ·  EST. 1958'], ['caps', 'caps'], ['#f2c21a', '#1c1b19', '#a31d16'], .6, { f: .56, sp: .04 }]
  ],
  hang: [
    ['brushed', ['Dumpling Barn', 'HAND FOLDED DAILY'], ['script', 'thin'], ['#f5f3ee', '#f5f3ee', '#20303c'], .1],
    ['mark', ['水餃店', 'Dumpling Lane'], ['song', 'west'], ['#b3201c', '#ffe08a', '#ffe08a'], .35, { i: 'bowl' }],
    ['stripes', ['BARBER'], ['west'], ['#f4f1e8', '#22211f', '#b3262a', '#27477f'], .2],
    ['plain', ['맛있는 분식', 'SEOUL SNACK BAR'], ['han', 'hei'], ['#1f2f86', '#fff', '#ffd23c'], .2, { f: .46 }],
    ['plain', ['sushi · pond'], ['soft'], ['#f7f6f2', '#1e1d1c', '#c8281e'], .05, { edge: 1, f: .4 }],
    ['mark', ['FISH & CHIPS', 'FRESH EVERY DAY'], ['fat', 'caps'], ['#e9f1f3', '#15508a', '#15508a'], .6, { i: 'fish' }],
    ['plain', ['茶  tea & moon', ''], ['song'], ['#f3c9cf', '#5a2c3c', '#5a2c3c'], 0, { f: .44 }],
    ['mark', ['PHARMACY', '藥房'], ['caps', 'hei'], ['#f6f8f5', '#0d7a4c', '#0d7a4c'], .15, { i: 'cross' }],
    ['glow', ['HOT POT', '火鍋'], ['neon', 'hei'], ['#1a1012', '#ff6a50', '#ffc760'], .05],
    ['plain', ['THE LAUNDRY ROOM', 'WASH  ·  DRY  ·  FOLD'], ['thin', 'thin'], ['#dfeaec', '#25566b', '#25566b'], .1, { f: .3 }],
    ['wood', ['Old Tram Books', 'SECONDHAND & RARE'], ['west', 'type'], ['#2f4436', '#efe0b6', '#efe0b6', '#2a3d31'], .4],
    ['plain', ['足浴 按摩', 'FOOT MASSAGE  ·  OPEN LATE'], ['hei', 'hei'], ['#fbe34a', '#c01f1b', '#c01f1b'], .45, { f: .5 }],
    ['mark', ['spoke & chain', 'BIKE REPAIRS'], ['soft', 'caps'], ['#23262a', '#f2f2ee', '#f08a24'], .05, { i: 'wheel' }],
    ['plain', ['Bánh Mì Saigon', 'PHỞ  ·  BÚN  ·  CÀ PHÊ'], ['fat', 'soft'], ['#f4d23c', '#c3221c', '#1e6b3c'], .25, { f: .5 }],
    ['stack', ['CURRY', 'LEAF', 'SOUTH INDIAN KITCHEN'], ['deco', 'caps'], ['#59245c', '#f6c341', '#f6ead0'], .1, { at: .5 }],
    ['plain', ['liquor & fine wine'], ['script2'], ['#2a1a1e', '#e9d9b0', '#e9d9b0'], .15, { f: .46, edge: 1 }],
    ['mark', ['鑰匙  KEYS CUT', 'SHOE REPAIRS WHILE YOU WAIT'], ['hei', 'caps'], ['#d93a1e', '#fff', '#fff'], .55, { i: 'key' }],
    ['plain', ['TRAVEL 旅遊', '機票  ·  FLIGHTS  ·  VISA'], ['hei', 'hei'], ['#1a86b8', '#fff', '#ffe25a'], .35, { f: .44 }],
    ['mark', ['Ngā Kete', 'GIFTS & WEAVING'], ['slab', 'thin'], ['#1d3b36', '#f0e6cc', '#d98a3a'], 0, { i: 'leaf' }],
    ['brushed', ['拉面一番', 'RAMEN BAR'], ['grass', 'thin'], ['#efe9dc', '#efe9dc', '#9f1f1a'], .2]
  ],
  tall: [
    ['down', ['燒臘飯店'], ['song'], ['#a51b17', '#ffd95a'], .4, { edge: 1 }], ['down', ['兰州拉面', 'NOODLES'], ['brush', 'caps'], ['#f4f1e6', '#1f1e1c', '#b0221b'], .2], ['side', ['KOREAN BBQ'], ['caps'], ['#181818', '#f4efe2', '#e2542a'], .05, { edge: 1 }], ['down', ['海鮮酒家'], ['hei'], ['#104a86', '#fff', '#ffd23c'], .35, { edge: 1 }],
    ['down', ['點心', 'YUM CHA'], ['song', 'serif'], ['#f2c632', '#8f1712', '#8f1712'], .3], ['side', ['Espresso'], ['script'], ['#ece4d4', '#4a2a1a', '#4a2a1a'], .1, { i: 'cup' }], ['down', ['火锅'], ['fun'], ['#1a0f0f', '#ff5a3a', '#ff5a3a'], .05, { edge: 1 }], ['down', ['한식당'], ['han'], ['#f5f3ee', '#1f3f95', '#c8281e'], .2, { edge: 1 }],
    ['side', ['BOOKS 書店'], ['hei'], ['#23513c', '#f2e7c4'], .35], ['down', ['茶'], ['grass'], ['#e7efe0', '#2c4c2e', '#2c4c2e'], .05, { edge: 1 }], ['side', ['LIQUOR'], ['tight'], ['#c9201c', '#fff', '#fff'], .5], ['down', ['小笼包'], ['brush'], ['#f6f3ea', '#a31d18', '#a31d18'], .15, { edge: 1 }],
    ['side', ['Barber'], ['fat'], ['#223a66', '#f4efe2', '#d8413a'], .2, { i: 'cut' }], ['down', ['粥麵專家'], ['hei'], ['#ffe04a', '#111', '#c51f1a'], .45, { line: '#fff' }], ['side', ['PHO & GRILL'], ['deco'], ['#1e6b46', '#ffe9a0'], .25], ['down', ['眼鏡', 'OPTICAL'], ['hei', 'caps'], ['#fff', '#1a6aa8', '#1a6aa8'], .2]
  ],
  round: [
    ['badge', ['TWIN PEAKS COFFEE ROASTERS'], ['caps'], ['#f4f0e6', '#2b211b', '#2b211b'], .05, { i: 'cup', ring: 1 }], ['badge', ['酒'], ['brush'], ['#b81f1a', '#fbe9c0'], .1], ['badge', ['SUPERFINE'], ['tight'], ['#f2efe8', '#1a1a1a', '#1a1a1a'], .05, { i: 'star' }], ['badge', ['tea'], ['script'], ['#7fb7a0', '#fff'], 0], ['badge', ['HANDMADE PIZZA'], ['soft'], ['#f0c23c', '#9a2018', '#9a2018'], .1, { i: 'slice', ring: 1 }],
    ['badge', ['面'], ['fun'], ['#1c1c1c', '#ffcf3c'], .05], ['badge', [''], ['caps'], ['#f6f6f2', '#1a7f55'], .1, { i: 'cross' }], ['badge', ['GREENGROCER'], ['caps'], ['#26563a', '#e9e4c8', '#e9e4c8'], .2, { i: 'leaf', ring: 1 }], ['badge', ['BIKES'], ['caps'], ['#e2622a', '#fff'], .05, { i: 'wheel' }], ['badge', ['福'], ['song'], ['#c02018', '#ffd75a'], .25]
  ]
};
const NY = {
  long: [
    ['busy', ['AVENUE DELI & GROCERY', 'SANDWICHES  ·  SALAD BAR  ·  COLD BEER  ·  FLOWERS  ·  ATM  ·  OPEN 24 HOURS', '24 HR'], ['tight', 'caps'], ['#c2201c', '#fff', '#f6d23a', '#8c1410'], .4],
    ['plain', ["Salvatore's", 'BRICK OVEN PIZZA'], ['fat', 'caps'], ['#f3ecd8', '#a31d18', '#1f5a34'], .25, { f: .58 }],
    ['plain', ['field notes', 'COFFEE'], ['thin', 'thin'], ['#161616', '#f3efe4', '#f3efe4'], 0, { f: .44, sp: .06 }],
    ['wood', ['THIRD STREET BOOKS', 'NEW & USED'], ['slab', 'type'], ['#20402f', '#ecd9a0', '#ecd9a0', '#1c3a2a'], .3],
    ['mark', ['Marigold', 'FLOWERS & PLANTS'], ['script', 'thin'], ['#f1e9ea', '#33463a', '#d9853b'], .05, { i: 'flower' }],
    ['busy', ['BUBBLES LAUNDROMAT', 'WASH & FOLD  ·  DRY CLEANING  ·  ALTERATIONS  ·  DROP OFF BEFORE 9', 'OPEN'], ['soft', 'soft'], ['#dcecf5', '#1a5fae', '#1a5fae', '#f8fbfc'], .5],
    ['plain', ['Lindqvist & Daughter', 'BAKERS SINCE 1931'], ['serif', 'serif'], ['#22354c', '#e9cf8c', '#e9cf8c'], .15, { f: .5 }],
    ['plain', ['GARCIA HARDWARE', 'PAINT  ·  LOCKS  ·  PLUMBING  ·  KEYS MADE'], ['tight', 'caps'], ['#f0bb1c', '#1a1a1a', '#a11c16'], .55, { f: .56, sp: .03 }],
    ['mark', ['EASTSIDE PHARMACY', 'PRESCRIPTIONS  ·  SURGICAL SUPPLIES'], ['caps', 'caps'], ['#f5f7f4', '#14684a', '#14684a'], .3, { i: 'cross', sp: .05 }],
    ['halves', ['金龍麵家', 'GOLDEN DRAGON', 'NOODLES & DUMPLINGS'], ['song', 'tight'], ['#9e1a16', '#ffd65a', '#f6e9c4', '#9e1a16'], .35],
    ['stack', ['TACO', 'NORTE', 'TAQUERIA', 'al pastor  ·  birria  ·  aguas'], ['west', 'caps', 'pen'], ['#157f86', '#fff3d0', '#ffcf45'], .15],
    ['plain', ['MERCER WINE & SPIRITS'], ['serif'], ['#3a1820', '#ecdcb8', '#ecdcb8'], .2, { f: .36, edge: 1 }]
  ],
  hang: [
    ['stripes', ['BARBER'], ['west'], ['#f4f1e8', '#22211f', '#b3262a', '#27477f'], .25], ['mark', ['BAGELS', 'BOILED BY HAND'], ['fat', 'caps'], ['#e8dcc0', '#4b2a16', '#b0702c'], .15, { i: 'cup' }], ['glow', ['OPEN', 'LATE'], ['neon', 'caps'], ['#101018', '#ff5f7a', '#57d6ff'], 0], ['plain', ['psychic'], ['script2'], ['#3a2158', '#f6c7ef', '#f6c7ef'], .1, { edge: 1 }],
    ['mark', ['CYCLES', 'SALES & SERVICE'], ['deco', 'caps'], ['#f2f2ee', '#1d2a33', '#d6451f'], .1, { i: 'wheel' }], ['plain', ['Tailor', 'ALTERATIONS WHILE YOU WAIT'], ['slab', 'caps'], ['#2c2c2e', '#f0e7d2', '#d6b46a'], .25, { f: .46 }], ['mark', ['PIZZA', 'BY THE SLICE'], ['soft', 'caps'], ['#c1231c', '#fff4d6', '#ffcc4a'], .2, { i: 'slice' }], ['plain', ['TATTOO'], ['west'], ['#151313', '#d8b86a', '#d8b86a'], .2, { edge: 1, f: .46 }],
    ['brushed', ['ramen', 'NIGHTLY FROM 5'], ['pen', 'thin'], ['#f4f0e6', '#f4f0e6', '#a3241c'], .05], ['plain', ['NAILS & SPA', 'WALK-INS WELCOME'], ['script2', 'thin'], ['#f7dfe4', '#a32457', '#a32457'], .1, { f: .44 }], ['mark', ['LOCKSMITH', '24 HOURS'], ['tight', 'caps'], ['#f3cd22', '#1b1b1b', '#1b1b1b'], .5, { i: 'key' }], ['plain', ['apothecary'], ['serif'], ['#e6ebe4', '#2b4a3c', '#2b4a3c'], 0, { f: .5, edge: 1 }],
    ['mark', ['FISH MARKET', 'SHUCKED TO ORDER'], ['caps', 'caps'], ['#12395c', '#f0f4f4', '#8fd0e0'], .3, { i: 'fish' }], ['stack', ['VINYL', 'VAULT', 'RECORDS'], ['deco', 'caps'], ['#e0602a', '#fff6e0', '#2a1a14'], .15, { at: .5 }], ['plain', ['Halal Grill', 'KEBAB  ·  FALAFEL  ·  RICE'], ['fat', 'soft'], ['#14743e', '#fff', '#ffdf4a'], .35, { f: .48 }], ['plain', ['gallery'], ['thin'], ['#f5f5f3', '#151515', '#151515'], 0, { f: .44, sp: .3 }],
    ['wood', ['the crooked pint', 'ALE HOUSE'], ['west', 'type'], ['#4b2f1f', '#f0dca8', '#f0dca8', '#432a1b'], .3], ['plain', ['PHO 2ND AVE', 'VIETNAMESE KITCHEN'], ['deco', 'caps'], ['#f4f1e4', '#b5301d', '#2c6b42'], .15, { f: .42 }], ['mark', ['SHOE REPAIR', 'SHINE  ·  HEELS  ·  SOLES'], ['tight', 'caps'], ['#1b3f7c', '#fff', '#ffd84a'], .55, { i: 'star' }], ['plain', ['gelato'], ['script'], ['#a9dcd0', '#7c2a44', '#7c2a44'], 0]
  ],
  tall: [
    ['side', ['HOTEL'], ['tight'], ['#1d1d22', '#ff8a5a', '#ff8a5a'], .2, { edge: 1 }], ['side', ['PIZZA'], ['caps'], ['#b8211b', '#fff3cf', '#ffd04a'], .35, { i: 'slice' }], ['side', ['DRUGS'], ['deco'], ['#1b6b4a', '#f6f4e6', '#f6f4e6'], .5, { i: 'cross' }], ['side', ['Liquors'], ['fat'], ['#2a2a58', '#ffc94a', '#ffc94a'], .35, { edge: 1 }],
    ['side', ['PARKING'], ['caps'], ['#f0c41e', '#161616', '#161616'], .45], ['down', ['牛肉麵', 'NOODLE'], ['hei', 'caps'], ['#9c1a16', '#ffe07a', '#ffe07a'], .35], ['side', ['espresso'], ['thin'], ['#f0ebe0', '#2c2019', '#2c2019'], .05, { i: 'cup' }], ['side', ['LOFTS'], ['serif'], ['#20312b', '#e6d7ae', '#e6d7ae'], .1, { edge: 1 }],
    ['side', ['BARBER'], ['west'], ['#f2eee2', '#a3241e', '#24457c'], .3, { i: 'cut' }], ['side', ['BOOKS'], ['slab'], ['#234a36', '#efdfb0', '#efdfb0'], .25, { edge: 1 }], ['side', ['JAZZ'], ['neon'], ['#14121c', '#62d2ff', '#ff6a9a'], .05, { edge: 1 }], ['side', ['Records'], ['script'], ['#d8622a', '#fff2d8', '#fff2d8'], .15],
    ['down', ['茶室'], ['song'], ['#eee6d2', '#2c4030', '#2c4030'], .1, { edge: 1 }], ['side', ['GYM'], ['tight'], ['#161616', '#e8f04a', '#e8f04a'], .05], ['side', ['FLORIST'], ['thin'], ['#e6ecdf', '#3c5a3e', '#c9668a'], .05, { i: 'flower' }], ['side', ['OPTICIAN'], ['caps'], ['#fff', '#1a5f98', '#1a5f98'], .25]
  ],
  round: [
    ['badge', ['CORNER COFFEE COMPANY'], ['caps'], ['#1b1b1b', '#f2ecdc', '#f2ecdc'], .05, { i: 'cup', ring: 1 }], ['badge', ['ales'], ['west'], ['#274a38', '#efd693'], .3], ['badge', ['PIE'], ['tight'], ['#e9dcc0', '#8c231c', '#8c231c'], .1, { i: 'slice' }], ['badge', ['BLOOM'], ['thin'], ['#f5f2ee', '#c65a7c', '#2f4435'], 0, { i: 'flower' }], ['badge', ['OYSTERS & CHOWDER'], ['caps'], ['#163d5e', '#f0f2ec', '#f0f2ec'], .2, { i: 'fish', ring: 1 }],
    ['badge', ['&'], ['slab'], ['#d9482a', '#fff4e0'], .05], ['badge', [''], ['caps'], ['#f6f6f2', '#1a7f55'], .15, { i: 'cross' }], ['badge', ['BIKES'], ['caps'], ['#f0c02a', '#1a1a1a'], .1, { i: 'wheel' }], ['badge', ['vino'], ['script2'], ['#4a1a28', '#f0dcb6'], .1], ['badge', ['CUTS'], ['tight'], ['#f2efe6', '#25252a', '#25252a'], .1, { i: 'cut' }]
  ],
  street: ['1 AV', 'E 6 ST', 'E 7 ST', 'E 9 ST', 'E 10 ST', 'E 12 ST', 'E 13 ST', 'E 4 ST'].map(n => ['street', [n], ['caps'], ['#14603c', '#f1f4f0'], .12])
};
for (const kind in MORE) AKL[kind].push(...MORE[kind]);
AKL.hang.push(...AKL.long.map(asHanging));
export const SETS = { akl: AKL, ny: NY, retail: RETAIL, ind: TRADES };
/** every character drawn with font k, for cutting the fonts down */
export const lettersOf = k => [...new Set([...(ALSO[k] || ''), ...plateLetters(k), ...Object.values(SETS).flatMap(s => Object.values(s).flat()).flatMap(([l, t, f]) => f.includes(k) ? [...t.join('')] : [])])].sort().join('');

const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
/** sun, rain and dust: paler, streaked from the top edge, grimy along the bottom, chipped at the rim */
function age(c, w, h, a, r) { if (a > 0) { rect(c, 0, 0, w, h, `rgba(206,200,186,${a * .2})`); for (let i = 0; i < w / 7 * a; i++) { const x = r() * w, l = h * (.2 + r() * .8), b = 1 + r() * 5, q = c.createLinearGradient(0, 0, 0, l); q.addColorStop(0, `rgba(62,54,42,${.3 * a})`); q.addColorStop(1, 'rgba(62,54,42,0)'); rect(c, x, 0, b, l, q) } for (let i = 0; i < w * h / 900 * a; i++) { const e = r(), x = r() * w, y = e < .5 ? h - r() * r() * h * .25 : r() * h; rect(c, x, y, 1 + r() * 3, 1 + r() * 2, `rgba(${r() < .5 ? '230,226,214' : '70,58,44'},${.25 + r() * .3})`) } } const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, `rgba(40,34,26,${.1 + a * .16})`); q.addColorStop(.12, 'rgba(0,0,0,0)'); q.addColorStop(.8, 'rgba(0,0,0,0)'); q.addColorStop(1, `rgba(40,34,26,${.08 + a * .22})`); rect(c, 0, 0, w, h, q) }
/** the finished sheet as a texture; wrap turns a canvas into one */
export function sheet(place, wrap) {
  const e = document.createElement('canvas'), S = SETS[place], { at, tall } = layoutOf(place); e.width = SHEET; e.height = tall; const c = e.getContext('2d'); rect(c, 0, 0, SHEET, tall, '#777'); let seed = 11;
  for (const kind in KINDS) { const [w, h, row] = KINDS[kind], y0 = at[kind]; (S[kind] || []).forEach(([look, t, k, p, a, x = {}], i) => { const r = rng(seed += 7919); c.save(); c.translate(i % row * w, y0 + Math.floor(i / row) * h); c.beginPath(); c.rect(0, 0, w, h); c.clip(); LOOK[look](c, w, h, { t, k, p: painted(p, place, kind), r, ...x }); age(c, w, h, a, r); c.restore() }) }
  const m = wrap(e); m.anisotropy = 8; return m;
}

/* ---- boards ---- */
/** the two name plates on a corner pole: the avenue along it, the cross street across it. p = foot of the pole, x and z = its own axes */
export function namePlates(o, p, x, z, n) { const at = (a, d, y) => [p[0] + a[0] * d, p[1] + y, p[2] + a[1] * d]; addSign(o, 'ny', 'street', 0, at(x, .6, 4.95), [x[0], 0, x[1]], [z[0], 0, z[1]], .98, .23, .02, true); addSign(o, 'ny', 'street', 1 + n % 7, at(z, .6, 5.24), [-z[0], 0, -z[1]], [x[0], 0, x[1]], .98, .23, .02, true) }
/** board colour of a design, as linear r, g, b */
export const boardColour = (place, kind, i) => { const l = SETS[place][kind], h = painted(l[(i % l.length + l.length) % l.length][3], place, kind)[0], v = h.length < 5 ? [...h.slice(1)].map(x => x + x) : h.slice(1).match(/../g); return v.map(x => (parseInt(x, 16) / 255) ** 2.2) };
/** Add one board to the scene's fixed shapes. at = middle of its face, r = unit vector to the reader's right, n = unit vector out of the face,
    w, h = size in metres, d = thickness; both = readable from behind too. i counts round the kind's designs. */
export function addSign(o, place, kind, i, at, r, n, w, h, d = .07, both = false) {
  const [cw, ch, row] = KINDS[kind], { at: start, tall } = layoutOf(place), count = SETS[place][kind].length, y0 = start[kind], m = o.m('signs_' + place); i = (i % count + count) % count; (o.boards ||= []).push({ place, kind, i, x: at[0], y: at[1], z: at[2], nx: n[0], nz: n[2], from: m.p.length / 3 }); const px = 1.5, u0 = (i % row * cw + px) / SHEET, u1 = ((i % row + 1) * cw - px) / SHEET, v1 = 1 - (y0 + Math.floor(i / row) * ch + px) / tall, v0 = 1 - (y0 + (Math.floor(i / row) + 1) * ch - px) / tall;
  const P = (x, y, z) => [at[0] + r[0] * x + n[0] * z, at[1] + y, at[2] + r[2] * x + n[2] * z], uv = (x, y) => [u0 + (x + .5) * (u1 - u0), v0 + (y + .5) * (v1 - v0)], face = (pts, N, tx) => { const q = m.p.length / 3; for (let k = 0; k < pts.length; k++) { m.p.push(...pts[k]); m.n.push(...N); m.c.push(1, 1, 1); m.uv.push(...tx[k]) } for (let k = 1; k < pts.length - 1; k++) m.i.push(q, q + k, q + k + 1) };
  const ring = kind === 'round' ? Array.from({ length: 28 }, (_, k) => [Math.cos(k / 28 * 2 * Math.PI) / 2, Math.sin(k / 28 * 2 * Math.PI) / 2]) : [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]], N = n, B = n.map(v => -v);
  face(ring.map(([x, y]) => P(x * w, y * h, 0)), N, ring.map(q => uv(...q))); const back = ring.slice().reverse(); face(back.map(([x, y]) => P(x * w, y * h, -d)), B, back.map(([x, y]) => both ? uv(-x, y) : uv(-.47, -.45)));
  ring.forEach(([x, y], k) => { const [X, Y] = ring[(k + 1) % ring.length], e = [Y - y, x - X], l = Math.hypot(...e), q = [r[0] * e[0] / l, e[1] / l, r[2] * e[0] / l], t = uv(-.47, -.45); face([P(x * w, y * h, -d), P(X * w, Y * h, -d), P(X * w, Y * h, 0), P(x * w, y * h, 0)], q, [t, t, t, t]) });
}
