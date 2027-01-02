// The lit parts of landmarks after dark, for the path tracer. Each corner says what it gives off (see kit.js); here the faces are
// sorted into groups of about the same light, as a material of the tracer shines evenly.
const STEP = 3; // groups for each doubling of brightness

/** glow: three numbers for each corner. index: corners of the faces. Returns { rest: index of the dark faces, lit: [{ index, rgb }] } */
export function sortLit(glow, index) {
  const rest = [],
    by = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const rgb = [0, 1, 2].map(k => (glow[index[i] * 3 + k] + glow[index[i + 1] * 3 + k] + glow[index[i + 2] * 3 + k]) / 3),
      top = Math.max(...rgb);
    if (top < 0.01) {
      rest.push(index[i], index[i + 1], index[i + 2]);
      continue;
    }
    const level = 2 ** (Math.round(Math.log2(top) * STEP) / STEP),
      hue = rgb.map(v => Math.round((v / top) * 20) / 20),
      key = level + ',' + hue;
    if (!by.has(key)) by.set(key, { index: [], rgb: hue.map(v => v * level) });
    by.get(key).index.push(index[i], index[i + 1], index[i + 2]);
  }
  return { rest, lit: [...by.values()] };
}
