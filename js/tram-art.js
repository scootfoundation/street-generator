// PLACEHOLDER for the artwork along the side of the light rail vehicle in the rapid transit colours.
// Auckland's buses and trains carry Māori designs there, made by artists with mana whenua. Those belong to the people who made them, so they
// are not copied or imitated here. These are plain flowing lines with no meaning, and they only show how much room there is.
// To put real artwork in, with the artist's permission, give its outlines as strokes in place of the ones below.

/** the stretch of side that one piece covers, in metres. It repeats from the middle of the vehicle towards both ends, mirrored */
export const REACH = 5.5;
/** room from the foot of the panel to the windows, as heights in metres */
export const ROOM = [0.42, 0.99];

/** [{ width, points: [[along, height], ...] }] in metres, along from 0 to REACH */
export const strokes = () =>
  Array.from({ length: 7 }, (_, k) => ({
    width: k === 3 ? 0.02 : 0.011,
    points: Array.from({ length: 93 }, (_, i) => {
      const u = i / 92, t = 2 * Math.PI * u, mid = (ROOM[0] + ROOM[1]) / 2;
      const spread = 0.045 + 0.022 * Math.cos(2 * t); // the lines draw together and open again
      return [u * REACH, mid + 0.11 * Math.cos(t) + (k - 3) * spread];
    }),
  }));
