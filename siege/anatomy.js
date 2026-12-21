// Infected meshes are built once in joint space. Rings are ordered feet
// to crown, [height, radius X, radius Z, centre Z, centre X]. All folded
// surfaces share the same UV seam at the back, away from the sight line.
function grow(s, rows, color, kind, sides = 14, distort = null, smooth = 1) {
  const path = rows.map(([y, x, z = x, dz = 0, dx = 0]) => [y, x, z, dz, dx]);
  const bottom = path[0][0],
    height = path.at(-1)[0] - bottom;
  const count = (rows.length - 1) * smooth;
  const levels = Array.from({ length: count + 1 }, (_, i) =>
    smooth === 1 ? path[i] : smoothPath(path, i / count),
  );
  patchMesh(
    s,
    sides,
    count,
    (u, v) => {
      const [y, w, h, cz, cx] = levels[Math.round(v * count)];
      const a = TAU * (u - 0.5);
      const p = [cx + w * Math.sin(a), y, cz - h * Math.cos(a)];
      return distort ? distort(p, a, u, v) : [...p, u, 1 - (y - bottom) / height];
    },
    color,
    kind,
    true,
  );
}
// Oval plates, knuckles, muscles and inset joints. Keep poles and edges
// on the same normal field and chart rather than independent flat facets.
function nodeSkin(s, center, radii, color, kind, n = 12, rot = base) {
  const [rx, ry, rz] = radii;
  patchMesh(
    s,
    n,
    Math.max(5, Math.floor(n * 0.56)),
    (u, v) => {
      const a = (u - 0.5) * TAU,
        t = (v - 0.5) * 3.132,
        r = Math.cos(t);
      const p = vector(rot, rx * Math.sin(a) * r, ry * Math.sin(t), -rz * Math.cos(a) * r);
      return [center[0] + p[0], center[1] + p[1], center[2] + p[2], u, 1 - v];
    },
    color,
    kind,
    true,
  );
}
function prong(s, pts, r, c, k = mat.horn, flat = 0.81, n = 7, steps = 8) {
  const first = sub(pts[1], pts[0]);
  strand(s, pts, r, c, k, flat, n, steps, Math.abs(first[0]) > Math.abs(first[1]) ? [0, 1, 0] : [1, 0, 0]);
}
// Front of a cylindrical chart. Use orthographic mapping near the nose
// with a gentle turn into the temples, where the underlying hide takes over.
function faceChart(a) {
  const t = clamp(a, -PI / 2, PI / 2);
  return 0.5 + 0.405 * Math.sin(t) + (0.19 * t) / PI + 0.32 * (a - t);
}
function infectedHead(s, kind, far, masked, variant = 0) {
  const runner = kind === 1,
    acid = kind === 3,
    boss = kind === 4,
    armor = kind === 2 && masked;
  const bare = kind === 0 || (kind === 2 && !armor);
  const type =
    variant === 1
      ? mat.guard
      : variant === 2
        ? mat.scavenger
        : armor
          ? mat.rebreather
          : boss
            ? mat.tyrant
            : acid
              ? mat.cobra
              : runner
                ? mat.predator
                : mat.infected;
  const color = armor
    ? "fffbfa"
    : boss
      ? "ffe5db"
      : acid
        ? "e7fff6"
        : runner
          ? "ffe1db"
          : kind === 2
            ? "dbdae8"
            : "ebebef";
  const chin = runner || acid ? -0.166 : -0.143;
  const top = armor ? 0.164 : acid ? 0.131 : boss ? 0.147 : runner ? 0.148 : 0.133;
  const rows = [
    [chin - 0.003, 0.004, 0.008, -0.069],
    [chin + 0.008, 0.049, 0.056, -0.057],
    [chin + 0.033, 0.083, 0.093, -0.044],
    [-0.081, 0.096, 0.109, -0.034],
    [-0.052, 0.107, 0.113, -0.028],
    [-0.019, 0.111, 0.119, -0.023],
    [0.007, 0.121, 0.13, -0.012],
    [0.034, 0.127, 0.135, -0.004],
    [0.061, 0.126, 0.138, 0.003],
    [0.085, 0.129, 0.142, 0.004],
    [0.112, 0.129, 0.142, 0.011],
    [0.15, 0.115, 0.128, 0.017],
    [0.18, 0.082, 0.094, 0.019],
    [0.196, 0.049, 0.057, 0.021],
    [0.202, 0.002, 0.003, 0.023],
  ];
  const breadth =
    variant === 1
      ? 1.071
      : variant === 2
        ? 1.048
        : armor
          ? 1.235
          : boss
            ? 1.16
            : acid
              ? 1.105
              : runner
                ? 0.97
                : kind === 2
                  ? 1.085
                  : 1;
  const snout = runner || acid;
  const eyes = armor ? 0.214 : acid ? 0.194 : boss ? 0.266 : 0.249;
  const separation = acid ? 0.255 : boss ? 0.264 : 0.234;
  grow(
    s,
    rows,
    color,
    type,
    far ? 14 : 36,
    ([x, y, z], a) => {
      const u = faceChart(a),
        v = (top - y) / (top - chin),
        f = Math.max(0, Math.cos(a));
      const dx = Math.abs(u - 0.5);
      const relief = (x0, y0, w, h) => Math.exp(-(((dx - x0) / w) ** 2 + ((v - y0) / h) ** 2));
      // Brow planes cast their own shadow over the orbit. Project the mouth
      // onto a recessed palate, not onto a second set of geometric teeth.
      const eye = relief(separation, eyes, 0.104, 0.068);
      const brow = relief(0.209, eyes - 0.087 - (dx - 0.22) * 0.42, 0.195, 0.059);
      const cheek = relief(0.319, 0.388, 0.13, 0.095);
      const bone = relief(0.26, 0.39 + 0.43 * (dx - 0.22), 0.156, 0.067);
      let lift = 0.023 * brow - 0.016 * eye + 0.017 * cheek + 0.012 * bone;
      lift += 0.022 * relief(0, 0.307, 0.055, 0.181);
      let width = 1;
      if (armor) {
        lift += 0.031 * relief(0, 0.39, 0.094, 0.16) + 0.054 * relief(0, 0.751, 0.257, 0.214);
        lift += 0.017 * relief(0.32, 0.559, 0.124, 0.212);
        z -= 0.028 * f;
      } else {
        const tip = acid ? 0.389 : runner ? 0.43 : boss ? 0.449 : 0.498;
        lift += (bare ? 0.042 : 0.053) * relief(0, tip, 0.081, 0.071);
        lift += 0.016 * relief(0.084, tip + 0.013, 0.048, 0.051);
        lift -= 0.009 * relief(0.057, tip + 0.051, 0.025, 0.022);
        lift -= 0.012 * relief(0.291, 0.576, 0.076, 0.123);
        lift += 0.013 * relief(0.176, 0.543 + (dx - 0.156) * 1.17, 0.062, 0.11);
        if (snout) {
          lift += 0.028 * relief(0, 0.513, 0.193, 0.063) + 0.031 * relief(0.176, 0.634, 0.055, 0.165);
          lift -= 0.054 * relief(0, 0.705, 0.123, 0.126);
          lift += 0.009 * relief(0, 0.946, 0.146, 0.043);
          width += (acid ? 0.229 : 0.102) * relief(0.43, 0.441, 0.152, 0.171);
        } else {
          lift += 0.014 * relief(0, 0.593, 0.157, 0.037) + 0.013 * relief(0, 0.787, 0.174, 0.039);
          lift -= 0.011 * relief(0, 0.688, 0.157, 0.054);
          lift += 0.011 * relief(0, 0.883, 0.118, 0.093);
        }
      }
      const jaw = (boss ? 0.126 : armor ? 0.112 : 0.04) * relief(0.43, 0.759, 0.21, 0.24);
      return [x * breadth * (width + jaw), y, z * (armor ? 1.15 : boss ? 1.09 : 1) - f * lift, u, v];
    },
    far ? 1 : 2,
  );
  for (const d of [-1, 1]) {
    if (variant === 2) {
      if (far) continue;
      prong(
        s,
        [
          [0.095 * d, -0.074, -0.044, 0.76],
          [0.135 * d, 0.018, 0.003, 0.97],
          [0.128 * d, 0.087, 0.04, 0.9],
          [0.037 * d, 0.172, 0.066, 0.64],
        ],
        0.043,
        "4d4344",
        mat.twill,
      );
    } else if (armor) {
      // Filters curve around the jaw. The intake grille is in the face chart.
      nodeSkin(s, [d * 0.143, 0.024, 0.013], [0.046, 0.086, 0.098], "b9bec6", mat.shell, far ? 7 : 15);
      if (!far) {
        nodeSkin(s, [d * 0.119, -0.066, -0.109], [0.047, 0.056, 0.052], "e5d9c5", mat.shell, 14);
        prong(
          s,
          [
            [d * 0.136, -0.083, -0.127, 0.89],
            [d * 0.153, -0.058, -0.082, 1],
            [d * 0.158, 0.029, -0.044, 0.84],
            [d * 0.122, 0.085, 0.027, 0.91],
          ],
          0.013,
          "87653a",
          mat.shell,
        );
      }
    } else if (bare) {
      if (far) continue;
      nodeSkin(s, [d * 0.123, 0.012, 0.002], [0.023, 0.045, 0.024], "c6b2ac", mat.hide, 11);
      nodeSkin(s, [d * 0.137, 0.014, -0.013], [0.008, 0.019, 0.009], "76443a", mat.hide, 9);
    } else if (acid) {
      for (let j = 0; j < (far ? 1 : 3); j++) {
        const y = 0.049 - 0.044 * j;
        prong(
          s,
          [
            [d * 0.114, y + 0.022, -0.068, 0.48],
            [d * 0.159, y + 0.023, -0.016, 1],
            [d * 0.196, y + 0.049, 0.051, 0.71],
            [d * 0.201, y + 0.098, 0.132, 0.006],
          ],
          0.036,
          "559280",
          mat.horn,
          0.56,
          far ? 5 : 8,
          far ? 4 : 8,
        );
      }
    } else {
      const col = boss ? "99716b" : "ca9c85";
      prong(
        s,
        [
          [d * 0.071, 0.104, 0.024, 1],
          [d * 0.131, 0.147, 0.076, 0.94],
          [d * (boss ? 0.21 : 0.128), boss ? 0.241 : 0.185, 0.179, 0.49],
          [d * (boss ? 0.256 : 0.072), boss ? 0.35 : 0.29, 0.27, 0.007],
        ],
        boss ? 0.067 : 0.044,
        col,
        mat.horn,
        0.87,
        far ? 5 : 10,
        far ? 5 : 12,
      );
      if (far) continue;
      for (let j = 0; j < (boss ? 3 : 2); j++) {
        const h = 0.048 * j;
        prong(
          s,
          [
            [d * 0.082, 0.008 + h, -0.083, 0.18],
            [d * 0.13, 0.018 + h, -0.017, 1],
            [d * 0.143, 0.042 + h, 0.081, 0.87],
            [d * (boss ? 0.214 : 0.174), 0.112 + h, 0.182, 0.014],
          ],
          boss ? 0.038 : 0.027,
          col,
          mat.horn,
          0.56,
        );
      }
    }
  }
}

