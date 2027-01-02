// Auckland's Sky Tower, 328 m. Drawn from published figures and, between those, from proportions read off photographs; no picture is used.
//   Published: a concrete shaft 12 m across; eight raking legs joined to it by a collar; decks at 186 m (main), 190 m (restaurant),
//   192 m (the SkyWalk) and 220 m (Sky Deck); 33 m across at the widest deck; a steel mast of 92 m in five tubes, from 4 m thick to 0.5 m.
//   Sources: Dale Turkington's paper for Engineering New Zealand, and paulbourke.net/fun/skytower/dale.html.
// After dark it is floodlit white: lamps at the foot for the shaft, and lamps between the decks for the cones and the mast.
const CONCRETE = '#b3aca0',
  CLAD = '#d3d6d6',
  BAND = '#2b2427', // the dark bands round the pod
  GREEN = '#123330', // green glass of the decks
  STEEL = '#8d9294',
  GEAR = '#4b4d4f';
const WHITE = [0.46, 0.44, 0.43],
  ROOM = [0.5, 0.34, 0.19], // dining rooms behind tinted glass
  RED = [9, 0.25, 0.1];
const white = v => WHITE.map(c => c * v);
/** light falling off with height from a at y0 to b at y1 */
const wash = (y0, a, y1, b) => y => white(a + (b - a) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0))));

