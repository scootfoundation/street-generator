// More kinds of upper front for Auckland's shops, for the ones that are not built to the one Edwardian pattern in auckland.js:
// banded brick, urns on a level parapet, low swept gables, a plain stepped box of the 1930s, glass ribbons of the 1960s, ribbed
// metal. A lot asks for one by name (face: 'urns'), and some lots without a name get one by where they stand.
// The kinds come from looking at the real street near Valley Road; sizes are judged by eye. No renderer in here.
import { hash } from '../noise.js';
import { block, corrugated, panel, sweep, archway, PROFILE } from '../solids.js';
import { rod } from '../lightrail.js';
import { under } from '../matter.js';
import { plate } from './auckland-fronts.js';

/* windows of one bay: [centre as a share of the bay, width, height, kind]. Widths shrink to fit a narrow bay */
const PAIR = (w = 0.92, h = 1.85, kind = 'sash') => [[0.28, w, h, kind], [0.72, w, h, kind]];
const ONE = (w, h, kind = 'sash') => [[0.5, w, h, kind]];
const FLANKED = [[0.2, 0.5, 1.5, 'plain'], [0.5, 1.75, 1.5, 'plain'], [0.8, 0.5, 1.5, 'plain']]; // a wide one between two narrow

/**
 * bays: windows for each bay in turn. par: height of the parapet. sill: height of the windows above the first floor.
 * per: instead of one set of windows to a shop, one set to about this many metres. pumps: 0 where no heat pumps hang.
 * pier: { w, out, own: the wall's material, cap, rise above the parapet }. wall: 'boards' and 'ribbed' replace the building's own.
 * side: height of the side walls above the roof edge, where lower than the parapet. rod: where the verandah's rods meet the wall, for fronts that are glass above it. dark: dark window frames. style: what the rest of the building is made of
 */
export const FACES = {
  bands: { bays: [PAIR(0.95, 1.95, 'panes')], par: 0.95, pier: { w: 0.62, out: 0.12, own: 1, rise: 0.42 }, crown: 'tablets', head: 'brick' },
  urns: { bays: [PAIR(0.9, 1.95)], par: 1.15, pier: { w: 0.5, out: 0.13, rise: 0.3, cap: 'urn' }, crown: 'urns', head: 'key' },
  long: { bays: [PAIR(0.95, 1.5, 'panes'), FLANKED], par: 1.5, pier: { w: 0.42, out: 0.09, low: 1, cap: 'boss' }, crown: 'long', sill: 1 },
  gablets: { bays: [PAIR(0.85, 1.75)], par: 0.8, pier: { w: 0.5, out: 0.1, rise: 0.38, cap: 'flat' }, crown: 'gablets', dark: 1, sill: 0.9 },
  stepped: { per: 13, bays: [[0.1, 0.23, 0.435, 0.565, 0.77, 0.9].map(u => [u, 1.05, 1.75, 'steel'])], par: 1.5, crown: 'stepped', dark: 1, sill: 0.8 },
  swept: { bays: [ONE(1.05, 1.95, 'panes'), PAIR(0.9, 1.95, 'panes')], par: 0.75, pier: { w: 0.42, out: 0.1 }, crown: 'swept' },
  shallow: { bays: [ONE(1.25, 1.35, 'two')], par: 0.75, crown: 'shallow', sill: 1.05 },
  sliver: { bays: [ONE(1.9, 1.4, 'steel')], par: 1.25, crown: 'notched', sill: 0.95 },
  frames: { bays: [[[0.27, 0.95, 1.75, 'sash'], [0.73, 0.95, 1.75, 'sash']]], par: 1.25, pier: { w: 0.42, out: 0.15 }, crown: 'frames', half: 1 },
  ribbon: { per: 7, bays: [[[0.5, 99, 1.6, 'ribbon']]], par: 0.8, crown: 'fascia', dark: 1, sill: 0.85, rod: 0.7, style: 'infill' },
  arches: { bays: [PAIR(1.0, 2.25, 'arch')], par: 0.55, pier: { w: 0.24, out: 0.05 }, wall: 'boards', crown: 'plain', sill: 0.55, style: 'timber' },
  boards: { bays: [ONE(1.5, 1.5, 'two')], par: 0.9, wall: 'boards', crown: 'plain', dark: 1, sill: 0.9, style: 'timber' },
  name: { bays: [FLANKED], par: 1.3, crown: 'name', dark: 0, sill: 0.95, style: 'infill', side: 0.7 },
  panels: { bays: [ONE(1.75, 2.35, 'spandrel')], par: 0.9, crown: 'broken', sill: 0.3, pumps: 0, style: 'infill' },
  low: { bays: [], par: 0.5, crown: 'low', style: 'infill' },
  box: { bays: [], par: 0.85, crown: 'box', style: 'infill' },
  barrels: { bays: [], par: 2.6, crown: 'barrels', style: 'infill', side: 0.6 },
  metal: { bays: [], par: 1.5, crown: 'metal', style: 'infill', side: 0.4 },
  shed: { bays: [[[0.5, 99, 1.05, 'ribbon']]], par: 1.9, wall: 'ribbed', crown: 'barn', side: 0.3, sill: 1.1, rod: 0.9, style: 'infill' },
};
const BY_CHANCE = ['urns', 'long', 'gablets', 'stepped', 'swept', 'shallow'];
/** the face of a lot: the one it names, or, for one building in two that names none, one picked by position */
export function faceOf(q, O) {
  if (q.face) return FACES[q.face];
  if (q.fl !== 2 || q.style !== 'plaster' || q.rich || q.plq != null) return null;
  const t = hash(O[0] * 0.23 + 3, O[1] * 0.19);
  return t < 0.5 ? FACES[BY_CHANCE[(t * 2 * BY_CHANCE.length) | 0]] : null;
}

