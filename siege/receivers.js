// Each skin follows the silhouette of its host. Keep the muzzle, magazine
// well and grip positions consistent between the two in-game cameras.
function chassis(s, id, skin) {
  const { box, rod, slab, pin, line, stamp, rail } = metalwork(s);
  const ak = id === 0,
    heavy = id === 2,
    rotary = id === 3;
  const steel = mat.blued,
    rubber = mat.rubber,
    gold = mat.gold,
    carbon = mat.weave;
  const ink = "11151c",
    shadow = "232832",
    edge = "65707d",
    metal = "424b59";
  const { rim, lamp, enamel, pattern } = skin;
  const co = heavy ? gold : mat.lacquer,
    pulse = rotary ? mat.aurora : mat.pulse;
  const along = (a, b, y, r, c, k = steel, n = 20) => rod([0, y, a], [0, y, b], r, c, k, n);
  const side = [-1, 1];
  if (ak) {
    // A single sloping stock with a swept cheek rest and rubber butt pad.
    slab(
      [
        [-225, 5],
        [-211, 16],
        [-9, 24],
        [-1, -25],
        [-60, -50],
        [-208, -115],
      ],
      0,
      28,
      "5c1518",
      mat.lacquer,
      7,
      "aa2920",
    );
    slab(
      [
        [-241, 5],
        [-220, 7],
        [-206, -113],
        [-222, -123],
        [-235, -115],
      ],
      0,
      30,
      "151820",
      rubber,
      4,
      metal,
    );
    for (let i = 0; i < 10; i++) box(0, -4 - i * 11, -239 + i * 0.56, 55, 5, 4, metal, rubber, 0.08);
    slab(
      [
        [-231, 1],
        [-210, 19],
        [-32, 28],
        [-18, 8],
        [-45, 1],
        [-198, -13],
      ],
      0,
      29,
      enamel,
      co,
      4,
      rim,
      gold,
    );
    for (const d of side) {
      slab(
        [
          [-211, -14],
          [-49, 0],
          [-35, -22],
          [-75, -45],
          [-204, -98],
        ],
        d * 27.6,
        2.2,
        "ffffff",
        pattern,
        2,
        rim,
        gold,
        [0.4, 0.15, 0.995, 0.92],
      );
      line(
        d,
        30,
        [
          [-198, -97],
          [-71, -42],
          [-46, -28],
        ],
        1.7,
        lamp,
        pulse,
      );
      line(
        d,
        27,
        [
          [-205, 8],
          [-91, 16],
        ],
        2.3,
        rim,
        gold,
      );
      pin(d, 30, -38, -203, 5.7);
      pin(d, 31, -21, -54, 4.2);
      for (let j = 0; j < 3; j++)
        line(
          d,
          30,
          [
            [-192 + j * 14, -77 + j * 6],
            [-182 + j * 14, -60 + j * 6],
          ],
          1.5,
          rim,
          gold,
        );
    }
  } else if (heavy) {
    // Full-height cheek rest merging into the chassis, lower brace and pad.
    slab(
      [
        [-219, -51],
        [-215, 32],
        [16, 35],
        [39, -44],
        [19, -74],
        [-189, -64],
      ],
      0,
      35,
      enamel,
      gold,
      5,
      rim,
    );
    slab(
      [
        [-213, 16],
        [-176, 41],
        [-54, 41],
        [-38, 19],
        [-69, 7],
        [-213, 1],
      ],
      0,
      36,
      shadow,
      carbon,
      5,
      metal,
      steel,
    );
    slab(
      [
        [-241, 24],
        [-214, 29],
        [-205, -112],
        [-224, -119],
        [-236, -113],
      ],
      0,
      35,
      ink,
      rubber,
      5,
      metal,
    );
    slab(
      [
        [-219, -52],
        [-97, -59],
        [-151, -100],
        [-211, -117],
      ],
      0,
      27,
      "383435",
      steel,
      4,
      edge,
    );
    for (const d of side) {
      slab(
        [
          [-209, -4],
          [-120, 4],
          [-6, 10],
          [-14, -45],
          [-204, -50],
        ],
        d * 35,
        1.8,
        "ffffff",
        pattern,
        1.2,
        rim,
        gold,
        [0.56, 0.29, 0.99, 0.79],
      );
      line(
        d,
        38,
        [
          [-202, -55],
          [-104, -55],
          [-46, -42],
        ],
        2.5,
        lamp,
        pulse,
      );
      line(
        d,
        31,
        [
          [-201, -102],
          [-126, -72],
        ],
        2,
        skin.rim,
        gold,
      );
      for (let z of [-200, -68, -29]) pin(d, 37, -29, z, 5.8, rim);
    }
  } else {
    // Compact rear yoke and twin shoulder buffers for the rotary gun.
    along(-126, 18, 1, 44, ink, carbon);
    for (const z of [-130, -112, -48, -16])
      along(z, z + 10, 1, 48, z === -48 ? rim : enamel, z === -48 ? gold : co);
    for (const d of side) {
      rod([29 * d, -18, -173], [29 * d, -18, -18], 14, metal, steel, 14);
      rod([29 * d, -18, -154], [29 * d, -18, -121], 15, rim, gold, 14);
      rod([29 * d, 10, -125], [29 * d, 10, -22], 15, enamel, co, 14);
      line(
        d,
        45,
        [
          [0, 10],
          [-69, 10],
          [-108, -5],
        ],
        2.9,
        lamp,
        pulse,
      );
      line(
        d,
        43,
        [
          [-56, -18],
          [-131, -18],
        ],
        1.65,
        rim,
        gold,
      );
    }
    slab(
      [
        [-182, 18],
        [-161, 19],
        [-138, 8],
        [-139, -64],
        [-173, -103],
      ],
      0,
      41,
      shadow,
      carbon,
      5,
      edge,
      steel,
    );
    slab(
      [
        [-195, 18],
        [-172, 18],
        [-168, -105],
        [-192, -105],
      ],
      0,
      42,
      ink,
      rubber,
      5,
      metal,
    );
    for (const d of side) {
      pin(d, 42, -8, -162, 9, rim);
      pin(d, 42, -49, -162, 7);
    }
  }
  // Distinct grip panels, lower receiver and cut-out trigger well.
  slab(
    [
      [-18, -177],
      [15, -64],
      [75, -51],
      [47, -175],
      [17, -189],
      [-9, -186],
    ],
    0,
    22,
    ink,
    rubber,
    4,
    metal,
  );
  slab(
    [
      [-20, -167],
      [49, -170],
      [42, -190],
      [-22, -186],
    ],
    0,
    23,
    shadow,
    rubber,
    3,
    rim,
    gold,
  );
  slab(
    [
      [45, -80],
      [154, -80],
      [153, -91],
      [51, -91],
    ],
    0,
    12,
    shadow,
    steel,
    2,
    edge,
  );
  rod([0, -82, 151], [0, -35, 166], 8, ink, rubber, 10);
  line(
    0,
    0,
    [
      [103, -38],
      [94, -56],
      [95, -67],
      [106, -71],
    ],
    4,
    rim,
    gold,
    9,
  );
  for (const d of side) {
    slab(
      [
        [-4, -161],
        [23, -80],
        [56, -80],
        [35, -160],
      ],
      d * 22,
      1.7,
      "242731",
      carbon,
      1.1,
      metal,
      steel,
    );
    pin(d, 24, -148, 21, 4.4);
    line(
      d,
      23,
      [
        [13, -158],
        [32, -91],
      ],
      1.5,
      heavy ? rim : enamel,
      co,
    );
    for (let i = 0; i < 5; i++)
      line(
        d,
        23,
        [
          [26 - 3 * i, -86 - 11 * i],
          [56 - 3 * i, -92 - 11 * i],
        ],
        1.2,
        ink,
        rubber,
      );
  }
  slab(
    [
      [-12, 29],
      [245, 29],
      [273, 10],
      [271, -50],
      [245, -65],
      [166, -63],
      [20, -57],
      [-7, -18],
    ],
    0,
    33,
    shadow,
    steel,
    5,
    edge,
  );
  slab(
    [
      [-27, 19],
      [-2, 39],
      [221, 39],
      [262, 30],
      [260, -32],
      [3, -34],
      [-24, -7],
    ],
    0,
    36,
    enamel,
    co,
    5,
    rim,
    gold,
  );
  // Separate the dark mechanism from the enamel with an undercut lip.
  along(-25, 250, 12, 29, heavy ? rim : enamel, co);
  for (const d of side) {
    const tile = heavy ? [0.44, 0.32, 1, 0.82] : rotary ? [0.08, 0.0, 0.92, 0.99] : [0.0, 0.08, 1, 0.9];
    slab(
      [
        [10, 23],
        [33, 33],
        [240, 33],
        [257, 10],
        [244, -19],
        [172, -35],
        [32, -27],
        [6, -8],
      ],
      37 * d,
      2,
      ink,
      steel,
      1.4,
      edge,
    );
    slab(
      [
        [28, 19],
        [50, 29],
        [226, 29],
        [244, 17],
        [231, -15],
        [169, -27],
        [35, -22],
      ],
      40 * d,
      1.6,
      "ffffff",
      pattern,
      1.4,
      rim,
      gold,
      tile,
    );
    line(
      d,
      42,
      [
        [11, 15],
        [22, 32],
        [218, 32],
      ],
      1.7,
      lamp,
      pulse,
    );
    line(
      d,
      41,
      [
        [30, -28],
        [158, -34],
        [222, -20],
      ],
      1.9,
      rim,
      gold,
    );
    line(
      d,
      37,
      [
        [8, 4],
        [8, -18],
        [27, -34],
      ],
      2,
      rim,
      gold,
    );
    for (const z of [10, 248]) pin(d, 39, 2, z, 4.7);
    for (const z of [52, 118, 167, 237]) pin(d, 34, -44, z, 4, rim);
    stamp(d, 33.5, -45, 84, 49, 13, id);
    if (heavy) {
      for (let i = 0; i < 5; i++)
        line(
          d,
          43,
          [
            [44 + i * 13, -16],
            [53 + i * 13, 19],
          ],
          3.1,
          ink,
          steel,
        );
    }
  }
  rail(0, [240, 0, 557, 254][id], 44, 45);
  for (const d of side) {
    line(
      d,
      24,
      [
        [6, 39],
        [223, 39],
      ],
      1.5,
      rim,
      gold,
    );
    line(
      d,
      22,
      [
        [14, 45],
        [56, 45],
      ],
      1.25,
      lamp,
      pulse,
    );
  }
  box(0, 54, 139, 65, 11, 90, shadow, steel);
}

