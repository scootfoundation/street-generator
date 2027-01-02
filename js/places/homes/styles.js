// The kinds of house Auckland is made of. Each is a handful of numbers and choices that house.js turns into a building on the
// outline the map gives, so another kind is another entry here. Seen on Google Street View in 15 suburbs.
//   floor     the ground floor's height above the ground. storey: height of each one
//   two       share with a second floor, where the map doesn't say
//   roof      form: hip, gable (ridge along the long side), front (gable to the street) or mono (one slope). pitch in degrees
//   over      how far the eaves stand out
//   tiled     share with a tiled roof; the rest are corrugated iron
//   walls     [what, how common]: boards, brick, plaster, panel (upright cladding), two (brick below, boards above)
//   window    sash, case (casements with a light above), bars (small panes) or alu (aluminium, large). w, h, sill in metres
//   front     what the street side has: verandah, bay, porch, steps, portico or hood
//   garage    share with one built into the house; the others have one behind, or a place beside the house
//   fence     [what, how common] on the front boundary; none is an open lawn
import { H, IRON } from '../auckland-kit.js';

const PALE = H(['#eeebe2', '#e6e2d6', '#dfe3e1', '#d3d9d6', '#e5dcc6', '#c9cfcb', '#d8d3c6']),
  CREAM = H(['#e6dcc0', '#e9e3cf', '#d9d0b6', '#e7e5dc', '#cfd6cc', '#d9c9a8']),
  SAND = H(['#cdbfa4', '#d8ccb4', '#bfae93', '#d5cdbd', '#c8b79c']),
  MODERN = H(['#e4e3de', '#d2d0ca', '#8b8d8c', '#5a5e61', '#b9b4a8', '#efeeea', '#6f6a62']),
  DARK = H(['#3a3d40', '#4b4f52', '#2f3235', '#6b665e', '#dddbd5']);
const TILES = H(['#6b4a3c', '#8a5138', '#5f5a55', '#6e6e6c', '#7c4636', '#4f5350']),
  SLATE = H(['#4a4c4e', '#55575a', '#5f5b57', '#3f4245']);
const WHITE = [0.82, 0.82, 0.79],
  BLACK = [0.05, 0.055, 0.06],
  BRONZE = [0.16, 0.13, 0.1],
  SILVER = [0.5, 0.52, 0.53];

export const STYLES = {
  villa: {
    two: 0.07, floor: 0.6, storey: 3.5, roof: 'hip', pitch: 33, over: 0.45, tiled: 0,
    walls: [['boards', 1]], colours: PALE, roofs: IRON, trims: [WHITE],
    window: 'sash', w: 0.95, h: 1.95, sill: 0.65, every: 3.4, front: 'verandah', chimney: 0.8, garage: 0,
    fence: [['picket', 5], ['hedge', 2], ['wall', 2], ['paling', 1]],
  },
  bungalow: {
    two: 0.06, floor: 0.55, storey: 3, roof: 'front', pitch: 24, over: 0.6, tiled: 0.2,
    walls: [['boards', 9], ['plaster', 1]], colours: PALE, roofs: IRON, trims: [WHITE],
    window: 'case', w: 1.9, h: 1.35, sill: 0.95, every: 3.9, front: 'bay', chimney: 0.7, garage: 0,
    fence: [['wall', 3], ['hedge', 3], ['picket', 2], ['none', 1], ['paling', 1]],
  },
  state: {
    two: 0.08, floor: 0.5, storey: 2.6, roof: 'hip', pitch: 31, over: 0.25, tiled: 0.85,
    walls: [['boards', 7], ['brick', 3]], colours: CREAM, roofs: TILES, trims: [WHITE],
    window: 'bars', w: 1.75, h: 1.2, sill: 0.95, every: 3.6, front: 'hood', chimney: 0.75, garage: 0,
    fence: [['none', 4], ['hedge', 2], ['paling', 3], ['rail', 1]],
  },
  sixties: {
    two: 0.2, floor: 0.5, storey: 2.55, roof: 'gable', pitch: 16, over: 0.6, tiled: 0.45,
    walls: [['boards', 6], ['brick', 3], ['plaster', 1]], colours: CREAM, roofs: [...TILES, ...IRON], trims: [WHITE, WHITE, SILVER],
    window: 'alu', w: 2.2, h: 1.3, sill: 0.9, every: 3.7, front: 'steps', chimney: 0.12, garage: 0.05,
    fence: [['none', 3], ['paling', 4], ['wall', 1], ['hedge', 2]],
  },
  units: {
    two: 0.06, row: 1, floor: 0.35, storey: 2.55, roof: 'gable', pitch: 17, over: 0.5, tiled: 0.8,
    walls: [['brick', 1]], colours: CREAM, roofs: TILES, trims: [WHITE, SILVER],
    window: 'alu', w: 1.9, h: 1.25, sill: 0.9, every: 3.4, front: 'steps', chimney: 0, garage: 1,
    fence: [['none', 5], ['wall', 3], ['hedge', 2]],
  },
  nineties: {
    two: 0.4, floor: 0.2, storey: 2.55, roof: 'hip', pitch: 24, over: 0.55, tiled: 0.9,
    walls: [['brick', 6], ['plaster', 4]], colours: SAND, roofs: [...TILES, ...SLATE], trims: [WHITE, BRONZE, SILVER],
    window: 'alu', w: 1.7, h: 1.25, sill: 0.9, every: 3.6, front: 'portico', chimney: 0.03, garage: 0.85,
    fence: [['none', 6], ['hedge', 2], ['paling', 2]],
  },
  modern: {
    two: 0.62, floor: 0.18, storey: 2.7, roof: 'hip', pitch: 24, over: 0.55, tiled: 0.75,
    walls: [['two', 4], ['brick', 2], ['boards', 2], ['plaster', 2]], colours: MODERN, roofs: SLATE, trims: [BLACK, BLACK, SILVER],
    window: 'alu', w: 1.7, h: 1.4, sill: 0.8, every: 3.8, front: 'portico', chimney: 0, garage: 1,
    fence: [['none', 6], ['hedge', 3], ['rail', 1]],
  },
  town: {
    two: 1, floor: 0.16, storey: 2.7, roof: 'gable', pitch: 32, over: 0.12, tiled: 0,
    walls: [['panel', 4], ['boards', 3], ['two', 2]], colours: [...MODERN, ...DARK], roofs: SLATE, trims: [BLACK],
    window: 'alu', w: 1.3, h: 1.5, sill: 0.75, every: 3, front: 'hood', chimney: 0, garage: 0.5,
    fence: [['none', 3], ['hedge', 4], ['rail', 3]],
  },
};