// Contours follow the large features on each individual panel. The clean
// chart across the ribs leaves the strap, zipper and luminous organs intact.
function infectedTrunk(s, id, far, variant = 0) {
  const worker = id === 0,
    runner = id === 1,
    tank = id === 2,
    acid = id === 3,
    boss = id === 4;
  const armored = tank || boss;
  const coat =
    variant === 1
      ? mat.patrolCoat
      : variant === 2
        ? mat.cowl
        : [mat.fieldJacket, mat.rescueSuit, mat.cuirass, mat.venom, mat.caldera][id];
  const dye = variant ? "fcfcff" : ["f2ebe6", "ffead4", "f1f5ff", "daf7e7", "ffe5dd"][id];
  const fat = [1, 0.934, 1.091, 1.01, 1.307][id],
    deep = [1, 0.932, 1.112, 1.078, 1.29][id];
  const rings = [
    [-0.034, 0.173, 0.112],
    [0.003, 0.189, 0.125],
    [0.059, 0.182, 0.119],
    [0.092, 0.19, 0.133],
    [0.136, 0.183, 0.13],
    [0.212, 0.168, 0.122, 0.001],
    [0.278, 0.186, 0.143, -0.004],
    [0.335, 0.203, 0.151, -0.008],
    [0.394, 0.221, 0.157, -0.013],
    [0.448, 0.232, 0.157, -0.012],
    [0.493, 0.235, 0.142, -0.003],
    [0.528, 0.22, 0.12, 0.003],
    [0.552, 0.184, 0.106, 0.008],
    [0.574, 0.132, 0.096, 0.004],
    [0.593, 0.081, 0.074, -0.011],
  ];
  grow(
    s,
    rings,
    dye,
    coat,
    far ? 14 : 32,
    ([x, y, z], a, u, v) => {
      const f = Math.cos(a),
        side = Math.sin(a),
        front = clamp(f),
        back = clamp(-f);
      const tx = faceChart(a),
        ty = (0.575 - y) / 0.548;
      const dx = Math.abs(tx - 0.5);
      const wave = (peak, rad) => Math.exp(-(((y - peak) / rad) ** 2));
      const oval = (X, Y, w, h) => Math.exp(-(((dx - X) / w) ** 2 + ((ty - Y) / h) ** 2));
      const ribs = 0.024 * oval(0.219, 0.302, 0.173, 0.157) - 0.009 * oval(0, 0.27, 0.068, 0.191);
      let lift = ribs;
      if (worker || runner) {
        const crease = 0.0041 * Math.sin(68 * y + Math.sin(a * 4) * 1.48) + 0.0021 * Math.sin(127 * y - 6 * a);
        const gather = wave(0.139, 0.133) * 0.77 + 0.42 * wave(0.318, 0.147);
        x += side * crease * gather;
        z -= f * crease * gather;
        if (worker) {
          const strap = tx - 0.108 - 0.568 * ty;
          lift += 0.013 * Math.exp(-((strap / 0.082) ** 4)) + 0.018 * oval(0.259, 0.635, 0.127, 0.104);
          lift += 0.021 * oval(0.328, 0.26, 0.162, 0.192) * (x > 0 ? 1 : 0);
        } else {
          const edge = dx - 0.246 + 0.336 * ty;
          lift += 0.018 * Math.exp(-((edge / 0.04) ** 2)) * clamp((0.774 - ty) * 6);
        }
      }
      if (tank) {
        const d = ty - 0.576 * dx;
        lift += 0.022 * oval(0, 0.243, 0.288, 0.14) + 0.023 * oval(0.139, 0.531, 0.22, 0.175);
        lift += 0.011 * Math.cos((d - 0.199) * 23.5) * wave(0.345, 0.24);
      }
      if (acid || boss) {
        // Convex under the highlight, undercut around the surrounding ridges.
        lift += (boss ? 0.118 : 0.108) * oval(0, 0.266, 0.153, 0.185) + 0.021 * oval(0, 0.51, 0.05, 0.342);
        lift += 0.013 * wave(0.293, 0.195) * Math.sin(37 * (ty + dx * 0.59)) * clamp(dx * 5);
      }
      z -= front * lift;
      z += back * (0.027 * wave(0.417, 0.158) + 0.012 * wave(0.552, 0.106));
      const folds = wave(0.074, 0.031) * 0.146 + wave(0.551, 0.043) * 0.146;
      const shadeK = (0.98 - folds - 0.24 * wave(0.47, 0.107) * side * side) * (0.86 + 0.14 * front);
      return [x * fat, y, z * deep, tx, ty, shade(dye, shadeK)];
    },
    far ? 1 : 2,
  );
  const neck = worker ? mat.hide : runner ? mat.hide : tank ? mat.shell : mat.horn;
  const neckColor = ["bfb1ad", "ab5148", "8694a6", "398278", "51383c"][id];
  grow(
    s,
    [
      [0.494, 0.093, 0.081],
      [0.553, 0.118, 0.101, -0.021],
      [0.609, 0.106, 0.083, -0.045],
      [0.668, 0.092, 0.078, -0.078],
      [0.719, 0.076, 0.066, -0.092],
    ],
    neckColor,
    neck,
    far ? 9 : 19,
  );
  if (worker || runner || tank) {
    const hue =
      variant === 2 ? "423940" : variant === 1 ? "38465d" : tank ? "5f6f81" : runner ? "be6724" : "998978";
    grow(
      s,
      [
        [0.536, 0.143, 0.111],
        [0.557, 0.14, 0.117],
        [0.584, 0.126, 0.117, -0.016],
        [0.614, 0.139, 0.134, -0.016],
        [0.621, 0.128, 0.126, -0.016],
      ],
      hue,
      tank ? mat.shell : mat.twill,
      far ? 12 : 26,
      ([x, y, z], a, u, v) => [
        x,
        y - Math.max(0, Math.cos(a)) ** 4 * (runner ? 0.127 : 0.075) * v,
        z,
        u,
        1 - v,
      ],
    );
  }
  if (variant === 2)
    grow(
      s,
      [
        [0.484, 0.112, 0.096, -0.059],
        [0.527, 0.151, 0.143, -0.043],
        [0.591, 0.126, 0.12, -0.059],
        [0.624, 0.115, 0.099, -0.068],
      ],
      "605667",
      mat.twill,
      far ? 12 : 23,
      ([x, y, z], a, u, v) => [x, y + 0.024 * Math.sin(a * 2 - 0.4), z, u, 1 - v],
    );
  // Cinched webbing at the waist, padded tumbler at the collar, a
  // continuous muscular back under the spines. No rectangular overlays.
  if (!acid && !boss) {
    grow(
      s,
      [
        [0.009, 0.192, 0.136],
        [0.016, 0.197, 0.143],
        [0.059, 0.198, 0.145],
        [0.069, 0.191, 0.137],
      ],
      tank ? "424753" : "625043",
      mat.twill,
      far ? 10 : 20,
      ([x, y, z], a, u, v) => [x * fat, y + 0.013 * Math.sin(a + 0.4), z * deep, u, 1 - v],
    );
    if (!far && !variant) {
      const m = at(base, 0, 0.045, -0.145 * deep, -0.02);
      s.oval(m, 0, 0, 0, 0.051, 0.029, 0.013, "8a7654", mat.metal, 14);
      s.oval(m, 0, 0, -0.008, 0.04, 0.02, 0.011, "33343b", mat.graphite, 14);
      s.rod(m, [-0.033, 0.002, -0.018], [0.031, 0.002, -0.018], 0.003, 0.003, "b99766", mat.metal, 6);
    }
  }
  if (worker) {
    // The growth emerges only through the torn side of the shirt.
    nodeSkin(s, [0.198, 0.496, 0.019], [0.102, 0.105, 0.111], "69514b", mat.horn, far ? 7 : 14);
    for (let j = 0; j < (far ? 3 : 5); j++) {
      const f = j / 4;
      prong(
        s,
        [
          [0.14 + 0.047 * f, 0.436, 0.05 * f, 0.94],
          [0.186 + 0.068 * f, 0.529 - 0.037 * f, 0.034 + 0.036 * f, 0.88],
          [0.199 + 0.124 * f, 0.632 - 0.11 * f, 0.07 + 0.073 * f, 0.48],
          [0.175 + 0.205 * f, 0.726 - 0.151 * f, 0.167 + 0.065 * f, 0.02],
        ],
        0.042,
        "c6a782",
        mat.horn,
        0.61,
        far ? 5 : 8,
        far ? 4 : 9,
      );
    }
    if (!far)
      for (let j = 0; j < 3; j++) {
        const y = 0.38 + 0.052 * j;
        prong(
          s,
          [
            [0.124 + j * 0.009, y, -0.172, 0.031],
            [0.16, y + 0.014, -0.138, 0.56],
            [0.202, y + 0.035, -0.104, 0.86],
            [0.229, y + 0.073, -0.006, 0.19],
          ],
          0.019,
          "b79a7a",
          mat.horn,
        );
      }
  } else if (runner) {
    for (let j = 0; j < (far ? 3 : 6); j++) {
      const y = 0.551 - j * 0.054;
      prong(
        s,
        [
          [0, y, 0.089, 1.13],
          [0.008, y + 0.061, 0.184, 1],
          [0.005, y + 0.124 - j * 0.012, 0.247, 0.58],
          [0, y + 0.207 - j * 0.024, 0.36 - j * 0.018, 0.008],
        ],
        0.042,
        "cb8466",
        mat.horn,
        0.69,
        far ? 4 : 8,
        far ? 4 : 7,
      );
    }
    for (const d of [-1, 1]) {
      for (let j = 0; j < (far ? 1 : 3); j++) {
        const x = 0.129 + 0.04 * j;
        prong(
          s,
          [
            [d * x, 0.397, 0.015, 0.9],
            [d * (x + 0.037), 0.49, 0.084, 0.98],
            [d * (x + 0.065), 0.582 - 0.039 * j, 0.194, 0.69],
            [d * (x + 0.115), 0.683 - 0.062 * j, 0.287, 0.014],
          ],
          0.044,
          "dc9475",
          mat.horn,
          0.6,
          far ? 4 : 8,
          far ? 4 : 8,
        );
      }
    }
  } else if (tank) {
    for (const d of [-1, 1]) {
      prong(
        s,
        [
          [d * 0.091, 0.441, 0.074, 1],
          [d * 0.121, 0.582, 0.009, 0.97],
          [d * 0.141, 0.607, -0.075, 0.61],
          [d * 0.163, 0.59, -0.117, 0.015],
        ],
        0.068,
        "a2afc4",
        mat.shell,
        0.62,
      );
      if (far) continue;
      for (let j = 0; j < 3; j++)
        nodeSkin(
          s,
          [d * 0.131, 0.235 + 0.09 * j, 0.119],
          [0.11, 0.078, 0.064],
          "a2aab8",
          mat.shell,
          10,
          at(base, 0, 0, 0, -0.21, d * 0.29, d * 0.3),
        );
    }
  } else {
    const col = boss ? "62484c" : "39736f";
    for (const d of [-1, 1]) {
      for (let j = 0; j < (far ? 2 : 4); j++) {
        const h = 0.532 - 0.108 * j;
        const reach = boss ? 0.28 : 0.203;
        prong(
          s,
          [
            [d * 0.019, h - 0.077, 0.132, 0.58],
            [d * 0.122, h - 0.039, reach, 0.95],
            [d * 0.21, h + 0.03, 0.148, 0.73],
            [d * 0.244, h + 0.097, 0.081, 0.007],
          ],
          0.056,
          col,
          mat.horn,
          0.66,
          far ? 5 : 8,
          far ? 4 : 7,
        );
      }
    }
  }
}

