// The side walls of a shop, which are most of what you see of it when you look along the street and not straight in. One picture for
// each trade in shops.js, 3.6 m deep and 2.72 m high, used on both sides of the room and always the right way round to read.

/** how deep a side wall is, metres: the same as the back wall stands behind the glass */
export const DEEP = 3.6;

/** the pictures, drawn with the tools in k (see drawShops) and those of the places to eat */
export function sides(k) {
  const { R, E, L, O, T, H, r, of, wall, shelves, pot, lamp, poster, kitchen, photos, diner, DISH } = k;
  const W = DEEP;
  const BOTTLES = ['#3a5a34', '#6b3c1e', '#1d2b1c', '#8c6a2a', '#a9b7ae', '#4a2018'];

  /** panelling to a height, with a rail on top */
  const dado = (h, c, rail, step = 0.26) => {
    R(0, 0, W, h, c);
    for (let a = step; a < W; a += step) R(a, 0, 0.012, h, 'rgba(0,0,0,.28)');
    R(0, h, W, 0.045, rail);
    R(0, 0, W, 0.1, 'rgba(0,0,0,.3)');
  };
  const tiles = (h, c, s = 0.15) => {
    R(0, 0, W, h, c);
    for (let y = 0; y <= h; y += s) R(0, y, W, 0.008, 'rgba(0,0,0,.16)');
    for (let a = 0; a < W; a += s) R(a, 0, 0.008, h, 'rgba(0,0,0,.16)');
  };
  const frame = (a, y, w, h, wood, paper, ink) => {
    R(a + 0.02, y - 0.03, w, h, 'rgba(0,0,0,.3)');
    R(a, y, w, h, wood);
    R(a + 0.035, y + 0.035, w - 0.07, h - 0.07, paper);
    E(a + w / 2, y + h * 0.48, w * 0.27, h * 0.24, ink);
    E(a + w * 0.38, y + h * 0.62, w * 0.14, h * 0.12, of(DISH));
  };
  const frames = (y, wood, inks) => {
    let a = 0.3;
    for (const ink of inks) {
      const w = 0.36 + r() * 0.28;
      const h = 0.42 + r() * 0.26;
      frame(a, y + r() * 0.12, w, h, wood, of(['#efe6d2', '#e2dccb', '#d9cfb8']), ink);
      a += w + 0.16 + r() * 0.16;
    }
  };
  const mirror = (a, y, w, h, edge) => {
    R(a, y, w, h, edge);
    R(a + 0.04, y + 0.04, w - 0.08, h - 0.08, '#aebcc0');
    L([[a + w * 0.2, y + h * 0.2], [a + w * 0.6, y + h * 0.85]], 0.05, 'rgba(255,255,255,.35)');
  };
  /** a wall light and the glow it throws */
  const sconce = (a, y) => {
    for (let i = 5; i; i--) E(a, y, i * 0.11, i * 0.13, 'rgba(255,214,150,.1)');
    R(a - 0.05, y - 0.07, 0.1, 0.16, '#fff0cc');
  };
  /** a long padded seat against the wall, tables in front of it, and some people eating */
  const bench = (seat, top, people = 0.6) => {
    R(0.15, 0, W - 0.3, 0.42, 'rgba(0,0,0,.45)');
    R(0.15, 0.36, W - 0.3, 0.13, seat);
    R(0.15, 0.52, W - 0.3, 0.46, seat);
    for (let a = 0.5; a < W - 0.2; a += 0.35) R(a, 0.52, 0.014, 0.46, 'rgba(0,0,0,.3)');
    for (const a of [0.62, 1.8, 2.98]) {
      if (r() < people) diner(a - 0.42, 1, 0.02);
      if (r() < people) diner(a + 0.42, -1, 0.02);
      R(a - 0.3, 0.72, 0.6, 0.045, top);
      R(a - 0.025, 0, 0.05, 0.72, '#26241f');
      E(a - 0.1, 0.785, 0.1, 0.03, '#f6f3ea');
      E(a - 0.1, 0.8, 0.07, 0.024, of(DISH));
      R(a + 0.12, 0.765, 0.05, 0.14, of(['#7a1c14', '#2f5a3a', '#d9d4c4']));
    }
  };
  const brickwork = cs => {
    for (let y = 0; y < H; y += 0.1) for (let a = (((y / 0.1) | 0) % 2) * -0.12; a < W; a += 0.24) R(a, y, 0.228, 0.088, of(cs));
  };
  /** clothes on a rail */
  const rail = (a, w, y, cs) => {
    R(a, y, w, 0.03, '#9aa0a2');
    for (let p = a + 0.06; p < a + w - 0.08; p += 0.085) {
      const h = 0.62 + r() * 0.35;
      R(p, y - h, 0.078, h, of(cs));
      R(p + 0.06, y - h, 0.014, h, 'rgba(0,0,0,.3)');
    }
  };
  const wares = (kind, cs, board, rows = 5) => {
    shelves(0.2, 0.08, 1.55, rows, 0.43, kind, cs, board);
    shelves(1.85, 0.08, 1.55, rows, 0.43, kind, cs, board);
  };
  const eatery = (top, low, panel, trim, seat, table, art) => () => {
    wall(top, low);
    dado(1.05, panel, trim);
    art();
    bench(seat, table);
  };

  return {
    cafe: () => {
      wall('#59695a', '#465447');
      dado(0.95, '#8a6a48', '#c9a878');
      R(0.35, 1.3, 1.5, 0.95, '#3a2a1e');
      R(0.4, 1.35, 1.4, 0.85, '#20241f');
      for (let i = 0; i < 6; i++) R(0.5, 2.02 - i * 0.12, 0.5 + r() * 0.6, 0.03, '#e6e2d4');
      frames(1.35, '#2a2018', []);
      frame(2.1, 1.35, 0.5, 0.65, '#d9c9a8', '#efe9da', '#4a7a6a');
      frame(2.8, 1.42, 0.45, 0.55, '#d9c9a8', '#efe9da', '#c8703a');
      bench('#7a4a34', '#b98a58', 0.5);
    },
    dairy: () => {
      wall('#a5a59a', '#8c8c82');
      wares('box', ['#c8342b', '#e0a81e', '#2b6cb0', '#2f8a4b', '#e8e2d2', '#d9682a'], '#d8d6cc');
      for (const a of [0.4, 1.3, 2.2, 3]) poster(a, 2.28, 0.4, 0.36);
    },
    barber: () => {
      wall('#6d7a82', '#566269');
      tiles(1.1, '#dfe3e0');
      for (const a of [0.25, 1.35, 2.45]) {
        mirror(a, 1.05, 0.85, 1.15, '#2a2624');
        R(a, 0.92, 0.85, 0.06, '#8a6a48');
        for (let i = 0; i < 5; i++) R(a + 0.08 + i * 0.14, 0.98, 0.05, 0.1 + r() * 0.12, of(['#2b6cb0', '#c8342b', '#e8e2d2', '#1f2a24']));
        L([[a + 0.2, 0.42], [a + 0.6, 0.42]], 0.16, '#3a1f1a');
        L([[a + 0.22, 0.5], [a + 0.12, 1]], 0.14, '#4a2822');
        R(a + 0.37, 0, 0.06, 0.36, '#aeb4b6');
      }
    },
    food: eatery('#7f3226', '#62231a', '#5a3a26', '#c99a3c', '#6a2420', '#a06a3c', () => {
      frames(1.35, '#22150f', ['#c8703a', '#7a9a4a', '#d9a53a', '#b8402a', '#5a7a8a']);
      for (const a of [0.9, 2.6]) sconce(a, 2.3);
    }),
    records: () => {
      wall('#45505d', '#353e49');
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 8; i++) {
          const a = 0.2 + i * 0.41;
          const y = 1.2 + j * 0.42;
          R(a, y, 0.35, 0.35, of(['#c8342b', '#e0a81e', '#2b6cb0', '#e8e2d2', '#1f2a24', '#7a3b8c', '#d9682a']));
          E(a + 0.175, y + 0.175, 0.1, 0.1, of(['#f2eee2', '#17130f', '#e0a81e', '#3f6f8a']));
        }
      R(0.15, 0, W - 0.3, 0.85, '#6a4a30');
      for (let p = 0.2; p < W - 0.2; p += 0.05) R(p, 0.74, 0.04, 0.24, of(['#c8342b', '#e8e2d2', '#2b6cb0', '#1f2a24', '#e0a81e', '#8a5a3a']));
      R(0.15, 0.62, W - 0.3, 0.16, '#7c583a');
    },
    books: () => {
      wall('#6a543a', '#4c3a28');
      wares('book', ['#7b3b30', '#3c5163', '#a8946c', '#4c5b3e', '#8b6a42', '#2e2d33', '#c9bda2', '#6a2f3b'], '#8a6844', 6);
    },
    hardware: () => {
      wall('#9a8f74', '#7f7559');
      shelves(0.2, 0.05, 1.5, 3, 0.45, 'tin', ['#c8342b', '#e8e2d2', '#2b6cb0', '#e0a81e', '#8a9296'], '#6a6d6e');
      shelves(1.85, 0.05, 1.55, 5, 0.45, 'box', ['#c8342b', '#e0a81e', '#2b6cb0', '#3a3d40', '#d9682a'], '#6a6d6e');
      R(0.2, 1.5, 1.5, 0.95, '#c9a878');
      for (let i = 0; i < 9; i++) {
        const a = 0.3 + i * 0.16;
        L([[a, 2.3], [a, 1.85]], 0.03, of(['#8a5a34', '#c8342b', '#2a2d30']));
        R(a - 0.05, 1.75, 0.1, 0.1, '#9aa0a2');
      }
    },
    pharmacy: () => {
      wall('#c2cbc9', '#a8b2b0');
      wares('bottle', ['#e8e2d2', '#7fb0c8', '#d98aa0', '#8fc0a0', '#f2eee2', '#e0a86a'], '#f2f4f2');
      R(0.2, 2.3, 3.2, 0.24, '#1f7a5a');
      T('HEALTH  ·  SKIN  ·  BABY', W / 2, 2.37, 0.1, '#ffffff');
    },
    laundry: () => {
      wall('#8eadb6', '#7a979f');
      tiles(0.1, '#5f7178');
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 4; i++) {
          const a = 0.15 + i * 0.84;
          const y = 0.1 + j * 0.95;
          R(a, y, 0.8, 0.92, '#e2e6e6');
          R(a, y + 0.78, 0.8, 0.14, '#b9c2c4');
          E(a + 0.4, y + 0.4, 0.29, 0.29, '#8d9698');
          E(a + 0.4, y + 0.4, 0.23, 0.23, '#26323a');
          E(a + 0.38, y + 0.32, 0.15, 0.1, of(['#c8d2d8', '#c87a6a', '#6a8ab0', '#e2d8b8']));
        }
      T('PLEASE EMPTY ALL POCKETS', W / 2, 2.3, 0.11, '#24505e');
    },
    market: () => {
      wall('#7a825f', '#666e4d');
      const GREENS = [['#c8342b', '#d9682a'], ['#6f9a35', '#8ab04a'], ['#e0a81e', '#e6c84a'], ['#7a3b6c', '#5a2a4a'], ['#4c7a34', '#7aa048']];
      for (let j = 0; j < 4; j++) {
        const y = 0.3 + j * 0.46;
        for (let i = 0; i < 4; i++) {
          const a = 0.2 + i * 0.8;
          R(a, y, 0.76, 0.2, '#a8824e');
          R(a, y + 0.09, 0.76, 0.012, 'rgba(0,0,0,.3)');
          const cs = of(GREENS);
          for (let n = 0; n < 16; n++) E(a + 0.07 + (n % 8) * 0.09, y + 0.22 + (n >> 3) * 0.06, 0.05, 0.05, of(cs));
          R(a + 0.26, y + 0.03, 0.22, 0.12, '#f6f3e6');
        }
      }
    },
    office: () => {
      wall('#a19e96', '#85827b');
      R(0, 0, W, 0.12, '#6f6c66');
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 5; i++) {
          const a = 0.3 + i * 0.62;
          const y = 1.05 + j * 0.62;
          R(a, y, 0.5, 0.54, '#f4f3ee');
          R(a + 0.04, y + 0.2, 0.42, 0.3, of(['#7fa8c4', '#8fae7a', '#c9a878', '#b8b2a6']));
          R(a + 0.04, y + 0.2, 0.42, 0.1, of(['#6a8a54', '#8a7a62']));
          R(a + 0.04, y + 0.07, 0.3, 0.03, '#33312d');
        }
      R(0.3, 0, 1, 0.75, '#4a5058');
      pot(3, 0, 1.5, '#d8d2c4');
    },
    bar: () => {
      wall('#8f745e', '#6c5543');
      shelves(0.2, 0.9, 3.2, 3, 0.48, 'bottle', BOTTLES, '#4a3222');
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 3; j++) {
          R(0.2 + i * 0.355, 0.05 + j * 0.27, 0.34, 0.26, '#3a281c');
          for (let n = 0; n < 2; n++) E(0.29 + i * 0.355 + n * 0.16, 0.16 + j * 0.27, 0.055, 0.055, of(BOTTLES));
        }
      for (const a of [0.8, 1.8, 2.8]) sconce(a, 2.5);
    },
    clothes: () => {
      wall('#b3a79b', '#998d81');
      const CLOTH = ['#2e4f6a', '#c9a24a', '#8a3a2a', '#e6dfd0', '#3a3d40', '#6a7a58', '#b07a8a', '#8a5a34'];
      rail(0.2, 1.5, 1.95, CLOTH);
      rail(1.9, 1.5, 1.95, CLOTH);
      R(0.2, 2.1, 3.2, 0.04, '#8a6a48');
      for (let i = 0; i < 9; i++) R(0.3 + i * 0.34, 2.14, 0.24, 0.1 + r() * 0.16, of(CLOTH));
      for (let i = 0; i < 9; i++) E(0.35 + i * 0.35, 0.2, 0.12, 0.06, of(['#8a5a34', '#1f1f22', '#a33a2a']));
    },
    bikes: () => {
      wall('#66747d', '#535f67');
      for (let i = 0; i < 6; i++) {
        O(0.5 + i * 0.5, 2, 0.3, 0.035, '#1a1a1a');
        O(0.5 + i * 0.5, 2, 0.05, 0.03, '#9aa0a2');
      }
      shelves(0.2, 0.05, 3.2, 3, 0.45, 'box', ['#1c1c1c', '#c8342b', '#2b6cb0', '#e8e2d2', '#e0a81e'], '#4a4a48');
    },
    closed: () => {
      wall('#8b877d', '#6d6960');
      R(0, 0.95, W, 0.02, '#57534b');
      for (const a of [0.6, 1.5, 2.6]) R(a, 1.2, 0.5, 0.7, 'rgba(255,255,255,.07)');
      R(2.9, 0, 0.5, 0.4, '#a5835a');
    },
    lobby: () => {
      wall('#b3a58c', '#8f826a');
      dado(1.1, '#7a6248', '#a88a60', 0.6);
      mirror(0.9, 1.3, 1.6, 0.9, '#b08d4a');
      sconce(0.5, 1.8);
      sconce(2.9, 1.8);
    },
    roast: eatery('#b04a34', '#8a3526', '#5a3424', '#c99a3c', '#7a241c', '#efe6d0', () => {
      photos(0.3, 1.3, 1.7, 0.9, 3, 2, '#f7efdc', '#a3201a');
      R(2.3, 1.25, 0.9, 1, '#c9a24a');
      R(2.35, 1.3, 0.8, 0.9, '#a3201a');
      T('福', 2.75, 1.52, 0.5, '#f0c83a', '900');
    }),
    hotpot: eatery('#8a2c22', '#5c1c16', '#3a2018', '#c99a3c', '#2a1a16', '#6a3a22', () => {
      for (let i = 0; i < 7; i++) {
        R(0.35 + i * 0.43, 1.3, 0.2, 0.85, '#1f100c');
        T('鮮香麻辣牛羊魚'[i], 0.45 + i * 0.43, 1.64, 0.16, '#ffb04a', '900');
      }
    }),
    noodle: eatery('#d2c8b0', '#b8ac92', '#6f5a40', '#a8895c', '#3f4a44', '#a87c4c', () => {
      photos(0.3, 1.3, 1.3, 0.9, 3, 2, '#fbf6e6', '#33302c');
      frame(1.95, 1.35, 0.55, 0.75, '#2a2724', '#f2ecd8', '#3a3a38');
      frame(2.75, 1.35, 0.55, 0.75, '#2a2724', '#f2ecd8', '#a8402a');
    }),
    boba: () => {
      wall('#efdcd3', '#e0c6bb');
      dado(1, '#f4efe6', '#e6b8b0', 0.1);
      for (const [a, c] of [[0.6, '#d9a066'], [1.5, '#c98aa0'], [2.4, '#8fb07a']]) {
        E(a + 0.2, 1.75, 0.34, 0.34, '#fff8f2');
        R(a + 0.07, 1.55, 0.26, 0.38, c);
        for (let i = 0; i < 7; i++) E(a + 0.1 + (i % 4) * 0.065, 1.58 + (i >> 2) * 0.05, 0.026, 0.026, '#2a1810');
        R(a + 0.04, 1.93, 0.32, 0.03, '#8a5a4a');
      }
      bench('#e6b8b0', '#f6f0e6', 0.5);
    },
    sushi: () => {
      wall('#c4ab82', '#a58a60');
      for (let a = 0; a < W; a += 0.13) R(a, 1, 0.015, H, 'rgba(60,40,20,.28)');
      dado(1, '#4a3626', '#8a643c');
      for (let i = 0; i < 4; i++) {
        R(0.35 + i * 0.8, 1.25, 0.5, 0.95, '#26334a');
        E(0.6 + i * 0.8, 1.72, 0.17, 0.17, i % 2 ? '#f2eee2' : '#c8402a');
      }
      bench('#26334a', '#8a643c');
    },
    grill: () => {
      wall('#4a3f3a');
      brickwork(['#8a5040', '#7c4638', '#94584a', '#6f3e32']);
      photos(0.3, 1.3, 1.5, 0.85, 3, 2, '#1c1a19', '#f2eee2');
      for (const [a, c] of [[2.1, '#2f8a4b'], [2.7, '#c8342b']]) {
        R(a, 1.3, 0.48, 0.8, c);
        R(a + 0.17, 1.38, 0.14, 0.45, '#eaf4ee');
      }
      bench('#26241f', '#3a3634', 0.8);
    },
    viet: eatery('#9dc0b0', '#84a898', '#e8dcc0', '#c3221c', '#2f6fa8', '#d8d2c4', () => {
      photos(0.3, 1.3, 1.5, 0.85, 3, 2, '#fbf4de', '#c3221c');
      for (const a of [2.1, 2.5, 2.9, 3.3]) E(a, 1.75, 0.2, 0.05, '#d9b06a');
      L([[2, 1.95], [3.4, 1.95]], 0.02, '#8a6a48');
      for (let i = 0; i < 5; i++) E(2.1 + i * 0.3, 2.05, 0.1, 0.12, of(['#c8402a', '#e0a81e', '#3f8a6a', '#d8577a']));
    }),
    bakery: () => {
      wall('#e3d4b4', '#cdbb98');
      tiles(1, '#f2ede0');
      R(0.25, 1.1, 1.5, 1.25, '#7b5a3a');
      for (let j = 0; j < 3; j++) {
        R(0.3, 1.14 + j * 0.4, 1.4, 0.34, '#f0d9a6');
        for (let i = 0; i < 6; i++) E(0.42 + i * 0.23, 1.21 + j * 0.4, 0.1, 0.075, of(['#b8742e', '#d09a4a', '#8a4f20', '#c98a3c']));
      }
      R(2.05, 1.25, 1.3, 0.95, '#26302a');
      for (let i = 0; i < 6; i++) {
        R(2.15, 2.02 - i * 0.12, 0.45 + r() * 0.35, 0.03, '#f0ead8');
        R(3.05, 2.02 - i * 0.12, 0.18, 0.03, '#e6b92c');
      }
      bench('#9a7248', '#efe7d4', 0.4);
    },
    massage: () => {
      wall('#b3a18a', '#958369');
      R(0.2, 0.15, 1.5, 2.15, '#c9b89a');
      for (let i = 0; i < 12; i++) R(0.2 + i * 0.125, 0.15, 0.05, 2.15, 'rgba(90,60,40,.25)');
      frame(2.05, 1.3, 0.55, 0.8, '#5a4430', '#efe6d2', '#7a9a8a');
      sconce(3, 1.8);
      pot(3.1, 0, 1.6, '#3a3a3c');
    },
  };
}
