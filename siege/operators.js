// A shared, articulated rig for the ready room, the shoulder camera and hunters.
// Units are metres. Body meshes face -Z. The weapon mounts face +Z.
const roster = [
  { name: "绯岚", age: 28, id: "01", color: "#ffb167", suit: "绯金", code: "EMBER" },
  { name: "霜翎", age: 29, id: "02", color: "#93dbff", suit: "冰蓝", code: "RIME" },
  { name: "变异猎手", age: 31, id: "H", color: "#fda5ff", suit: "荆棘", code: "HUNTER" },
];
function blendRow(shape, h) {
  const i = clamp(Math.floor(h), 0, shape.length - 2);
  return shape[i].map((x, k) => mix(x, shape[i + 1][k], h - i));
}
function section(rings, v, a, extra = 0) {
  const [y, x, z = x, dz = 0, dx = 0] = blendRow(rings, v * (rings.length - 1));
  return [dx + Math.sin(a) * (x + extra), y, dz - Math.cos(a) * (z + extra)];
}
function shell(s, rings, n, c, k, fn = null, repeat = 1) {
  patchMesh(
    s,
    n,
    rings.length - 1,
    (u, v) => {
      const a = (u - 0.5) * TAU;
      const p = section(rings, v, a);
      return fn ? fn(p, a, u, v) : [...p, u * repeat, 1 - v];
    },
    c,
    k,
    true,
  );
}
function smoothPath(path, t) {
  const f = clamp(t) * (path.length - 1),
    i = Math.min(path.length - 2, Math.floor(f)),
    a = f - i;
  return path[i].map((b, j) => {
    const l = path[Math.max(0, i - 1)][j],
      c = path[i + 1][j],
      r = path[Math.min(i + 2, path.length - 1)][j];
    return b + 0.5 * a * (c - l + a * (2 * l - 5 * b + 4 * c - r + a * (3 * (b - c) + r - l)));
  });
}
// Elliptical cross sections along a Catmull-Rom spline. A transported frame
// keeps the strands, braiding, piping and straps smooth through every bend.
function strand(s, path, radius, color, kind, width = 1, n = 6, steps = path.length * 2, axis = [1, 0, 0]) {
  let side = axis;
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps,
      p = smoothPath(path, t);
    const tangent = unit(sub(smoothPath(path, t + 0.003), smoothPath(path, t - 0.003)));
    if (Math.abs(dot(side, tangent)) > 0.995) side = Math.abs(tangent[2]) < 0.95 ? [0, 0, 1] : [0, 1, 0];
    const normal = unit(cross(side, tangent));
    side = unit(cross(tangent, normal));
    return [p, side, normal, radius * (p[3] ?? 1)];
  });
  patchMesh(
    s,
    n,
    steps,
    (u, v) => {
      const [p, x, z, r] = frames[Math.round(v * steps)];
      return [...offset(offset(p, x, r * Math.cos(TAU * u)), z, r * width * Math.sin(TAU * u)), u, v];
    },
    color,
    kind,
    true,
  );
}
function operatorParts(r, id, lightweight = false, distant = false) {
  const hunter = id === 2,
    ice = id === 1,
    n = lightweight ? 16 : 36;
  const skin = hunter ? "c7b6d6" : ice ? "ffe1d5" : "ffd5bd",
    hair = hunter ? "422750" : ice ? "cbd7eb" : "241923";
  const surface = hunter ? mat.hunterSkin : mat.skin;
  const leather = hunter ? "241127" : "171924",
    lining = ice ? "294f83" : hunter ? "46103f" : "610b22";
  const accent = hunter ? "e4b385" : ice ? "b9e9ff" : "e4a64a",
    jewel = hunter ? "fa139e" : ice ? "43bfff" : "da1834";
  const fabric = hunter ? mat.chitin : ice ? mat.satin : mat.silk;
  const metal = hunter ? mat.gilt : mat.gilt,
    fabricTint = ice ? "c1ddff" : "ffffff";
  function part(fn) {
    const s = new Shape();
    s.distant = distant;
    fn(s);
    return r.mesh(s);
  }
  function gem(s, x, y, z, w, c = jewel) {
    s.oval(base, x, y, z, w, w * 1.3, w * 0.57, accent, metal, 8);
    s.oval(base, x, y, z - w * 0.34, w * 0.68, w, w * 0.45, c, hunter ? mat.light : mat.gilt, 7);
  }
  function pipe(s, path, c = accent, r = 0.003) {
    strand(s, path, r, c, c === accent ? metal : mat.leather, 0.9, 5, path.length + 2);
  }
  function spike(s, p, q, w) {
    const m = offset(p, sub(q, p), 0.56);
    m[2] += 0.027;
    strand(
      s,
      [
        [...p, 0.93],
        [...m, 0.66],
        [...q, 0.023],
      ],
      w,
      "edb7ff",
      mat.chitin,
      0.78,
      6,
      6,
    );
    s.rod(base, offset(m, sub(q, m), 0.68), q, w * 0.19, 0.0006, jewel, mat.light, 5);
  }
  const head = part((s) => {
    const skull = [
      [-0.111, 0.013, 0.021, -0.05, 0],
      [-0.105, 0.034, 0.041, -0.045, 0.001],
      [-0.095, 0.049, 0.059, -0.031, 0.002],
      [-0.08, 0.063, 0.077, -0.016, 0.003],
      [-0.067, 0.07, 0.085, -0.008, 0.005],
      [-0.057, 0.075, 0.086, -0.006, 0.004],
      [-0.047, 0.079, 0.089, -0.002, 0.004],
      [-0.037, 0.083, 0.092, 0.001, 0.014],
      [-0.03, 0.086, 0.095, 0.002, 0.022],
      [-0.024, 0.087, 0.096, 0.002, 0.021],
      [-0.012, 0.09, 0.098, 0.002, 0.015],
      [0.001, 0.091, 0.1, 0.003, 0.012],
      [0.014, 0.0915, 0.1, 0.004, 0.01],
      [0.028, 0.092, 0.1, 0.005, 0.007],
      [0.04, 0.092, 0.104, 0.005, 0.005],
      [0.055, 0.092, 0.106, 0.005, 0.002],
      [0.072, 0.09, 0.105, 0.006, 0],
      [0.097, 0.084, 0.098, 0.007, 0],
      [0.125, 0.062, 0.081, 0.008, 0],
      [0.14, 0.028, 0.04, 0.009, 0],
      [0.146, 0.005, 0.006, 0.01, 0],
    ];
    const rows = skull.map(([y, x, z, b]) => [y, x, z, b]);
    const facePoint = (a, v) => {
      let [x, y, z] = section(rows, v, a);
      const f = Math.max(0, Math.cos(a));
      const ridge = blendRow(skull, v * (skull.length - 1))[4];
      const cheek = Math.exp(-(((Math.abs(x) - 0.048) / 0.028) ** 2) - ((y + 0.002) / 0.028) ** 2);
      const orbit = Math.exp(-(((Math.abs(x) - 0.039) / 0.024) ** 2) - ((y - 0.029) / 0.014) ** 2);
      z -= f * (ridge * Math.exp(-((x / 0.014) ** 2)) + 0.009 * cheek - 0.0033 * orbit + 0.0013);
      return [x, y, z];
    };
    // Project the portrait onto the facial plane only. The mouth, nose,
    // eye sockets and chin remain modelled at oblique angles.
    for (const front of [false, true]) {
      patchMesh(
        s,
        front ? n : Math.ceil(n * 0.5),
        skull.length - 1,
        (u, v) => {
          const a = (u - 0.5) * PI + (front ? 0 : PI);
          const p = facePoint(a, v);
          const tx = 0.5 + p[0] * (hunter ? 6.12 : 5.85),
            ty = hunter ? (0.078 - p[1]) / 0.19 : (0.077 - p[1]) / 0.194;
          return [...p, tx, ty];
        },
        front ? "ffffff" : skin,
        front ? (hunter ? mat.mutant : ice ? mat.frost : mat.iris) : surface,
      );
    }
    for (const d of [-1, 1]) {
      s.oval(base, d * 0.092, -0.006, 0.002, 0.016, 0.034, 0.015, skin, surface);
      s.oval(base, d * 0.097, -0.008, -0.006, 0.01, 0.019, 0.009, hunter ? "966597" : "e79483", surface);
      gem(s, d * 0.099, -0.034, -0.009, 0.0055);
      pipe(
        s,
        [
          [d * 0.099, -0.035, -0.008],
          [d * 0.103, -0.061, -0.008],
        ],
        accent,
        0.0015,
      );
      gem(s, d * 0.103, -0.065, -0.008, 0.006);
    }
    // A swept cap, overlapping individual locks, side fringe and flyaways.
    patchMesh(
      s,
      n,
      12,
      (u, v) => {
        const a = TAU * (u - 0.5),
          back = 1 - Math.max(0, Math.cos(a));
        const sweep = ice ? -0.3 : 0.17,
          side = Math.sin(a);
        const edge =
          0.102 -
          0.036 * (side - sweep) ** 2 -
          0.017 * Math.abs(side - sweep) -
          0.126 * back +
          0.006 * Math.sin(4 * a);
        const angle = mix(Math.asin(clamp((edge - 0.018) / 0.146, -0.94, 0.94)), 1.55, v);
        return [
          Math.sin(a) * 0.107 * Math.cos(angle),
          0.018 + 0.146 * Math.sin(angle),
          0.009 - 0.125 * Math.cos(a) * Math.cos(angle),
          u * 5,
          1 - v,
        ];
      },
      hair,
      mat.hair,
      true,
    );
    const locks = lightweight ? 11 : 21;
    for (let i = 0; i < locks; i++) {
      const t = i / (locks - 1),
        a = mix(0.84, TAU - 0.84, t),
        d = Math.sin(a),
        f = -Math.cos(a),
        h = Math.sin(i * 23.3);
      const route =
        ice || hunter
          ? [
              [d * 0.023, 0.16 + 0.004 * h, 0.012 + f * 0.016, 0.27],
              [d * 0.081, 0.128, 0.01 + f * 0.087, 0.88],
              [d * 0.102, 0.048, 0.016 + f * 0.117, 1],
              [d * 0.112, -0.064, 0.025 + f * 0.109, 0.81],
              [d * (0.092 + 0.02 * h), -0.125 - 0.015 * h, 0.044 + f * 0.084, 0.45],
              [d * (0.079 + 0.023 * h), -0.146 - 0.019 * h, 0.026 + f * 0.09, 0.024],
            ]
          : [
              [d * 0.017, 0.162, 0.011 + f * 0.034, 0.4],
              [d * 0.083, 0.119, 0.012 + f * 0.097, 1],
              [d * 0.106, 0.04, 0.021 + f * 0.104, 0.93],
              [d * 0.082, -0.015 + 0.046 * f, 0.086 + 0.038 * f, 0.77],
              [d * 0.034, 0.088, 0.116, 0.49],
              [0.004, 0.122, 0.128, 0.15],
            ];
      strand(
        s,
        route,
        0.028,
        shade(hair, 0.83 + 0.13 * h),
        mat.hair,
        0.53,
        lightweight ? 5 : 8,
        lightweight ? 8 : 14,
        [Math.cos(a), 0, d],
      );
    }
    const parting = ice ? -0.036 : 0.016;
    for (const d of [-1, 1]) {
      const fringe = lightweight ? 3 : 6;
      for (let i = 0; i < fringe; i++) {
        const h = i / fringe,
          x = d * (0.088 + h * 0.023),
          z = -(0.079 + 0.01 * h);
        const short = ice ? -0.068 - h * 0.035 : -0.105 + 0.084 * h;
        const flow = [
          [parting + 0.015 * h * d, 0.151, 0.022 - h * 0.068, 0.29],
          [parting + 0.041 * h * d, 0.144, -0.051 - h * 0.011, 0.83],
          [d * (0.037 + h * 0.044), 0.106 + 0.018 * h, -0.097 + h * 0.031, 1],
          [x * 0.94, 0.053 + 0.031 * h, z + 0.029 * h, 0.83],
          [x, 0.003 + 0.027 * h, z + 0.052 * h, 0.48],
          [d * (0.079 + 0.042 * h), short + 0.018 * Math.sin(h * 9), z + 0.072 * h - 0.01, 0.024],
        ];
        strand(s, flow, 0.014, shade(hair, 1.07 - 0.27 * h), mat.hair, 0.58, 7, 14);
      }
      const stray = [
        [parting, 0.143, -0.052],
        [0.06 * d, 0.097, -0.098],
        [0.079 * d, 0.047, -0.088],
        [0.078 * d, -0.008, -0.085],
        [0.094 * d, -0.083, -0.089, 0.03],
      ];
      strand(s, stray, 0.0025, shade(hair, 1.24), mat.hair, 0.73, 4, 15);
      if (hunter) {
        spike(s, [d * 0.074, 0.055, 0.012], [d * 0.17, 0.187, 0.118], 0.034);
      }
    }
    if (!hunter) {
      const d = ice ? 1 : -1;
      for (let j = 0; j < 2; j++)
        pipe(
          s,
          [
            [d * (0.099 + j * 0.004), 0.046 + j * 0.012, -0.06],
            [d * 0.107, 0.023 + j * 0.011, -0.019],
          ],
          accent,
          0.0023,
        );
      const m = at(base, d * 0.097, 0.004, 0.006, 0, 0.16, 0);
      s.oval(m, 0, 0, 0, 0.015, 0.025, 0.022, leather, mat.leather);
      s.oval(m, d * 0.01, 0, 0, 0.009, 0.019, 0.016, accent, metal);
      strand(
        s,
        [
          [d * 0.099, -0.006, 0.001],
          [d * 0.106, -0.039, -0.043],
          [d * 0.062, -0.057, -0.084],
          [d * 0.044, -0.064, -0.092],
        ],
        0.0021,
        leather,
        mat.graphite,
      );
      s.oval(base, d * 0.044, -0.064, -0.092, 0.011, 0.005, 0.005, leather, mat.leather, 7);
    }
  });
  const tail =
    !ice &&
    !hunter &&
    part((s) => {
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * TAU,
          x = Math.sin(a),
          d = Math.cos(a);
        strand(
          s,
          [
            [0.022 * x, 0.008 * d, 0.016, 0.46],
            [0.049 * x, 0.054 + 0.036 * d, 0.059, 0.93],
            [0.075 * x, 0.012 + 0.04 * d, 0.126, 1.16],
            [0.081 * x, -0.11 + 0.036 * d, 0.165 + 0.032 * d, 1],
            [0.073 * x, -0.246, 0.17 + 0.042 * d, 0.76],
            [0.064 * x + 0.022, -0.375 - 0.045 * d, 0.218 + 0.043 * d, 0.45],
            [0.04 * x + 0.078, -0.44 + 0.032 * x - 0.047 * d, 0.17 + 0.04 * d, 0.02],
          ],
          0.025,
          shade(hair, 1 + 0.21 * d),
          mat.looseHair,
          0.78,
          7,
          18,
          [d, 0, -x],
        );
      }
      s.rod(base, [0, 0, 0], [0, 0.024, 0.038], 0.042, 0.036, lining, mat.silk, 16);
      s.rod(base, [0, 0.017, 0.031], [0, 0.021, 0.036], 0.04, 0.04, accent, metal, 16);
      for (const d of [-1, 1]) {
        strand(
          s,
          [
            [0, 0.01, 0.013],
            [d * 0.079, 0.032, 0.012],
            [d * 0.11, -0.003, 0.032],
            [d * 0.14, -0.094, 0.077],
            [d * 0.191, -0.138, 0.066, 0.1],
          ],
          0.022,
          "f32348",
          mat.silk,
          0.13,
          6,
          14,
          [0, 1, 0],
        );
      }
    });
  // These patches follow the same anatomical sections as the jacket.
  // The opaque cups, ties and briefs are part of the swimsuit mesh.
  const body = [
    [-0.023, 0.164, 0.111, 0.01],
    [0.04, 0.154, 0.108, 0.01],
    [0.106, 0.126, 0.093, 0.004],
    [0.154, 0.118, 0.086, 0.004],
    [0.198, 0.121, 0.089, 0.005],
    [0.24, 0.128, 0.094, 0.005],
    [0.27, 0.137, 0.097, 0.003],
    [0.291, 0.144, 0.101, 0.001],
    [0.329, 0.151, 0.104, 0.002],
    [0.366, 0.157, 0.107, 0.003],
    [0.412, 0.164, 0.099, 0.006],
    [0.459, 0.17, 0.088, 0.005],
    [0.485, 0.176, 0.074, 0.003],
    [0.503, 0.157, 0.066, 0.003],
    [0.52, 0.094, 0.054, 0.001],
    [0.543, 0.052, 0.048, -0.003],
    [0.573, 0.046, 0.047, -0.009],
    [0.617, 0.043, 0.05, -0.013],
    [0.658, 0.056, 0.056, -0.019],
  ];
  function station(outline, y) {
    const j = outline.findIndex((k) => k[0] >= y);
    return (
      (j < 0
        ? outline.length - 1
        : j === 0
          ? 0
          : j - 1 + (y - outline[j - 1][0]) / (outline[j][0] - outline[j - 1][0])) /
      (outline.length - 1)
    );
  }
  // The garment and its piping are parameterized on the same smoothed
  // ribcage as the shoulders and back, with an offset for fabric thickness.
  function bust(a, y, offset = 0) {
    const t = station(body, y);
    const [x, _, z] = section(body, t, a, offset);
    const f = clamp(Math.cos(a));
    const shape = Math.exp(-(((Math.abs(x) - 0.078) / 0.073) ** 2) - ((y - 0.361) / 0.074) ** 2);
    const center = Math.exp(-((x / 0.035) ** 2));
    const front = 0.099 * shape * (1 - 0.36 * center) + 0.003 * Math.sin((y - 0.14) * 46) * center;
    const back = 0.014 * Math.exp(-((y - 0.437) ** 2) / 0.0038);
    const collar = 0.004 * Math.exp(-(((y - 0.483 - 0.18 * Math.abs(x)) / 0.009) ** 2)) * (1 - center);
    const waist = 0.0035 * Math.exp(-(((y - 0.18) / 0.089) ** 2) - ((Math.abs(x) - 0.036) / 0.027) ** 2);
    return [x, y, z - f ** 0.67 * (front + collar + waist + offset * 0.4) + Math.max(0, -Math.cos(a)) * back];
  }
  const torso = part((s) => {
    const ranges = [
      -0.023, 0.013, 0.04, 0.106, 0.125, 0.154, 0.176, 0.198, 0.216, 0.23, 0.25, 0.265, 0.279, 0.297, 0.311,
      0.327, 0.345, 0.36, 0.377, 0.39, 0.405, 0.42, 0.436, 0.45, 0.459, 0.475, 0.485, 0.494, 0.503, 0.51, 0.52,
      0.543, 0.573, 0.617, 0.658,
    ];
    patchMesh(
      s,
      lightweight ? 30 : 60,
      ranges.length - 1,
      (u, v) => {
        const y = ranges[Math.round(v * (ranges.length - 1))];
        const p = bust((u - 0.5) * TAU, y);
        // Bake soft occlusion under the collar, fabric and belt into the skin.
        const ao =
          0.083 * Math.exp(-(((y - 0.28) / 0.03) ** 2)) +
          0.1 * Math.exp(-(((y - 0.102) / 0.028) ** 2)) +
          0.22 * clamp((y - 0.5) / 0.118);
        return [...p, u, v, shade(skin, 1 - ao)];
      },
      skin,
      surface,
      true,
    );
    for (const d of [-1, 1]) {
      const panel = (u, v) => {
        const b = 2 * u - 1;
        const y = mix(0.273 + 0.033 * b * b, 0.477, v);
        const a = d * mix(-0.018 + 1.64 * u, 0.48 + 0.129 * b, v ** 1.41);
        return bust(a, y, 0.008);
      };
      const pointOn = (u, v) => panel(u, v);
      patchMesh(
        s,
        lightweight ? 12 : 30,
        lightweight ? 11 : 22,
        (u, v) => [...pointOn(u, v), u, 1 - v],
        fabricTint,
        fabric,
        false,
        d < 0,
      );
      for (const side of [0, 1]) {
        const seam = Array.from({ length: 16 }, (_, i) => pointOn(side, i / 15));
        const path = Array.from({ length: 15 }, (_, i) => pointOn(side ? 0.967 : 0.033, i / 14));
        strand(s, seam, 0.004, lining, mat.leather, 0.98, 6, 19);
        pipe(s, path, accent, 0.0026);
      }
      pipe(
        s,
        Array.from({ length: 15 }, (_, i) => pointOn(i / 14, 0.018)),
        accent,
        0.0027,
      );
      const start = panel(0.5, 1);
      const straps = [
        start,
        [d * 0.081, 0.5, -0.082],
        [d * 0.075, 0.522, -0.059],
        [d * 0.061, 0.546, -0.02],
        [d * 0.063, 0.53, 0.047],
        [d * 0.084, 0.48, 0.091],
        [d * 0.109, 0.406, 0.101],
        [d * 0.115, 0.35, 0.09],
        [d * 0.12, 0.293, 0.066],
      ];
      strand(s, straps, 0.008, lining, mat.leather, 0.51, 6, 19);
      pipe(
        s,
        straps.map(([x, y, z]) => [x + 0.005 * d, y, z - 0.002]),
        accent,
        0.002,
      );
      gem(s, start[0], start[1], start[2] - 0.005, 0.009);
    }
    patchMesh(s, n, 3, (u, v) => bust((u - 0.5) * TAU, 0.279 + 0.021 * v, 0.004), lining, mat.leather, true);
    patchMesh(s, n, 1, (u, v) => bust((u - 0.5) * TAU, 0.289 + 0.004 * v, 0.005), accent, metal, true);
    gem(s, 0, 0.304, -0.134, 0.01);
    if (!hunter) {
      const y = 0.29,
        back = bust(PI, y, 0.009)[2];
      s.box(base, 0, y, back, 0.034, 0.027, 0.009, accent, metal);
      s.box(base, 0, y, back + 0.005, 0.021, 0.016, 0.005, lining, mat.leather);
      // Paired chains drape from each halter strap to the back clasp.
      for (const d of [-1, 1]) {
        const anchors = Array.from({ length: 15 }, (_, i) => {
          const t = i / 14;
          return bust(PI - d * t * 0.765, y + 0.12 * t ** 1.9, 0.006);
        });
        pipe(s, anchors, accent, 0.0021);
        for (const i of [4, 9, 13]) s.oval(base, ...anchors[i], 0.004, 0.005, 0.004, accent, metal, 6);
      }
    }
    s.oval(base, 0, 0.154, -0.082, 0.004, 0.006, 0.003, shade(skin, 0.64), surface);
    // Collar clasp and ID pendant.
    shell(
      s,
      [
        [0.543, 0.056, 0.051, -0.003],
        [0.561, 0.051, 0.051, -0.006],
      ],
      n,
      leather,
      mat.leather,
    );
    gem(s, 0, 0.55, -0.059, 0.009);
    if (ice) {
      shell(
        s,
        [
          [0.508, 0.09, 0.082, -0.004],
          [0.523, 0.111, 0.091, -0.004],
          [0.553, 0.076, 0.077, -0.007],
          [0.58, 0.066, 0.063, -0.01],
        ],
        n,
        "1b4169",
        mat.satin,
        ([x, y, z], a) => [x, y - 0.026 * Math.cos(a - 0.35) - 0.011 * Math.sin(a * 4), z],
      );
      gem(s, 0.063, 0.522, -0.061, 0.01);
    }
    if (hunter) {
      for (const d of [-1, 1]) {
        pipe(
          s,
          [
            [d * 0.049, 0.551, -0.032],
            [d * 0.045, 0.53, -0.063],
            [d * 0.028, 0.501, -0.089],
            [0, 0.483, -0.105],
          ],
          accent,
          0.002,
        );
        for (let j = 0; j < 3; j++) {
          const y = 0.122 + j * 0.043;
          const spine = [
            [d * 0.131, y + 0.08, 0.009, 0.39],
            [d * 0.136, y + 0.04, -0.041, 0.95],
            [d * 0.109, y, -0.068, 0.57],
            [d * 0.061, y - 0.038, -0.087, 0.015],
          ];
          prong(s, spine, 0.021, "b290df", mat.chitin, 0.45, 6, 7);
        }
      }
      for (const d of [-1, 1]) {
        s.oval(base, d * 0.17, 0.483, 0, 0.081, 0.064, 0.099, fabricTint, mat.chitin, 12);
        for (let i = 0; i < 3; i++)
          spike(
            s,
            [d * (0.142 + i * 0.028), 0.506, i * 0.031],
            [d * (0.239 + i * 0.064), 0.672 - i * 0.033, 0.142 + i * 0.047],
            0.041,
          );
      }
      for (let j = 0; j < 6; j++) {
        spike(s, [0, 0.497 - 0.048 * j, 0.063], [0, 0.633 - 0.05 * j, 0.265 - 0.018 * j], 0.031);
        if (j === 0) gem(s, 0, 0.484, -0.109, 0.012, jewel);
      }
    }
  });
  const jacket =
    !hunter &&
    part((s) => {
      const jacketShape = body.slice(0, 17).map(([y, x, z, dz]) => [y, x + 0.009, z + 0.012, dz]);
      for (const d of [-1, 1]) {
        patchMesh(
          s,
          n * 0.5,
          16,
          (u, v) => {
            const a = PI * (u + (d < 0 ? -0.5 : 0.5));
            let p = section(jacketShape, v, a);
            const [x, y, z] = p;
            p[2] -=
              clamp(Math.cos(a)) *
              0.101 *
              Math.exp(-(((Math.abs(x) - 0.075) / 0.099) ** 2) - ((y - 0.356) / 0.101) ** 2);
            return [...p, 0.5 + 0.5 * Math.sin(a), 1 - v];
          },
          d < 0 ? "ffffff" : lining,
          d < 0 ? (ice ? mat.arctic : mat.crimson) : mat.leather,
        );
        pipe(
          s,
          [
            [d * 0.148, 0.486, -0.04],
            [d * 0.122, 0.433, -0.142],
            [d * 0.148, 0.356, -0.157],
            [d * 0.128, 0.28, -0.097],
            [d * 0.121, 0.178, -0.057],
            [d * 0.157, 0.034, -0.041],
          ],
          accent,
          0.0033,
        );
        s.oval(base, d * 0.172, 0.474, 0.001, 0.069, 0.058, 0.084, lining, mat.leather);
      }
      s.box(base, 0, 0.355, 0.111, 0.168, 0.169, 0.043, leather, mat.carbon);
      s.box(base, 0, 0.403, 0.138, 0.13, 0.04, 0.018, lining, mat.leather);
      for (let i = -1; i < 2; i++)
        s.box(base, i * 0.029, 0.403, 0.149, 0.014, 0.027, 0.003, accent, metal, 0, 0, 0.35);
    });
  const scarf =
    ice &&
    part((s) => {
      strand(
        s,
        [
          [0, 0, 0],
          [0.073, -0.032, 0.054],
          [0.174, -0.114, 0.113],
          [0.154, -0.204, 0.154],
          [0.18, -0.276, 0.174],
          [0.29, -0.293, 0.179, 0.07],
        ],
        0.036,
        "326fae",
        mat.ribbon,
        0.075,
        7,
        32,
      );
      strand(
        s,
        [
          [0, 0, 0],
          [-0.026, -0.078, 0.076],
          [0.018, -0.171, 0.124],
          [0.078, -0.234, 0.209, 0.03],
        ],
        0.024,
        "94d7ff",
        mat.ribbon,
        0.081,
        7,
        19,
      );
    });
  const hips = part((s) => {
    const briefs = [
      [-0.116, 0.054, 0.075, 0.019],
      [-0.097, 0.093, 0.102, 0.023],
      [-0.061, 0.137, 0.121, 0.023],
      [-0.03, 0.163, 0.134, 0.018],
      [0.008, 0.171, 0.131, 0.011],
      [0.045, 0.165, 0.115, 0.009],
      [0.075, 0.15, 0.105, 0.007],
      [0.106, 0.124, 0.092, 0.006],
    ];
    // Both panels meet at the hip seams. The back wraps over the thigh
    // sockets and has a continuous swimsuit lining through the pivot.
    const liningShape = briefs.slice(0, 4).concat([
      [0.013, 0.172, 0.129, 0.014],
      [0.031, 0.168, 0.12, 0.012],
    ]);
    shell(s, liningShape, n, lining, mat.leather);
    shell(s, briefs.slice(4), n, skin, surface);
    for (const d of [-1, 1]) {
      const panel = (u, v) => {
        const a = (u - 0.5) * PI;
        const t = Math.abs(Math.sin(a)),
          high = t ** 1.6;
        const low = -0.128 + (d > 0 ? 0.129 : 0.137) * high,
          top = (d > 0 ? 0.047 : 0.034) + (d > 0 ? 0.024 : 0.037) * high;
        const y = mix(low, top, v);
        const row = blendRow(briefs, station(briefs, y) * (briefs.length - 1));
        const x = Math.sin(a) * (row[1] + 0.009);
        const [_, rx, rz, dz] = row;
        const curve = (0.011 + 0.031 * t ** 1.5) * Math.sin(Math.PI * clamp((y + 0.127) / 0.156));
        return [
          x,
          y,
          dz + d * (Math.cos(a) * (rz + 0.012) + curve * (1 - t ** 12) + (d > 0 ? 0.012 : 0) * Math.cos(a)),
        ];
      };
      patchMesh(s, n, 14, (u, v) => [...panel(u, v), u, 1 - v], fabricTint, fabric, false, d > 0);
      for (const edge of [0, 1])
        pipe(
          s,
          Array.from({ length: 26 }, (_, i) => panel(i / 25, edge)),
          edge ? accent : lining,
          edge ? 0.0029 : 0.005,
        );
    }
    for (const d of [-1, 1]) gem(s, d * 0.158, 0.049, -0.048, 0.01);
    const belt = (p, a) => [p[0], p[1] + 0.021 * Math.sin(a + 0.12), p[2]];
    shell(
      s,
      [
        [0.064, 0.159, 0.114, 0.004],
        [0.072, 0.158, 0.116, 0.004],
        [0.113, 0.143, 0.111, 0.004],
        [0.118, 0.141, 0.107, 0.004],
      ],
      n,
      leather,
      mat.leather,
      belt,
    );
    for (let i = 0; i < 6; i++) {
      const a = (i - 2.5) * 0.98;
      const m = at(base, 0.153 * Math.sin(a), 0.09 + 0.02 * Math.sin(a), -0.11 * Math.cos(a), 0, -a, 0.08);
      s.box(m, 0, 0, 0, 0.014, 0.06, 0.012, "383139", mat.leather);
      s.box(m, 0, 0.013, -0.007, 0.008, 0.008, 0.002, accent, metal);
      if (i !== 2 && i !== 3) {
        s.box(m, 0, 0, -0.017, 0.072, 0.081, 0.046, leather, mat.carbon);
        s.box(m, 0, 0.018, -0.038, 0.079, 0.043, 0.014, lining, mat.leather);
        s.box(m, 0, 0.008, -0.049, 0.017, 0.026, 0.008, accent, metal);
      }
    }
    s.box(base, 0, 0.091, -0.116, 0.076, 0.048, 0.012, accent, metal);
    s.box(base, 0, 0.091, -0.124, 0.06, 0.034, 0.008, leather, mat.leather);
    gem(s, 0, 0.091, -0.129, 0.012);
  });
  const rings = lightweight ? 12 : 22;
  const thigh = part((s) => {
    shell(
      s,
      [
        [-0.18, 0.09, 0.093, 0.008],
        [-0.124, 0.096, 0.105, 0.011],
        [-0.063, 0.098, 0.113, 0.018],
        [-0.009, 0.093, 0.106, 0.025],
        [0.033, 0.078, 0.088, 0.023],
        [0.057, 0.052, 0.054, 0.021],
        [0.074, 0.02, 0.034, 0.015],
      ],
      rings,
      skin,
      surface,
    );
    shell(
      s,
      [
        [-0.159, 0.099, 0.104, 0.013],
        [-0.123, 0.1, 0.109, 0.013],
      ],
      rings,
      "bc9894",
      mat.lace,
      null,
      5,
    );
    for (const y of [-0.161, -0.122])
      shell(
        s,
        [
          [y - 0.005, 0.1, 0.108, 0.013],
          [y + 0.005, 0.101, 0.11, 0.013],
        ],
        rings,
        leather,
        mat.leather,
      );
  });
  const holster = part((s) => {
    shell(
      s,
      [
        [-0.239, 0.09, 0.091, 0.008],
        [-0.209, 0.094, 0.095, 0.008],
      ],
      rings,
      leather,
      mat.leather,
    );
    shell(
      s,
      [
        [-0.15, 0.103, 0.108, 0.013],
        [-0.12, 0.102, 0.112, 0.013],
      ],
      rings,
      "201e28",
      mat.leather,
    );
    for (const y of [-0.137, -0.224]) {
      s.box(base, 0.063, y, -0.076, 0.037, 0.031, 0.014, accent, metal, 0, -0.65);
      s.box(base, 0.068, y, -0.081, 0.023, 0.018, 0.013, leather, mat.leather, 0, -0.65);
    }
    s.box(base, 0.108, -0.183, 0.017, 0.046, 0.151, 0.088, leather, mat.carbon, -0.12);
    s.box(base, 0.131, -0.163, 0.009, 0.01, 0.071, 0.08, "363340", mat.leather, -0.12);
    s.box(base, 0.109, -0.087, 0.041, 0.038, 0.058, 0.065, lining, mat.graphite, 0.12);
    s.box(base, 0.109, -0.061, 0.079, 0.036, 0.037, 0.076, leather, mat.leather, -0.18);
    s.box(base, 0.138, -0.136, 0.006, 0.008, 0.012, 0.075, accent, metal);
  });
  // The stocking spans the knee as one continuous surface. Its ends
  // tuck underneath the upper lace band and the boot.
  const stocking = part((s) => {
    shell(
      s,
      [
        [-0.314, 0.038, 0.047, 0.006],
        [-0.243, 0.047, 0.056, 0.014],
        [-0.175, 0.058, 0.067, 0.021],
        [-0.128, 0.061, 0.071, 0.021],
        [-0.086, 0.058, 0.068, 0.016],
        [-0.052, 0.052, 0.061, 0.008],
        [-0.031, 0.052, 0.06, 0.003],
        [-0.015, 0.054, 0.062, -0.001],
        [0, 0.056, 0.064, -0.003],
        [0.018, 0.057, 0.065, -0.002],
        [0.034, 0.059, 0.067, -0.001],
        [0.061, 0.065, 0.072, 0.002],
        [0.091, 0.071, 0.078, 0.003],
        [0.112, 0.075, 0.081, 0.004],
        [0.176, 0.084, 0.086, 0.007],
        [0.232, 0.093, 0.097, 0.009],
        [0.269, 0.098, 0.104, 0.012],
        [0.29, 0.097, 0.108, 0.013],
      ],
      rings,
      skin,
      mat.flexLeg,
    );
  });
  const calf = part((s) => {
    shell(
      s,
      [
        [-0.44, 0.048, 0.052, 0],
        [-0.401, 0.052, 0.061, 0.006],
        [-0.364, 0.046, 0.062, 0.008],
        [-0.34, 0.054, 0.061, 0.009],
        [-0.295, 0.052, 0.06, 0.01],
        [-0.282, 0.053, 0.064, 0.011],
      ],
      rings,
      leather,
      mat.leather,
    );
    for (const y of [-0.381, -0.327, -0.295]) {
      shell(
        s,
        [
          [y - 0.006, 0.055, 0.065, 0.007],
          [y + 0.007, 0.055, 0.065, 0.007],
        ],
        rings,
        lining,
        mat.leather,
      );
      s.box(base, 0, y, -0.058, 0.042, 0.009, 0.01, accent, metal);
    }
    if (hunter) spike(s, [0, -0.299, 0.052], [0, -0.205, 0.153], 0.018);
  });
  const foot = part((s) => {
    shell(
      s,
      [
        [-0.077, 0.058, 0.137, -0.064],
        [-0.058, 0.061, 0.139, -0.066],
        [-0.033, 0.057, 0.127, -0.056],
        [-0.008, 0.053, 0.092, -0.023],
        [0.017, 0.051, 0.062, 0.004],
        [0.053, 0.046, 0.05, 0.006],
      ],
      rings,
      leather,
      mat.leather,
    );
    shell(
      s,
      [
        [-0.088, 0.058, 0.135, -0.064],
        [-0.07, 0.061, 0.14, -0.064],
      ],
      rings,
      "10121a",
      mat.graphite,
    );
    s.box(base, 0, -0.069, 0.033, 0.079, 0.039, 0.084, lining, mat.leather);
    for (let i = 0; i < 4; i++)
      s.box(
        base,
        0,
        -0.012 + 0.009 * i,
        -0.114 + 0.017 * i,
        0.061,
        0.006,
        0.007,
        "645355",
        mat.leather,
        -0.36,
        0,
        i % 2 ? 0.15 : -0.15,
      );
  });
  const upper = part((s) => {
    shell(
      s,
      [
        [-0.13, 0.051, 0.053, 0.002],
        [-0.094, 0.052, 0.055, 0.001],
        [-0.064, 0.053, 0.057, 0.002],
        [-0.04, 0.056, 0.06, 0.003],
        [-0.018, 0.058, 0.061, 0.003],
        [0, 0.057, 0.059, 0.003],
        [0.016, 0.054, 0.055, 0.003],
        [0.03, 0.047, 0.048, 0.004],
        [0.041, 0.035, 0.037, 0.004],
        [0.049, 0.021, 0.023, 0.003],
        [0.053, 0.001, 0.001, 0.003],
      ],
      rings,
      skin,
      surface,
    );
    shell(
      s,
      [
        [-0.137, 0.055, 0.057, 0.002],
        [-0.116, 0.054, 0.057, 0.002],
      ],
      rings,
      leather,
      mat.leather,
    );
    shell(
      s,
      [
        [-0.13, 0.056, 0.058, 0.002],
        [-0.125, 0.056, 0.058, 0.002],
      ],
      rings,
      accent,
      metal,
    );
  });
  const sleeve =
    !hunter &&
    part((s) => {
      shell(
        s,
        [
          [-0.155, 0.057, 0.059, 0],
          [-0.137, 0.058, 0.06, 0],
          [-0.066, 0.063, 0.067, 0],
          [0.012, 0.065, 0.07, 0],
          [0.036, 0.054, 0.056, 0],
          [0.049, 0.012, 0.013, 0],
        ],
        rings,
        ice ? "a7c3d8" : "802332",
        mat.leather,
      );
      for (const y of [-0.115, -0.147])
        shell(
          s,
          [
            [y - 0.005, 0.062, 0.067, 0],
            [y + 0.005, 0.062, 0.067, 0],
          ],
          rings,
          accent,
          metal,
        );
    });
  const forearm = part((s) => {
    shell(
      s,
      [
        [-0.179, 0.034, 0.036],
        [-0.123, 0.041, 0.045],
        [-0.078, 0.044, 0.048],
        [-0.055, 0.043, 0.046],
        [-0.039, 0.042, 0.044],
        [-0.026, 0.041, 0.043],
        [-0.013, 0.04, 0.042],
        [0, 0.04, 0.042],
        [0.013, 0.04, 0.042],
        [0.026, 0.04, 0.043],
        [0.039, 0.041, 0.045],
        [0.056, 0.042, 0.047],
        [0.078, 0.043, 0.048],
        [0.117, 0.047, 0.052],
        [0.154, 0.05, 0.053],
        [0.185, 0.051, 0.052],
      ],
      rings,
      skin,
      hunter ? mat.hunterArm : mat.flexArm,
    );
  });
  const lower = part((s) => {
    if (hunter) {
      for (const d of [-1, 1]) {
        const blade = [
          [d * 0.012, -0.248, -0.018, 0.16],
          [d * 0.034, -0.172, -0.027, 0.94],
          [d * 0.042, -0.104, -0.017, 0.86],
          [d * 0.061, -0.037, -0.007, 0.42],
          [d * 0.073, 0.019, 0.033, 0.02],
        ];
        prong(s, blade, 0.022, "edd3ff", mat.chitin, 0.61, 7, 9);
        prong(
          s,
          blade.map(([x, y, z, w]) => [x, y, z - 0.012 * w, w]),
          0.0026,
          "eaaf74",
          mat.gilt,
          0.8,
          4,
          7,
        );
      }
    }
    shell(
      s,
      [
        [-0.279, 0.031, 0.036, 0],
        [-0.25, 0.036, 0.042, 0],
        [-0.224, 0.035, 0.042, 0],
        [-0.197, 0.039, 0.045, 0.004],
        [-0.162, 0.042, 0.05, 0.005],
      ],
      rings,
      leather,
      hunter ? mat.chitin : mat.leather,
    );
    for (const y of [-0.24, -0.186])
      shell(
        s,
        [
          [y - 0.005, 0.04, 0.047, 0.004],
          [y + 0.005, 0.041, 0.047, 0.004],
        ],
        rings,
        accent,
        metal,
      );
    if (hunter)
      for (let i = 0; i < 3; i++)
        spike(s, [0, -0.128 + i * 0.04, 0.035], [0, -0.057 + i * 0.077, 0.173 - 0.018 * i], 0.022);
  });
  const hand = part((s) => {
    s.oval(base, 0, -0.038, 0, 0.037, 0.055, 0.026, leather, hunter ? mat.chitin : mat.leather);
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.018;
      const tip = -0.132 + 0.011 * Math.abs(j - 1);
      strand(
        s,
        [
          [x, -0.064, 0],
          [x, -0.085, -0.004],
          [x, tip + 0.012, -0.019],
          [x, tip, -0.038, 0.68],
        ],
        0.01,
        leather,
        mat.leather,
        0.96,
        5,
        5,
      );
      if (hunter) spike(s, [x, tip, -0.032], [x * 1.9, tip - 0.092, -0.113], 0.014);
      else s.oval(base, x, tip, -0.035, 0.007, 0.009, 0.013, skin, surface, 6);
    }
    strand(
      s,
      [
        [0.021, -0.023, -0.006],
        [0.037, -0.049, -0.022],
        [0.019, -0.078, -0.046, 0.73],
      ],
      0.013,
      leather,
      mat.leather,
      0.85,
      6,
      5,
    );
  });
  return {
    head,
    tail,
    torso,
    jacket,
    scarf,
    hips,
    thigh,
    holster,
    stocking,
    calf,
    foot,
    upper,
    sleeve,
    forearm,
    lower,
    hand,
  };
}
// A bend plane and two fixed lengths specify each limb. Scale just the Y axis
// of a segment for the small residual stretch when reaching over a magazine.
function mountBone(a, b, len, ref) {
  const y = unit(sub(a, b));
  const x = unit(cross(y, Math.abs(dot(y, ref)) > 0.982 ? [0, 1, 0] : ref)),
    z = cross(x, y);
  return [...x, ...y.map((t) => (t * Math.hypot(...sub(a, b))) / len), ...z, ...a];
}
function elbowFor(a, b, pole, l = 0.306, h = 0.261) {
  const v = sub(b, a),
    distance = Math.max(0.001, Math.hypot(...v)),
    dir = unit(v);
  const along = clamp((l * l - h * h + distance * distance) / (2 * distance), 0, l);
  const side = unit(offset(pole, dir, -dot(dir, pole)));
  return offset(offset(a, dir, along), side, Math.sqrt(Math.max(0.0004, l * l - along * along)));
}
// Magazine motion follows the insert and bolt sounds in movePlayer. Both
// perspectives, the support hand and every remote player share these curves.
function reloadMotion(p) {
  const t = p?.reload > 0 ? 1 - p.reload / p.loadTime : 0;
  const lift = smoothMotion(t / 0.23) * smoothMotion((1 - t) / 0.31);
  const hold = smoothMotion((t - 0.045) / 0.15) * smoothMotion((0.835 - t) / 0.19);
  const pull = smoothMotion((t - 0.183) / 0.167) * smoothMotion((0.57 - t) / 0.146);
  const seat = smoothMotion((t - 0.522) / 0.048) * smoothMotion((0.66 - t) / 0.09);
  const bolt =
    p?.reload > 0 ? smoothMotion((0.316 - p.reload) / 0.106) * smoothMotion((p.reload - 0.074) / 0.136) : 0;
  return { lift, hold, pull, seat, bolt };
}
function agentPose(root, time, player) {
  const show = !player,
    p = player || {};
  const cycle = (p.bob || 0) / TAU;
  const phase = cycle * TAU - fieldStride.stance * PI,
    speed = show ? 0 : p.walk,
    sway = Math.sin(phase) * speed,
    support = Math.cos(phase) * speed,
    lateral = p.sideStep || 0,
    forward = p.forwardStep || 0;
  const breath = Math.sin(time * 2.31) + 0.239 * Math.sin(time * 4.62 - 0.61);
  const lean = 0.085 * lateral + (p.sway || 0) * 1.49;
  const crouch = show ? 0 : 0.024 * p.aim + 0.077 * clamp(p.dash * 6);
  const pelvis = at(
    base,
    show ? 0.012 + 0.006 * breath : support * 0.028 + 0.019 * lateral,
    (show ? 0.908 : 0.895) - crouch - 0.052 * support * support + 0.004 * breath,
    0,
    0.015,
    show ? -0.19 + 0.015 * breath : -0.125 - 0.138 * sway * forward + 0.13 * lateral,
    show ? -0.048 : -0.052 * support + 0.33 * lean,
  );
  const feet = [];
  for (let i = 0; i < 2; i++) {
    const d = i ? 1 : -1,
      u = cycle + (i ? 0 : 0.5);
    if (show) feet.push({ x: d * 0.168, y: 0.089, z: d * -0.077, roll: 0 });
    else {
      const f = bootPath(u - Math.floor(u), fieldStride, d, speed, 0.159, forward, lateral);
      f.z += d * (0.066 + 0.05 * Math.abs(lateral)) - 0.026;
      feet.push(f);
    }
  }
  settlePelvis(pelvis, feet, 0.088);
  const hips = join(root, pelvis);
  const legs = plantedLegs(root, pelvis, feet, 0.088);
  const dip = 0.895 - pelvis[10];
  const flinch = show ? 0 : p.slide;
  const pitch = show ? 0 : p.pitch;
  const { lift: reload, hold, pull, seat, bolt } = reloadMotion(p);
  const torso = at(
    hips,
    0,
    0,
    0,
    (show ? 0.021 : -0.084 - 0.044 * speed) + pitch * 0.49 + 0.085 * flinch + 0.014 * breath,
    show ? 0.254 - 0.01 * breath : 0.48 + 0.16 * sway * forward - 0.15 * lateral + 0.094 * reload,
    show ? 0.08 : 0.079 * reload + 0.029 * support + 0.67 * lean,
  );
  const head = at(
    torso,
    0,
    0.702,
    -0.039,
    show ? -0.17 + 0.016 * Math.sin(time * 2) : 0.11 + pitch * 0.37,
    show ? -0.237 + 0.05 * Math.sin(time) : -0.348 - 0.114 * reload - lean,
    show ? -0.076 + 0.018 * Math.sin(1.59 * time) : 0.064 - 0.53 * lean + 0.034 * flinch,
  );
  const arms = [];
  const gun = show
    ? at(root, -0.265, 0.997 + 0.007 * Math.sin(time * 2.4), -0.188, 0.986, PI + 0.73, 0.87)
    : at(
        root,
        -0.128 + 0.055 * reload - lean * 0.28 + sway * 0.011,
        1.422 -
          dip * 0.81 +
          0.031 * flinch +
          0.138 * Math.sin(pitch) -
          0.118 * reload +
          0.004 * breath +
          0.024 * seat,
        0.042 * flinch - 0.21 - 0.034 * speed + 0.037 * bolt,
        -pitch - 0.134 * flinch + 0.43 * reload + clamp(p.equip * 3) * 0.7,
        PI + 0.04 - 0.2 * reload,
        0.031 - 0.49 * reload + 0.62 * lean + 0.016 * sway + 0.058 * seat,
      );
  for (const d of [-1, 1]) {
    const ref = vector(root, 0, 0, 1);
    const arm = point(torso, d * 0.177, 0.462, 0.001);
    const handle = p.gun === 3;
    const handMatrix =
      d < 0
        ? at(gun, 0.027, -0.091, -0.023, -0.09, -0.5, 0.16)
        : show
          ? at(hips, 0.186, 0.092, -0.034, 0.68, -0.33, -0.61)
          : at(
              gun,
              mix(handle ? -0.116 : -0.04, -0.045, hold) + 0.039 * pull,
              -0.097 - 0.181 * pull + 0.013 * seat,
              mix(handle ? 0.338 : 0.322, 0.213, hold) - 0.039 * pull,
              2.44 - 0.58 * hold,
              0.5,
              0.71 + 0.44 * pull,
            );
    const handPoint = point(handMatrix);
    const elbow = elbowFor(
      arm,
      handPoint,
      vector(root, d * (show ? 0.84 : 0.63), show ? -0.69 : -1, show ? 0.7 : 0.24),
    );
    arms.push({
      shoulder: mountBone(arm, elbow, 0.306, ref),
      elbow: mountBone(elbow, handPoint, 0.261, ref),
      hand: handMatrix,
    });
  }
  return { hips, torso, head, legs, arms, gun, sway: Math.sin(phase - 0.72) * speed + lean * 3 };
}
// Keep the flex transform at the same twelve floats as a rigid instance.
// The upper and lower tangents retain their actual lengths during IK reach.
function hinge(upper, lower) {
  const a = upper.slice(3, 6),
    b = lower.slice(3, 6);
  const ref = upper.slice(0, 3),
    normal = cross(a, b);
  const size = Math.hypot(...ref),
    bend = Math.hypot(...normal);
  const sign = dot(normal, ref) < 0 ? -1 : 1;
  const x = bend < 0.0001 ? ref : normal.map((t) => (t * sign * size) / bend);
  return [...x, ...a, ...b, ...point(lower)];
}
function operatorRenderer(r) {
  const rigs = new Map();
  return (id, pose, outfit, time, tint, velocity = 0) => {
    if (!rigs.has(id)) rigs.set(id, operatorParts(r, id, id === 2));
    const rig = rigs.get(id),
      { hips, torso, head, legs, arms } = pose;
    const jacket = outfit === 1 && id !== 2;
    function put(piece, m, weight = 1) {
      if (piece) r.put(piece, m, tint, weight);
    }
    put(rig.hips, hips);
    put(jacket ? rig.jacket : rig.torso, torso);
    put(rig.head, head);
    const swing = 0.052 * Math.sin(time * 2.36) + 0.157 * (pose.sway ?? velocity * Math.sin(time * 6.4));
    if (rig.tail)
      put(
        rig.tail,
        at(
          head,
          0,
          0.108,
          0.098,
          -0.066 - 0.29 * velocity + 0.06 * Math.cos(time * 3),
          swing,
          0.075 + 0.62 * swing,
        ),
        1 - clamp(velocity),
      );
    if (rig.scarf && !jacket)
      put(rig.scarf, at(torso, 0, 0.547, 0.049, -velocity * 0.49, swing, 0.03), 1 - clamp(velocity));
    for (let i = 0; i < 2; i++) {
      const { hip, knee, foot } = legs[i],
        { shoulder, elbow, hand } = arms[i];
      put(rig.thigh, hip);
      put(rig.stocking, hinge(hip, knee));
      put(rig.calf, knee);
      put(rig.foot, foot);
      if (i === 1 && id !== 2) put(rig.holster, hip);
      put(jacket ? rig.sleeve : rig.upper, shoulder);
      put(rig.forearm, hinge(shoulder, elbow));
      put(rig.lower, elbow);
      put(rig.hand, i === 1 ? at(hand, 0, 0, 0, 0, 0, 0, -1, 1, 1) : hand);
    }
  };
}
