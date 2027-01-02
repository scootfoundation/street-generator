// The roof side of the walls that stand up past an old Auckland shop's roof. Walls are drawn from outside only, so without
// these their coping hangs in the air when the building is seen from above or behind. No renderer in here.

const THICK = 0.27;

/**
 * sides: [face, whether it is a street front] for the right and left walls, back: the rear wall, w and dr: width and depth of
 * the building, low: where the walls meet the roof, par: top of the front parapet, side and front: [material, colour] of the
 * party walls and of the street fronts, cut: how much of the right and left corner is cut off.
 */
export function parapetBacks({ quad, P, sides, back, w, dr, low, par, side, front, cut }) {
  sides.forEach(([f, street], i) => {
    const [mat, tone] = street ? front : side,
      high = street ? par : par - 0.25,
      tall = high - low,
      col = tone.map(v => v * 0.85),
      right = i === 0,
      u0 = right ? cut[i] : 0,
      u1 = right ? dr : dr - cut[i],
      at = (u, v) => P(f, u, v, -THICK);
    quad(
      mat,
      at(u1, low),
      at(u0, low),
      at(u0, high),
      at(u1, high),
      [-f.nx, 0, -f.nz],
      [0, 0, u1 - u0, 0, u1 - u0, tall, 0, tall],
      col,
    );
    // the end of the wall, at the back of the building
    const a = right ? 0 : w - THICK,
      b = a + THICK;
    quad(
      mat,
      P(back, a, low),
      P(back, b, low),
      P(back, b, high),
      P(back, a, high),
      [back.nx, 0, back.nz],
      [0, 0, THICK, 0, THICK, tall, 0, tall],
      col,
    );
  });
}