export function skyTower({ round, bar, box, fin, ring }) {
  const polar = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r];

  // the shaft, cast in lifts of 4.5 m that differ a little in tone
  const shaft = wash(20, 0.62, 155, 0.34);
  for (let y = 0, i = 0; y < 155; y += 4.43, i++) {
    const tone = 0.95 + 0.09 * Math.abs((Math.sin(i * 12.7) * 5.3) % 1);
    round([[y, 6], [y + 4.3, 6], [y + 4.43, 5.9]], { col: shade(CONCRETE, tone), lit: shaft });
  }
  // openings that give the lifts their view, in three rows
  for (const t of [0.5, 0.85, 1.2])
    for (let y = 72; y < 136; y += 4.43) box(polar(t, 6, y), [1, 2.2, 0.12], t, { col: BAND });

  // eight legs lean in to the collar; above it eight rounded ribs run up into the shaft
  const foot = wash(0, 0.75, 70, 0.5);
  ring(8, t => {
    bar(polar(t, 11, 0), polar(t, 8, 34.5), 1.4, 1.4, { col: CONCRETE, lit: foot, sides: 10 });
    bar(polar(t, 7.1, 42), polar(t, 5.7, 67), 1.5, 0.35, { col: CONCRETE, lit: foot, sides: 10 });
  });
  round([[13.5, 8.6], [14, 9.4], [18, 9.4], [18.5, 8.6]], { kind: 'g', col: GREEN, lit: ROOM });
  round([[34, 6], [34, 9.1], [43, 8.7], [43, 8.2], [42.2, 6]], { col: CONCRETE, lit: foot });

  // the neck: fins spread from the shaft to carry the pod
  const neck = white(0.42);
  round([[138, 6], [154.6, 7.1]], { col: CONCRETE, lit: neck });
  ring(8, t => {
    for (const e of [-0.1, 0.1]) fin(t + e, [[137, 5.9], [154.6, 8.5], [154.6, 5.9]], 0.35, { col: CONCRETE, lit: neck });
  });

  // the pod: pale cladding, a dark band, pale again
  const pod = white(0.36);
  round([[154.6, 6], [154.6, 7.6], [155.4, 7.6]], { col: BAND });
  round([[155.4, 7.6], [155.4, 8.8], [157, 9], [170, 9.8]], { col: '#c3beb4', lit: pod });
  round([[162.5, 9.37], [162.5, 9.46], [162.8, 9.46], [162.8, 9.37]], { col: '#a7a299', lit: pod });
  round([[170, 9.85], [177, 10]], { kind: 'g', col: BAND });
  round([[177, 10.05], [181, 10.1]], { col: '#c3beb4', lit: pod });

  // the sloping windows under the main deck, with white struts outside
  round([[181, 10.1], [181, 9.7], [186.4, 11.6]], { kind: 'g', col: GREEN, lit: ROOM });
  ring(28, t => bar(polar(t, 10.1, 181), polar(t, 12.6, 186.6), 0.17, 0.17, { col: CLAD, lit: white(0.5), sides: 4 }));
  round([[186.4, 11.6], [186.4, 13.1], [187.3, 13.4], [187.3, 13]], { col: CLAD, lit: white(0.55) });
  // main deck and restaurant
  round([[187.3, 13], [191.4, 15]], { kind: 'g', col: GREEN, lit: ROOM });
  ring(36, t => bar(polar(t, 13.1, 187.3), polar(t, 15.1, 191.4), 0.1, 0.1, { col: GEAR, sides: 4 }));
  round([[191.4, 15], [191.4, 16.1], [192.4, 16.5], [192.4, 14.6]], { col: CLAD, lit: white(0.6) });
  round([[192.4, 14.6], [194.2, 14.6]], { kind: 'g', col: BAND, lit: ROOM.map(v => v * 0.6) });
  round([[194.2, 14.6], [194.2, 16.3], [195.1, 16.5], [200, 9.8]], { col: '#a9adae', lit: white(0.16) });
  // the open ring that stands out all round, where people walk
  const open = { col: STEEL, sides: 4, lit: white(0.12) };
  ring(40, t => {
    const u = t + Math.PI / 20;
    bar(polar(t, 15.6, 195), polar(t, 19.1, 196.9), 0.14, 0.1, open);
    bar(polar(t, 19.1, 196.9), polar(u, 19.1, 196.9), 0.2, 0.2, open);
    bar(polar(t, 17.4, 196), polar(u, 17.4, 196), 0.12, 0.12, open);
  });

  // aerials and dishes on the roof, below the first cone
  round([[199.4, 10.4], [200.2, 10.4], [200.2, 8.2], [203.6, 8.2], [203.6, 8.9], [204.1, 8.9]], { col: GEAR });
  ring(9, (t, i) => {
    const r = 9.3 + (i % 3) * 0.7;
    bar(polar(t, r, 201.6), polar(t, r + 0.5, 201.7), 0.85, 0.85, { col: CLAD, sides: 8 });
    bar(polar(t, r, 199.6), polar(t, r, 202.4 + (i % 2) * 2.2), 0.09, 0.05, { col: GEAR, sides: 4 });
  });

  // the first white cone, then the Sky Deck in green glass under its wide rim, then the second cone
  const joints = '#a4a19d';
  round([[204.1, 8.6], [216.8, 6.8]], { kind: 'm', col: CLAD, lit: wash(204, 0.75, 217, 0.42) });
  round([[210, 7.84], [210, 7.9], [210.5, 7.83], [210.5, 7.7]], { col: joints, lit: white(0.3) });
  round([[216.8, 6.8], [216.8, 7.9], [217.7, 8.2], [217.7, 7.3]], { col: '#8f8f8c', lit: white(0.5) });
  round([[217.7, 7.4], [221, 8.4]], { kind: 'g', col: '#0f3f38', lit: ROOM.map(v => v * 0.7) });
  round([[221, 8.4], [221, 9.6], [222, 10.4], [222.3, 10.4], [222.3, 5.6]], { col: '#8f8f8c', lit: white(0.45) });
  round([[222.3, 5.6], [232.4, 4.3]], { kind: 'm', col: CLAD, lit: wash(222, 0.8, 233, 0.4) });
  round([[232.4, 4.3], [232.4, 4.9], [233.2, 5.7], [233.5, 5.7], [233.5, 2]], { col: '#77716b', lit: white(0.5) });

  // the mast: five tubes, each thinner than the last, hung about with aerials
  const tube = [[233.5, 248, 2], [248, 267, 1.65], [267, 284, 1.25], [284, 304, 0.8], [304, 327, 0.38]];
  tube.forEach(([a, b, r], i) => {
    round([[a, r], [b - 0.3, r], [b, r * 0.82]], { kind: 'm', col: STEEL, sides: 14, lit: wash(a, 0.62, b, 0.3) });
    if (i === 1 || i === 2)
      ring(8, t => {
        bar(polar(t, r + 0.75, a + 1), polar(t, r + 0.75, b - 1), 0.1, 0.1, { col: GEAR, sides: 4, lit: white(0.25) });
        for (let y = a + 1.5; y < b - 1; y += 2.2) bar(polar(t, r, y), polar(t, r + 0.9, y), 0.07, 0.07, { col: GEAR, sides: 4 });
      });
    if (i === 3) for (let y = a + 3; y < b - 2; y += 4) ring(3, t => bar(polar(t, r, y), polar(t, r + 0.9, y), 0.07, 0.07, { col: GEAR, sides: 4 }));
  });
  for (const [y, r] of [[267, 3], [270, 2.5], [284, 2.5], [304, 1.5]]) round([[y, 0.5], [y, r], [y + 0.35, r], [y + 0.35, 0.5]], { col: GEAR, sides: 16, lit: white(0.2) });
  bar([0, 326.9, 0], [0, 328, 0], 0.1, 0.05, { col: GEAR });
  // red lamps to warn aircraft
  for (const [y, r, n] of [[327, 0.3, 1], [284.6, 2.4, 3], [233.8, 5.5, 3]])
    ring(n, t => box(polar(t, n > 1 ? r : 0, y), [0.9, 0.9, 0.9], t, { col: '#5a1512', lit: RED }));
}

const shade = (h, k) => '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
