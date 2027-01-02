// The corner dairy: a New Zealand street's shop for milk, lollies and ice creams, its glass crowded with offers. Here are the pictures
// of its inside and its window (see drawShops in shops.js). The big plastic ice cream outside is in big-cone.js.
const BRIGHT = ['#c8342b', '#e0a81e', '#2b6cb0', '#2f8a4b', '#e8e2d2', '#d9682a', '#7a3b8c'];

/** [back wall, furniture, window display, on the glass], drawn with the tools in k */
export function dairy(k) {
  const { R, E, L, T: text, W, r, of, wall, goods, shelves, counter, poster } = k;
  const star = (a, y, size, colour) => {
    for (let i = 0; i < 6; i++) L([[a, y], [a + Math.cos(i * 1.047) * size, y + Math.sin(i * 1.047) * size * 1.02]], size * 0.5, colour);
  };
  const cone = (a, y, s, scoop) => {
    for (let i = 0; i < 9; i++) R(a - s * 0.5 * (1 - i / 9), y - s * 0.16 * i - s * 0.16, s * (1 - i / 9), s * 0.17, i % 2 ? '#d9a050' : '#c98c3c');
    scoop.forEach((c, i) => E(a, y + s * (0.22 + i * 0.55), s * (0.56 - i * 0.07), s * 0.42, c));
  };
  const fridge = (a, head) => {
    R(a, 0.1, 0.74, 1.95, '#dfe9ea');
    R(a + 0.05, 0.2, 0.64, 1.6, '#f2f9f9');
    for (let i = 0; i < 5; i++) {
      goods(a + 0.07, 0.22 + i * 0.32, 0.6, 0.26, 'bottle', ['#c8342b', '#2b6cb0', '#e0a81e', '#2f8a4b', '#1c1c1c', '#e8e2d2']);
      R(a + 0.05, 0.2 + i * 0.32, 0.64, 0.015, '#8e9899');
    }
    R(a + 0.36, 0.2, 0.02, 1.6, '#aab4b5');
    R(a, 1.84, 0.74, 0.2, head);
    text('COLD DRINKS', a + 0.37, 1.9, 0.07, '#fff');
  };
  return [
    () => {
      wall('#c4bda8', '#aaa390');
      ['#c8342b', '#1f5fae', '#2f8a4b'].forEach((c, i) => fridge(0.15 + i * 0.78, c));
      shelves(2.65, 0.1, 2.45, 6, 0.36, 'box', BRIGHT, '#a9a69c');
      for (let i = 0; i < 5; i++) poster(0.2 + i * 0.98, 2.3, 0.7, 0.34);
    },
    () => {
      shelves(0.4, 0.05, 1.7, 4, 0.32, 'box', BRIGHT, '#8d8a80', '#55524a');
      counter(2.8, 2, 0.95, '#3a5f8a');
      // lollies in jars along the counter, and the till
      for (let i = 0; i < 8; i++) {
        const a = 2.95 + i * 0.16;
        const c = of(['#d8577a', '#e9c43a', '#7ab648', '#e0703a', '#a2479c', '#4aa3c8']);
        R(a - 0.062, 1, 0.124, 0.2, 'rgba(235,245,245,.55)');
        for (let n = 0; n < 9; n++) E(a - 0.04 + (n % 3) * 0.04, 1.03 + ((n / 3) | 0) * 0.05, 0.022, 0.024, n % 2 ? c : '#f4efe2');
        R(a - 0.06, 1.2, 0.12, 0.035, '#c8342b');
      }
      R(4.35, 1, 0.34, 0.26, '#24272a');
      R(4.38, 1.04, 0.28, 0.14, '#8fb6c0');
      shelves(2.9, 1.42, 1.8, 2, 0.24, 'tin', BRIGHT, '#8d8a80');
    },
    () => {
      // the chest of ice creams, newspapers, crates, and flowers in buckets
      R(0.25, 0, 1.7, 0.86, '#eef2f3');
      R(0.25, 0.3, 1.7, 0.4, '#2a6fbf');
      text('ICE CREAM', 1.1, 0.42, 0.17, '#fff', '900');
      R(0.25, 0.86, 1.7, 0.035, '#9ab');
      for (let i = 0; i < 3; i++) {
        R(2.15, i * 0.26, 0.5, 0.24, ['#c8342b', '#1f5fae', '#2f8a4b'][i]);
        R(2.22, i * 0.26 + 0.09, 0.36, 0.05, 'rgba(0,0,0,.35)');
      }
      for (let i = 0; i < 2; i++) {
        R(2.85, 0.1 + i * 0.4, 0.5, 0.36, '#3a3d40');
        R(2.89, 0.13 + i * 0.4, 0.42, 0.3, '#eae6da');
        text(['HERALD', 'WEEKEND'][i], 3.1, 0.35 + i * 0.4, 0.045, '#1d1d1f', '900');
        for (let n = 0; n < 4; n++) R(2.93, 0.29 - n * 0.035 + i * 0.4, 0.34 - r() * 0.1, 0.014, '#77726a');
      }
      for (const [a, c] of [[3.72, '#d8577a'], [4.1, '#e9c43a'], [4.48, '#e8e6e0'], [4.86, '#a2479c']]) {
        R(a - 0.12, 0, 0.24, 0.32, '#5f7076');
        for (let i = 0; i < 16; i++) L([[a, 0.3], [a - 0.2 + r() * 0.4, 0.48 + r() * 0.24]], 0.018, '#4c6a34');
        for (let i = 0; i < 24; i++) E(a - 0.21 + r() * 0.42, 0.53 + r() * 0.28, 0.04, 0.04, c);
      }
    },
    () => {
      // offers along the top and down both edges; the middle is left to see in by
      R(0.12, 1.28, 1.02, 0.84, '#f7f2e2');
      R(0.12, 1.92, 1.02, 0.2, '#d8386a');
      text('REAL FRUIT', 0.63, 1.97, 0.1, '#fff', '900');
      cone(0.38, 1.66, 0.25, ['#e88aa8', '#f6ead0']);
      text('ICE', 0.83, 1.72, 0.15, '#d8386a', '900');
      text('CREAM', 0.83, 1.54, 0.13, '#d8386a', '900');
      text('$5', 0.83, 1.34, 0.15, '#1f5fae', '900');
      for (const [a, c, c2, s, s2] of [[1.3, '#f0c832', '#b3241e', '2 FOR', '$6'], [3.28, '#1f5fae', '#ffffff', 'PHONE', 'TOP UP']]) {
        R(a, 1.68, 0.56, 0.44, c);
        text(s, a + 0.28, 1.94, 0.1, c2, '900');
        text(s2, a + 0.28, 1.75, 0.13, c2, '900');
      }
      star(2.55, 1.9, 0.2, '#c8342b');
      text('HOT', 2.55, 1.93, 0.085, '#fff6d8', '900');
      text('FOOD', 2.55, 1.82, 0.085, '#fff6d8', '900');
      R(4.1, 1.28, 0.98, 0.84, '#1f5fae');
      cone(4.33, 1.7, 0.2, ['#5a3424']);
      cone(4.6, 1.7, 0.2, ['#f6ead0', '#8fc8a8']);
      cone(4.87, 1.7, 0.2, ['#e9a23a']);
      text('CONES FROM $3', 4.59, 1.34, 0.085, '#ffe08a', '900');
      // notices people have asked to put up
      for (let i = 0; i < 7; i++) {
        const [a, y] = [[0.14, 0.98], [0.42, 1.0], [0.72, 0.96], [4.15, 0.98], [4.42, 0.95], [4.7, 1.0], [4.92, 0.97]][i];
        R(a, y, 0.2, 0.26, of(['#f6f3e8', '#f4e7a8', '#cfe3ee', '#f3cdd6']));
        for (let n = 0; n < 4; n++) R(a + 0.025, y + 0.2 - n * 0.045, 0.15 - r() * 0.05, 0.016, '#55514a');
      }
      R(0, 0.5, W, 0.3, '#c8342b');
      text('MILK  ·  BREAD  ·  PAPERS  ·  LOLLIES  ·  ICE', W / 2, 0.58, 0.12, '#fff', '900');
    },
  ];
}
