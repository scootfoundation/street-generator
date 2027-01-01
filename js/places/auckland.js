// Auckland: older suburban shopping streets (Dominion Road, Mt Eden, Sandringham) and the villas behind them.
// Patterns only, no surveyed buildings and no real shop names. No renderer in here.
import { rod } from '../lightrail.js';
const hex = h => { const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return [f(n >> 16), f(n >> 8 & 255), f(n & 255)] };
const H = a => a.map(hex), pick = (r, a) => a[Math.min(a.length - 1, r() * a.length | 0)];
export const AKL_TYPES = { peak: { name: 'Peak bus lane, parking', w: 3, min: 3, h: 0, c: '#6f8276', dir: 1 } };
export const AKL_PRESETS = {
  'Dominion Road shops today': 'foot3.85 peak3> lane3.2> lane3.2< peak3< foot3.85',
  'Light rail street': 'foot3.1 bike1.5> furn2.05 track3.4> track3.4< furn2.05 bike1.5< foot3.1',
  'Light rail stop': 'foot3.05 bike1.5> med.6 track3.4> plat3 track3.4< med.6 bike1.5< foot3.05',
  'Light rail, one traffic lane each way': 'foot3.45 lane3.2> track3.4> track3.4< lane3.2< foot3.45',
};
export const AKL_PATTERNS = { aklshops: 'Auckland shops', aklvilla: 'Auckland villas' };
export const AKL_SURF = { peak: 'asphalt' };
/** what is different about the street itself here */
export const AKL = {  signal: 'signalnz', kerb: [.3, .31, .32], centre: 'white', ground: '#66774e', exposure: .72, absent: ['hydrant', 'mailbox'], balcony: { back: 24, out: 3.2, y: 11.6, to: 22, x: 1.5, ty: 0 }, tactile: 'tactileY' };

export function dominion(preset, id) {
  const sec = (s, n) => ({ id: id(), u: s / 300, strips: preset(n) });
  return {
    v: 1, place: 'auckland', name: 'Dominion Road', drive: 'left', seed: 11, pts: [{ x: -150, z: 0 }, { x: 0, z: 0 }, { x: 150, z: 0 }],
    cross: [{ id: id(), u: 84 / 300, cw: 9 }, { id: id(), u: 236 / 300, cw: 7.5 }], active: 'before',
    ver: { before: [sec(60, 'Dominion Road shops today')], after: [sec(18, 'Light rail street'), sec(66, 'Light rail stop'), sec(140, 'Light rail stop'), sec(190, 'Light rail street')] },
    build: { L: { mix: 'aklshops', min: 2, max: 3 }, R: { mix: 'aklshops', min: 2, max: 3 } }, sun: .3, busy: .5,
  };
}

/* ---- strips ---- */
export const AKL_STRIPS = {
  peak(c) {
    const { o, q, at, i, T, sa, sb, c0, c1, W, loop, place, rnd, grid, path, hexCar, placeSide } = c, e = s => at(s)[i], X = s => (e(s).x0 + e(s).x1) / 2, left = X((sa + sb) / 2) < 0;
    loop(6.1, 2, s => { if (rnd() < .72) place(rnd() < .5 ? 'sedan' : rnd() < .85 ? 'suv' : 'van', s, X(s) + (left ? -.35 : .35), 0, q.d, 1, hexCar(rnd())) }, 17);
    // green patch and words where the lane starts again after a junction
    const s0 = q.d > 0 ? (c0 ? sa + 7 : null) : (c1 ? sb - 7 : null); if (s0 != null && sb - sa > 30) { const a = Math.min(s0, s0 + q.d * 9), b = a + 9; grid('bike', [a, (a + b) / 2, b], s => [e(s).x0 + .12, e(s).x1 - .12], .004); const s = (a + b) / 2, f = path.at(s), p = W(s, X(s), .014), fx = f.tx * q.d, fz = f.tz * q.d, rx = -fz, rz = fx, v = (u, w) => [p[0] + rx * u * 1.1 + fx * w * 2.4, p[1], p[2] + rz * u * 1.1 + fz * w * 2.4]; o.quad('buslane', v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1]) }
    // power poles and lines along one side
    if (left) return; const K = T.length - 1, pole = s => at(s)[K].x0 + .45, drop = [[-.95, 8.9], [-.35, 8.9], [.35, 8.9], [.95, 8.9], [0, 7.6]], C = [.03, .03, .03];
    const clear = s => { while (c.R.cross.some(q => Math.abs(s - q.s) < q.hw + 6.5)) s += 1; return s };
    for (let g = Math.ceil((sa - 10) / 38) * 38 + 10 - 38; g < sb; g += 38) { const s = clear(g), n = clear(g + 38); if (s < sa || s >= sb) continue; placeSide('powerpole', s, pole(s), .15, 1); const xn = (x => x ?? pole(s))(c.R.layout(n).at(-1)?.x0 + .45); for (const [dx, y] of drop) { let a = W(s, pole(s) + dx, y); for (let k = 1; k <= 6; k++) { const f = k / 6, b = W(s + (n - s) * f, pole(s) + (xn - pole(s)) * f + dx, y - 4 * .55 * f * (1 - f)); rod(o, a, b, .016, C); a = b } } }
  },
};
export const aklTree = (o, rnd, p, y, big) => { if (rnd() > .34) return false; const a = rnd() * 6.3, s = (.85 + rnd() * .3) * big; o.at('nikau', p[0], y, p[2], Math.sin(a), Math.cos(a), s, [1, 1, 1]); return true };

