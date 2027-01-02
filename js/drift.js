// Which plant grows where in a bed. The plants themselves are in planting.js.
/** What grows at a spot in a bed: drifts of one plant running into the next, low along the edges and taller in the middle.
    s, x = where it is; edge = 0 in the middle of the bed to 1 at its side; r = a random number. Returns [name, size, height]. */
export function drift(s, x, edge, r) {
  const a = Math.sin(s * .71 + Math.sin(x * 1.9 + s * .23) * 1.3), b = Math.sin(s * .37 + x * .8 + 2.1), m = r < .12 ? 'sedge' : edge > .7 ? a > .25 ? 'sedge' : b > .1 ? 'mound' : a < -.6 ? 'spike' : 'daisy' : a > .45 ? 'grass' : b > .45 ? 'shrub' : a < -.5 ? 'spike' : b < -.55 ? 'daisy' : 'mound';
  return ['plant_' + m, edge > .7 ? .9 : 1.1, edge > .7 ? .85 : 1.1];
}

const BOXES = [
  ['shrub', 'daisy', 'shrub', 'mound', 'shrub'],
  ['sedge', 'spike', 'grass', 'spike', 'mound'],
  ['mound', 'daisy', 'mound', 'daisy', 'sedge'],
].map(row => row.map(k => [k, 1]));
/** what fills a planter box, end to end, for the i-th along the street: [plant, size] */
export const flowers = i => BOXES[i % 3];
