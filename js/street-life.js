// What a street of yards and factories has less of than a shopping street, and more of: fewer people on foot, no café
// tables or planted tubs, buses now and then, and trucks in the traffic. Every other street is as busy as its own setting says.
import { works } from './street/yard-drives.js';

/** how many people are about, as a share of what a street of shops has */
export const crowd = R => (works(R) ? 0.08 : 1);
/** whether shopkeepers put tubs, tables and boards out, and the council puts seats at the kerb */
export const outside = R => !works(R);

/** R's traffic: [name, where its share of 0 to 1 ends]. Left as it is anywhere but among yards */
export function traffic(R, kinds) {
  if (!works(R)) return kinds;
  return [
    ['bus', 0.015],
    ['trucksemi', 0.06],
    ['truckcontainer', 0.09],
    ['truckcurtain', 0.14],
    ['truckbox', 0.21],
    ['truckdeck', 0.24],
    ['hybrid', 0.45],
    ['sedan', 0.58],
    ['suv', 0.72],
    ['pickup', 0.86],
    ['van', 1],
  ];
}

/** how much further apart vehicles are than on a busy street */
export const spacing = R => (works(R) ? 3 : 1);