// One small indexed Blender mesh shared by the bracers, greaves and
// pauldrons. Only decode it once. See tools/forge.py for the authoring scene.
function appendGuard(s) {
  const bytes = Uint8Array.from(atob(guardData), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const count = view.getUint16(0, true);
  const finishes = [mat.impactPlate, mat.blued, mat.shell, mat.pulse, mat.rubber];
  const colors = ["c2c9d7", "385166", "d0ced7", "ff8018", "222834"];
  const start = s.data.length / 12;
  let pos = 2;
  for (let i = 0; i < count; i++, pos += 12) {
    const id = bytes[pos + 11];
    const xyz = [0, 2, 4].map((n) => view.getInt16(pos + n, true) / 10000);
    const normal = [6, 7, 8].map((n) => view.getInt8(pos + n) / 127);
    s.vertex(xyz, normal, colors[id], bytes[pos + 9] / 255, bytes[pos + 10] / 255, finishes[id]);
  }
  for (; pos < bytes.length; pos += 2) s.indices.push(start + view.getUint16(pos, true));
}

// Transverse rings keep the shifting folds intact as the upper arm swings.
function infectedArm(s, id) {
  const tone = ["c4afa3", "da6551", "6a635c", "4f7a71", "70504e"][id];
  const scale = [0.98, 0.89, 1.1, 1.05, 1.44][id];
  const jacket = id < 2,
    tank = id === 2,
    acid = id === 3,
    boss = id === 4;
  const material = tank ? mat.ripstop : jacket ? mat.hide : mat.scales;
  grow(
    s,
    [
      [-0.367, 0.018, 0.034],
      [-0.338, 0.056, 0.064],
      [-0.306, 0.063, 0.068],
      [-0.264, 0.062, 0.064],
      [-0.206, 0.074, 0.077, -0.01],
      [-0.149, 0.084, 0.088, 0.002],
      [-0.101, 0.08, 0.082, 0.007],
      [-0.073, 0.087, 0.085],
      [-0.021, 0.101, 0.102],
      [0.036, 0.092, 0.089],
      [0.071, 0.061, 0.062],
      [0.078, 0.012, 0.01],
    ],
    tone,
    material,
    14,
    ([x, y, z], a, u, v) => [
      x * scale,
      y,
      z * scale,
      u,
      1 - v,
      shade(tone, 0.93 + 0.094 * Math.sin(a * 3 + v * 1.44)),
    ],
  );
  if (jacket) {
    const suit = id === 1;
    const color = suit ? "ff8f35" : "c3b9b1";
    grow(
      s,
      [
        [-0.238, 0.089, 0.1],
        [-0.213, 0.093, 0.102],
        [-0.182, 0.087, 0.089],
        [-0.157, 0.094, 0.101],
        [-0.128, 0.088, 0.092],
        [-0.102, 0.096, 0.103],
        [-0.065, 0.096, 0.104],
        [0.001, 0.109, 0.114],
        [0.042, 0.093, 0.108],
        [0.078, 0.069, 0.081],
        [0.094, 0.025, 0.022],
        [0.096, 0.004, 0.004],
      ],
      color,
      mat.twill,
      20,
      ([x, y, z], a, u, v) => {
        const roll = 0.006 * Math.sin(53 * y + 2.18 * Math.sin(a * 3)) + 0.003 * Math.cos(a * 6);
        const cut =
          (1 - v) ** 5 * (0.021 * Math.sin(a * 7 + 0.4) + 0.017 * Math.cos(a * 4) + 0.012 * Math.cos(a));
        const band = Math.exp(-(((y + 0.122 + 0.018 * Math.sin(a)) / 0.017) ** 4));
        const c = suit ? "ddccaf" : "af4538";
        return [
          (x + Math.sin(a) * roll) * scale,
          y + cut,
          (z - Math.cos(a) * roll) * scale,
          u,
          1 - v,
          rgb(color).map((k, i) => mix(k, rgb(c)[i], band) * (0.93 + roll * 9)),
        ];
      },
      2,
    );
    for (let j = 0; j < 3; j++) {
      const a = (TAU * j) / 3 + 0.47;
      prong(
        s,
        [
          [0.073 * Math.sin(a), -0.177, -0.084 * Math.cos(a), 1],
          [0.087 * Math.sin(a + 0.14), -0.226, -0.093 * Math.cos(a + 0.14), 0.65],
          [0.095 * Math.sin(a + 0.22), -0.278 + j * 0.009, -0.095 * Math.cos(a + 0.22), 0.023],
        ],
        0.019,
        color,
        mat.twill,
        0.35,
        5,
        4,
      );
    }
  } else if (tank) {
    grow(
      s,
      [
        [-0.185, 0.113, 0.13],
        [-0.175, 0.132, 0.146],
        [-0.143, 0.128, 0.147],
        [-0.08, 0.14, 0.156],
        [-0.026, 0.147, 0.169],
        [0.036, 0.146, 0.153],
        [0.088, 0.12, 0.124],
        [0.119, 0.069, 0.082],
        [0.126, 0.004, 0.004],
      ],
      "cfcddb",
      mat.shell,
      20,
      ([x, y, z], a, u, v) => [x, y + 0.029 * Math.cos(2 * a) * (1 - v), z, u, 1 - v],
      2,
    );
    for (const h of [-0.15, -0.084]) {
      grow(
        s,
        [
          [h - 0.011, 0.129, 0.146],
          [h, 0.137, 0.16],
          [h + 0.014, 0.133, 0.158],
          [h + 0.02, 0.129, 0.151],
        ],
        h < -0.1 ? "ac7f4c" : "50505a",
        h < -0.1 ? mat.metal : mat.shell,
        18,
        ([x, y, z], a, u, v) => [x, y + 0.024 * Math.cos(2 * a), z, u, 1 - v],
      );
    }
  } else {
    nodeSkin(
      s,
      [0, -0.028, 0],
      boss ? [0.16, 0.163, 0.171] : [0.109, 0.114, 0.123],
      boss ? "67464b" : "4d8783",
      mat.horn,
      14,
    );
    for (let j = 0; j < 3; j++)
      for (const d of [-1, 1]) {
        const y = -0.046 - 0.059 * j;
        prong(
          s,
          [
            [d * 0.014, y - 0.108, -0.065, 0.1],
            [d * 0.071 * scale, y - 0.04, -0.067, 0.85],
            [d * 0.092 * scale, y + 0.009, -0.022, 1],
            [d * 0.103 * scale, y + 0.094, 0.08, 0.009],
          ],
          0.034 * scale,
          boss ? "826266" : "668577",
          mat.horn,
          0.63,
          7,
          7,
        );
      }
  }
}

function infectedElbow(s, id) {
  const wide = [0.98, 0.94, 1.23, 1.06, 1.69][id];
  const color = ["d0c0bb", "df785e", "777b8b", "478687", "583d47"][id];
  const matId = id === 2 ? mat.shell : id >= 3 ? mat.scales : mat.hide;
  grow(
    s,
    [
      [-0.288, 0.036, 0.036],
      [-0.256, 0.046, 0.04],
      [-0.222, 0.046, 0.049],
      [-0.179, 0.052, 0.057],
      [-0.124, 0.065, 0.068],
      [-0.092, 0.073, 0.072],
      [-0.051, 0.069, 0.064],
      [0.001, 0.056, 0.061],
      [0.036, 0.045, 0.042],
      [0.049, 0.009, 0.006],
    ],
    color,
    matId,
    16,
    ([x, y, z], a, u, v) => {
      const tendon = 0.0036 * Math.sin(a * 5 + 0.6 * Math.sin(y * 14)) * (id === 2 ? 0.18 : 1);
      return [(x + Math.sin(a) * tendon) * wide, y, (z - Math.cos(a) * tendon) * wide, u, 1 - v];
    },
    2,
  );
  if (id < 2) {
    // A spiral cuff, separate from the skin so the wrap has a frayed lip.
    grow(
      s,
      [
        [-0.229, 0.046, 0.051],
        [-0.22, 0.052, 0.056],
        [-0.178, 0.056, 0.062],
        [-0.148, 0.064, 0.066],
        [-0.113, 0.072, 0.074],
        [-0.106, 0.066, 0.068],
      ],
      id ? "e8b791" : "f2e6d7",
      mat.wrapping,
      14,
      ([x, y, z], a, u, v) => {
        const edge = Math.sin(a + 0.82) * 0.018 + Math.sin(4 * a + v * 11) * 0.002;
        return [x, y + edge, z, u, 1 - v];
      },
    );
  }
  if (id === 2) {
    grow(
      s,
      [
        [-0.249, 0.058, 0.063],
        [-0.236, 0.073, 0.067],
        [-0.191, 0.074, 0.082],
        [-0.169, 0.065, 0.071],
      ],
      "c4a383",
      mat.shell,
      16,
    );
    for (let i = 0; i < 2; i++) {
      const y = -0.08 + 0.061 * i;
      nodeSkin(s, [0, y, -0.061], [0.084, 0.065, 0.052], "bfc5d5", mat.shell, 12, at(base, 0, 0, 0, 0.31));
    }
  } else {
    const beast = id >= 3;
    for (const d of [-1, 1]) {
      const ridges = beast ? 3 : 1;
      for (let i = 0; i < ridges; i++) {
        const y = -0.201 + 0.068 * i;
        const radius = beast ? 0.029 : 0.012;
        prong(
          s,
          [
            [d * 0.02 * wide, y - 0.047, -0.032, 0.03],
            [d * 0.041 * wide, y + 0.046, -0.047, 0.69],
            [d * 0.047 * wide, y + 0.103, -0.053, 1],
            [
              d * (id === 0 ? 0.018 : 0.087) * wide,
              y + (beast ? 0.19 : 0.178),
              id === 0 ? -0.059 : -0.135,
              0.018,
            ],
          ],
          radius * wide,
          id === 4 ? "bf825e" : id === 3 ? "90b38e" : id === 1 ? "c99477" : "86544c",
          mat.horn,
          0.59,
          6,
          7,
        );
      }
    }
    if (id === 0) {
      grow(
        s,
        [
          [-0.233, 0.047, 0.048],
          [-0.229, 0.05, 0.052],
          [-0.204, 0.052, 0.056],
          [-0.198, 0.048, 0.055],
        ],
        "8a5437",
        mat.twill,
        15,
        ([x, y, z], a, u, v) => [x, y + 0.012 * Math.sin(a), z, u, 1 - v],
      );
    }
  }
}
function elbowBinding(s) {
  grow(
    s,
    [
      [-0.133, 0.064, 0.069],
      [-0.127, 0.073, 0.075],
      [-0.104, 0.078, 0.078],
      [-0.071, 0.079, 0.081],
      [-0.026, 0.077, 0.076],
      [0.011, 0.075, 0.074],
      [0.052, 0.071, 0.074],
      [0.061, 0.065, 0.065],
    ],
    "e4d9c7",
    mat.flexBinding,
    14,
    ([x, y, z], a, u, v) => {
      const fold = 0.003 * Math.sin(v * 26 + 2 * Math.sin(a));
      return [x + fold * Math.sin(a), y + 0.01 * Math.sin(a + 2 * v), z - fold * Math.cos(a), u, 1 - v];
    },
  );
}

function infectedFingers(s, clawed) {
  const color = clawed ? "dab8a6" : "c9b5ac",
    material = clawed ? mat.horn : mat.hide;
  nodeSkin(s, [0.002, -0.049, 0.002], [0.053, 0.073, 0.037], color, material, 10);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.024;
    const tip = -0.178 + 0.009 * Math.abs(i - 1.1) + 0.012 * Math.max(0, i - 2);
    prong(
      s,
      [
        [0.68 * x, -0.05, 0, 1.34],
        [x, -0.097, 0.006, 1],
        [1.2 * x, tip + 0.044, 0.021, 0.89],
        [1.43 * x, tip + 0.018, 0.014, 0.77],
        [x * 1.52, tip, -0.011, 0.55],
      ],
      0.014,
      color,
      material,
      0.86,
      6,
      7,
    );
    prong(
      s,
      [
        [x * 1.39, tip + 0.022, 0.018, 0.81],
        [x * 1.52, tip, -0.006, 0.79],
        [x * 1.56, tip - (clawed ? 0.031 : 0.011), clawed ? -0.055 : -0.023, 0.049],
      ],
      0.012,
      clawed ? "ebcc9b" : "624334",
      mat.horn,
      0.74,
      5,
      5,
    );
  }
  prong(
    s,
    [
      [0.017, -0.02, 0.014, 1],
      [0.052, -0.059, -0.011, 0.94],
      [0.081, -0.081, -0.03, 0.61],
      [0.083, -0.11, -0.048, 0.089],
    ],
    0.022,
    color,
    material,
    0.89,
    6,
    7,
  );
}

