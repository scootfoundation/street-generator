// A building seen from far off: its outline cut into a few overlapping rectangles, each with its own roof.
// Where the rectangles cross, so do their roofs, which is how an L-shaped house really looks. No renderer in here.
import { box, inside } from '../real/geom.js';

const MOST = 4;

/** the largest block of ones in a grid: [x, y, width, height, how many] */
function largest(grid, nx, ny) {
  const up = new Uint16Array(nx + 1);
  let best = [0, 0, 0, 0, 0];
  for (let y = 0; y < ny; y++) {
    const stack = [];
    for (let x = 0; x <= nx; x++) {
      up[x] = x < nx && grid[y * nx + x] ? up[x] + 1 : 0;
      let from = x;
      while (stack.length && stack.at(-1)[1] >= up[x]) {
        const [i, h] = stack.pop();
        if (h * (x - i) > best[4]) best = [i, y - h + 1, x - i, h, h * (x - i)];
        from = i;
      }
      if (up[x]) stack.push([from, up[x]]);
    }
    up[nx] = 0;
  }
  return best;
}

/** ring: an outline in metres. Returns { x, z, c, s, area, parts: [[along, across, width, depth]] }, along and across from the middle, or null */
export function wings(ring) {
  const b = box(ring);
  if (!b || b.w < 2 || b.d < 2) return null;
  const out = { x: b.x, z: b.z, c: b.c, s: b.s, area: 0, parts: [] },
    step = Math.max(0.5, Math.min(2, Math.max(b.w, b.d) / 60)),
    nx = Math.max(2, Math.round(b.w / step)),
    ny = Math.max(2, Math.round(b.d / step)),
    sx = b.w / nx,
    sy = b.d / ny,
    solid = new Uint8Array(nx * ny);
  let n = 0;
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const u = (x + 0.5) * sx - b.w / 2,
        v = (y + 0.5) * sy - b.d / 2;
      if (inside(ring, b.x + u * b.c - v * b.s, b.z + u * b.s + v * b.c)) n += solid[y * nx + x] = 1;
    }
  out.area = n * sx * sy;
  if (!n) return null;
  if (n > nx * ny * 0.9) {
    out.parts.push([0, 0, b.w, b.d]);
    return out;
  }
  const left = solid.slice(),
    full = (x0, y0, x1, y1) => {
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!solid[y * nx + x]) return false;
      return true;
    };
  let rest = n;
  while (out.parts.length < MOST && rest > n * 0.1) {
    let [x, y, w, h, k] = largest(left, nx, ny);
    if (k * sx * sy < 7 || Math.min(w * sx, h * sy) < 1.8) break;
    while (x > 0 && full(x - 1, y, x, y + h)) x--, w++; // run on under the roofs already there
    while (x + w < nx && full(x + w, y, x + w + 1, y + h)) w++;
    while (y > 0 && full(x, y - 1, x + w, y)) y--, h++;
    while (y + h < ny && full(x, y + h, x + w, y + h + 1)) h++;
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        rest -= left[j * nx + i];
        left[j * nx + i] = 0;
      }
    out.parts.push([(x + w / 2) * sx - b.w / 2, (y + h / 2) * sy - b.d / 2, w * sx, h * sy]);
  }
  if (!out.parts.length) out.parts.push([0, 0, b.w * 0.8, b.d * 0.8]);
  return out;
}
