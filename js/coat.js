// A dog's coat: darker along the back, ears and tail, pale under the belly and on the chest, muzzle and feet. Laid over the dog in
// geoms.js as shades of its own colour, so every dog keeps a different one. No renderer in here.

const soft = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** shade the fur of a dog that faces +z and stands on y = 0. Anything already dark, such as its nose and collar, is left alone */
export function coat(g) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    if (c.getX(i) < 0.3) continue;
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const patchy = 0.5 + 0.25 * Math.sin(z * 17 + x * 9) + 0.25 * Math.sin(y * 23 - z * 11 + x * 31);
    const body = z < 0.3;
    const up = soft(-0.25, 0.75, n.getY(i));
    // the saddle over the back and down the sides
    let dark = body ? soft(0.4, 0.52, y + patchy * 0.06) * (0.35 + 0.65 * up) : 0;
    // the back of the neck, the top of the head and the ears
    if (!body) dark = Math.max(soft(0.62, 0.71, y - Math.max(0, z - 0.5) * 0.3), soft(0.1, -0.5, n.getZ(i)) * 0.8);
    if (z < -0.37 && y > 0.44) dark = z < -0.47 ? 0.25 : 0.85; // the tail, pale at its tip
    const feet = 1 - soft(0.05, 0.16, y);
    const shade = (0.86 - 0.74 * dark + 0.14 * feet) * (0.93 + 0.1 * patchy);
    c.setXYZ(i, c.getX(i) * shade, c.getY(i) * shade * (1 - 0.12 * dark), c.getZ(i) * shade * (1 - 0.3 * dark));
  }
  return g;
}