// Waist and leg mesh families: woven fatigues, hard shell, and exposed
// carapace. Per-creature dye is supplied in the instance buffer.
function infectedLeg(s, part, family) {
  const animal = family === 2,
    metal = family === 1;
  const k = animal ? mat.scales : metal ? mat.shell : mat.ripstop;
  const width = metal ? 1.075 : 1;
  const c = "ffffff";
  if (part === 0) {
    grow(
      s,
      [
        [-0.14, 0.093, 0.079],
        [-0.101, 0.17, 0.123],
        [-0.067, 0.203, 0.143],
        [0.005, 0.199, 0.137],
        [0.061, 0.172, 0.123],
      ],
      c,
      k,
      18,
    );
  } else if (part === 1) {
    grow(
      s,
      [
        [-0.467, 0.064, 0.071],
        [-0.421, 0.086, 0.09],
        [-0.39, 0.088, 0.094],
        [-0.346, 0.086, 0.084],
        [-0.267, 0.101, 0.093],
        [-0.171, 0.116, 0.113, -0.004],
        [-0.099, 0.122, 0.124, 0.003],
        [-0.054, 0.114, 0.114, 0.003],
        [0.004, 0.098, 0.101],
        [0.05, 0.051, 0.053],
      ],
      c,
      k,
      14,
      ([x, y, z], a, u, v) => {
        const fold =
          (animal ? 0.003 : 0.007) * Math.sin(59 * y + 2.4 * Math.sin(2 * a)) +
          0.003 * Math.cos(24 * y - 3 * a);
        return [
          width * (x + fold * Math.sin(a)),
          y,
          z - fold * Math.cos(a),
          u,
          1 - v,
          shade(c, 0.94 + fold * 8),
        ];
      },
    );
    if (!animal) {
      grow(
        s,
        [
          [-0.275, 0.103, 0.103],
          [-0.269, 0.106, 0.11],
          [-0.226, 0.112, 0.115],
          [-0.219, 0.107, 0.109],
        ],
        "8c7d6d",
        mat.twill,
        14,
        ([x, y, z], a, u, v) => [x * width, y + 0.023 * Math.sin(a), z, u, 1 - v],
      );
      if (metal)
        nodeSkin(s, [0, -0.181, -0.088], [0.093, 0.139, 0.045], "e7e0d4", k, 11, at(base, 0, 0, 0, 0.136));
    } else {
      for (let j = 0; j < 2; j++)
        nodeSkin(s, [0, -0.214 + j * 0.103, -0.056], [0.103, 0.138, 0.078], c, k, 11, at(base, 0, 0, 0, -0.36));
    }
  } else if (part === 2) {
    grow(
      s,
      [
        [-0.45, 0.049, 0.044],
        [-0.405, 0.066, 0.067],
        [-0.353, 0.061, 0.069],
        [-0.283, 0.056, 0.065],
        [-0.229, 0.072, 0.076, 0.012],
        [-0.166, 0.082, 0.087, 0.024],
        [-0.12, 0.086, 0.09, 0.02],
        [-0.067, 0.079, 0.083, 0.004],
        [0.013, 0.083, 0.087],
        [0.055, 0.058, 0.056],
        [0.068, 0.008, 0.019],
      ],
      c,
      k,
      14,
      ([x, y, z], a, u, v) => [x * width, y, z, u, 1 - v],
    );
    nodeSkin(
      s,
      [0, -0.014, -0.06],
      [0.081 * width, 0.1, 0.063],
      animal ? c : "c6bbb0",
      animal || metal ? k : mat.twill,
      12,
      at(base, 0, 0, 0, 0.25),
    );
    if (animal) {
      for (let j = 0; j < 3; j++) {
        const h = -0.322 + 0.071 * j;
        prong(
          s,
          [
            [0, h, -0.049, 0.15],
            [0, h + 0.053, -0.072, 0.82],
            [0, h + 0.096, -0.051, 1.12],
            [0, h + 0.141, -0.042, 0.08],
          ],
          0.063,
          c,
          k,
          0.47,
          6,
          6,
        );
      }
    } else {
      grow(
        s,
        [
          [-0.422, 0.079, 0.081],
          [-0.389, 0.073, 0.074],
          [-0.362, 0.075, 0.081],
          [-0.32, 0.07, 0.078],
          [-0.264, 0.074, 0.081, 0.008],
          [-0.231, 0.087, 0.092, 0.008],
          [-0.212, 0.091, 0.096, 0.011],
          [-0.201, 0.077, 0.076, 0.012],
        ],
        "aa9d94",
        metal ? k : mat.wrapping,
        14,
      );
    }
  } else {
    const t = animal ? c : "787172";
    grow(
      s,
      [
        [-0.088, 0.079, 0.143, -0.054],
        [-0.07, 0.087, 0.148, -0.054],
        [-0.056, 0.086, 0.147, -0.053],
        [-0.029, 0.08, 0.142, -0.052],
        [0.001, 0.076, 0.118, -0.038],
        [0.04, 0.069, 0.077],
        [0.077, 0.067, 0.067],
      ],
      t,
      k,
      16,
      ([x, y, z], a, u, v) => [
        x * (0.994 + 0.083 * Math.cos(a)),
        y,
        z,
        u,
        1 - v,
        shade(t, v < 0.34 ? 0.54 : 0.96),
      ],
    );
    if (animal) {
      for (const j of [-1, 0, 1]) {
        const x = j * 0.044;
        prong(
          s,
          [
            [x, -0.045, -0.085, 1],
            [x, -0.028, -0.138, 0.96],
            [x * 1.17, -0.042, -0.194, 0.52],
            [x * 1.36, -0.081, -0.231 + 0.013 * Math.abs(j), 0.011],
          ],
          0.033,
          "ffe7ba",
          mat.horn,
          0.83,
          6,
          6,
        );
      }
    } else {
      for (let j = 0; j < 3; j++)
        s.rod(
          base,
          [-0.036, -0.012 + j * 0.018, -0.14 + j * 0.021],
          [0.036, -0.014 + j * 0.018, -0.128 + j * 0.021],
          0.0055,
          0.0055,
          "8a7972",
          mat.leather,
          5,
        );
    }
  }
}
// Shoulder growths are anchored to the clavicle. They follow torso sway,
// so raised hands cannot swing the long blades across the face.
function infectedCrest(s, id) {
  const boss = id === 4;
  for (const d of [-1, 1]) {
    if (boss) {
      nodeSkin(s, [d * 0.284, 0.509, 0.037], [0.173, 0.153, 0.203], "754c51", mat.horn, 18);
      for (let j = 0; j < 5; j++) {
        const x = 0.164 + 0.047 * j,
          h = (d > 0 ? 1 : 0.91) * (0.923 - j * 0.069);
        const path = [
          [d * x, 0.465, 0.055, 1.13],
          [d * (x + 0.033), 0.599 - j * 0.022, 0.038, 1],
          [d * (x + 0.107 + j * 0.008), h - 0.073, 0.104 + j * 0.012, 0.46],
          [d * (x + 0.096 + j * 0.024), h, 0.183 + j * 0.013, 0.006],
        ];
        prong(s, path, 0.066, j % 2 ? "966353" : "6f4649", mat.horn, 0.74, 10, 11);
        prong(
          s,
          path.map(([x, y, z, r]) => [x, y, z - 0.044 * r, r]),
          0.005,
          "ec6019",
          mat.light,
          0.7,
          4,
          8,
        );
        prong(
          s,
          [
            [d * (0.126 + j * 0.021), 0.349 + j * 0.042, -0.122, 0.04],
            [d * (0.239 + j * 0.016), 0.406 + j * 0.041, -0.13, 0.91],
            [d * (0.359 + j * 0.011), 0.441 + j * 0.04, -0.08, 0.89],
            [d * (0.442 - j * 0.018), 0.47 + j * 0.051, 0.028, 0.024],
          ],
          0.043,
          j % 2 ? "875658" : "64414a",
          mat.horn,
          0.56,
        );
      }
    } else {
      // Splayed cobra hood with a fluted outer edge.
      for (let j = 0; j < 4; j++) {
        const y = 0.422 + j * 0.044;
        const path = [
          [d * 0.114, y - 0.071, -0.092, 0.06],
          [d * 0.189, y - 0.008, -0.089, 1.2],
          [d * (0.311 - 0.027 * j), y + 0.032, -0.009, 0.73],
          [d * (0.411 - 0.036 * j), y + 0.045 + 0.037 * j, 0.149, 0.017],
        ];
        prong(s, path, 0.051, j % 2 ? "3a7c76" : "509691", mat.horn, 0.54, 9, 8);
        prong(
          s,
          path.map(([x, y, z, w]) => [x, y - 0.011 * w, z - 0.024 * w, w]),
          0.004,
          "b7cc43",
          mat.light,
          0.78,
          4,
          6,
        );
      }
    }
  }
}
function tyrantCrown(s) {
  for (const d of [-1, 1]) {
    const p = [
      [0.008 * d, 0.119, -0.163, 0.54],
      [0.067 * d, 0.153, -0.143, 1],
      [0.124 * d, 0.172, -0.093, 0.96],
      [0.179 * d, 0.242, -0.018, 0.43],
      [0.163 * d, 0.346, 0.058, 0.009],
    ];
    prong(s, p, 0.047, "d4a06a", mat.horn, 0.63, 11, 11);
    prong(
      s,
      p.map(([x, y, z, r]) => [x, y, z - 0.029 * r, r]),
      0.005,
      "ff951b",
      mat.light,
      0.75,
      5,
      12,
    );
    prong(
      s,
      [
        [0.058 * d, -0.111, -0.127, 0.02],
        [0.106 * d, -0.06, -0.133, 0.73],
        [0.136 * d, 0.018, -0.083, 1],
        [0.154 * d, 0.068, 0.013, 0.36],
      ],
      0.033,
      "b68a61",
      mat.horn,
      0.62,
    );
  }
}