// A long optic with a stepped ocular bell, engraved adjustment marks,
// raised rings with their own clamps, and a folded, shaded front hood.
function precisionScope(s, skin) {
  const { m, slab, rod, pin, stamp, box } = metalwork(s);
  const axis = at(m, 0, 96, 179),
    ring = opticTube(s, axis);
  const rubber = mat.rubber,
    gold = mat.gold,
    metal = mat.blued;
  const ink = "141820",
    dark = "20232a",
    grey = "4b5059",
    silver = "99a1a5",
    bronze = "724113";
  const { rim, lamp } = skin;
  ring(-127, -52, 43, 6, ink);
  ring(-130, -122, 46, 7, grey);
  ring(-132, -130, 44, 3, rim, gold);
  ring(-133, -131, 41, 3.9, ink);
  ring(-133.5, -132, 38, 1.2, lamp, mat.pulse);
  ring(-105, -83, 46, 6, dark, rubber);
  ring(-85, -81, 45, 3, rim, gold);
  ring(-79, -71, 43.7, 3, bronze, mat.lacquer);
  ring(-54, -40, 43, 5, dark, metal, 36);
  ring(-40, 90, 36, 4, "31343b");
  ring(90, 131, 36, 4, dark, metal, 46);
  ring(131, 198, 46, 5, ink);
  ring(114, 119, 43, 3, rim, gold, 44.3);
  ring(138, 143, 46.4, 3, rim, gold);
  ring(145, 149, 46.6, 3, bronze, mat.lacquer);
  ring(186, 195, 47, 4, grey);
  ring(195, 199, 46, 3, rim, gold);
  ring(199, 201, 43, 3.1, ink);
  for (let j = 0; j < 40; j++) {
    const u = at(axis, 0, 0, 0, 0, 0, (j * TAU) / 40);
    s.box(u, 0, 46.7, -94, 3.6, 2.2, 16, grey, metal);
    s.box(
      u,
      0,
      43.4,
      -113,
      1.4,
      0.8,
      j % 5 === 0 ? 11 : 4,
      j % 5 === 0 ? rim : silver,
      j % 5 === 0 ? gold : metal,
    );
    if (j % 2 === 0) s.box(u, 0, 46.3, 166, 2, 1, 31, grey, metal);
  }
  for (const z of [157, 244]) {
    ring(z - 191, z - 167, 40, 4.7, dark);
    ring(z - 189, z - 186, 40.3, 2, rim, gold);
    slab(
      [
        [z - 26, 42],
        [z + 24, 42],
        [z + 11, 69],
        [z - 12, 69],
      ],
      0,
      36,
      ink,
      metal,
      3,
      grey,
    );
    for (const d of [-1, 1]) {
      slab(
        [
          [z - 15, 58],
          [z + 14, 58],
          [z + 14, 85],
          [z - 15, 85],
        ],
        d * 34,
        7,
        dark,
        metal,
        2,
        grey,
      );
      pin(d, 41, 69, z, 5, rim);
      pin(d, 36, 51, z, 4.5);
    }
  }
  const z = 201;
  // Zero indexes stand proud of the turret. Thin light line under its rim.
  for (const d of [-1, 1]) {
    const side = (a, b, r, c, k = metal) => rod([d * a, 96, z], [d * b, 96, z], r, c, k, 28);
    side(28, 41, 27, ink);
    side(41, 45, 25, rim, gold);
    side(45, 58, 24, dark);
    side(58, 60, 21, grey);
    side(60, 61, 18, ink);
    side(61, 62, 14, bronze, mat.lacquer);
    side(62, 63, 13, dark);
    stamp(d, 63.6, 96, z, 22, 7, 7);
    for (let j = 0; j < 24; j++) {
      const a = (j * TAU) / 24,
        dy = Math.sin(a),
        dz = Math.cos(a);
      rod(
        [d * 47, 96 + 23.9 * dy, z + 23.9 * dz],
        [d * 56, 96 + 23.9 * dy, z + 23.9 * dz],
        1.4,
        grey,
        metal,
        5,
      );
      if (j % 3 === 0)
        rod([d * 61.2, 96 + 15 * dy, z + 15 * dz], [d * 61.2, 96 + 18 * dy, z + 18 * dz], 0.85, rim, gold, 5);
    }
    for (let j = 0; j < 3; j++)
      box(45 * d, 96, 338 + j * 8, 2, 8 + j * 2, 3, j === 1 ? lamp : rim, j === 1 ? mat.pulse : gold, 0.28);
  }
  const top = (a, b, r, c, k = metal) => rod([0, a, z], [0, b, z], r, c, k, 28);
  top(121, 139, 25, ink);
  top(138, 142, 25, rim, gold);
  top(142, 160, 23, dark);
  top(160, 162, 19, rim, gold);
  top(162, 163, 17, ink);
  for (let j = 0; j < 32; j++) {
    const u = at(m, 0, 0, z, 0, (j * TAU) / 32);
    s.box(u, 0, 154, 23, 2.6, 9, 2, grey, metal);
    s.box(u, 0, 145, 23, 1.2, j % 4 === 0 ? 6 : 3, 0.7, silver, metal);
  }
  for (const d of [-1, 1]) {
    box(24 * d, 96, 215, 24, 0.55, 1, ink);
    box(0, 96 + 24 * d, 215, 0.55, 24, 1, ink);
    for (let i = 1; i < 4; i++) {
      box((11 + i * 6) * d, 96, 215, 0.46, 3, 1, ink);
      box(0, 96 + (11 + i * 6) * d, 215, 3, 0.46, 1, ink);
    }
  }
}