const shade = (c, k) => c.map(v => v * k);
const METAL = { pitch: 0.21, amp: 0.022, rows: 1 };
const GLASS = [1, 1, 1];

/** X: what the building has settled already (see shops() in auckland.js): face, mat, base, trim, H0, top, par, fh, fl, far, frame, tint2, plq */
export function faceUpper(o, K, X, f, W, k, cut) {
  const { box, inst, quad, reveal, mould, uo } = K;
  const { face, mat, base, trim, H0, top, fh, far, frame } = X;
  const ribbed = face.wall === 'ribbed';
  const wall = (u0, v0, u1, v1, c = base) => {
    if (u1 - u0 < 0.01 || v1 - v0 < 0.01) return;
    if (ribbed && !far) corrugated(o, 'sheet', f, u0, u1, [0.03, v1], [0.03, v0], () => base, { ...METAL, uo });
    else quad(mat, f, u0, v0, u1, v1, 0, c);
  };
  if (face.per) k = Math.max(1, Math.round(W / face.per));
  const uw = W / k;
  const mid = hash(f.ox * 0.7, f.oz * 1.3);
  const sets = face.per && !/ribbon/.test(face.bays[0][0][3]) && uw < 9 ? [PAIR(1.05, 1.75, 'steel')] : face.bays; // a short side has room for two
  for (let l = 0; l < X.fl - 1; l++) {
    const v = H0 + l * fh;
    const a = v + (face.sill ?? 0.85);
    // every window along this floor, left to right
    const open = [];
    for (let i = 0; i < k; i++) {
      const bay = sets[i % sets.length] || [];
      for (const [at, w, h, kind] of bay) {
        if (cut && at !== 0.5 && bay.length === 2) continue;
        const ww = kind === 'ribbon' ? uw - 0.5 : Math.min(w, (uw - 0.7) / Math.max(1, bay.length * 1.05));
        const c = (i + (cut && bay.length === 2 ? 0.5 : at)) * uw;
        open.push({ u0: c - ww / 2, u1: c + ww / 2, u: c, w: ww, h: Math.min(h, v + fh - a - 0.12), kind });
      }
      if (cut && bay.length === 2) open.push({ u0: uw / 2 - 0.5, u1: uw / 2 + 0.5, u: uw / 2, w: 1, h: bay[0][2], kind: bay[0][3] });
    }
    if (far || ribbed || !open.length) wall(0, v, W, open.length ? a : v + fh);
    else under((p, q, r, s, c) => quad(mat, f, p, q, r, s, 0, c), 0, v, W, a, open.map(w => [w.u0 - 0.08, w.u1 + 0.08]), base);
    let x = 0;
    for (const w of open) {
      wall(x, a, w.u0, v + fh);
      wall(w.u0, a + w.h, w.u1, v + fh);
      x = w.u1;
      reveal(ribbed ? 'plaster' : mat, f, w.u0, a, w.u1, a + w.h, 0.18, base);
      glazing(w, a);
      if (!/ribbon|spandrel/.test(w.kind)) mould(f, w.u0 - 0.08, w.u1 + 0.08, a - 0.13, 0, 'sill', trim);
    }
    if (open.length) wall(x, a, W, v + fh);
    if (face.head === 'brick') bands(v, a, open);
    // a ledge running right along under the windows
    if (/gablets|swept|long/.test(face.crown)) mould(f, 0, W, a - 0.2, 0, 'band', trim);
  }

  function glazing(w, a) {
    const { u, h, kind } = w;
    const pane = (u, v, w, h, n = -0.145) => inst('glass', f, u, v, n, w, h, 1, GLASS, (hash(u * 3.1 + f.ox, v + f.oz) * 16) | 0);
    if (kind === 'ribbon') {
      // panes side by side between slim bars, with a row of opening lights along the top
      const n = Math.max(2, Math.round(w.w / 0.95));
      const each = w.w / n;
      for (let j = 0; j <= n; j++) box(f, w.u0 + j * each, a, -0.13, 0.05, h, 0.07, frame);
      for (const y of [0, h * 0.68, h - 0.05]) box(f, u, a + y, -0.12, w.w, 0.05, 0.07, frame);
      for (let j = 0; j < n; j++) pane(w.u0 + (j + 0.5) * each, a, each, h);
      box(f, u, a - 0.07, 0, w.w + 0.1, 0.07, 0.09, trim);
      return;
    }
    if (kind === 'spandrel') {
      // a painted panel over the window, in one frame; some have a cooler pushed through
      box(f, u, a + h - 0.62, -0.1, w.w, 0.62, 0.05, X.accent || [0.2, 0.23, 0.26]);
      for (const y of [0.55, h - 0.66]) box(f, u, a + y, -0.12, w.w, 0.06, 0.1, frame);
      box(f, u, a, -0.12, 0.06, h - 0.62, 0.1, frame);
      for (const s of [-1, 1]) box(f, u + s * (w.w / 2 - 0.03), a, -0.12, 0.06, h, 0.12, frame);
      pane(u, a, w.w, h - 0.62);
      if (!far && hash(u * 1.7 + f.ox, f.oz) < 0.75) inst('ac', f, u - w.w * 0.24, a + 0.6, -0.06, 1, 1, 1, [0.8, 0.8, 0.76]);
      return;
    }
    if (kind === 'steel') inst(far ? 'win_lo' : 'steelwin', f, u, a, -0.17, w.w, h, 1, frame);
    else if (kind === 'two' || kind === 'plain') {
      for (const s of [-1, 1]) box(f, u + s * (w.w / 2 - 0.035), a, -0.17, 0.07, h, 0.1, frame);
      for (const y of [0, h - 0.07]) box(f, u, a + y, -0.17, w.w, 0.07, 0.1, frame);
      if (kind === 'two') {
        box(f, u, a, -0.17, 0.08, h, 0.1, frame);
        box(f, u, a + h * 0.7, -0.17, w.w, 0.05, 0.09, frame);
      }
    } else inst(far ? 'win_lo' : 'win', f, u, a, -0.17, w.w, h, 1, frame);
    if (kind === 'panes' && !far) inst('sashbars', f, u, a, -0.17, w.w, h, 1, frame);
    pane(u, a, w.w - 0.06, h - 0.06);
    if (kind === 'arch') {
      // the wall closes the corners above a round head
      const r = w.w / 2;
      const A = archway(u, a + h - r, w.w, r, far ? 6 : 12);
      const at = (q, n) => [f.ox + f.ux * q[0] + f.nx * n, q[1], f.oz + f.uz * q[0] + f.nz * n];
      for (let i = 0; i < A.length - 1; i++) {
        const [p, q] = [A[i], A[i + 1]];
        const t = a + h + 0.001;
        const uv = [p, q, [q[0], t], [p[0], t]];
        o.quad(mat, at(p, 0), at(q, 0), at(uv[2], 0), at(uv[3], 0), [f.nx, 0, f.nz], uv.flat(), base);
        o.quad(mat, at(p, 0), at(q, 0), at(q, -0.18), at(p, -0.18), [0, -1, 0], [0, 0, 0.2, 0, 0.2, 0.2, 0, 0.2], shade(base, 0.9));
      }
      const path = [[w.u0, a], ...A, [w.u1, a]];
      sweep(o, 'trim', f, path, 0, PROFILE.arch, X.accent || trim, { uo, k: 1.2, out: 0.6 });
    } else if (face.head === 'key') {
      // moulded frame with ears and a keystone
      const t = a + h;
      sweep(o, 'trim', f, [[w.u0 - 0.02, a], [w.u0 - 0.02, t], [u, t + 0.14], [w.u1 + 0.02, t], [w.u1 + 0.02, a]], 0, PROFILE.arch, trim, { uo });
      if (!far) box(f, u, t + 0.06, 0, 0.17, 0.32, 0.16, trim);
    } else if (face.head === 'brick' && !far) {
      // a slightly cambered head of bricks on edge
      const c = shade(base, 0.82);
      for (let i = -3; i <= 3; i++) block(o, mat, f, u + i * (w.w / 6.6), a + h - 0.01 - i * i * 0.008, 0, w.w / 6.9, 0.24, 0.022, c, 0.006, uo);
    }
  }

  /** flat courses of cement right round the building, broken only by the windows */
  function bands(v, a, open) {
    const c = X.accent || trim;
    const tops = open.map(w => a + w.h + 0.26);
    for (let y = v + 0.55, j = 0; y < top - 0.35; y += 0.98, j++) {
      let x = 0;
      const t = y + 0.3;
      open.forEach((w, i) => {
        if (t < a - 0.14 || y > tops[i]) return;
        if (w.u0 - 0.04 > x) box(f, (x + w.u0 - 0.04) / 2, y, 0, w.u0 - 0.04 - x, 0.3, 0.028, c);
        x = w.u1 + 0.04;
      });
      if (W - x > 0.01) box(f, (x + W) / 2, y, 0, W - x, 0.3, 0.028, c);
      piers(W, k).forEach(u => box(f, u, y, 0, face.pier.w + 0.04, 0.3, face.pier.out + 0.028, c));
    }
  }
  function piers() {
    const e = face.pier.w / 2;
    return Array.from({ length: k + 1 }, (_, i) => Math.min(W - e, Math.max(e, i * uw)));
  }
  if (face.crown === 'barn' && !cut) balcony();
  /** a glazed box under a flat canopy, standing out from the middle */
  function balcony() {
    const w = Math.min(6, W * 0.42);
    const y = H0 + 0.35;
    box(f, W / 2, y, 0, w, 0.12, 0.95, [0.1, 0.11, 0.12]);
    box(f, W / 2, y + 2.05, 0, w + 1.6, 0.16, 1.25, [0.09, 0.1, 0.11]);
    const n = Math.round(w / 0.8);
    for (let i = 0; i <= n; i++) box(f, W / 2 + (i / n - 0.5) * (w - 0.05), y + 0.1, 0.86, 0.05, 1.95, 0.06, [0.09, 0.1, 0.11]);
    for (const s of [0.1, 0.95]) box(f, W / 2, y + s, 0.86, w, 0.06, 0.07, [0.09, 0.1, 0.11]);
    for (let i = 0; i < n; i++) inst('glass', f, W / 2 + ((i + 0.5) / n - 0.5) * w, y + 1, 0.9, w / n, 1.05, 1, GLASS, (mid * 16 + i * 5) % 16 | 0);
    box(f, W / 2, y + 0.14, 0.88, w - 0.06, 0.8, 0.03, shade(base, 1.5));
  }
}