// Silhouette meshes for joints covering only a few pixels. The same bone
// lengths, material UVs and colour persist when the scope closes the gap.
function crowdJoint(s, part, family) {
  const rings = [
    [
      [-0.124, 0.144, 0.12],
      [-0.074, 0.201, 0.142],
      [0.048, 0.193, 0.13],
    ],
    [
      [-0.448, 0.078, 0.084],
      [-0.34, 0.09, 0.082],
      [-0.161, 0.118, 0.111],
      [0.027, 0.101, 0.11],
    ],
    [
      [-0.442, 0.073, 0.068],
      [-0.295, 0.063, 0.078],
      [-0.166, 0.081, 0.095, 0.011],
      [0.012, 0.084, 0.099],
      [0.057, 0.068, 0.077],
    ],
    [
      [-0.086, 0.073, 0.137, -0.051],
      [-0.042, 0.086, 0.143, -0.05],
      [0.019, 0.074, 0.095, -0.022],
      [0.052, 0.064, 0.066],
    ],
    [
      [-0.343, 0.045, 0.047],
      [-0.273, 0.065, 0.066],
      [-0.226, 0.09, 0.101],
      [-0.041, 0.106, 0.108],
      [0.026, 0.097, 0.099],
      [0.078, 0.043, 0.05],
    ],
    [
      [-0.29, 0.043, 0.046],
      [-0.217, 0.05, 0.056],
      [-0.093, 0.074, 0.074],
      [0.031, 0.058, 0.063],
    ],
    [
      [-0.172, 0.041, 0.015, -0.008],
      [-0.108, 0.06, 0.031, 0.011],
      [-0.044, 0.055, 0.036],
      [0.012, 0.036, 0.029],
    ],
  ];
  // Retain steel and horn instead of swapping them for cloth at distance.
  const surface =
    family === 2
      ? mat.scales
      : family === 1
        ? mat.shell
        : part < 4
          ? mat.ripstop
          : part === 4
            ? mat.twill
            : mat.hide;
  grow(s, rings[part], "ffffff", surface, 8);
}