/* ---- buildings ---- */
const PLASTER = H(['#ece5d3', '#e3d6b8', '#d9c7a4', '#f1eee6', '#c9d3cb', '#b9c6cc', '#e5c9a8', '#d7a98c', '#8fa59b', '#a9473a', '#3f5a63', '#dcb25a', '#e9dfe0', '#5c6367', '#c8cfd6']), BRICK = H(['#9c4f3b', '#8a4232', '#a65a42', '#7e4636']), CREAM = H(['#efe8d8', '#e6dcc4', '#f4f1ea']), IRON = H(['#8d9496', '#9aa1a3', '#7a3b33', '#56605d', '#6a7478', '#b3b6b4', '#48584f']);
const SIGN = H(['#a8231d', '#1f4d3a', '#1b2f55', '#d9a520', '#222222', '#f1ece0', '#0f6b72', '#c2542a', '#6a2547', '#f3d34a']), VFAS = H(['#eeeae0', '#2a2c2e', '#5b1f1c', '#1f3b35', '#d8d2c2', '#33475a']), DARK = hex('#23262a'), WHITE = [.86, .86, .83];
const BOARD = H(['#f2efe6', '#e7e3d5', '#dfe5e3', '#cdd8d6', '#e9dcc0', '#b9c4bd']);

export function aklPick(cfg, r, corner) {
  if (cfg.mix === 'aklvilla') return { akl: 1, k: 'villa', w: 11.5 + r() * 3.5, fl: 1 };
  const x = r(), u = 4.7 + r() * 1.1, n = corner ? 3 : 2 + (r() * 3 | 0);
  if (x < .5 || corner) return { akl: 1, k: 'shops', w: n * u, n, fl: 2, style: r() < .6 ? 'plaster' : 'brick' };
  if (x < .66) return { akl: 1, k: 'shops', w: n * u, n, fl: 2, style: 'deco' };
  if (x < .84) return { akl: 1, k: 'shops', w: (1 + (r() * 2 | 0)) * u, n: 0, fl: 1, style: r() < .5 ? 'plaster' : 'deco' };
  if (x < .93 || cfg.max < 3) return { akl: 1, k: 'shops', w: 2 * u + 1, n: 2, fl: 2, style: 'infill' };
  return { akl: 1, k: 'shops', w: 15 + r() * 4, n: 3, fl: Math.min(cfg.max, 4), style: 'flats' };
}

