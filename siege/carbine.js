// The blue falcon carbine has its own profile from the open stock to the
// triangular front post. Camera, simulation and reload transforms are shared.
function carbine(s, skin) {
  const { box, rod, slab, line, pin, rail, stamp } = metalwork(s);
  const steel = mat.blued,
    rubber = mat.rubber,
    gold = mat.gold,
    paint = mat.lacquer;
  const midnight = "14253b",
    black = "10151d",
    grey = "414958",
    cobalt = "123f8d",
    ice = "86cdef",
    silver = "9caebb",
    brass = "f6bb5d",
    cyan = skin.lamp;
  const tube = (a, b, r, col, k = steel, off = 0, n = 20) => rod([0, off, a], [0, off, b], r, col, k, n);
  // Sloping cheek pad, hollow heel and deployment lever.
  tube(-221, 11, 18, grey, steel, 3);
  tube(-140, -29, 18.4, "141d29", mat.weave, 3);
  for (let i = 0; i < 6; i++) tube(-93 + 10 * i, -90 + 10 * i, 18.9, grey, steel, 3);
  for (let z of [-31, -24, -17]) tube(z, z + 5, 23, z === -24 ? brass : black, z === -24 ? gold : steel, 3);
  slab(
    [
      [-254, 23],
      [-230, 29],
      [-209, -87],
      [-222, -111],
      [-244, -111],
    ],
    0,
    23,
    black,
    rubber,
    5,
    grey,
  );
  for (let i = 0; i < 11; i++) box(0, 17 - 12 * i, -254 + i, 42, 5, 5, "303740", rubber, 0.085);
  slab(
    [
      [-236, -105],
      [-225, -83],
      [-105, -15],
      [-84, -19],
      [-102, -37],
      [-210, -109],
    ],
    0,
    15,
    midnight,
    steel,
    4,
    grey,
  );
  slab(
    [
      [-236, 26],
      [-106, 26],
      [-91, 14],
      [-91, -18],
      [-177, -35],
      [-225, -36],
    ],
    0,
    27,
    midnight,
    steel,
    5,
    grey,
  );
  slab(
    [
      [-236, 24],
      [-214, 31],
      [-121, 31],
      [-107, 19],
      [-212, 9],
      [-232, 10],
    ],
    0,
    26,
    cobalt,
    paint,
    3,
    ice,
    steel,
  );
  slab(
    [
      [-159, -36],
      [-88, -19],
      [-68, -20],
      [-80, -31],
      [-142, -45],
    ],
    0,
    18,
    black,
    rubber,
    2,
    grey,
  );
  for (const d of [-1, 1]) {
    slab(
      [
        [-219, 9],
        [-169, 18],
        [-101, 14],
        [-100, -13],
        [-186, -25],
        [-213, -20],
      ],
      d * 27,
      1.75,
      "ffffff",
      skin.pattern,
      1,
      brass,
      gold,
      [0.39, 0.31, 1, 0.82],
    );
    line(
      d,
      18,
      [
        [-211, -102],
        [-127, -48],
      ],
      2,
      brass,
      gold,
    );
    line(
      d,
      28,
      [
        [-207, -24],
        [-183, -28],
        [-113, -17],
      ],
      1.4,
      cyan,
      mat.pulse,
    );
    for (let i = 0; i < 5; i++)
      line(
        d,
        21,
        [
          [-227 + i * 3, -27 - 12 * i],
          [-213 + i * 3, -27 - 12 * i],
        ],
        2,
        grey,
      );
    pin(d, 27, -8, -222, 8, brass);
    pin(d, 27, 4, -108, 4);
    pin(d, 17, -36, -125, 5);
  }
  // Grip, trigger loop, angled lower housing and flared magazine well.
  slab(
    [
      [-16, -174],
      [20, -54],
      [69, -52],
      [45, -176],
      [30, -188],
      [-10, -185],
    ],
    0,
    20,
    black,
    rubber,
    6,
    grey,
  );
  slab(
    [
      [-24, -174],
      [46, -181],
      [43, -193],
      [-20, -192],
    ],
    0,
    22,
    grey,
    rubber,
    3,
    black,
  );
  for (const d of [-1, 1]) {
    slab(
      [
        [-9, -166],
        [22, -78],
        [54, -80],
        [35, -165],
      ],
      d * 20,
      1.55,
      "262c36",
      mat.weave,
      1.2,
      grey,
      steel,
    );
    line(
      d,
      22,
      [
        [0, -168],
        [23, -96],
      ],
      1.6,
      brass,
      gold,
    );
    pin(d, 22, -157, 21, 5);
    for (let j = 0; j < 5; j++)
      line(
        d,
        22,
        [
          [31 - j * 3, -92 - j * 11],
          [51 - j * 3, -96 - j * 11],
        ],
        1.4,
        black,
        rubber,
      );
  }
  slab(
    [
      [48, -75],
      [151, -76],
      [163, -82],
      [147, -85],
      [51, -85],
    ],
    0,
    10,
    grey,
    steel,
    2.4,
    silver,
  );
  rod([0, -37, 143], [0, -81, 161], 6, black, rubber, 9);
  line(
    0,
    0,
    [
      [115, -44],
      [103, -59],
      [103, -67],
      [111, -71],
    ],
    4,
    brass,
    gold,
    10,
  );
  slab(
    [
      [-7, -7],
      [167, -8],
      [155, -49],
      [66, -52],
      [26, -66],
      [6, -38],
    ],
    0,
    27,
    "323945",
    steel,
    4,
    "647384",
  );
  slab(
    [
      [147, -20],
      [260, -15],
      [263, -68],
      [251, -75],
      [166, -86],
      [153, -83],
    ],
    0,
    29,
    midnight,
    steel,
    3,
    grey,
  );
  slab(
    [
      [152, -87],
      [153, -77],
      [262, -63],
      [266, -73],
      [164, -90],
    ],
    0,
    31,
    brass,
    gold,
    2,
  );
  // Upper and a continuous printed inlay. Recessed switches and cutouts
  // surround it instead of covering the falcon's eye.
  slab(
    [
      [-9, 5],
      [4, 33],
      [250, 33],
      [265, 21],
      [263, -23],
      [0, -23],
    ],
    0,
    29,
    cobalt,
    paint,
    5,
    silver,
    steel,
  );
  tube(-15, 3, 26, "202d3f", steel, 5);
  slab(
    [
      [-19, 22],
      [-16, 32],
      [-6, 33],
      [1, 25],
    ],
    0,
    41,
    midnight,
    steel,
    2,
    grey,
  );
  box(0, 32, -11, 41, 1, 6, "12141b", rubber);
  for (const d of [-1, 1]) {
    const face = d * 30;
    slab(
      [
        [6, 20],
        [29, 30],
        [237, 30],
        [253, 16],
        [245, -18],
        [26, -18],
        [6, -8],
      ],
      face,
      2.7,
      midnight,
      steel,
      1.7,
      brass,
      gold,
    );
    slab(
      [
        [14, 15],
        [31, 27],
        [239, 27],
        [248, 14],
        [241, -14],
        [30, -15],
        [14, -7],
      ],
      face,
      3.1,
      "ffffff",
      skin.pattern,
      1,
      ice,
      steel,
      [0.33, 0.22, 1, 0.68],
    );
    slab(
      [
        [100, -18],
        [104, 17],
        [130, 29],
        [243, 29],
        [258, 14],
        [258, -51],
        [246, -60],
        [170, -72],
        [149, -49],
      ],
      d * 33.3,
      2,
      "ffffff",
      skin.pattern,
      1.6,
      brass,
      gold,
    );
    line(
      d,
      35.3,
      [
        [168, -75],
        [251, -63],
      ],
      1.55,
      cyan,
      mat.pulse,
    );
    line(
      d,
      36,
      [
        [130, 28],
        [230, 28],
      ],
      1.4,
      ice,
      steel,
    );
    line(
      d,
      33,
      [
        [4, -12],
        [20, -21],
        [87, -21],
      ],
      1.5,
      cyan,
      mat.pulse,
    );
    pin(d, 33, 5, 7, 5);
    pin(d, 36, -18, 253, 4);
    pin(d, 28, -31, 82, 6);
    pin(d, 28, -33, 130, 3);
    pin(d, 34, 19, 37, 3);
    stamp(d, 27.25, -37, 41, 52, 13, 1);
    stamp(d, 33.3, 8, 65, 43, 11, 4);
    line(
      d,
      30,
      [
        [82, -32],
        [67, -39],
      ],
      3,
      black,
      steel,
    );
    rod([27 * d, -27, 80], [29 * d, -27, 80], 1.6, "fa5423", mat.pulse);
    box(d * 37, 22, -12, 9, 12, 17, black, rubber);
  }
  // Scalloped handguard. The louvres pass above a recessed inner sleeve.
  tube(252, 535, 22, black, rubber, 0);
  tube(250, 292, 35, grey, steel);
  tube(272, 281, 36, brass, gold);
  for (let z = 255; z <= 287; z += 6) tube(z, z + 2, 36.4, black, rubber);
  slab(
    [
      [284, -16],
      [298, 30],
      [516, 28],
      [521, -26],
      [306, -35],
    ],
    0,
    28,
    "1b3564",
    paint,
    8,
    midnight,
    steel,
  );
  for (const d of [-1, 1]) {
    slab(
      [
        [292, 16],
        [307, 30],
        [511, 28],
        [519, 15],
        [506, -13],
        [299, -20],
      ],
      28 * d,
      3.5,
      "ffffff",
      skin.pattern,
      2.2,
      brass,
      gold,
      [0.34, 0.2, 0.987, 0.72],
    );
    for (let j = 0; j < 8; j++) {
      const z = 307 + 25 * j;
      slab(
        [
          [z, 16],
          [z + 4, 23],
          [z + 22, 23],
          [z + 18, 16],
        ],
        d * 32,
        1.4,
        "080b11",
        rubber,
        0.84,
        grey,
        steel,
      );
      slab(
        [
          [z, -6],
          [z + 3, 0],
          [z + 20, 0],
          [z + 15, -9],
          [z, -9],
        ],
        d * 32,
        1.6,
        "05090e",
        rubber,
        0.86,
        "52617a",
        steel,
      );
      line(
        d,
        33.5,
        [
          [z + 3, -6],
          [z + 14, -6],
        ],
        1.1,
        cyan,
        mat.pulse,
      );
      box(d * 27, -26, z + 7, 7, 12, 15, j % 3 === 0 ? silver : grey, steel, -0.28);
    }
    line(
      d,
      34,
      [
        [301, 4],
        [334, 10],
        [402, 8],
        [485, 10],
        [508, 5],
      ],
      1.8,
      cyan,
      mat.pulse,
      7,
    );
    line(
      d,
      30,
      [
        [300, -17],
        [504, -14],
      ],
      2.2,
      brass,
      gold,
    );
    for (let z of [296, 509]) pin(d, 32, 2, z, 4);
  }
  box(0, -34, 396, 37, 9, 206, black, steel);
  rail(-7, 254, 36);
  rail(295, 518, 33);
  for (let z = 306; z < 511; z += 13) box(0, -41, z, 41, 7, 8, "303944", steel);
  for (const d of [-1, 1]) {
    line(
      d,
      21,
      [
        [0, 32],
        [242, 32],
      ],
      1.9,
      brass,
      gold,
    );
    line(
      d,
      20,
      [
        [296, 29],
        [505, 29],
      ],
      1.3,
      cyan,
      mat.pulse,
    );
  }
  // Front post and slotted muzzle with milled rings.
  tube(513, 718, 12, "454e5c");
  tube(511, 528, 34, cobalt, paint);
  tube(517, 525, 34.5, brass, gold);
  tube(528, 538, 21, black);
  tube(562, 636, 14, "232e3e");
  tube(634, 652, 16, "91a7ba");
  for (let z of [543, 573, 613, 646])
    tube(z, z + 3, 16.8, z === 613 ? cyan : brass, z === 613 ? mat.pulse : gold);
  slab(
    [
      [523, 7],
      [551, 62],
      [566, 66],
      [539, 7],
    ],
    0,
    8,
    "455163",
    steel,
    3,
  );
  slab(
    [
      [552, 60],
      [566, 62],
      [581, 9],
      [566, 9],
    ],
    0,
    8,
    grey,
    steel,
    3,
  );
  tube(558, 578, 18, black);
  box(0, 61, 559, 34, 10, 16, grey, steel);
  for (const d of [-1, 1]) {
    box(13 * d, 72, 559, 5, 18, 16, "15202a", steel, 0, 0, -d * 0.13);
    pin(d, 9, 57, 557, 4);
  }
  box(0, 70, 558, 4, 12, 4, cyan, mat.pulse);
  tube(656, 722, 17, black);
  tube(657, 665, 20, "555e69");
  tube(666, 669, 19, brass, gold);
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8;
    rod([17 * Math.cos(a), 17 * Math.sin(a), 678], [17 * Math.cos(a), 17 * Math.sin(a), 711], 3, grey);
  }
  tube(714, 719, 20, "4c5562");
  tube(719, 721, 20, brass, gold);
  tube(721, 722.4, 17, black, rubber);
  tube(722.4, 722.8, 11, "030509", rubber);
}

