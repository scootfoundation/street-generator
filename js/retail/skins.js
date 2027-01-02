// Two surfaces of big stores and sheds: painted concrete panels and metal sheet with square ribs, both kept clean. How each spot looks
// is given as skinwork.js wants it: [brightness, warmth, roughness, height in mm]. noise and ss come from there.

/** smooth painted panels, one to the width of the picture, with a sealed joint at each side and hardly a mark on them */
export function tiltslab({ noise, ss, drawn }, size) {
  const N = 1024,
    a = noise(N, 3, 131),
    b = noise(N, 24, 132),
    c = noise(N, 260, 133);
  return drawn(N, size, (u, v, i) => {
    const side = Math.min(u, size - u),
      joint = 1 - ss(0.007, 0.013, side),
      lip = ss(0.03, 0.013, side);
    return [(0.95 + (a[i] - 0.5) * 0.05 + (b[i] - 0.5) * 0.025) * (1 - joint * 0.5), 0, 0.72 + (b[i] - 0.5) * 0.12, (c[i] - 0.5) * 0.25 - lip * 1.5 - joint * 5];
  });
}

const RIBS = 15; // to a picture 3 m wide: one every 200 mm
/** painted metal sheet: flat pans with a narrow raised rib between them, and a row of screws every metre */
export function tray({ noise, ss, drawn }, size) {
  const N = 1024,
    a = noise(N, 5, 141),
    c = noise(N, 120, 142);
  return drawn(N, size, (u, v, i) => {
    const t = Math.abs(((u / size) * RIBS) % 1 - 0.5) * (size / RIBS), // metres from the middle of a rib
      rib = ss(0.032, 0.014, t),
      foot = ss(0.045, 0.032, t) * (1 - rib),
      row = Math.abs(((v / size) * 3) % 1 - 0.5) * (size / 3),
      screw = ss(0.007, 0.004, Math.hypot(t, row));
    return [0.93 + (a[i] - 0.5) * 0.05 + rib * 0.04 - foot * 0.2 - screw * 0.2, 0, 0.5 + (a[i] - 0.5) * 0.14, rib * 24 + screw * 3 + (c[i] - 0.5) * 0.2];
  });
}
