// The ways into a mall and the long walls between them: a tall glazed entrance between two upright blades with a deep canopy at its
// foot, seats and planting beside the doors, and panels that break up walls with nothing behind them. No renderer in here.
import { hex } from '../street/out.js';
import { P, bar, level, sheet, sign, solid } from './pieces.js';

const TINT = [0.8, 0.88, 0.92], // the tall glass, which shows the sky by day
  FRAME = hex('#2a2e31'),
  PALE = hex('#d9d9d4'),
  METAL = hex('#6d7376'),
  TIMBER = hex('#a9805a');
const DOORS = 3.1, // height of the opening the doors stand in
  STEP = 0.14,
  BLADE = 1.3;

/** the main way in, from a to b. d: the board with the centre's name. doors(u0, u1, door): draws the glass and doors at the foot */
export function mallGate(s, f, a, b, d, deep, doors) {
  const out = Math.min(1.2, Math.max(0.4, deep * 0.35)),
    top = s.h + 2.4,
    m = (a + b) / 2,
    u0 = a + BLADE,
    u1 = b - BLADE,
    W = u1 - u0,
    name = top - 2.1, // foot of the panel the name is on
    glass = DOORS + 0.55;
  for (const u of [a + BLADE / 2, b - BLADE / 2]) {
    solid(s, f, u, 0, -0.4, BLADE, top, out + 0.4, s.wall, 'tiltslab');
    solid(s, f, u, top, -0.45, BLADE + 0.1, 0.08, out + 0.55, s.band);
    sheet(s, 'lining', f, u - BLADE / 2 + 0.12, 0.3, u + BLADE / 2 - 0.12, top - 0.3, out + 0.02, TIMBER);
  }
  doors(u0, u1, m);
  solid(s, f, m, DOORS, -0.3, W, glass - DOORS, 0.35, s.band);
  sheet(s, 'vglass', f, u0, glass, u1, name, 0.06, TINT); // just in front of the wall it is set in
  solid(s, f, m, name, -0.4, W, top - name - 0.25, out + 0.1, s.band, 'tiltslab');
  sign(s, f, d, m, (name + top - 0.25) / 2, out - 0.3, Math.min(W - 0.6, 12));
  if (s.near) {
    const n = Math.max(2, Math.round(W / 1.9));
    for (let i = 0; i <= n; i++) bar(s, f, u0 + (W * i) / n, glass, 0.1, 0.07, name - glass, 0.14, FRAME);
    for (let y = glass + 1.7; y < name - 0.6; y += 1.7) bar(s, f, m, y, 0.09, W, 0.06, 0.1, FRAME);
  }
  roofOver(s, f, a - 1.6, b + 1.6, out, deep);
  if (!s.near || deep < 2.4) return;
  // somewhere to sit and wait, clear of the doors
  for (const e of [-1, 1]) {
    const at = (name, u, n) => s.o.at(name, ...P(f, m + e * u, STEP, n), f.nx, f.nz);
    at('planterbox', W / 2 + BLADE + 2.6, 0.55);
    at('bench', W / 2 + BLADE + 4.6, 0.6);
    at('planterbox', W / 2 + BLADE + 6.6, 0.55);
  }
}
/** the canopy over the doors: a thick pale edge, boards underneath, and a slim round of posts */
function roofOver(s, f, a, b, out, deep) {
  const n = Math.max(1.3, deep + 0.2),
    y = DOORS + 0.1,
    m = (a + b) / 2;
  solid(s, f, m, y, n - 0.16, b - a, 0.5, 0.16, PALE);
  for (const u of [a + 0.08, b - 0.08]) solid(s, f, u, y, 0, 0.16, 0.5, n - 0.16, PALE);
  level(s, 'iron', f, a + 0.1, b - 0.1, 0, n - 0.1, y + 0.4, METAL);
  level(s, 'lining', f, a + 0.1, b - 0.1, 0, n - 0.1, y + 0.1, TIMBER, true);
  if (deep < 2) return;
  for (const u of [a + 0.5, b - 0.5]) solid(s, f, u, STEP, n - 0.6, 0.2, y - STEP, 0.2, METAL);
}
/** breaks up a wall without windows from u0 to u1, below top: panels of ribbed metal and boards, with plain wall between */
export function panels(s, f, u0, u1, top) {
  const n = Math.floor((u1 - u0) / 11);
  if (n < 1) return;
  const w = (u1 - u0) / n;
  for (let i = 0; i < n; i++) {
    const m = u0 + (i + 0.5) * w,
      half = Math.min(w * 0.31, 4.2),
      wood = s.r() < 0.35;
    sheet(s, wood ? 'lining' : 'tray', f, m - half, 0.5, m + half, top - 0.5, 0.06, wood ? TIMBER : s.band.map((v, k) => v * 0.55 + s.wall[k] * 0.45));
    if (!s.near) continue;
    for (const u of [m - half, m + half]) bar(s, f, u, 0.44, 0.06, 0.09, top - 0.88, 0.12, FRAME);
    for (const y of [0.44, top - 0.53]) bar(s, f, m, y, 0.06, half * 2, 0.09, 0.12, FRAME);
  }
}