// A separate, slightly curved magazine drops out as a single part on reload.
function carbineMagazine(s, skin) {
  const { slab, line, pin, stamp } = metalwork(s);
  const outline = [
    [-42, 8],
    [39, 8],
    [41, -83],
    [49, -134],
    [62, -177],
    [-20, -198],
    [-35, -139],
    [-42, -80],
  ];
  slab(outline, 0, 21, "253449", mat.blued, 4, "6c8093");
  slab(
    [
      [-24, -196],
      [60, -175],
      [65, -187],
      [-20, -208],
    ],
    0,
    23,
    "141a21",
    mat.rubber,
    2,
    "566174",
    mat.blued,
  );
  slab(
    [
      [-26, -188],
      [58, -168],
      [62, -177],
      [-24, -198],
    ],
    0,
    22,
    "154887",
    mat.lacquer,
    2,
    "dba862",
    mat.gold,
  );
  for (const d of [-1, 1]) {
    for (let j = -1; j < 2; j++) {
      const b = j * 22;
      line(
        d,
        21,
        [
          [b, -32],
          [b + 1, -94],
          [b + 7, -135],
          [b + 17, -178 + j * 6],
        ],
        6.6,
        "10161f",
        mat.rubber,
      );
      line(
        d,
        23.7,
        [
          [b, -32],
          [b + 1, -94],
          [b + 7, -135],
          [b + 17, -178 + j * 6],
        ],
        5.1,
        "384e69",
        mat.blued,
      );
      line(
        d,
        28,
        [
          [b + 1, -70],
          [b + 2, -94],
          [b + 9, -135],
          [b + 18, -172 + j * 6],
        ],
        1,
        j ? "8ba1b2" : skin.lamp,
        j ? mat.blued : mat.pulse,
      );
    }
    slab(
      [
        [-36, -54],
        [40, -46],
        [41, -66],
        [-36, -74],
      ],
      25 * d,
      3.6,
      "112139",
      mat.lacquer,
      1.5,
      skin.rim,
      mat.gold,
    );
    stamp(d, 29, -61, 3, 45, 10, 5);
    for (let i = 0; i < 4; i++) {
      const z = -12 + i * 17;
      line(
        d,
        27,
        [
          [z, -177 + i * 4],
          [z + 10, -174 + i * 4],
        ],
        1.5,
        i === 0 ? skin.lamp : "c99149",
        i === 0 ? mat.pulse : mat.gold,
      );
    }
    pin(d, 22, -128, -23, 3.2);
  }
}

