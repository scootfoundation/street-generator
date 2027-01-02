// How big each truck in trucks.js is: [length, width, height] in metres, mirrors left out. No shapes and no renderer in
// here, so that traffic can keep room for a truck without loading one.
export const TRUCKS = {
  truckbox: [8.6, 2.5, 3.55],
  truckcurtain: [10.4, 2.5, 4],
  truckdeck: [8.8, 2.5, 2.9],
  trucksemi: [17.4, 2.5, 4.25],
  truckcontainer: [15.3, 2.5, 3.85],
  trucktractor: [6.4, 2.5, 3.62],
};
/** [width, height] of each, as vista.js and elbow-room.js want them */
export const BULK = Object.fromEntries(Object.entries(TRUCKS).map(([k, [, w, h]]) => [k, [w, h]]));
/** the same for what only stands in yards */
export const PARKED = {
  trailercurtain: [14.8, 2.5, 4.25],
  trailerskeleton: [12.6, 2.5, 1.5],
  container20: [6.06, 2.44, 2.6],
  container40: [12.2, 2.44, 2.6],
};
