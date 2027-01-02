// Keeps the space right in front of a low camera free, so a picture taken from the footpath does not open with somebody's back.
// Nobody is added or removed: people walking there carry on from a few metres behind the camera.
const AHEAD = 4.5, BEHIND = 1.5;

/** p, d: camera position and the way it looks, both [x, y, z]; ground(x, z) is the height there. Returns how many people moved */
export function makeRoom(sim, p, d, ground = () => 0) {
  const { R } = sim;
  if (p[1] - ground(p[0], p[2]) > 3) return 0; // looking over their heads
  const at = R.path.nearest(p[0], p[2]), f = R.path.at(at.s), way = d[0] * f.tx + d[2] * f.tz < 0 ? -1 : 1;
  let n = 0;
  for (const w of sim.walk) {
    const [x, z] = R.path.pos(w.s, sim.foot(w)[0]), a = (w.s - at.s) * way;
    if (Math.hypot(x - p[0], z - p[2]) > AHEAD || a < -BEHIND) continue;
    w.s = at.s - way * (AHEAD + 2 - a); // turned about the camera, so people keep their distance from each other
    n++;
  }
  return n;
}
/** the same for a View (see view3d.js), with the camera as it stands */
export function roomFor(v) {
  const c = v.cam;
  c.updateMatrixWorld();
  const e = c.matrixWorld.elements;
  return makeRoom(v.sim, [e[12], e[13], e[14]], [-e[8], -e[9], -e[10]], (x, z) => v.H(x, z));
}