// The sight really is hollow. All rings, the front post and the aiming dot
// share the same optical axis. The inner edges remain dark against bright sky.
function carbineOptic(s, skin) {
  const { m, rod, slab, pin, stamp, box } = metalwork(s);
  const blue = "173569",
    metal = mat.blued,
    dark = "161b22",
    gold = mat.gold;
  const axis = at(m, 0, 96, 132);
  const ring = opticTube(s, axis);
  slab(
    [
      [53, 38],
      [177, 38],
      [161, 68],
      [75, 68],
    ],
    0,
    33,
    dark,
    metal,
    3,
    "677482",
  );
  slab(
    [
      [63, 48],
      [172, 48],
      [167, 59],
      [72, 59],
    ],
    0,
    34,
    blue,
    mat.lacquer,
    1.4,
    skin.rim,
    gold,
  );
  for (const d of [-1, 1]) {
    pin(d, 36, 54, 82, 5);
    pin(d, 36, 54, 152, 5);
    stamp(d, 34.6, 54, 119, 42, 10, 7);
  }
  // Recess the lamp strip below the clear aperture, facing the player.
  slab(
    [
      [48, 41],
      [72, 41],
      [72, 55],
      [50, 55],
    ],
    0,
    31,
    "2d3747",
    metal,
    2,
    skin.rim,
    gold,
  );
  box(0, 47.6, 48.2, 54, 10, 4, "080d17", mat.rubber);
  for (let j = 0; j < 6; j++) box((j - 2.5) * 8.5, 47.6, 46, 6.45, 6.1, 1.5, "163944", metal, 0, 0, -0.17);
  ring(-59, 48, 39, 6, blue, mat.lacquer);
  ring(-66, -41, 44, 9, "252c3b");
  ring(-68, -66, 42, 3, skin.rim, gold);
  ring(-69, -67, 39, 3.2, "586477");
  ring(-69.4, -68.4, 36, 0.84, skin.lamp, mat.pulse);
  ring(-42, -39, 41, 3, skin.rim, gold);
  ring(28, 48, 43, 5, "172949");
  ring(33, 37, 43.5, 4, skin.rim, gold);
  ring(45, 50, 41, 4.8, dark);
  for (let j = 0; j < 36; j++) {
    const a = (j * TAU) / 36;
    s.box(
      at(axis, 0, 0, 0, 0, 0, a),
      0,
      44,
      -54,
      3,
      2.2,
      17,
      j % 3 ? "484e59" : skin.rim,
      j % 3 ? metal : gold,
    );
    if (j % 3 === 0) s.box(at(axis, 0, 0, 0, 0, 0, a), 0, 39, -69, 1.5, 3, 0.8, "ccd8e2", metal);
  }
  // Two knurled turret caps. Gold index line and flush battery cover.
  for (const d of [-1, 1]) {
    const part = (x, r, c, k = metal, n = 22) => rod([d * 24, 96, 128], [d * x, 96, 128], r, c, k, n);
    part(44, 20, "1d283b");
    part(47, 18, skin.rim, gold);
    part(55, 17, dark);
    part(56, 13, blue, mat.lacquer);
    part(56.6, 8, "030917");
    part(57, 6, skin.lamp, mat.pulse);
    for (let j = 0; j < 20; j++) {
      const a = (j * TAU) / 20;
      rod(
        [d * 47, 96 + 17 * Math.cos(a), 128 + 17 * Math.sin(a)],
        [d * 54, 96 + 17 * Math.cos(a), 128 + 17 * Math.sin(a)],
        1.1,
        "5e6775",
        metal,
        5,
      );
    }
    box(d * 39, 94, 149, 5, 4, 16, skin.lamp, mat.pulse);
  }
  for (let i = 0; i < 3; i++)
    rod(
      [0, 122, 128],
      [0, 136 + i * 4, 128],
      18 - i * 2,
      [dark, skin.rim, dark][i],
      i === 1 ? gold : metal,
      24,
    );
  box(0, 145, 128, 3, 1, 21, "d2d8de", metal);
}
