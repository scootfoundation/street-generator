// Cameras that are kept with the street: each has a name, a place, a lens, a shape, a light and a version of the street.
// Moving the view never moves a camera; "Use this view" does. No page elements here, only the sums and the list itself.
export const SHAPES = [
  [16 / 9, 'Wide, 16:9'],
  [1.5, 'Photo, 3:2'],
  [1, 'Square'],
  [0.8, 'Upright, 4:5'],
  [9 / 16, 'Phone, 9:16'],
];
export const LIGHTS = [
  ['day', 'Day'],
  ['dusk', 'Dusk'],
  ['night', 'Night'],
];
export const VERSIONS = [
  ['before', 'Today'],
  ['after', 'Proposed'],
  ['both', 'Today and proposed'],
];

const rad = Math.PI / 360; // half an angle in degrees, as a tangent wants it
/** the lens of a frame of this shape that just fits in a view: both as degrees from top to bottom */
export const framed = (fov, shape, aspect) => (shape <= aspect ? fov : Math.atan((Math.tan(fov * rad) * aspect) / shape) / rad);
/** the lens a view needs for a frame of this shape and lens to just fit in it */
export const viewFor = (fov, shape, aspect) => (shape <= aspect ? fov : Math.atan((Math.tan(fov * rad) * shape) / aspect) / rad);
/** how large the frame is in a view */
export const frame = (shape, w, h) => (shape <= w / h ? [h * shape, h] : [w, w / shape]);

/** a picture's size from its longer side */
export const size = (shape, long) => (shape >= 1 ? [long, Math.round(long / shape)] : [Math.round(long * shape), long]);

/** one that is right, whatever a street file says. null if it can't be used */
export function sound(c) {
  const three = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
  if (!c || typeof c !== 'object' || !three(c.from) || !three(c.at) || Math.hypot(...c.from.map((v, i) => v - c.at[i])) < 0.01) return null;
  const one = (v, l, or) => (l.some(q => q[0] === v) ? v : or);
  const within = (v, a, b, or) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : or);
  return {
    id: String(c.id || newId()),
    name: String(c.name || 'Camera').slice(0, 60),
    from: c.from,
    at: c.at,
    fov: within(c.fov, 5, 120, 45),
    shape: within(c.shape, 0.3, 4, 1.5),
    sun: within(c.sun, 0, 1, 0.5),
    tod: one(c.tod, LIGHTS, 'day'),
    ver: one(c.ver, VERSIONS, 'after'),
  };
}
export const newId = () => Math.random().toString(36).slice(2, 9);
export const all = st => (Array.isArray(st?.cams) ? st.cams.map(sound).filter(Boolean) : []);

/** the first of "Camera 1", "Camera 2" that is free */
export const freeName = l => {
  for (let n = 1; ; n++) if (!l.some(c => c.name === `Camera ${n}`)) return `Camera ${n}`;
};

/** has the view moved away from where this camera stands? eye: { from, at, fov } */
export function moved(c, eye) {
  const way = q => {
    const d = q.at.map((v, i) => v - q.from[i]);
    const l = Math.hypot(...d);
    return d.map(v => v / l);
  };
  const [a, b] = [way(c), way(eye)];
  return Math.hypot(...c.from.map((v, i) => v - eye.from[i])) > 0.02 || Math.hypot(...a.map((v, i) => v - b[i])) > 0.002 || Math.abs(c.fov - eye.fov) > 0.05;
}

/** the pictures a camera makes: one, or one of each version */
export const versions = c => (c.ver === 'both' ? ['before', 'after'] : [c.ver]);