export function faceCrown(o, K, X, f, W, k, cut) {
  const { P, box, inst, quad, mould, rim, gable, uo } = K;
  const { face, mat, base, trim, H0, top, par, far, plq } = X;
  const uw = W / k;
  const p = face.pier;
  const kind = face.crown;
  const flush = base.map(v => v * 0.88); // for lettering straight on the wall: the plate's own surface is paler than plaster
  const own = p?.own ? (...a) => (far ? box(...a) : block(o, mat, ...a, 0.014, uo)) : box;
  const coping = (c = trim, h = 0.12, out = 0.07) => box(f, W / 2, par - 0.02, -0.27, W, h, 0.27 + out, c);
  const named = (v, room, high, colour = base) => plq != null && plate(o, K, f, W / 2, v, room, plq, colour, far, high);
  const body = (c = base) => quad(mat, f, 0, top, W, par, 0, c);
  if (p) {
    const e = p.w / 2;
    for (let i = 0; i <= k; i++) {
      const u = Math.min(W - e, Math.max(e, i * uw));
      const c = p.own ? base : X.pier || trim;
      own(f, u, H0, 0, p.w, (p.low ? top : par + (p.rise || 0)) - H0, p.out, c);
      if (p.rise) {
        own(f, u, par, -0.26, p.w, p.rise, 0.26, c);
        box(f, u, par + p.rise, -0.3, p.w + 0.1, 0.09, 0.36 + p.out, X.accent || trim);
      }
      if (p.cap === 'urn') inst(far ? 'finial' : 'urn', f, u, par + p.rise + 0.09, -0.1, 1, 1, 1, trim);
      if (p.cap === 'boss' && !far) for (const r of [0, 1]) inst('boss', f, u, top - 0.5, p.out + r * 0.03, 0.3 - r * 0.13, 0.3 - r * 0.13, 1, trim);
    }
  }
  const ends = { uo };

  if (kind === 'tablets') {
    body();
    mould(f, -0.06, W + 0.06, top - 0.34, 0, 'cornice', X.accent || trim);
    coping(X.accent || trim);
    for (let i = 0; i < k; i++) {
      // a block of cement with a low gable for a lid, one to a bay
      const u = (i + 0.5) * uw;
      const w = Math.min(1.7, uw * 0.36);
      const c = X.accent || trim;
      box(f, u, top + 0.24, -0.2, w, par - top + 0.1, 0.28, c);
      for (const s of [-1, 1]) box(f, u + s * (w / 2 + 0.02), top + 0.24, -0.22, 0.24, par - top + 0.1, 0.36, shade(c, 0.95));
      gable('trim', f, [[u - w / 2 - 0.16, par + 0.3], [u - w / 2 - 0.16, par + 0.43], [u, par + 0.68], [u + w / 2 + 0.16, par + 0.43], [u + w / 2 + 0.16, par + 0.3]], -0.24, 0.18, c);
    }
    if (!cut) {
      const u = (k >> 1) * uw + uw / 2;
      if (plq != null) plate(o, K, f, u, top + 0.42, Math.min(2, uw * 0.48), plq, X.accent || trim, true, 0.5, 0.085);
    }
    return;
  }
  if (kind === 'urns') {
    body();
    mould(f, -0.05, W + 0.05, top - 0.1, 0, 'cornice', trim, { k: 0.8 });
    mould(f, 0, W, top - 0.42, 0, 'band', trim);
    if (!far) for (let u = 0.2; u < W; u += 0.3) box(f, u, top - 0.24, 0, 0.14, 0.14, 0.13, trim);
    coping();
    for (let i = 0; i < k; i++) {
      const u = (i + 0.5) * uw;
      if (i === (k >> 1) && plq != null) plate(o, K, f, u, top + 0.38, uw - 0.8, plq, base, far, 0.6);
      else mould(f, i * uw + 0.5, (i + 1) * uw - 0.5, par - 0.3, 0, 'band', trim);
    }
    if (cut) {
      // the corner stands up between its two urns
      box(f, W / 2, par, -0.24, W - 0.6, 0.45, 0.28, base);
      box(f, W / 2, par + 0.45, -0.28, W - 0.5, 0.1, 0.38, trim);
    }
    return;
  }
  if (kind === 'long') {
    body();
    mould(f, -0.08, W + 0.08, top - 0.05, 0, 'cornice', trim, { k: 1.15, out: 1.6 });
    // a frieze of raised rounds and bars under the cornice
    mould(f, 0, W, top - 0.72, 0, 'band', trim);
    if (!far)
      for (let i = 0; i < k; i++)
        for (const t of [-1, 0, 1]) {
          const u = (i + 0.5) * uw + t * 0.62;
          if (!t) inst('boss', f, u, top - 0.5, 0.0, 0.26, 0.26, 1, trim);
          else box(f, u, top - 0.42, 0, 0.8, 0.1, 0.03, trim);
        }
    coping(trim, 0.16, 0.1);
    mould(f, 0, W, par - 0.24, 0, 'band', trim);
    if (!cut) named(top + 0.48, W * 0.62, 0.85);
    return;
  }
  if (kind === 'gablets') {
    body();
    mould(f, -0.04, W + 0.04, top - 0.2, 0, 'cornice', trim, { k: 0.9, out: 0.6 });
    for (const y of [0.34, 0.46]) mould(f, 0, W, top - y, 0, 'band', trim);
    coping();
    for (let i = 0; i < k; i++) {
      if (k > 2 && i % 2 !== (k % 2 ? 1 : 0)) continue;
      const u = (i + 0.5) * uw;
      const A = [[u - 1, par], [u - 1, par + 0.1], [u - 0.72, par + 0.16], [u, par + 0.68], [u + 0.72, par + 0.16], [u + 1, par + 0.1], [u + 1, par]];
      gable(mat, f, A, -0.24, 0.03, base);
      rim(f, A.slice(1, -1), -0.22, 'arch', trim, { k: 0.8, out: 2.6 });
      plate(o, K, f, u, par - 0.1, 1.15, X.year, flush, true, 0.32, 0.035);
    }
    return;
  }
  if (kind === 'stepped') {
    body();
    const c = X.accent || shade(base, 0.25);
    const mid = W * 0.4;
    box(f, W / 2, par, -0.26, mid, 0.36, 0.27, base);
    box(f, W / 2, par + 0.36, -0.28, mid + 0.06, 0.08, 0.33, trim);
    coping(trim, 0.09, 0.03);
    // long slots, and a thin ledge on small blocks
    for (const [u, w, v] of [[W / 2, mid * 0.72, top + 0.95], [W * 0.15, W * 0.2, top + 0.85], [W * 0.85, W * 0.2, top + 0.85]]) quad(mat, f, u - w / 2, v, u + w / 2, v + 0.34, 0.006, c);
    box(f, W / 2, top + 0.3, 0, W - 0.7, 0.1, 0.22, c);
    if (!far) for (let u = 0.6; u < W - 0.4; u += 0.42) box(f, u, top + 0.16, 0, 0.13, 0.14, 0.16, c);
    return;
  }
  if (kind === 'swept') {
    body();
    mould(f, -0.06, W + 0.06, top - 0.2, 0, 'cornice', trim, { out: 1.15 });
    if (!far) for (let u = 0.3; u < W; u += 0.34) box(f, u, par - 0.42, -0.2, 0.12, 0.42, 0.12, trim);
    coping();
    for (let i = 0; i < k; i++) {
      if (!cut && k > 2 && i % 2) continue;
      const u = (i + 0.5) * uw;
      const w = Math.min(cut ? 9 : 4.4, uw - 0.15);
      // flat shoulders and a slow curve between them
      const A = [[u - w / 2, par], [u - w / 2, par + 0.3]];
      for (let j = 0; j <= 12; j++) A.push([u + (j / 12 - 0.5) * (w - 0.9), par + 0.3 + 0.55 * Math.sin((j / 12) * Math.PI) ** 0.8]);
      A.push([u + w / 2, par + 0.3], [u + w / 2, par]);
      gable(mat, f, A, -0.24, 0.05, base);
      rim(f, A.slice(1, -1), -0.22, 'arch', trim, { k: 1.1, out: 3 });
      if (!cut && i === (k > 2 ? 2 : 0) && plq != null) plate(o, K, f, u, par - 0.18, w - 0.9, plq, flush, true, 0.62, 0.06);
    }
    for (let i = 0; i <= k; i++) {
      const u = Math.min(W - 0.24, Math.max(0.24, i * uw));
      box(f, u, par - 0.5, -0.24, 0.48, 0.85, 0.36, base);
      box(f, u, par + 0.35, -0.3, 0.62, 0.1, 0.48, trim);
    }
    return;
  }
  if (kind === 'shallow') {
    body();
    const w = W * 0.5;
    if (!cut) {
      gable(mat, f, [[W / 2 - w / 2, par], [W / 2 - w / 2, par + 0.16], [W / 2, par + 0.78], [W / 2 + w / 2, par + 0.16], [W / 2 + w / 2, par]], -0.24, 0.03, base);
      rim(f, [[W / 2 - w / 2, par + 0.16], [W / 2, par + 0.78], [W / 2 + w / 2, par + 0.16]], -0.24, 'band', trim, { k: 1.2, out: 5.6 });
      plq != null && plate(o, K, f, W / 2, par - 0.52, w * 0.56, plq, flush, true, 0.85, 0.045);
      for (const a of [0, (W + w) / 2]) box(f, a + (W - w) / 4, par - 0.02, -0.27, (W - w) / 2, 0.12, 0.34, trim);
    } else coping();
    // capped posts at the ends and either side of the raised part; a thin ledge on a few brackets
    for (const u of cut ? [0.2, W - 0.2] : [0.2, W / 2 - w / 2, W / 2 + w / 2, W - 0.2]) {
      box(f, u, top, -0.24, 0.4, par - top + 0.34, 0.34, base);
      box(f, u, par + 0.34, -0.3, 0.52, 0.09, 0.46, trim);
      inst('boss', f, u, par + 0.5, 0.0, 0.2, 0.2, 1, trim);
    }
    box(f, W / 2, top - 0.08, 0, W, 0.09, 0.3, trim);
    if (!far) for (let i = 0; i <= k; i++) for (const s of [-0.14, 0.14]) box(f, Math.min(W - 0.3, Math.max(0.3, i * uw)) + s, top - 0.42, 0, 0.1, 0.34, 0.2, trim);
    return;
  }
  if (kind === 'notched') {
    body();
    for (const [u, w, h] of [[0.45, 0.9, 0.42], [W - 0.45, 0.9, 0.42], [W / 2, W * 0.3, 0.2]]) {
      box(f, u, par - 0.02, -0.25, w, h, 0.27, base);
      box(f, u, par + h - 0.02, -0.27, w + 0.06, 0.07, 0.33, trim);
    }
    coping(trim, 0.07, 0.03);
    box(f, W / 2, top + 0.12, 0, W, 0.09, 0.12, trim);
    for (const u of [0.14, W - 0.14]) box(f, u, H0, 0, 0.28, par - H0, 0.06, base);
    if (!far && !cut && X.accent) {
      // a barrel awning over the window, and poles for flags
      const r = 0.62;
      const a = H0 + (face.sill ?? 0.9) + 1.05;
      const pts = Array.from({ length: 7 }, (_, i) => [Math.sin((i / 6) * Math.PI / 2) * r * 1.1, a + Math.cos((i / 6) * Math.PI / 2) * r]);
      const [l, e] = [W / 2 - 1.15, W / 2 + 1.15];
      for (let i = 0; i < 6; i++) {
        const [[n0, v0], [n1, v1]] = [pts[i], pts[i + 1]];
        const t = ((i + 0.5) / 6) * Math.PI / 2;
        o.quad('trim', P(f, l, v1, n1), P(f, e, v1, n1), P(f, e, v0, n0), P(f, l, v0, n0), [f.nx * Math.sin(t), Math.cos(t), f.nz * Math.sin(t)], [0, 0, 2.3, 0, 2.3, 0.2, 0, 0.2], X.accent);
        for (const [u, s] of [[l, -1], [e, 1]]) o.quad('trim', P(f, u, a, 0), P(f, u, v1, n1), P(f, u, v0, n0), P(f, u, a, 0), [f.ux * s, 0, f.uz * s], [0, 0, 0.3, 0, 0.3, 0.3, 0, 0], shade(X.accent, 0.8));
      }
      for (const u of [0.4, W - 0.4]) rod(o, P(f, u, par - 0.7, 0.02), P(f, u, par + 1.7, 0.95), 0.028, [0.75, 0.75, 0.73]);
    }
    return;
  }
  if (kind === 'frames') {
    // dark piers and beams with a coloured panel between, a flat top
    body(base);
    const c = X.pier || trim;
    for (const [v, h, out] of [[top - 0.12, 0.3, 0.2], [top + 0.3, 0.09, 0.1], [par - 0.34, 0.12, 0.2], [H0 + 0.05, 0.16, 0.1]]) box(f, W / 2, v, 0, W, h, out, c);
    box(f, W / 2, par - 0.22, -0.27, W + 0.04, 0.24, 0.52, c);
    if (!far) for (let i = 0; i < k; i++) box(f, (i + 0.5) * uw, H0 + 0.2, 0, 0.34, top - H0 - 0.3, 0.1, c);
    return;
  }
  if (kind === 'name') {
    body();
    coping(base, 0.1, 0.05);
    if (!cut) plq != null && plate(o, K, f, W / 2, top + 0.2, W * 0.8, plq, flush, true, 1, 0.012);
    box(f, W / 2, H0 - 0.02, 0, W + 0.01, 0.82, 0.045, X.accent || trim);
    return;
  }
  if (kind === 'plain') {
    body();
    coping(trim, 0.12, 0.1);
    mould(f, 0, W, top - 0.05, 0, 'string', trim);
    for (const u of [0.09, W - 0.09]) box(f, u, H0, 0, 0.18, par - H0, 0.055, trim);
    return;
  }
  if (kind === 'fascia') {
    body();
    box(f, W / 2, top + 0.02, 0, W + 0.02, par - top, 0.1, base);
    box(f, W / 2, par + 0.02, -0.3, W + 0.04, 0.06, 0.44, trim);
    box(f, W / 2, H0 + 0.02, 0, W + 0.02, 0.62, 0.06, base);
    return;
  }
  if (kind === 'low') {
    // a low dark board, with the shops' own signs standing on it
    body();
    coping(trim, 0.08, 0.06);
    if (X.sign && !far && !cut)
      for (const t of k > 1 ? [0.24, 0.72] : [0.5]) {
        const w = Math.min(4.6, W * 0.36);
        const h = w / 7.3;
        for (const s of [-1, 1]) box(f, t * W + s * w * 0.4, par, -0.12, 0.06, h + 0.1, 0.06, [0.12, 0.12, 0.12]);
        X.sign(f, t * W, par + 0.14 + h / 2, 0.0, w, h);
      }
    return;
  }
  if (kind === 'box') {
    // a flat dark board between two brick piers with pale bands
    body(X.pier);
    box(f, W / 2, par - 0.1, -0.2, W - 1.2, 0.1, 0.34, trim);
    const wall = X.brick(X.accent);
    for (const u of [0.45, W - 0.45]) {
      if (far) box(f, u, H0 - 1, -0.1, 0.9, par - H0 + 1.25, 0.3, wall.c);
      else block(o, wall.m, f, u, H0 - 1, -0.1, 0.9, par - H0 + 1.25, 0.3, wall.c, 0.012, uo);
      for (const v of [H0 - 0.15, par - 0.3]) box(f, u, v, -0.12, 0.94, 0.16, 0.35, trim);
      box(f, u, par + 0.25, -0.15, 1, 0.1, 0.4, trim);
    }
    return;
  }
  if (kind === 'broken') {
    // sheet metal boxes along the top, with a gap where one is gone and the gutter shows
    body(X.accent ? shade(base, 0.8) : base);
    box(f, W / 2, top + 0.1, 0, W, 0.14, 0.14, [0.1, 0.22, 0.15]);
    const gap = Math.round(k * 0.45);
    for (let i = 0; i < k; i++) {
      const [a, b] = [i * uw + (i === gap ? 1.3 : 0.01), (i + 1) * uw - (i === gap - 1 ? 0.6 : 0.01)];
      box(f, (a + b) / 2, top + 0.05, 0, b - a, par - top + (i < gap ? 0.1 : 0), 0.24, trim);
    }
    if (!far) for (let i = 1; i < k; i++) box(f, i * uw, H0 + 0.1, 0, 0.05, top - H0, 0.02, shade(base, 0.7));
    return;
  }
  if (kind === 'metal' || kind === 'barn' || kind === 'barrels') {
    const col = c => () => c;
    const sheet = (u0, u1, v0, v1, c, out = 0.05) =>
      far ? quad('plaster', f, u0, v0, u1, v1, 0, c) : corrugated(o, 'sheet', f, u0, u1, [out, v1], [out, v0], col(c), { ...METAL, uo });
    if (kind === 'metal') {
      const c2 = X.accent;
      const m = c2 ? top + (par - top) * 0.42 : top - 0.1;
      if (c2) sheet(0, W, top - 0.1, m, c2);
      sheet(0, W, m, par, base);
      box(f, W / 2, par - 0.04, -0.25, W + 0.04, 0.1, 0.34, trim);
      for (const u of [0.05, W - 0.05]) box(f, u, top - 0.1, 0, 0.1, par - top + 0.1, 0.09, trim);
      return;
    }
    if (kind === 'barn') {
      // one low gable across the whole front
      const low = top + 0.35;
      const n = far ? 4 : Math.round(W / 0.42) * 2;
      sheet(0, W, top, low, base, 0.03);
      for (let i = 0; i < n; i++) {
        const [a, b] = [(i / n) * W, ((i + 1) / n) * W];
        const h = low + (par - low) * (1 - Math.abs((a + b) / W - 1));
        if (far) quad('plaster', f, a, low, b, h, 0, base);
        else sheet(a, b, low, h, base, 0.03);
      }
      for (const s of [[[-0.25, low - 0.08], [W / 2, par]], [[W / 2, par], [W + 0.25, low - 0.08]]]) sweep(o, 'trim', f, s, -0.1, PROFILE.band, trim, { ...ends, k: 2.6, out: 6 });
      if (!far) rod(o, P(f, W * 0.5, par, -0.6), P(f, W * 0.5, par + 2.6, -0.6), 0.05, [0.7, 0.7, 0.69]);
      return;
    }
    // half barrels of ribbed metal along the top, tallest in the middle, over a strip of glass
    const sizes = [0.5, 0.72, 1, 0.72, 0.5].slice(0, W > 11 ? 5 : 3);
    const each = W / sizes.length;
    const sill = top + 0.55;
    box(f, W / 2, top, 0, W, 0.14, 0.12, base);
    for (let i = 0, n = Math.round(W / 1.4); i < n; i++) inst('glass', f, ((i + 0.5) * W) / n, top + 0.14, 0.02, W / n, 0.42, 1, GLASS, (i * 7) % 16);
    for (let i = 0, n = Math.round(W / 1.4); i <= n; i++) box(f, (i * W) / n, top + 0.1, 0, 0.06, 0.5, 0.06, base);
    box(f, W / 2, sill, 0, W, 0.12, 0.16, trim);
    quad('plaster', f, 0, top, W, sill + 0.1, 0, base);
    sizes.forEach((h, i) => {
      const high = (par - sill) * h;
      const [a, r] = [i * each, 1.15];
      const steps = far ? 3 : 8;
      const pts = Array.from({ length: steps + 1 }, (_, j) => {
        const t = (j / steps) * Math.PI / 2;
        return [-r * (1 - Math.cos(t)), sill + 0.1 + Math.max(0, high - r) + Math.min(r, high) * Math.sin(t)];
      });
      pts.unshift([0, sill + 0.1]);
      for (let j = 0; j < pts.length - 1; j++) {
        if (Math.hypot(pts[j][0] - pts[j + 1][0], pts[j][1] - pts[j + 1][1]) < 0.01) continue;
        corrugated(o, 'sheet', f, a + 0.02, a + each - 0.02, pts[j + 1].map((v, q) => (q ? v : v + 0.06)), pts[j].map((v, q) => (q ? v : v + 0.06)), col(base), { pitch: 0.24, amp: 0.035, rows: 1, uo });
      }
      // flat ends, wider than the sheet
      for (const s of [0, 1]) {
        const u = a + s * each;
        for (let j = 1; j < pts.length - 1; j++) rod(o, P(f, u, pts[j][1], pts[j][0] + 0.06), P(f, u, pts[j + 1][1], pts[j + 1][0] + 0.06), 0.05, trim);
        const q = pts.at(-1);
        for (let j = 0; j < pts.length - 1; j++)
          o.quad('trim', P(f, u, pts[j][1], pts[j][0]), P(f, u, pts[j + 1][1], pts[j + 1][0]), P(f, u, pts[j + 1][1], q[0] - 0.4), P(f, u, pts[j][1], q[0] - 0.4), [f.ux * (s ? 1 : -1), 0, f.uz * (s ? 1 : -1)], [0, 0, 1, 0, 1, 1, 0, 1], shade(base, 1.1));
      }
    });
  }
}
