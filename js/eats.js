// What is behind the glass of the places to eat and drink on a street like Dominion Road: roast ducks, open kitchens, bubbling pots,
// tea counters, cakes, and people at the tables. Each is four pictures, like the other shops in shops.js: the back wall, the furniture,
// what stands in the window, and what is stuck to the glass.

/** [name, words on a sign, walls, floor, side shelves, which of the older kinds it behaves like] */
export const EATS = [
  ['roast', /酒家|yum cha|roast duck|燒臘/i, '#a8432f', '#5a4234', 0, 'food'],
  ['hotpot', /hot ?pot|火锅|火鍋/i, '#8a2c22', '#4a3228', 0, 'food'],
  ['noodle', /noodle|dumpling|面馆|麵|水餃|pho\b/i, '#c9bfa6', '#7a6a58', 0, 'food'],
  ['boba', /\btea\b|茶/i, '#e3cfc6', '#a08a76', 0, 'cafe'],
  ['sushi', /sushi|ramen/i, '#b59a74', '#6b543c', 0, 'food'],
  ['grill', /bbq|korean|갈비|분식|snack bar/i, '#57504a', '#4a4038', 0, 'food'],
  ['viet', /bánh|phở/i, '#8fb0a0', '#8a7a62', 0, 'food'],
  ['bakery', /bake|bagel|pies\b|sourdough|gelato/i, '#d8c6a4', '#8a6a48', 0, 'cafe'],
  ['massage', /massage|nail|按摩/i, '#9c8b76', '#6a5644', 0, 'barber'],
];

/** rooms with writing inside, which must not be seen the other way round */
export const WORDS = /^(roast|hotpot|noodle|sushi|grill|dairy|laundry)$/;

const HAIR = ['#17130f', '#17130f', '#2a1c12', '#4a3220', '#8a6a3c', '#6b6864'];
const SKIN = ['#e0b796', '#d3a27c', '#c08a62', '#8a5a3c', '#e8c4a6'];
const TOPS = ['#2e3f55', '#b0553a', '#d9cdb5', '#5b6b4a', '#26262a', '#8c3b4a', '#c9c4b8', '#3f6f8a', '#d8a23a', '#7a7f86'];
const DISH = ['#d9682a', '#b8862f', '#7a9a3a', '#c8402a', '#e6cf8a', '#8a4a24'];

