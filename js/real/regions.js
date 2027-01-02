// Where a pin may be dropped: the places the app has the right buses, signs, signals and houses for.
// To open a new place, add it here. The first one that holds a pin is the one that counts, so a city goes above its country.
//   id: the same name the list of assets uses for where each one is correct
//   borrows: true to tell people, with every street there, what comes from elsewhere. The list itself comes from js/suits.js
//   view: where the globe goes when its name is pressed, [lon, lat, zoom]
//   edge: its outline, [lon, lat] corners. Water inside it does no harm.
import { inside } from './geom.js';
import { standing } from '../suits.js';

export const REGIONS = [
  {
    id: 'nyc',
    name: 'New York City',
    view: [-73.97, 40.73, 10.3],
    edge: [
      [-74.26, 40.49],
      [-74.255, 40.545],
      [-74.215, 40.56],
      [-74.203, 40.6],
      [-74.2, 40.632],
      [-74.18, 40.646],
      [-74.13, 40.643],
      [-74.085, 40.651],
      [-74.055, 40.665],
      [-74.028, 40.69],
      [-74.023, 40.72],
      [-74.013, 40.76],
      [-73.983, 40.8],
      [-73.953, 40.85],
      [-73.931, 40.885],
      [-73.917, 40.917],
      [-73.895, 40.911],
      [-73.857, 40.91],
      [-73.838, 40.894],
      [-73.79, 40.886],
      [-73.76, 40.87],
      [-73.76, 40.81],
      [-73.75, 40.782],
      [-73.702, 40.755],
      [-73.7, 40.738],
      [-73.727, 40.722],
      [-73.727, 40.655],
      [-73.742, 40.64],
      [-73.765, 40.62],
      [-73.738, 40.607],
      [-73.738, 40.585],
      [-73.93, 40.54],
      [-74.1, 40.5],
    ],
  },
  {
    id: 'auckland',
    name: 'Auckland',
    view: [174.765, -36.87, 10.3],
    edge: [
      [174.5, -36.58],
      [174.82, -36.58],
      [175.02, -36.8],
      [175.05, -37.12],
      [174.8, -37.13],
      [174.68, -37.06],
      [174.5, -37],
    ],
  },
  {
    id: 'nz',
    name: 'The rest of New Zealand',
    borrows: true,
    view: [172.8, -41.2, 4.8],
    edge: [
      [166, -47.6],
      [169.5, -47.6],
      [179.3, -38],
      [179.3, -37],
      [174, -33.9],
      [172, -33.9],
      [172, -39.5],
      [166, -45],
    ],
  },
];

/** the region a pin falls in, or undefined where the app is not ready yet */
export const regionAt = (lat, lon) => REGIONS.find(r => inside(r.edge, lon, lat));

const FROM = { nyc: "New York's", auckland: "Auckland's" };
const list = l => (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0]);

/** what people are told about a region that borrows details, or '' */
export function noteFor(r) {
  if (!r?.borrows) return '';
  const { borrowed } = standing(r.id),
    say = Object.entries(FROM)
      .map(([id, whose]) => [whose, borrowed.filter(b => b.from.includes(id)).map(b => b.words)])
      .filter(([, l]) => l.length)
      .sort(([a]) => (a === FROM.auckland ? -1 : 1)) // the nearest first
      .map(([whose, l]) => `${list(l)} are ${whose}`);
  return say.length ? `Some details here are not local yet: ${say.join('; ')}.` : '';
}

/** the world with the open regions cut out, for shading the globe, and their outlines */
export function shade() {
  const closed = r => [...r.edge, r.edge[0]],
    f = (k, geometry) => ({ type: 'Feature', properties: { k }, geometry }),
    world = [];
  for (let x = -180; x < 180; x += 20) world.push([x, -85]);
  world.push([180, -85]);
  for (let x = 180; x > -180; x -= 20) world.push([x, 85]);
  world.push([-180, 85], [-180, -85]);
  const whole = REGIONS.filter(r => !REGIONS.some(o => o !== r && r.edge.every(([x, y]) => inside(o.edge, x, y))));
  return {
    type: 'FeatureCollection',
    features: [
      f('shut', { type: 'Polygon', coordinates: [world, ...whole.map(closed)] }),
      ...REGIONS.map(r => f('open', { type: 'LineString', coordinates: closed(r) })),
    ],
  };
}