// The fast flanker carries back-swept scythes and the bulwark has overlapping
// shoulder plates. Keep the middle open so the face and its breakable visor
// remain visible as the torso rotates.
function chiefMantle(s, armored) {
  for (const side of [-1, 1]) {
    nodeSkin(
      s,
      [side * 0.286, 0.484, 0.042],
      [0.17, 0.16, 0.19],
      armored ? "485d79" : "74436a",
      mat.horn,
      14,
    );
    if (armored) {
      for (let k = 0; k < 3; k++) {
        const x = side * (0.34 + 0.069 * k);
        const y = 0.606 - k * 0.09;
        const rot = at(base, 0, 0, 0, -0.15, 0, -0.33 * side);
        nodeSkin(s, [x, y, 0], [0.204, 0.123, 0.254], "819fbd", mat.metal, 16, rot);
        nodeSkin(s, [x, y + 0.028, 0], [0.21, 0.109, 0.263], "365679", mat.chitin, 16, rot);
        const rim = [
          [x - side * 0.112, y + 0.025, -0.22, 0.12],
          [x, y - 0.02, -0.258, 1],
          [x + side * 0.139, y - 0.068, -0.196, 0.9],
          [x + side * 0.2, y - 0.099, 0, 0.1],
        ];
        prong(s, rim, 0.012, "5ce9ff", mat.light);
      }
    } else {
      for (let k = 0; k < 3; k++) {
        const path = [
          [side * 0.212, 0.445, 0.048, 0.63],
          [side * 0.34, 0.602 - 0.065 * k, 0.142, 1],
          [side * (0.535 + 0.084 * k), 0.86 - 0.125 * k, 0.244, 0.61],
          [side * (0.53 + 0.102 * k), 1.108 - 0.184 * k, 0.361, 0.01],
        ];
        prong(s, path, 0.084, "c89ac9", mat.chitin, 0.46, 9, 12);
        prong(
          s,
          path.map(([x, y, z, r]) => [x, y, z - 0.045 * r, r]),
          0.013,
          "ff55e7",
          mat.light,
        );
      }
    }
  }
}
function chiefTalons(s) {
  for (let k = -1; k <= 1; k++) {
    const path = [
      [k * 0.056, -0.085, 0, 0.79],
      [k * 0.08, -0.253, -0.03, 1],
      [k * 0.096, -0.42, -0.091, 0.62],
      [k * 0.105, -0.53 + 0.05 * Math.abs(k), -0.238, 0.01],
    ];
    prong(s, path, 0.035, "e9bcff", mat.chitin, 0.67, 7, 9);
    prong(
      s,
      path.map(([x, y, z, r]) => [x, y, z - 0.025 * r, r]),
      0.008,
      "ff60ed",
      mat.light,
    );
  }
}