function precisionMagazine(s, skin) {
  const { pin, slab, stamp, line } = metalwork(s);
  const ink = "10141b",
    slate = "292d34",
    grey = "54524d",
    steel = mat.blued,
    gold = mat.gold;
  slab(
    [
      [-68, -141],
      [-56, -5],
      [59, -5],
      [50, -141],
    ],
    0,
    32,
    slate,
    steel,
    5,
    grey,
  );
  slab(
    [
      [-73, -133],
      [51, -133],
      [54, -150],
      [-72, -151],
    ],
    0,
    36,
    ink,
    mat.rubber,
    3,
    grey,
  );
  slab(
    [
      [-71, -126],
      [52, -126],
      [53, -132],
      [-71, -132],
    ],
    0,
    33,
    skin.rim,
    gold,
  );
  for (const d of [-1, 1]) {
    for (const i of [-2, -1, 0, 1, 2]) {
      const z = i * 21;
      line(
        d,
        32,
        [
          [z, -25],
          [z - 7, -115],
        ],
        6,
        ink,
        mat.rubber,
      );
      line(
        d,
        35,
        [
          [z, -27],
          [z - 6.5, -114],
        ],
        4.7,
        i === 0 ? "61421c" : grey,
        steel,
      );
      line(
        d,
        40,
        [
          [z - 1, -36],
          [z - 6, -106],
        ],
        0.85,
        i === 0 ? skin.lamp : "a39d8a",
        i === 0 ? mat.pulse : steel,
      );
    }
    slab(
      [
        [-57, -60],
        [48, -60],
        [46, -82],
        [-58, -82],
      ],
      38 * d,
      4,
      "554232",
      steel,
      1.8,
      skin.rim,
      gold,
    );
    stamp(d, 42.5, -71, -3, 65, 13, 4);
    pin(d, 42, -71, -48, 3.6);
    pin(d, 42, -71, 37, 3.6);
  }
}

