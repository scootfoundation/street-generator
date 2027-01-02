// Places that may be pinned and places that may not: js/real/regions.js.
import { regionAt } from '../js/real/regions.js';

const at = {
  nyc: {
    'First Avenue': [40.7282, -73.9844],
    Bowery: [40.7265, -73.9915],
    'Battery Park': [40.7033, -74.0155],
    Inwood: [40.868, -73.921],
    Riverdale: [40.9, -73.907],
    Wakefield: [40.9, -73.855],
    'City Island': [40.847, -73.787],
    Bayside: [40.768, -73.777],
    'Bellerose, Queens': [40.73, -73.716],
    'Far Rockaway': [40.6, -73.755],
    'Coney Island': [40.576, -73.98],
    'St George, Staten Island': [40.643, -74.077],
    Tottenville: [40.508, -74.243],
  },
  auckland: {
    'Dominion Road': [-36.885, 174.75],
    Albany: [-36.727, 174.7],
    Henderson: [-36.88, 174.63],
    Howick: [-36.895, 174.93],
    Papakura: [-37.065, 174.945],
    Orewa: [-36.587, 174.694],
  },
  nz: {
    Wellington: [-41.2936, 174.7819],
    Christchurch: [-43.53, 172.636],
    Dunedin: [-45.874, 170.503],
    Invercargill: [-46.413, 168.353],
    Queenstown: [-45.031, 168.662],
    Hamilton: [-37.787, 175.279],
    Gisborne: [-38.662, 178.017],
    Kaitaia: [-35.112, 173.262],
    'New Plymouth': [-39.057, 174.075],
  },
  none: {
    'Jersey City': [40.717, -74.043],
    Hoboken: [40.744, -74.032],
    'Fort Lee': [40.851, -73.97],
    Yonkers: [40.931, -73.899],
    'Mount Vernon': [40.913, -73.837],
    'Great Neck': [40.787, -73.727],
    Elizabeth: [40.664, -74.21],
    'Perth Amboy': [40.507, -74.273],
    London: [51.5155, -0.0722],
    Paris: [48.8698, 2.3412],
    Sydney: [-33.87, 151.207],
  },
};
let bad = 0,
  n = 0;
for (const want in at)
  for (const name in at[want]) {
    const got = regionAt(...at[want][name])?.id || 'none';
    n++;
    if (got !== want) {
      bad++;
      console.log(`${name}: expected ${want}, got ${got}`);
    }
  }
console.log(n, 'places,', bad, 'in the wrong region');
process.exit(bad ? 1 : 0);
