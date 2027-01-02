// What a neighbourhood looks like in each part of the world: roofs, walls, trees, lawns. Everything here is a share, a
// colour or a size, so a new region is a new entry and no new code. Colours are as seen on screen (sRGB).
const lin = h => {
  const n = parseInt(h.slice(1), 16),
    f = v => ((v /= 255) < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return [f(n >> 16), f((n >> 8) & 255), f(n & 255)];
};
const mix = l => {
  let t = 0;
  const all = l.map(([h, k]) => [lin(h), (t += k)]);
  return u => all.find(q => u * t < q[1])[0];
};

/**
 * roof, wall: colours and how common each is. big: roofs of large buildings.
 * canopy: share of the open land under trees. trees: kinds and shares (see shapes.js). tall: usual height of a garden tree.
 * pitch: rise of a roof for each metre in. gable: share of gabled roofs, the rest are hipped. chimney: share of houses with one.
 * grass, paved: ground colours. yard: share of a plot that is paved. hedge: share of street fronts with a hedge.
 */
const REGION = {
  nz: {
    // measured from 12,000 roofs and 33,000 trees around Dominion Road (LINZ and Auckland Council, CC BY 4.0)
    roof: mix([['#7a7f7e', 15], ['#858d8d', 15], ['#6e7371', 14], ['#5e6563', 10], ['#d2d1cf', 10], ['#e3e0dd', 8], ['#939a99', 9], ['#b9bbb8', 7], ['#485352', 7], ['#8d3b31', 7], ['#b0573c', 4], ['#4d6a5a', 5]]),
    big: mix([['#e6e4e0', 4], ['#cfd0ce', 4], ['#a7aba8', 3], ['#858d8d', 2], ['#8d3b31', 1]]),
    wall: mix([['#e9e6dc', 6], ['#dcd7c9', 3], ['#c9ccc8', 2], ['#aeb6b8', 1], ['#8b9a97', 1], ['#9c6a52', 1], ['#5d666b', 1]]),
    canopy: 0.4, trees: [['round', 0.44], ['broad', 0.3], ['airy', 0.18], ['conifer', 0.05], ['palm', 0.03]], tall: 7,
    pitch: 0.5, gable: 0.35, chimney: 0.35, grass: '#6b7a4a', paved: '#8d8c86', yard: 0.5, hedge: 0.5,
  },
  us: {
    roof: mix([['#5b5a5c', 4], ['#6e6a66', 4], ['#7c736a', 3], ['#4a4a4d', 3], ['#8b857d', 2], ['#6b4c42', 1]]),
    big: mix([['#dedcd8', 4], ['#b9b8b4', 3], ['#77777a', 2]]),
    wall: mix([['#e4e0d6', 4], ['#cfc8b8', 3], ['#9c6250', 2], ['#a9b1b5', 2], ['#8a8f86', 1]]),
    canopy: 0.42, trees: [['airy', 0.5], ['round', 0.3], ['conifer', 0.2]], tall: 10,
    pitch: 0.55, gable: 0.7, chimney: 0.3, grass: '#73834a', paved: '#97958f', yard: 0.35, hedge: 0.15,
  },
  gb: {
    roof: mix([['#5b5552', 4], ['#6b4f45', 4], ['#7a5a4c', 3], ['#4d5157', 4]]),
    big: mix([['#b9bab8', 3], ['#8a8c8d', 3], ['#5d6063', 2]]),
    wall: mix([['#94634e', 5], ['#a5775f', 3], ['#ddd6c7', 3], ['#b9a78d', 2]]),
    canopy: 0.34, trees: [['airy', 0.45], ['round', 0.45], ['conifer', 0.1]], tall: 8,
    pitch: 0.75, gable: 0.7, chimney: 0.8, grass: '#64783f', paved: '#8b8881', yard: 0.45, hedge: 0.6,
  },
  eu: {
    roof: mix([['#9a5b41', 5], ['#8a5440', 4], ['#a87052', 3], ['#5d5a58', 2], ['#6f6b67', 1]]),
    big: mix([['#c9c7c1', 3], ['#9a9b99', 3], ['#9a5b41', 1]]),
    wall: mix([['#e6dbc4', 4], ['#ece8de', 4], ['#d9c19c', 2], ['#c9c2b4', 2]]),
    canopy: 0.34, trees: [['airy', 0.4], ['round', 0.4], ['conifer', 0.2]], tall: 8,
    pitch: 0.7, gable: 0.65, chimney: 0.5, grass: '#6b7b45', paved: '#a09b90', yard: 0.45, hedge: 0.5,
  },
  asia: {
    roof: mix([['#55585c', 5], ['#6a6c6e', 4], ['#4b5666', 2], ['#85837e', 2], ['#7a5a4c', 1]]),
    big: mix([['#b5b6b3', 4], ['#8f918f', 3], ['#7c9585', 1]]),
    wall: mix([['#e0ddd4', 4], ['#cfc9bb', 3], ['#b9b4a8', 2], ['#a39686', 1]]),
    canopy: 0.2, trees: [['round', 0.7], ['airy', 0.15], ['conifer', 0.15]], tall: 6,
    pitch: 0.5, gable: 0.4, chimney: 0, grass: '#6b7a48', paved: '#94928c', yard: 0.7, hedge: 0.3,
  },
};
export const look = reg => REGION[reg] || REGION.eu;
/** the same neighbourhood with more or fewer trees, for a tree count known from a survey */
export const KINDS = ['round', 'broad', 'airy', 'conifer', 'palm'];
export { lin };