function kit(o, O, U, N, w, d) {
  const face = (ox, oz, ux, uz, nx, nz) => ({ ox, oz, ux, uz, nx, nz }), at = (a, b) => [O[0] + U[0] * a - N[0] * b, O[1] + U[1] * a - N[1] * b], pr = at(w, 0), pl = at(0, d), pb = at(w, d);
  const F = face(O[0], O[1], U[0], U[1], N[0], N[1]), R = face(pr[0], pr[1], -N[0], -N[1], U[0], U[1]), L = face(pl[0], pl[1], N[0], N[1], -U[0], -U[1]), B = face(pb[0], pb[1], -U[0], -U[1], -N[0], -N[1]);
  const P = (f, u, v, n = 0) => [f.ox + f.ux * u + f.nx * n, v, f.oz + f.uz * u + f.nz * n];
  const quad = (m, f, u0, v0, u1, v1, n, c) => { if (u1 - u0 > .005 && v1 - v0 > .005) o.quad(m, P(f, u0, v0, n), P(f, u1, v0, n), P(f, u1, v1, n), P(f, u0, v1, n), [f.nx, 0, f.nz], [u0, v0, u1, v0, u1, v1, u0, v1], c) };
  const inst = (k, f, u, v, n, su = 1, sv = 1, sn = 1, c = [1, 1, 1], cell = 0) => { const p = P(f, u, v, n); o.put(k, [f.ux * su, 0, f.uz * su, 0, 0, sv, 0, 0, f.nx * sn, 0, f.nz * sn, 0, p[0], p[1], p[2], 1], c, cell) };
  const box = (f, u, v, n, su, sv, sn, c) => inst('box', f, u, v, n, su, sv, sn, c);
  const reveal = (m, f, u0, v0, u1, v1, dp, c) => {
    const n = [f.nx, 0, f.nz], a = (u, v, z) => P(f, u, v, z), q = (A, B, C, D, nn, l, h) => o.quad(m, A, B, C, D, nn, [0, 0, l, 0, l, h, 0, h], c.map(v => v * .92));
    q(a(u0, v0, 0), a(u1, v0, 0), a(u1, v0, -dp), a(u0, v0, -dp), [0, 1, 0], u1 - u0, dp); q(a(u0, v1, -dp), a(u1, v1, -dp), a(u1, v1, 0), a(u0, v1, 0), [0, -1, 0], u1 - u0, dp);
    q(a(u0, v0, 0), a(u0, v0, -dp), a(u0, v1, -dp), a(u0, v1, 0), [f.ux, 0, f.uz], dp, v1 - v0); q(a(u1, v0, -dp), a(u1, v0, 0), a(u1, v1, 0), a(u1, v1, -dp), [-f.ux, 0, -f.uz], dp, v1 - v0);
  };
  /** sloping surface from corner points in plan (a along, b back) with heights; always faces up */
  const slope = (m, pts, c) => { const V = pts.map(([a, b, y]) => { const p = at(a, b); return [p[0], y, p[1]] }), D = V[3] || V[2], e = (p, q) => [q[0] - p[0], q[1] - p[1], q[2] - p[2]], A = e(V[0], V[1]), E = e(V[0], V[2]); let n = [A[1] * E[2] - A[2] * E[1], A[2] * E[0] - A[0] * E[2], A[0] * E[1] - A[1] * E[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); let Q = [V[0], V[1], V[2], D], uv = pts.map(p => [p[0], p[1]]); uv[3] ||= uv[2]; if (n[1] < 0) { n = n.map(v => -v); Q = [Q[1], Q[0], Q[3], Q[2]]; uv = [uv[1], uv[0], uv[3], uv[2]] } o.quad(m, ...Q, n, uv.flat(), c) };
  return { F, R, L, B, P, at, quad, inst, box, reveal, slope };
}

export function aklBuild(o, a) { a.q.k === 'villa' ? villa(o, a) : shops(o, a) }

function shops(o, { O, U, N, w, d, q, rnd, openL, openR, far }) {
  const { F, R, L, B, P, quad, inst, box, reveal, slope, at } = kit(o, O, U, N, w, d), Y = .15, G = 3.95, fh = 3.35, n = q.n || Math.max(1, Math.round(w / 5.2)), st = q.style, brick = st === 'brick', flat = st === 'infill' || st === 'flats';
  const mat = brick ? 'brick' : 'plaster', whole = rnd() < .45, base = brick ? pick(rnd, BRICK) : pick(rnd, PLASTER), trim = brick ? pick(rnd, CREAM) : rnd() < .6 ? pick(rnd, CREAM) : base.map(v => Math.min(.9, v * .55 + .02)), cols = [...Array(Math.max(n, 6))].map(() => whole || brick || flat ? base : pick(rnd, PLASTER));
  const H0 = Y + G, top = H0 + (q.fl - 1) * fh, par = top + (flat ? .7 : st === 'deco' ? 1.25 : 1.35), frame = rnd() < .7 ? WHITE : DARK, vf = pick(rnd, VFAS), winK = rnd() < .5 ? 2 : 3, ped = rnd(), dep = 2.7, VY = 3.1, iron = pick(rnd, IRON);

  o.boxes.push({ x: O[0], z: O[1], ux: U[0], uz: U[1], w, d: Math.min(d, 14), h: par, c: base.map(v => v * .72 + .03) }); // for the bounced light

  function ground(f, W, k) {
    const uw = W / k, gh = 2.72; for (let i = 0; i < k; i++) {
      const u = i * uw, u0 = u + .22, u1 = u + uw - .22, c = flat ? base : trim, tile = pick(rnd, SIGN).map(v => v * .7 + .03), door = rnd() < .5 ? u0 + .62 : u1 - .62, cell = rnd() * 16 | 0, sg = pick(rnd, SIGN);
      quad('plaster', f, u, Y, u0, H0, 0, c); quad('plaster', f, u1, Y, u + uw, H0, 0, c); quad('plaster', f, u0, Y + gh + .62, u1, H0, 0, c); reveal('plaster', f, u0, Y, u1, Y + gh + .62, .45, c);
      inst('shop', f, (u0 + u1) / 2, Y + .02, -.42, u1 - u0, gh, 1, [1, 1, 1], rnd() * 4 | 0); box(f, (u0 + u1) / 2, Y, -.4, u1 - u0, .48, .14, tile); box(f, (u0 + u1) / 2, Y + gh - .02, -.42, u1 - u0, .64, .1, sg.map(v => v * .8)); box(f, (u0 + u1) / 2, Y + 2.15, -.4, u1 - u0, .07, .09, DARK);
      for (let j = 0, m = Math.max(2, Math.round((u1 - u0) / 1.4)); j <= m; j++) box(f, u0 + (u1 - u0) * j / m, Y, -.4, .055, gh, .1, DARK); inst('door', f, door, Y, -.3, 1, 1, 1, rnd() < .6 ? DARK : sg);
      // signs: along the verandah fascia, and one hanging below it
      inst('aklsign', f, (u0 + u1) / 2, Y + VY - .06, dep + .02, uw * (.8 + rnd() * .16), .6, 1, sg, cell);
      { const s = P(f, door < (u0 + u1) / 2 ? u1 - .7 : u0 + .7, Y + 2.58, 1.35), e = 1.7; for (const g of [1, -1]) o.put('aklsign', [-f.nx * e * g, 0, -f.nz * e * g, 0, 0, .42, 0, 0, f.ux * g * .5, 0, f.uz * g * .5, 0, s[0], s[1], s[2], 1], sg, cell) }
      if (st !== 'infill' && q.fl > 1 && !far && rnd() < .3) inst('aklsign', f, (u0 + u1) / 2, H0 + .06, .06, uw * .7, .5, 1, pick(rnd, SIGN), rnd() * 16 | 0);
      if (!far && rnd() < .36) { const t = P(f, u + uw * .5, Y, .78); inst('cafe', f, u + uw * .5, Y, .78, 1, 1, 1); const h = Math.atan2(f.ux, f.uz); for (const g of [-1, 1]) if (rnd() < .75) o.people.push({ x: t[0] + f.ux * g * .84, y: Y, z: t[2] + f.uz * g * .84, a: h + (g > 0 ? Math.PI : 0), pose: 'sit', seat: 2, r: rnd() }) }
    }
  }
  function verandah(f, W, k) { // suspended over the footpath, hung from rods
    box(f, W / 2, Y + VY, 0, W, .1, dep, [.78, .78, .75]); box(f, W / 2, Y + VY + .1, 0, W - .1, .02, dep - .05, iron); box(f, W / 2, Y + VY - .12, dep - .06, W, .74, .07, vf); for (const u of [.035, W - .035]) box(f, u, Y + VY - .12, 0, .06, .5, dep, vf);
    for (let i = 0; i <= k; i++) { const u = Math.min(W - .25, Math.max(.25, i * W / k)); rod(o, P(f, u, Math.min(H0 + 1.25, par - .2), .02), P(f, u, Y + VY + .55, dep - .1), .035, [.16, .17, .17]) }
    for (let i = 0; i < k; i++) box(f, (i + .5) * W / k, Y + VY - .025, 1.1, 1.1, .03, .12, [1.6, 1.5, 1.25]);
  }
  function upper(f, W, k) {
    const uw = W / k; for (let l = 0; l < q.fl - 1; l++) { const v = H0 + l * fh;
      for (let i = 0; i < k; i++) {
        const c = cols[i % cols.length], u = i * uw, m = flat ? 1 : winK, ww = flat ? uw - 1.1 : winK === 3 ? .86 : 1.02, wh = flat ? 1.5 : st === 'deco' ? 1.45 : 1.85, gap = flat ? 0 : winK === 3 ? .2 : .55, tot = m * ww + (m - 1) * gap, a = v + (flat ? 1 : .85), b = a + wh; let x = u; quad(mat, f, u, v, u + uw, a, 0, c); quad(mat, f, u, b, u + uw, v + fh, 0, c);
        for (let j = 0; j < m; j++) {
          const u0 = u + (uw - tot) / 2 + j * (ww + gap), u1 = u0 + ww, uc = (u0 + u1) / 2; quad(mat, f, x, a, u0, b, 0, c); x = u1; reveal(mat, f, u0, a, u1, b, .18, c); inst(ww > 2 ? 'win2' : 'win', f, uc, a, -.17, ww, wh, 1, frame); inst('glass', f, uc, a, -.145, ww - .06, wh - .06, 1, [1, 1, 1], rnd() * 16 | 0);
          if (!flat) { box(f, uc, a - .12, 0, ww + .16, .12, .13, trim); if (st === 'plaster' || brick) { if (ped < .5) inst('archhead', f, uc, b - .02, 0, ww + .22, .36, .1, trim); else box(f, uc, b, 0, ww + .22, .2, .1, trim) } }
        } quad(mat, f, x, a, u + uw, b, 0, c);
        if (st === 'flats') inst('balcony', f, u + uw / 2, v + .02, 0, (uw - .8) / 3.2, 1, .8, c);
      }
      if (st === 'deco') for (const y of [a => a + .5, a => a + .66, a => a + 2.55, a => a + 2.71]) box(f, W / 2, y(v), 0, W, .07, .06, trim);
    }
  }
  function crown(f, W, k) {
    const uw = W / k; for (let i = 0; i < k; i++) quad(mat, f, i * uw, top, (i + 1) * uw, par, 0, cols[i % cols.length]); if (flat) { box(f, W / 2, par - .1, -.25, W, .14, .32, trim); return }
    if (q.fl === 1) quad(mat, f, 0, H0 - .01, W, top, 0, base);
    if (st === 'deco') { box(f, W / 2, par, -.25, W, .1, .32, trim); for (const [s, h] of [[.5, .45], [.3, .85]]) { const ww = W > 9 ? uw * 1.2 : W; box(f, W / 2, par, -.22, ww * s * 1.3, h, .24, cols[k >> 1]) } for (const g of [-.3, 0, .3]) box(f, W / 2 + g, top + .3, 0, .12, par - top + .45, .07, trim) }
    else {
      box(f, W / 2, top + .02, 0, W, .14, .2, trim); box(f, W / 2, top + .16, 0, W + .1, .12, .42, trim); box(f, W / 2, top + .28, 0, W + .16, .09, .5, trim); if (!far) for (let u = .3; u < W; u += .5) box(f, u, top - .16, 0, .13, .2, .26, trim);
      box(f, W / 2, par - .02, -.27, W, .14, .36, trim); for (let i = 0; i <= k; i++) { const u = Math.min(W - .21, Math.max(.21, i * uw)); box(f, u, H0, 0, .36, par - H0 + .16, .13, trim); inst('finial', f, u, par + .16, -.08, 1, 1, 1, trim) }
      for (let i = 0; i < k; i++) if (k < 3 ? i === (k >> 1) : k % 2 ? i === k >> 1 : i % 2 === 0) { const uc = (i + .5) * uw, pw = Math.min(uw * .8, 4); inst(ped < .55 ? 'archped' : 'triped', f, uc, par + .1, -.22, pw * .97, ped < .55 ? 1.1 : 1, .32, cols[i % cols.length]); inst(ped < .55 ? 'archrim' : 'tririm', f, uc, par + .1, -.26, pw, ped < .55 ? 1.15 : 1.05, .44, trim); inst('plaque', f, uc, top + .5, .02, Math.min(2.6, uw * .6), .62, 1, trim, rnd() * 8 | 0) }
    }
  }
  const dr = st === 'flats' ? 16 : 11 + rnd() * 5, sides = [[F, w, n]]; if (openR) sides.push([R, dr, Math.max(2, Math.round(dr / 5))]); if (openL) sides.push([{ ...L, ox: L.ox + N[0] * (d - dr), oz: L.oz + N[1] * (d - dr) }, dr, Math.max(2, Math.round(dr / 5))]);
  for (const [f, W, k] of sides) { ground(f, W, k); verandah(f, W, k); upper(f, W, k); crown(f, W, k) } if (openL || openR) for (const [c, g] of [[openR, 1], [openL, -1]]) if (c) box(F, g > 0 ? w + dep / 2 : -dep / 2, Y + VY, 0, dep - .16, .1, dep - .08, [.7, .7, .68]), box(F, g > 0 ? w + dep / 2 : -dep / 2, Y + VY - .12, dep - .06, dep, .74, .07, vf), box(F, g > 0 ? w + dep - .035 : -dep + .035, Y + VY - .12, 0, .07, .74, dep, vf);
  // party walls, then the iron roof behind the parapet, lower at the back
  const wc = (brick ? base : base.map(v => v * .8 + .05)), Lf = { ...L, ox: L.ox + N[0] * (d - dr), oz: L.oz + N[1] * (d - dr) }, back = { ...B, ox: B.ox + N[0] * (d - dr), oz: B.oz + N[1] * (d - dr) };
  if (!openR) quad(mat, R, 0, 0, dr, par - .25, 0, wc); if (!openL) quad(mat, Lf, 0, 0, dr, par - .25, 0, wc); for (const f of [R, Lf]) box(f, dr / 2, par - .27, -.22, dr, .12, .24, trim);
  const rf = top + .75, rb = top - .1; if (flat) slope('roof', [[0, 0, top + .05], [w, 0, top + .05], [w, dr, top + .05], [0, dr, top + .05]], [.55, .55, .55]); else { slope('iron', [[.2, .25, rf - .5], [w - .2, .25, rf - .5], [w - .2, dr * .4, rf + .35], [.2, dr * .4, rf + .35]], iron); slope('iron', [[.2, dr * .4, rf + .35], [w - .2, dr * .4, rf + .35], [w - .2, dr + .3, rb], [.2, dr + .3, rb]], iron) }
  { const c = (u, v) => P(F, u, v, -.27); o.quad(mat, c(w, top - .2), c(0, top - .2), c(0, par), c(w, par), [-F.nx, 0, -F.nz], [0, 0, w, 0, w, 1.3, 0, 1.3], wc.map(v => v * .85)) }
  quad(mat, back, 0, 0, w, top, 0, wc); if (q.fl > 1) for (let i = 0; i < n; i++) { const u = (i + .5) * w / n; inst('win', back, u, H0 + .9, .01, 1, 1.5, 1, WHITE); inst('glass', back, u, H0 + .9, .04, .94, 1.44, 1, [1, 1, 1], i * 5 % 16) }
  if (!flat) for (let i = 1; i < n; i++) if (rnd() < .6) { box(F, i * w / n, top, -dr * .45, .55, 2.3, 1, brick ? base : BRICK[0]); box(F, i * w / n, top + 2.3, -dr * .45 - .05, .65, .12, 1.1, trim) } inst('hvac', F, w * .3, top + .2, -dr + 2, .7, .7, .7, [.7, .71, .72]);
  // lean-to and yard behind
  if (!far || rnd() < .6) { const e = Math.min(d - .5, dr + 4.5), wl = w * .6; slope('iron', [[0, dr, 3.1], [wl, dr, 3.1], [wl, e, 2.5], [0, e, 2.5]], pick(rnd, IRON)); box(F, wl / 2, 0, -e, wl - .1, 2.5, e - dr, wc) } slope('asphalt', [[0, dr, .02], [w, dr, .02], [w, d, .02], [0, d, .02]], [.9, .9, .88]);
}

function villa(o, { O, U, N, w, d, rnd }) {
  const ins = 1.1, W = w - 2 * ins, dd = 10.5 + rnd() * 2, set = 3.6, p = [O[0] + U[0] * ins - N[0] * set, O[1] + U[1] * ins - N[1] * set], K = kit(o, p, U, N, W, dd), { F, R, L, B, quad, inst, box, slope, P } = K, c = pick(rnd, BOARD), t = WHITE, iron = pick(rnd, IRON), h = 3.9, v0 = .55, flip = rnd() < .5, bw = W * .42, X = u => flip ? W - u : u, bay = 1.5;
  o.boxes.push({ x: p[0], z: p[1], ux: U[0], uz: U[1], w: W, d: dd, h: 4.8, c: c.map(v => v * .72 + .03) });
  for (const [f, l] of [[F, W], [R, dd], [L, dd], [B, W]]) { quad('weather', f, 0, 0, l, h, 0, c); box(f, l / 2, h - .28, 0, l + .1, .26, .06, t); for (const u of [.06, l - .06]) box(f, u, 0, 0, .12, h, .04, t) }
  const win = (f, u, n, ww = .95) => { inst('win', f, u, 1.25, n + .02, ww, 1.9, 1, t); inst('glass', f, u, 1.25, n + .05, ww - .06, 1.84, 1, [1, 1, 1], rnd() * 16 | 0); box(f, u, 1.13, n, ww + .25, .12, .14, t); box(f, u, 3.15, n, ww + .3, .14, .12, t) };
  for (const f of [R, L]) for (const u of [2.6, 6.4]) win(f, u, 0); win(B, W * .3, 0); win(B, W * .7, 0);
  // gabled bay beside a front verandah
  box(F, X(bw / 2), 0, 0, bw, h, bay, c); for (const g of [-.55, .55]) win(F, X(bw / 2) + g, bay); slope('iron', [[X(bw / 2), 3.4, h + 2.1], [X(bw / 2), -bay - .35, h + 2.1], [X(-.3), -bay - .35, h - .05], [X(-.3), 3.4, h - .05]], iron); slope('iron', [[X(bw / 2), 3.4, h + 2.1], [X(bw / 2), -bay - .35, h + 2.1], [X(bw + .3), -bay - .35, h - .05], [X(bw + .3), 3.4, h - .05]], iron);
  inst('triped', F, X(bw / 2), h - .05, bay + .02, bw + .1, 2, .06, c); inst('tririm', F, X(bw / 2), h - .05, bay + .1, bw + .5, 2.15, .12, t);
  slope('iron', [[X(bw), .1, 3.5], [X(W), .1, 3.5], [X(W), -1.75, 2.75], [X(bw), -1.75, 2.75]], iron); box(F, X((bw + W) / 2), v0 - .15, 0, W - bw, .14, 1.7, [.5, .45, .38]); for (const u of [bw + .1, (bw + W) / 2, W - .06]) box(F, X(u), 0, 1.6, .11, 2.75, .11, t); box(F, X((bw + W) / 2), 2.5, 1.62, W - bw, .22, .05, t); inst('door', F, X(bw + 1), v0, 0, 1, 1, 1, pick(rnd, SIGN)); win(F, X(W - 1.3), 0);
  // hipped roof
  const e = .45, r = Math.min(W, dd) * .42, hp = h + 2.75, a = [-e, -e, h - .05], b = [W + e, -e, h - .05], g = [W + e, dd + e, h - .05], k = [-e, dd + e, h - .05], m = W < dd ? [[W / 2, r, hp], [W / 2, dd - r, hp]] : [[r, dd / 2, hp], [W - r, dd / 2, hp]];
  if (W < dd) { slope('iron', [a, b, m[0]], iron); slope('iron', [b, g, m[1], m[0]], iron); slope('iron', [g, k, m[1]], iron); slope('iron', [k, a, m[0], m[1]], iron) } else { slope('iron', [a, b, m[1], m[0]], iron); slope('iron', [b, g, m[1]], iron); slope('iron', [g, k, m[0], m[1]], iron); slope('iron', [k, a, m[0]], iron) }
  box(F, W * .7, h + .6, -dd * .4, .6, 2.9, .9, BRICK[1]);
  // front garden
  const gk = kit(o, O, U, N, w, d); gk.slope('grass', [[0, 0, .06], [w, 0, .06], [w, d, .06], [0, d, .06]], [1, 1, 1]); for (let u = .3; u < w; u += .8) if (Math.abs(u - w * .6) > .7) { const q = gk.P(gk.F, u, .05, -.45); o.at(rnd() < .5 ? 'bushA' : 'bushB', q[0], q[1], q[2], 1, 0, [1, .9, 1], [.8, .95, .7]) }
}

/** Low roofs and trees around, two of the volcanic cones, and the Sky Tower to the north (start) of the street. Distant landmarks are drawn nearer and smaller, at about the right angle. */
export function aklBackdrop(o, R, r) {
  const { path, L, bl } = R, clear = s => !R.cross.some(c => Math.abs(s - c.s) < c.hw + 24);
  for (const side of [-1, 1]) for (let x = bl + 34; x < 420; x += 19) for (let s = -330; s < L + 330; s += 17 + r() * 5) {
    if (x < bl + 96 && !clear(s)) continue; const p = path.pos(s, side * (x + r() * 5)), f = path.at(s), k = r();
    const mid = s > -70 && s < L + 70;
    if (mid && x < bl + 74) { const t = [f.tx * side, f.tz * side], w = 12 + r() * 2, O = path.pos(s, side * (x - 6)); if (r() < .75) villa(o, { O: [O[0] - t[0] * w / 2, O[1] - t[1] * w / 2], U: t, N: [-t[1], t[0]], w, d: 17, rnd: r }); if (r() < .8) { const q = path.pos(s + 8, side * (x + 9)), z = .8 + r() * .5; o.at(r() < .5 ? 'oakA' : r() < .5 ? 'locustA' : 'nikau', q[0], 0, q[1], Math.sin(k * 9), Math.cos(k * 9), z, [.7 + r() * .3, .9, .7]) } continue }
    if (k < .55) { const w = 9 + r() * 4, l = 10 + r() * 4, yaw = r() < .5; o.at('farhouse', p[0], 0, p[1], yaw ? f.tx : -f.tz, yaw ? f.tz : f.tx, [w, 1 + (r() < .2 ? .7 : 0), l], pick(r, IRON)) } if (k > .4 || r() < .4) { const z = 2.2 + r() * 3, q = path.pos(s + 9, side * x); o.at('blob', q[0], 0, q[1], Math.sin(k * 9), Math.cos(k * 9), [z, z * (.9 + r() * .5), z], [.8 + r() * .5, .9 + r() * .3, .7 + r() * .4]) }
  }
  for (const [s0, d] of [[-205, -1], [L + 205, 1]]) for (let j = 0; j < 5; j++) for (let i = -2; i <= 2; i++) { const q = path.pos(s0 + d * j * 24, i * 9 + r() * 4); o.at('blob', q[0], 0, q[1], 1, 0, [4, 4.6 + r() * 2, 4], [.8 + r() * .4, 1, .8]) }
  const put = (k, s, x, sc, c) => { const p = path.pos(s, x); o.at(k, p[0], -1, p[1], 0, 1, sc, c) };
  put('cone', L + 640, 60, [300, 34, 260], [.95, 1, .85]); put('cone', 110, -560, [230, 62, 250], [1, 1, .85]); put('cone', L + 420, -620, [260, 22, 240], [1, 1, .9]);
  put('skytower', -760, -150, [1, 76, 1], [1, 1, 1]); for (let i = 0; i < 34; i++) { const h = 8 + r() ** 2 * 34; put('fartower', -700 - r() * 160, -150 + (r() - .5) * 420, [12 + r() * 12, h, 12 + r() * 10], pick(r, H(['#a9b3b8', '#8b98a3', '#d5cbb8', '#c9c9c4', '#6f7f8c']))) }
}