// Support hand in weapon space. The watch, seams and padded knuckles are
// included in one static draw so inspect and reload use the exact same grip.
function supportHand(s) {
  const { m, rod } = metalwork(s);
  const skin = "232b34",
    black = "10141b",
    grey = "474e57",
    ink = "191c23",
    thread = "7b7870";
  const rubber = mat.rubber,
    web = mat.weave,
    steel = mat.blued;
  const a = [-185, -196, -178],
    b = [-70, -73, -35];
  const wrist = at(join(m, span(a, offset(a, unit(sub(b, a)), 1))), 0, 0, 0, 0, -0.36);
  const cuff = at(wrist, 0, 22, 0);
  rod([-390, -585, -398], a, 82, "222832", rubber, 18, 72);
  s.profile(
    cuff,
    [
      [-22, 72],
      [12, 68],
      [32, 71],
      [41, 68],
      [46, 65],
      [53, 68],
      [59, 68],
      [64, 61],
      [83, 55],
      [140, 52],
      [186, 47],
      [213, 42],
      [230, 38],
    ],
    20,
    skin,
    rubber,
  );
  const wrap = (lo, hi, r, c, k = rubber) => s.rod(cuff, [0, lo, 0], [0, hi, 0], r, r, c, k, 24);
  wrap(42, 56, 69, ink, web);
  wrap(57, 62, 67, black);
  wrap(66, 69, 62, grey);
  wrap(79, 128, 60, black);
  wrap(82, 125, 61, "292f38", web);
  wrap(86, 87.3, 61.4, thread);
  wrap(120, 121.3, 61.4, thread);
  wrap(143, 173, 53, ink, web);
  wrap(143, 146, 54, black);
  wrap(167, 172, 53, black);
  for (let j = 0; j < 19; j++) {
    const u = at(cuff, 0, 0, 0, 0, (j * TAU) / 19);
    s.box(u, -61, 103, 0, 2, 23, 6, black, rubber);
    s.box(u, -53, 157, 0, 2, 12, 4, "3c424c", rubber);
  }
  // Flat sapphire face, a toothed rim and a few luminous inlaid markers.
  const face = at(cuff, 0, 104, 0, 0, 0, 0, 1, 0.82, 0.82);
  const dial = (lo, hi, r, c, k = steel) => s.rod(face, [-lo, 0, 0], [-hi, 0, 0], r, r, c, k, 32);
  dial(52, 63, 35, black, rubber);
  dial(63, 67, 34, grey);
  dial(67, 71, 32, ink);
  dial(71, 72, 28, "d49f53", mat.gold);
  dial(72, 73, 26, "0c1e29", mat.lacquer);
  for (let i = 0; i < 36; i++) {
    const u = at(face, 0, 0, 0, (i * TAU) / 36);
    s.box(u, -67, 33, 0, 6, 2.5, 3, "20252d", steel);
    if (i % 3 === 0)
      s.box(u, -73.3, 22, 0, 0.9, 5, 1.7, i % 9 === 0 ? "75d6df" : "c1c2bd", i % 9 === 0 ? mat.pulse : steel);
  }
  s.box(face, -73.5, 5, 6, 1.2, 2.4, 21, "efc575", steel, -0.63);
  s.box(face, -73.5, 7, -4, 1.2, 19, 2.2, "d9eef4", steel, -0.42);
  dial(73, 75, 3.2, "dfbb74", mat.gold);
  // A soft palm under four curled, individually padded fingers.
  const oval = (...args) => s.oval(m, ...args);
  oval(-69, -68, -32, 47, 43, 55, skin, rubber, 12);
  oval(-48, -50, -1, 50, 46, 67, skin, rubber, 14);
  oval(-59, -45, 2, 36, 40, 60, "282f38", web, 14);
  for (let i = 0; i < 4; i++) {
    const z = -29 + i * 23,
      h = [-4, 0, 1, 3][i];
    const u = [-68, -56 + h, z],
      v = [-39, -76 + h, z],
      w = [16, -78 + h, z],
      x = [47, -55 + h, z],
      y = [46, -22 + h, z - 3];
    rod(u, v, 15, ink, rubber, 10, 14);
    rod(v, w, 14, skin, rubber, 10, 12);
    rod(w, x, 12, black, rubber, 10);
    rod(x, y, 12, skin, rubber, 10, 11);
    for (const p of [v, w, x, y]) oval(...p, 12.5, 12.5, 11.5, ink, rubber, 8);
    oval(-79, -46 + h, z, 17, 22, 12, black, rubber, 10);
    oval(-87, -44 + h, z, 11, 17, 10, grey, rubber, 10);
    for (const dy of [-5, 0, 5])
      rod([-98, -47 + dy + h, z - 5], [-98, -47 + dy + h, z + 5], 1.2, ink, rubber, 6);
  }
  // Thumb rests along the left edge rather than crossing the sight.
  const first = [-80, -27, -22],
    middle = [-65, -3, 15],
    tip = [-44, 4, 58];
  rod(first, middle, 22, skin, web, 14, 19);
  rod(middle, tip, 19, skin, rubber, 14, 15);
  oval(...first, 21, 21, 22, skin, web, 10);
  oval(...middle, 19, 19, 20, ink, rubber, 12);
  oval(...tip, 16, 15.5, 17, black, rubber, 12);
  rod([-94, -24, -26], [-81, -1, 15], 4, black, rubber, 9);
  rod([-94, -26, -28], [-81, -4, 15], 1.1, thread, rubber, 6);
  for (let j = 0; j < 3; j++) {
    const u = [-74 + j * 5, 4 + j * 2, 23 + j * 9];
    rod(u, offset(u, [0.8, 1, -0.5], 11), 2.4, ink, rubber, 8);
  }
}