/** the pictures, drawn with the tools in k (see drawShops) */
export function eats(k) {
  const { x, W, H, r, of, R, E, L, O, T, wall, goods, shelves, pot, counter, lamp, chair, table, hours, cards, neon, sheets } = k;

  /** someone sitting at a table, seen from the side: way = 1 looks to the right */
  const diner = (a, way, y = 0) => {
    const top = of(TOPS);
    const skin = of(SKIN);
    L([[a, y + 0.47], [a + way * 0.34, y + 0.5], [a + way * 0.36, y + 0.06]], 0.12, '#23262c');
    L([[a, y + 0.5], [a + way * 0.03, y + 0.92]], 0.27, top);
    L([[a + way * 0.04, y + 0.9], [a + way * 0.16, y + 0.72], [a + way * 0.4, y + 0.82]], 0.075, top);
    E(a + way * 0.42, y + 0.83, 0.04, 0.035, skin);
    R(a - 0.035 + way * 0.04, y + 1.02, 0.08, 0.1, skin);
    E(a + way * 0.06, y + 1.2, 0.085, 0.115, skin);
    E(a + way * 0.03, y + 1.25, 0.095, 0.1, of(HAIR));
    E(a + way * 0.085, y + 1.18, 0.06, 0.085, skin);
    if (r() < 0.4) E(a - way * 0.04, y + 1.12, 0.06, 0.14, of(HAIR));
  };
  /** someone standing behind a counter that is h high, facing us */
  const cook = (a, h, hat, top = '#e9e7e0') => {
    const skin = of(SKIN);
    R(a - 0.2, h, 0.4, 1.38 - h, top);
    E(a, 1.38, 0.2, 0.1, top);
    for (const e of [-1, 1]) L([[a + e * 0.19, 1.34], [a + e * 0.25, 1.12], [a + e * 0.12, h + 0.04]], 0.085, top);
    R(a - 0.045, 1.42, 0.09, 0.1, skin);
    E(a, 1.6, 0.088, 0.12, skin);
    E(a, 1.67, 0.096, 0.075, hat || of(HAIR));
    if (hat) R(a - 0.09, 1.66, 0.18, 0.07, hat);
    R(a - 0.13, h, 0.26, Math.max(0, 1.2 - h), '#3a4a52');
  };
  /** a board of photographs of dishes, lit from behind */
  const photos = (a, y, w, h, cols, rows, back, ink) => {
    R(a, y, w, h, back);
    const cw = w / cols;
    const ch = h / rows;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const X = a + i * cw;
        const Y = y + j * ch;
        R(X + cw * 0.06, Y + ch * 0.27, cw * 0.88, ch * 0.66, of(['#f3e6c8', '#e9d3a8', '#3a2018', '#f2efe6']));
        E(X + cw * 0.5, Y + ch * 0.58, cw * 0.36, ch * 0.25, '#f7f5ee');
        E(X + cw * 0.5, Y + ch * 0.59, cw * 0.28, ch * 0.18, of(DISH));
        E(X + cw * (0.4 + r() * 0.2), Y + ch * 0.62, cw * 0.1, ch * 0.07, of(DISH));
        R(X + cw * 0.1, Y + ch * 0.1, cw * 0.48, ch * 0.08, ink);
        R(X + cw * 0.68, Y + ch * 0.08, cw * 0.22, ch * 0.12, '#f0c832');
      }
  };
  /** a kitchen seen through an opening: tiles, a steel hood, pans, a flame, and a cook */
  const kitchen = (a, y, w, h) => {
    R(a, y, w, h, '#e6e4da');
    for (let p = a; p < a + w; p += 0.12) R(p, y, 0.008, h, 'rgba(0,0,0,.1)');
    for (let q = y; q < y + h; q += 0.12) R(a, q, w, 0.008, 'rgba(0,0,0,.1)');
    R(a + w * 0.12, y + h * 0.72, w * 0.76, h * 0.22, '#aeb4b6');
    R(a + w * 0.12, y + h * 0.72, w * 0.76, 0.03, '#6f7678');
    R(a + w * 0.14, y + h * 0.7, w * 0.72, 0.025, '#fff3cf');
    for (let i = 0; i < 4; i++) E(a + w * (0.2 + i * 0.19), y + h * 0.56, 0.085, 0.085, of(['#3b3d3f', '#8d9496', '#b0793a']));
    cook(a + w * 0.34, y + 0.06, '#f4f4f0');
    R(a, y, w, 0.12, '#9aa1a3');
    R(a, y + 0.1, w, 0.025, '#d7dcdc');
    for (let i = 0; i < 3; i++) {
      R(a + w * (0.55 + i * 0.14), y + 0.12, 0.2, 0.13, '#7e868a');
      R(a + w * (0.55 + i * 0.14), y + 0.24, 0.2, 0.02, '#c4cacb');
    }
    L([[a, y], [a + w, y], [a + w, y + h], [a, y + h], [a, y]], 0.05, '#3a2a20');
  };
  /** two people eating at a table for two */
  const pair = (a, top, seat, both = true, pan) => {
    chair(a - 0.72, seat, -1);
    chair(a + 0.72, seat);
    diner(a - 0.66, 1);
    if (both) diner(a + 0.66, -1);
    table(a, 0.95, top);
    for (const e of [-0.28, 0.26]) {
      E(a + e, 0.785, 0.1, 0.03, '#f6f3ea');
      E(a + e, 0.8, 0.07, 0.025, of(DISH));
    }
    if (pan) pan(a);
    else R(a - 0.03, 0.75, 0.05, 0.15, of(['#7a1c14', '#2f5a3a', '#d9d4c4']));
  };
  const lantern = (a, y, s = 1) => {
    R(a - 0.005, y + 0.14 * s, 0.01, H, '#222');
    E(a, y, 0.18 * s, 0.15 * s, '#d83a24');
    E(a, y, 0.08 * s, 0.15 * s, '#f0683c');
    R(a - 0.06 * s, y + 0.13 * s, 0.12 * s, 0.03, '#d9a53a');
    R(a - 0.06 * s, y - 0.16 * s, 0.12 * s, 0.03, '#d9a53a');
    R(a - 0.012, y - 0.34 * s, 0.024, 0.18 * s, '#d9a53a');
  };
  /** a roast duck on its hook */
  const duck = (a, y) => {
    L([[a, y + 0.44], [a + 0.015, y + 0.33], [a, y + 0.24]], 0.035, '#8a3a18');
    L([[a, y + 0.56], [a, y + 0.44]], 0.01, '#c9ced0');
    const g = x.createLinearGradient(a - 0.1, 0, a + 0.1, 0);
    g.addColorStop(0, '#5e210d');
    g.addColorStop(0.4, '#c8642a');
    g.addColorStop(0.55, '#e39a54');
    g.addColorStop(1, '#6a260f');
    E(a, y + 0.13, 0.095, 0.17, g);
    for (const e of [-1, 1]) L([[a + e * 0.05, y], [a + e * 0.06, y - 0.07]], 0.03, '#a84d20');
  };
  const pork = (a, y) => {
    L([[a, y + 0.4], [a, y + 0.3]], 0.01, '#c9ced0');
    L([[a, y + 0.3], [a + 0.01, y]], 0.07, '#8a1d14');
    L([[a + 0.015, y + 0.28], [a + 0.02, y + 0.04]], 0.02, '#d0583a');
  };
  /** a glass cabinet with its own lights, w wide, from y up */
  const cabinet = (a, y, w, h, back, frame = '#c3c9ca') => {
    R(a, y, w, h, back);
    R(a, y + h - 0.05, w, 0.05, '#fff4d2');
    R(a, y + h, w, 0.06, frame);
    R(a, y - 0.03, w, 0.04, frame);
    for (const e of [0, w]) R(a + e - 0.015, y, 0.03, h, frame);
  };
  const tray = (a, y, w, cs) => {
    R(a, y, w, 0.025, '#b9bfc0');
    for (let p = a + 0.05; p < a + w - 0.04; p += 0.085) E(p, y + 0.055, 0.045, 0.035, of(cs));
  };
  const strip = (s, y, h, c, back) => {
    if (back) R(0, y - h * 0.45, W, h * 1.9, back);
    T(s, W / 2, y, h, c, '800', 'center');
  };

  eats.tools = { diner, kitchen, photos, DISH };
  return {
    // any other restaurant, in one of three colours
    food: [
      () => {
        wall('#7a2a20', '#5a2018');
        R(0, 0, W, 0.95, '#5a3a26');
        for (let a = 0; a < W; a += 0.26) R(a, 0, 0.012, 0.95, 'rgba(0,0,0,.35)');
        R(0, 0.95, W, 0.04, '#c99a3c');
        kitchen(2.95, 1, 1.95, 1.15);
        for (const [a, w, c] of [[0.25, 0.7, '#e8dcc0'], [1.1, 0.5, '#d9a53a'], [1.75, 0.85, '#cfd8d0']]) {
          R(a, 1.2, w, 0.95, '#22150f');
          R(a + 0.05, 1.25, w - 0.1, 0.85, c);
          E(a + w / 2, 1.62, w * 0.28, 0.24, of(DISH));
          E(a + w * 0.4, 1.78, w * 0.16, 0.14, of(DISH));
        }
        R(0, 2.35, W, 0.06, '#c99a3c');
      },
      () => {
        pair(1.2, '#a06a3c', '#3a2c20');
        pair(3.75, '#a06a3c', '#3a2c20', r() < 0.7);
        for (const a of [1.2, 2.5, 3.75]) lamp(a, 2, '#e6c98a', 0.2);
      },
      () => {
        pair(1.1, '#a06a3c', '#3a2c20', true);
        R(3.5, 0, 1.45, 0.95, '#4a3020');
        for (let i = 0; i < 9; i++) {
          R(3.58 + i * 0.15, 0.95, 0.085, 0.24, of(['#3a5a34', '#6b3c1e', '#8c6a2a', '#a9b7ae']));
          R(3.605 + i * 0.15, 1.18, 0.035, 0.12, '#3a2a1c');
        }
        pot(4.8, 0.95, 0.8);
      },
      () => {
        sheets(0.25, 1.25, 3);
        sheets(4.3, 1.3, 2);
        neon('OPEN', 4.55, 1.95, 0.14, '#ff5a3c');
        T('EAT IN  ·  TAKEAWAY', 2.6, 0.62, 0.1, '#f1e3b8');
        cards(0.25, 1.1);
      },
    ],
    roast: [
      () => {
        wall('#a8432f', '#7c2c1f');
        R(0, 0, W, 0.9, '#5a3424');
        for (let a = 0; a < W; a += 0.52) R(a, 0, 0.02, 0.9, 'rgba(0,0,0,.35)');
        R(0, 0.9, W, 0.04, '#c99a3c');
        kitchen(3.05, 0.95, 1.95, 1.15);
        photos(0.2, 1.1, 2.6, 1.05, 5, 2, '#f7efdc', '#a3201a');
        R(0, 2.28, W, 0.3, '#d9a53a');
        T('燒 臘 · 海 鮮 · 點 心', W / 2, 2.35, 0.17, '#8a1a14', '900');
      },
      () => {
        pair(1.25, '#efe6d0', '#5a3020');
        pair(3.7, '#efe6d0', '#5a3020', r() < 0.5);
        for (const a of [0.7, 2.5, 4.4]) lantern(a, 2.15);
      },
      () => {
        R(0.15, 0, 2.5, 0.78, '#8d9698');
        R(0.15, 0.7, 2.5, 0.1, '#d5dada');
        cabinet(0.15, 0.82, 2.5, 1.02, '#f3e3bd');
        R(0.2, 1.68, 2.4, 0.03, '#8d9698');
        for (let i = 0; i < 6; i++) duck(0.36 + i * 0.235, 1.13);
        for (let i = 0; i < 6; i++) pork(1.82 + i * 0.13, 1.3);
        tray(0.3, 0.86, 1, ['#b8642a', '#8a3a18']);
        R(1.55, 0.84, 0.5, 0.07, '#b98a50');
        cook(2.28, 0.84, '#f4f4f0');
      },
      () => {
        strip('ROAST DUCK  ·  CRISPY PORK  ·  YUM CHA', 0.56, 0.1, '#f7e6b0', '#a3201a');
        photos(3.7, 1.25, 1.3, 0.85, 3, 2, '#fbf6e6', '#a3201a');
        T('燒鴨', 3.2, 1.55, 0.26, '#f0c83a', '900');
      },
    ],
    hotpot: [
      () => {
        wall('#8a2c22', '#4c1712');
        for (let i = 0; i < 9; i++) R(0.1 + i * 0.58, 0, 0.5, 1.05, i % 2 ? '#3a2018' : '#452619');
        R(0, 1.05, W, 0.04, '#c99a3c');
        R(0.3, 1.25, 2, 1.1, '#1a0f0c');
        T('麻辣', 1.3, 1.62, 0.44, '#ff5a3a', '900');
        photos(2.6, 1.2, 2.35, 1.15, 4, 2, '#f7e9cc', '#8a1a14');
      },
      () => {
        const pan = a => {
          E(a, 0.8, 0.2, 0.06, '#9aa0a2');
          E(a, 0.82, 0.17, 0.045, '#c8351f');
          E(a + 0.08, 0.82, 0.08, 0.035, '#f0dcae');
          for (let i = 0; i < 7; i++) E(a - 0.12 + r() * 0.24, 0.98 + r() * 0.5, 0.09 + r() * 0.07, 0.1, 'rgba(255,250,240,.13)');
        };
        pair(1.25, '#6a3a22', '#2a1a14', true, pan);
        pair(3.75, '#6a3a22', '#2a1a14', true, pan);
        for (const a of [1.25, 2.5, 3.75]) lantern(a, 2.1, a === 2.5 ? 0.8 : 1);
      },
      () => {
        R(0.1, 0, 1.5, 1.5, '#d8dddc');
        R(0.16, 0.08, 1.38, 1.3, '#f4f8f6');
        for (let j = 0; j < 4; j++) tray(0.2, 0.12 + j * 0.32, 1.3, [['#5f8f3a', '#8ab04a'], ['#c8402a', '#e8a08a'], ['#f2ead2', '#e0b060'], ['#d9682a', '#7a9a3a']][j]);
        pot(4.75, 0, 1.6, '#8a2c22');
      },
      () => {
        neon('HOT POT', 2.7, 1.72, 0.24, '#ff6a4a');
        strip('ALL YOU CAN EAT  ·  自助火鍋', 0.56, 0.1, '#ffe08a', '#5a1410');
        sheets(4.35, 1.2, 3);
      },
    ],
    noodle: [
      () => {
        wall('#cfc5ac', '#b3a78c');
        R(0, 0, W, 0.95, '#6f5a40');
        kitchen(0.3, 0.95, 2.5, 1.2);
        photos(3.05, 1.05, 1.95, 1.15, 3, 3, '#fbf6e6', '#33302c');
        R(0, 2.3, W, 0.26, '#2a2724');
        T('手工拉麵   HAND PULLED NOODLES', W / 2, 2.37, 0.12, '#f2d98a', '800');
      },
      () => {
        counter(0.2, 2.6, 0.95, '#a87c4c', '#e2d8c0');
        for (let i = 0; i < 5; i++) {
          R(0.35 + i * 0.26, 1, 0.22, 0.09 * (2 + (i % 3)), '#c9a468');
          for (let j = 0; j < 2 + (i % 3); j++) R(0.35 + i * 0.26, 1 + j * 0.09, 0.22, 0.012, '#7a5a30');
        }
        cook(2.1, 1);
        pair(3.95, '#a87c4c', '#3a2c20');
        for (const a of [1.2, 3.95]) lamp(a, 2.1, '#d9c9a0', 0.2);
      },
      () => {
        pair(1.3, '#a87c4c', '#3a2c20', true);
        R(3.55, 0, 1.3, 0.5, '#6f5a40');
        pot(3.9, 0.5, 1);
        pot(4.5, 0.5, 1.1, '#d8d2c4');
      },
      () => {
        sheets(0.2, 1.25, 4);
        strip('NOODLES  ·  DUMPLINGS  ·  TAKEAWAY', 0.58, 0.095, '#f6ecd0');
        neon('OPEN', 4.55, 1.95, 0.14, '#ff5a3c');
        cards(0.25, 1.1);
      },
    ],
    boba: [
      () => {
        wall('#ecd9d0', '#dcbfb4');
        R(0, 0, W, 1.05, '#f4efe6');
        for (let a = 0; a < W; a += 0.1) R(a, 0, 0.01, 1.05, 'rgba(120,80,60,.2)');
        for (const a of [0.3, 1.95, 3.6]) {
          R(a, 1.72, 1.4, 0.78, '#fffaf0');
          for (let i = 0; i < 5; i++) {
            const X = a + 0.16 + i * 0.26;
            R(X - 0.07, 2.02, 0.14, 0.26, of(['#d9a066', '#c98aa0', '#8fb07a', '#e6c078', '#8a5a3a']));
            R(X - 0.07, 2.02, 0.14, 0.05, '#2a1810');
            R(X - 0.01, 2.26, 0.02, 0.12, '#d8577a');
            R(X - 0.09, 1.9, 0.18, 0.025, '#8a6a5a');
            R(X - 0.06, 1.84, 0.1, 0.02, '#d8577a');
          }
        }
        shelves(0.3, 1.12, 4.6, 1, 0.42, 'bottle', ['#d9a066', '#c98aa0', '#8fb07a', '#e6c078', '#a04a3a'], '#c9a98a', 'rgba(0,0,0,0)');
      },
      () => {
        counter(0.5, 4.1, 1, '#f2c9c4', '#ffffff');
        for (let i = 0; i < 4; i++) {
          R(0.75 + i * 0.3, 1.05, 0.2, 0.36, '#cfd5d6');
          R(0.75 + i * 0.3, 1.38, 0.2, 0.05, '#8d9698');
          R(0.82 + i * 0.3, 1.12, 0.06, 0.03, '#2a2a2a');
        }
        cook(2.35, 1.05, '#3a2a28', '#f6ece6');
        cook(3.3, 1.05, '#3a2a28', '#f6ece6');
        R(3.8, 1.05, 0.34, 0.3, '#2a2d30');
        for (const a of [1.2, 2.6, 4]) lamp(a, 2.1, '#f6ede0', 0.2);
      },
      () => {
        pair(1.1, '#f6f0e6', '#d9a08a', r() < 0.6, a => {
          for (const e of [-0.2, 0.22]) {
            R(a + e - 0.045, 0.75, 0.09, 0.18, '#d9a066');
            R(a + e, 0.92, 0.014, 0.09, '#d8577a');
          }
        });
        pot(4.75, 0, 1.6, '#f4efe6');
      },
      () => {
        E(2.7, 1.72, 0.3, 0.3, '#fff6ee');
        R(2.58, 1.54, 0.24, 0.32, '#d9a066');
        for (let i = 0; i < 9; i++) E(2.61 + (i % 4) * 0.06, 1.57 + ((i / 4) | 0) * 0.05, 0.026, 0.026, '#2a1810');
        R(2.56, 1.85, 0.28, 0.03, '#8a5a4a');
        strip('BUBBLE TEA  ·  珍珠奶茶  ·  FRUIT TEA', 0.58, 0.1, '#8a4a5a', '#fbe6e2');
        hours(4.75, 1.2, '#8a4a5a');
      },
    ],
    sushi: [
      () => {
        wall('#bfa57c', '#9a7f58');
        for (let a = 0; a < W; a += 0.13) R(a, 0, 0.015, H, 'rgba(60,40,20,.28)');
        for (let i = 0; i < 6; i++) {
          R(0.5 + i * 0.72, 1.7, 0.62, 0.55, i % 2 ? '#26334a' : '#2c3b55');
          T('寿司処営業中'[i], 0.81 + i * 0.72, 1.86, 0.28, '#f2eee2', '900');
        }
        photos(0.3, 1, 4.6, 0.55, 9, 1, '#2a2018', '#f2eee2');
      },
      () => {
        counter(0.6, 3.9, 1, '#8a643c', '#d9b98a');
        cabinet(1.1, 1.06, 2.8, 0.34, '#e6eef0');
        for (let j = 0; j < 2; j++) tray(1.15, 1.08 + j * 0.14, 2.7, ['#f2703f', '#f6f3ea', '#c8402a', '#2a3a2a', '#f0b060']);
        cook(1.9, 1.42, '#26334a', '#f4f2ea');
        cook(3.2, 1.42, '#26334a', '#f4f2ea');
        for (const a of [0.9, 1.7, 2.5, 3.3, 4.1]) {
          R(a - 0.17, 0.62, 0.34, 0.06, '#3a2a1c');
          R(a - 0.02, 0, 0.04, 0.62, '#3a2a1c');
        }
        for (const a of [1.2, 2.55, 3.9]) lantern(a, 2.2, 0.7);
      },
      () => {
        cabinet(0.2, 0.75, 1.9, 0.75, '#f0f4f2', '#3a2a1c');
        R(0.2, 0, 1.9, 0.72, '#4a3626');
        for (let j = 0; j < 3; j++) tray(0.26, 0.8 + j * 0.2, 1.78, [['#f2703f', '#f6f3ea'], ['#2a3a2a', '#f6f3ea', '#f0b060'], ['#c8402a', '#f6f3ea']][j]);
        pot(4.7, 0, 1.7, '#3a3a3c');
      },
      () => {
        E(2.65, 1.75, 0.22, 0.22, '#d23a2c');
        T('SUSHI', 2.65, 1.34, 0.13, '#f4f0e4', '800');
        strip('TAKEAWAY PACKS  ·  DONBURI  ·  MISO', 0.58, 0.09, '#f4f0e4');
        sheets(4.35, 1.2, 3);
      },
    ],
    grill: [
      () => {
        wall('#5f5852', '#3c3733');
        for (let y = 0; y < H; y += 0.15) for (let a = (((y / 0.15) | 0) % 2) * 0.15; a < W; a += 0.3) R(a, y, 0.285, 0.135, of(['#8a5040', '#7c4638', '#94584a', '#6f3e32']));
        photos(0.3, 1.1, 2.9, 1.15, 4, 2, '#1c1a19', '#f2eee2');
        kitchen(3.45, 0.95, 1.55, 1.15);
        neon('고기', 2.9, 2.36, 0.2, '#ff8a3a');
      },
      () => {
        const pan = a => {
          E(a, 0.79, 0.2, 0.045, '#1a1a1b');
          E(a, 0.805, 0.15, 0.03, '#ff7a2a');
          for (let i = 0; i < 4; i++) E(a - 0.1 + i * 0.065, 0.815, 0.035, 0.018, '#a8482a');
          R(a - 0.06, 1.5, 0.12, H, '#b9bfc0');
          E(a, 1.5, 0.17, 0.06, '#9aa1a3');
        };
        pair(1.25, '#3a3634', '#8d9294', true, pan);
        pair(3.8, '#3a3634', '#8d9294', true, pan);
      },
      () => {
        R(0.15, 0, 1.15, 1.75, '#2a5f3a');
        R(0.22, 0.12, 1.01, 1.4, '#eaf4ee');
        for (let j = 0; j < 4; j++) goods(0.25, 0.14 + j * 0.34, 0.95, 0.29, 'bottle', ['#2f8a4b', '#2f8a4b', '#3aa05a', '#c9a24a', '#c8d8d0']);
        pot(4.75, 0, 1.5, '#3a3634');
      },
      () => {
        neon('BBQ', 2.7, 1.72, 0.28, '#ff7a3a');
        strip('KOREAN BBQ  ·  LUNCH SPECIALS FROM $15', 0.58, 0.09, '#f4e6c8', '#1c1a19');
        photos(3.95, 1.25, 1.05, 0.75, 2, 2, '#1c1a19', '#f2eee2');
      },
    ],
    viet: [
      () => {
        wall('#93b5a5', '#7a9c8c');
        R(0, 0, W, 1, '#e8dcc0');
        for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) R(i * 0.26 + 0.015, j * 0.25 + 0.015, 0.23, 0.22, (i + j) % 2 ? '#d9c79c' : '#efe6ce');
        photos(0.3, 1.2, 2.7, 1.1, 4, 2, '#fbf4de', '#c3221c');
        R(3.3, 1.1, 1.6, 1.2, '#2a4a3c');
        for (let i = 0; i < 8; i++) {
          R(3.42, 2.12 - i * 0.12, 0.6 + r() * 0.3, 0.03, '#efe6ce');
          R(4.55, 2.12 - i * 0.12, 0.2, 0.03, '#f0c832');
        }
      },
      () => {
        counter(0.4, 2.9, 0.95, '#d4492f', '#efe6ce');
        cabinet(0.6, 1, 2.3, 0.5, '#fbf0d4');
        for (let i = 0; i < 9; i++) L([[0.72 + i * 0.24, 1.06], [0.9 + i * 0.24, 1.1]], 0.085, of(['#d09a4a', '#c0863a', '#dba85a']));
        for (let i = 0; i < 9; i++) L([[0.72 + i * 0.24, 1.2], [0.9 + i * 0.24, 1.24]], 0.085, of(['#d09a4a', '#c0863a', '#dba85a']));
        cook(1.3, 1.5);
        cook(2.5, 1.5);
        pair(4.25, '#d8d2c4', '#2f6fa8', r() < 0.6);
      },
      () => {
        for (const a of [0.55, 1.15, 1.75]) {
          R(a - 0.18, 0.28, 0.36, 0.04, '#2f6fa8');
          for (const e of [-0.15, 0.13]) R(a + e, 0, 0.03, 0.28, '#24588a');
        }
        R(0.9, 0.5, 0.8, 0.04, '#c8342b');
        R(1.27, 0, 0.05, 0.5, '#c8342b');
        for (let i = 0; i < 5; i++) E(3.9 + i * 0.22, 0.16, 0.12, 0.13, ['#6f9a35', '#8ab04a', '#e6b92c'][i % 3]);
        pot(4.8, 0.2, 1.3, '#d4492f');
      },
      () => {
        T('BÁNH MÌ', 1.2, 1.7, 0.2, '#ffe25a', '900');
        T('$9.50', 1.2, 1.45, 0.14, '#ffffff', '900');
        strip('PHỞ  ·  BÚN  ·  CÀ PHÊ SỮA ĐÁ', 0.58, 0.1, '#ffffff', '#c3221c');
        sheets(4.3, 1.2, 3);
      },
    ],
    bakery: [
      () => {
        wall('#e0cfae', '#c8b48e');
        for (const a of [0.2, 1.8, 3.4]) {
          R(a, 1, 1.5, 1.35, '#7b5a3a');
          for (let j = 0; j < 3; j++) {
            R(a + 0.05, 1.04 + j * 0.44, 1.4, 0.38, '#f0d9a6');
            for (let i = 0; i < 6; i++) E(a + 0.18 + i * 0.23, 1.13 + j * 0.44, 0.105, 0.075 + r() * 0.04, of(['#b8742e', '#d09a4a', '#8a4f20', '#c98a3c']));
          }
        }
        R(0, 0, W, 0.95, '#efe7d4');
      },
      () => {
        counter(0.6, 3.9, 0.9, '#9a7248', '#f2ece0');
        cabinet(0.8, 0.96, 2.9, 0.5, '#fff6e0');
        for (let j = 0; j < 2; j++) tray(0.86, 0.99 + j * 0.22, 2.78, [['#d8a04a', '#8a4f20', '#f0d9b0'], ['#d8577a', '#f6ead2', '#6a3a20', '#e6b92c']][j]);
        cook(1.7, 1.47, '', '#3a4a52');
        cook(3, 1.47, '', '#3a4a52');
        for (const a of [1.3, 2.6, 3.9]) lamp(a, 2.12, '#c98a3c', 0.19);
      },
      () => {
        R(0.15, 0.45, 2.6, 0.05, '#9a7248');
        R(0.15, 0, 2.6, 0.45, '#e9e0cc');
        for (let i = 0; i < 4; i++) {
          const a = 0.5 + i * 0.63;
          R(a - 0.02, 0.5, 0.04, 0.16, '#d8d2c4');
          E(a, 0.67, 0.22, 0.03, '#f4f0e6');
          R(a - 0.17, 0.68, 0.34, 0.17, ['#f2e3c4', '#6a3a20', '#e8b0b8', '#f6efdc'][i]);
          R(a - 0.17, 0.82, 0.34, 0.04, ['#d8577a', '#3a1f12', '#fff6ee', '#e6b92c'][i]);
          for (let j = 0; j < 4; j++) E(a - 0.12 + j * 0.08, 0.88, 0.025, 0.025, '#c8313c');
        }
        pot(4.8, 0, 1.5, '#e4ded0');
      },
      () => {
        T('Pies', 2.65, 1.68, 0.3, '#fff6e0', 'italic 800');
        T('BAKED HERE EVERY DAY', 2.65, 1.48, 0.075, '#fff6e0');
        hours(4.7, 1.15);
        cards(4.55, 0.95);
      },
    ],
    massage: [
      () => {
        wall('#a89680', '#8a7862');
        for (const a of [0.2, 1.9, 3.6]) {
          R(a, 0.2, 1.45, 2, '#c9b89a');
          for (let i = 0; i < 12; i++) R(a + i * 0.12, 0.2, 0.05, 2, 'rgba(90,60,40,.25)');
          R(a - 0.03, 2.2, 1.51, 0.05, '#5a4430');
        }
        E(2.6, 2.45, 0.1, 0.1, '#ffe6b0');
      },
      () => {
        for (const a of [0.9, 2.3, 3.7]) {
          L([[a - 0.3, 0.42], [a + 0.25, 0.42]], 0.2, '#6a4a34');
          L([[a - 0.3, 0.5], [a - 0.48, 1.15]], 0.18, '#7a563c');
          R(a + 0.38, 0.1, 0.3, 0.24, '#d8cdb8');
        }
        diner(2.1, 1, 0.08);
        counter(4.3, 0.85, 1.02, '#5a4430', '#d9c9a8');
      },
      () => {
        R(0.2, 0, 1.1, 0.7, '#5a4430');
        for (let i = 0; i < 5; i++) R(0.28 + i * 0.2, 0.7, 0.16, 0.07 * (1 + (i % 3)), of(['#f2eee2', '#a8c4b4', '#e0b8a8']));
        pot(1.75, 0, 1.3, '#d8d2c4');
        pot(4.8, 0, 1.9, '#3a3a3c');
      },
      () => {
        photos(0.3, 1.25, 0.9, 0.85, 1, 1, '#fbe34a', '#c01f1b');
        T('足浴 · 按摩', 2.7, 1.68, 0.2, '#ffe25a', '900');
        T('30 MIN $45    60 MIN $80', 2.7, 1.44, 0.09, '#ffffff');
        neon('OPEN', 4.5, 1.8, 0.15, '#4ad0ff');
      },
    ],
  };
}
