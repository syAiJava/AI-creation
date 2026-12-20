// Each part is authored once in joint space and instanced for the entire horde.
function infectedModels(r, agent) {
  const bone = "857b6e",
    blood = "5b2119",
    boot = "262627",
    C = mat.cloth,
    M = mat.steel;
  function make(build, cast = true) {
    const s = new Shape();
    build(s);
    return r.mesh(s, "solid", cast);
  }
  // Indexed facial surfaces. Coordinates on the front hemisphere stay tied
  // to the eyes, mouth and bone structure as the jaw narrows.
  function monsterHead(i, far = false) {
    return make((s) => {
      const spitter = i === 3,
        tyrant = i === 4,
        runner = i === 1;
      const skin = tyrant ? mat.tyrant : spitter ? mat.viper : mat.ghoul;
      const pigment = tyrant
        ? "fff3ed"
        : spitter
          ? "f7ffdc"
          : runner
            ? "ffc19f"
            : i === 2
              ? "cdc1be"
              : "f2e6cf";
      const ridges = tyrant ? mat.basalt : spitter ? mat.carapace : C;
      const shellTint = tyrant ? "ebe1e5" : spitter ? "788143" : runner ? "966053" : "645e61";
      const layers = [
        [-0.145, 0.018, 0.047, -0.067],
        [-0.133, 0.072, 0.092, -0.043],
        [-0.106, 0.096, 0.111, -0.034],
        [-0.074, 0.103, 0.113, -0.03],
        [-0.038, 0.117, 0.123, -0.021],
        [0.003, 0.133, 0.133, -0.01],
        [0.046, 0.139, 0.144, 0],
        [0.077, 0.133, 0.147, 0.005],
        [0.122, 0.144, 0.148, 0.009],
        [0.161, 0.122, 0.141, 0.019],
        [0.194, 0.084, 0.092, 0.021],
        [0.213, 0.008, 0.019, 0.014],
      ];
      const surface = (u, v, back) => {
        const a = (u - 0.5) * PI + (back ? PI : 0);
        const [x, y, z] = section(layers, v, a);
        const tx = 0.5 + Math.sin(a) * 0.5,
          ty = (0.198 - y) / 0.339;
        if (back) return [x, y, z, u, ty];
        const dx = Math.abs(tx - 0.5);
        const basin = (a, b, w, h) => Math.exp(-(((dx - a) / w) ** 2 + ((ty - b) / h) ** 2));
        const lift =
          basin(0, 0.437, 0.093, 0.178) * 0.032 -
          basin(0.216, 0.28, 0.109, 0.064) * 0.022 +
          basin(0.21, 0.186, 0.21, 0.062) * 0.018 +
          basin(0.303, 0.41, 0.134, 0.09) * 0.019 -
          basin(0, 0.666, 0.139, 0.1) * 0.029 +
          basin(0.177, 0.684, 0.057, 0.153) * 0.019;
        const cheek = spitter ? basin(0.344, 0.502, 0.11, 0.145) : 0;
        return [x * (1 + 0.19 * cheek), y, z - Math.cos(a) * (lift + 0.045 * cheek), tx, ty];
      };
      patchMesh(s, far ? 8 : 24, far ? 7 : 24, (u, v) => surface(u, v, false), pigment, skin);
      patchMesh(s, far ? 6 : 12, far ? 6 : 11, (u, v) => surface(u, v, true), shellTint, ridges);
      for (const d of [-1, 1]) {
        // A sharp rim, swept cranial spikes and flared gill sacs keep each
        // type identifiable against both the sky and the road.
        if (tyrant || runner || spitter) {
          const tall = tyrant ? 0.328 : runner ? 0.25 : 0.187;
          strand(
            s,
            [
              [d * 0.087, 0.115, 0.023, 1],
              [d * 0.123, 0.156, 0.043, 1.02],
              [d * (tyrant ? 0.213 : 0.143), tall - 0.058, 0.141, 0.53],
              [d * (tyrant ? 0.178 : 0.113), tall, 0.212, 0.024],
            ],
            tyrant ? 0.062 : 0.033,
            shellTint,
            ridges,
            1.1,
            far ? 4 : 7,
            far ? 3 : 8,
          );
          if (tyrant)
            for (let j = 0; j < 2; j++)
              s.rod(
                base,
                [d * 0.116, 0.062 + j * 0.053, 0.031],
                [d * (0.219 - j * 0.049), 0.106 + j * 0.115, 0.188 + j * 0.056],
                0.044,
                0.001,
                "faf3f1",
                mat.basalt,
                8,
              );
        }
        if (far) continue;
        const heat = spitter ? "d3ff37" : tyrant ? "ff7e09" : "ff6214";
        s.oval(base, d * 0.057, 0.101, -0.124, 0.011, 0.006, 0.007, heat, mat.light, 7);
        if (spitter) {
          for (let k = 0; k < 3; k++)
            s.oval(
              base,
              d * (0.126 + k * 0.003),
              0.045 - 0.036 * k,
              -0.046,
              0.022,
              0.031,
              0.04,
              k % 2 ? "7a9d22" : "4d862a",
              mat.lacquer,
              7,
            );
          strand(
            s,
            [
              [d * 0.097, -0.031, -0.085, 0.86],
              [d * 0.139, -0.098, -0.087, 0.43],
              [d * 0.099, -0.19, -0.119, 0.022],
            ],
            0.017,
            "b3f41b",
            mat.pulse,
            0.8,
            5,
            6,
          );
        } else {
          strand(
            s,
            [
              [d * 0.086, 0.019, -0.095, 0.3],
              [d * 0.134, 0.076, -0.047, 0.82],
              [d * 0.14, 0.115, 0.054, 0.74],
              [d * 0.084, 0.16, 0.134, 0.021],
            ],
            0.021,
            shellTint,
            ridges,
            1.22,
            6,
            6,
          );
        }
        // Interlocking upper fangs and small lower canines.
        for (let j = 0; j < 3; j++) {
          const x = d * (0.012 + 0.015 * j),
            h = tyrant ? 0.052 : 0.031;
          s.rod(
            base,
            [x, 0.009, -0.157],
            [x * 0.92, 0.005 - h * (j === 2 ? 1 : 0.45), -0.166],
            j === 2 ? 0.0084 : 0.005,
            0.001,
            "e9c6a3",
            mat.leather,
            6,
          );
          s.rod(
            base,
            [x, -0.081, -0.153],
            [x * 0.94, -0.081 + h * (j === 2 ? 0.55 : 0.36), -0.159],
            0.006,
            0.001,
            "c6ae92",
            mat.leather,
            5,
          );
        }
        if (tyrant)
          strand(
            s,
            [
              [d * 0.06, -0.089, -0.087, 1.2],
              [d * 0.106, -0.088, -0.147, 0.71],
              [d * 0.111, -0.019, -0.204, 0.4],
              [d * 0.103, 0.031, -0.212, 0.018],
            ],
            0.028,
            "e6c396",
            mat.basalt,
            1,
            7,
            7,
          );
      }
    });
  }
  const heads = Array.from({ length: 5 }, (_, i) => monsterHead(i));
  const distantHeads = Array.from({ length: 4 }, (_, i) => monsterHead(i, true));
  const visor = make((s) => {
    // Separate, breakable shell. Never bake the forehead plate into the face.
    s.profile(
      base,
      [
        [0.135, 0.154, 0.187, 0.014],
        [0.173, 0.167, 0.184, 0.021],
        [0.224, 0.134, 0.151, 0.028],
        [0.253, 0.073, 0.092, 0.023],
        [0.261, 0.024, 0.036, 0.02],
      ],
      16,
      "424854",
      mat.graphite,
    );
    for (const d of [-1, 1]) {
      s.box(base, d * 0.078, 0.135, -0.147, 0.16, 0.052, 0.064, "8f866b", M, 0, -d * 0.3, d * 0.16);
      s.box(base, d * 0.07, 0.106, -0.16, 0.143, 0.012, 0.057, "ff8c07", mat.pulse, 0, -d * 0.3, d * 0.16);
      s.box(base, d * 0.142, 0.049, -0.013, 0.064, 0.157, 0.152, "36353b", mat.graphite, -0.21, 0, d * 0.14);
      s.box(base, d * 0.094, 0.006, -0.131, 0.113, 0.095, 0.058, "37383d", M, 0.115, -d * 0.44, d * 0.38);
      for (let k = 0; k < 4; k++)
        s.box(
          base,
          d * (0.013 + k * 0.019),
          -0.043 + k * 0.007,
          -0.168 + 0.005 * k,
          0.015,
          0.109,
          0.034,
          k === 0 ? "ef7d2b" : "484851",
          k === 0 ? mat.pulse : M,
          0.178,
          -d * 0.18,
          d * 0.13,
        );
      s.rod(base, [d * 0.117, 0.16, -0.112], [d * 0.119, 0.16, -0.152], 0.013, 0.013, "867555", mat.metal, 7);
    }
    s.box(base, 0, 0.177, -0.161, 0.075, 0.076, 0.038, "201e1d", mat.carbon);
    s.box(base, 0, 0.176, -0.182, 0.036, 0.036, 0.009, "ffb931", mat.pulse, 0, 0, PI / 4);
  });
  const warMask = make((s) => {
    for (const d of [-1, 1]) {
      s.box(
        base,
        d * 0.075,
        0.149,
        -0.141,
        0.159,
        0.055,
        0.065,
        "db9867",
        mat.basalt,
        0.08,
        -d * 0.39,
        d * 0.38,
      );
      s.box(base, d * 0.076, 0.123, -0.161, 0.174, 0.01, 0.022, "ff2b13", mat.pulse, 0, -d * 0.39, d * 0.38);
      s.rod(
        base,
        [d * 0.11, 0.115, -0.117],
        [d * 0.231, 0.309, -0.039],
        0.045,
        0.002,
        "f8c885",
        mat.basalt,
        8,
      );
      s.box(
        base,
        d * 0.084,
        0.008,
        -0.134,
        0.114,
        0.062,
        0.067,
        "c9ac92",
        mat.basalt,
        0.1,
        -d * 0.36,
        d * 0.49,
      );
    }
    s.rod(base, [0, 0.169, -0.131], [0, -0.019, -0.191], 0.055, 0.007, "f7e2a7", mat.basalt, 8);
    s.box(base, 0, 0.172, -0.199, 0.029, 0.044, 0.008, "ffe67d", mat.light, 0, 0, PI / 4);
  });

  const chest = Array.from({ length: 4 }, (_, i) =>
    make((s) => {
      const armored = i === 2;
      const tint = ["c7c2b8", "cf8947", "363737", "58846b"][i];
      s.profile(
        base,
        [
          [-0.032, 0.184, 0.117, 0],
          [0.09, 0.195, 0.131],
          [0.234, 0.174, 0.124],
          [0.377, 0.209, 0.151, -0.014],
          [0.49, 0.243, 0.143, -0.009],
          [0.539, 0.221, 0.109],
          [0.608, 0.084, 0.077, -0.015],
        ],
        12,
        tint,
        C,
        [mat.shirt, mat.hazmat, mat.carapace, mat.vest][i],
        ["fffcf1", "fff5e3", "ffffff", "a8d37d"][i],
      );
      s.rod(base, [0, 0.502, 0], [0.002, 0.7, -0.094], 0.091, 0.077, bone, C);
      s.rod(base, [0, 0.014, 0], [0, 0.065, 0], 0.191, 0.189, boot, M, 12);
      s.box(base, 0, 0.04, -0.197, 0.081, 0.038, 0.018, "968374", M);
      for (const side of [-1, 1]) {
        s.box(base, side * 0.097, 0.545, -0.091, 0.072, 0.105, 0.042, tint, C, 0.12, 0, 0.7 * side);
        if (armored || i === 3) {
          s.box(base, 0.148 * side, 0.424, -0.117, 0.057, 0.266, 0.041, "3a372a", C, -0.084, 0, -side * 0.18);
          s.box(base, 0.16 * side, 0.458, -0.142, 0.06, 0.023, 0.014, "999782", M);
          s.box(base, 0.124 * side, 0.185, -0.123, 0.109, 0.166, 0.091, "393d39", C, -0.17);
          s.box(base, 0.124 * side, 0.216, -0.174, 0.104, 0.07, 0.018, "454b44", C, -0.12);
          s.box(base, 0, 0.346, 0.168, 0.35, 0.462, 0.14, "3a3e35", C);
        }
        if (i === 3) {
          s.rod(base, [side * 0.115, 0.13, 0.248], [side * 0.115, 0.668, 0.248], 0.091, 0.09, "81833c", M);
          s.rod(base, [side * 0.115, 0.47, 0.248], [side * 0.115, 0.56, 0.248], 0.094, 0.094, "dcff60", 10);
          s.oval(base, 0.265 * side, 0.57, 0.023, 0.103, 0.092, 0.15, "91ae46", C, 7);
        }
      }
      if (armored) s.box(base, 0, 0.358, -0.178, 0.107, 0.03, 0.023, "fe661f", 10);
    }),
  );
  const pants = make((s) =>
    s.profile(
      base,
      [
        [-0.132, 0.15, 0.111],
        [-0.078, 0.207, 0.153],
        [0.025, 0.19, 0.132],
      ],
      10,
      "393e40",
      C,
    ),
  );
  const thigh = make((s) => {
    s.profile(
      base,
      [
        [-0.438, 0.086, 0.079],
        [-0.353, 0.087, 0.079],
        [-0.24, 0.109, 0.107],
        [-0.059, 0.114, 0.121],
        [0.025, 0.086, 0.093],
      ],
      8,
      "43474a",
      C,
    );
    s.rod(base, [0, -0.306, 0], [0, -0.241, 0], 0.094, 0.104, "353434", C);
  });
  const shin = make((s) => {
    s.profile(
      base,
      [
        [-0.42, 0.069, 0.059],
        [-0.339, 0.053, 0.062],
        [-0.17, 0.081, 0.089, 0.012],
        [-0.081, 0.084, 0.079, 0.018],
        [0.045, 0.077, 0.075],
      ],
      8,
      "40464b",
      C,
    );
    s.box(base, 0, -0.046, -0.065, 0.125, 0.139, 0.051, "392f2d", C, 0.24);
    s.rod(base, [0, -0.41, 0], [0, -0.29, 0], 0.078, 0.073, boot, C);
  });
  const foot = make((s) => {
    s.box(base, 0, -0.047, -0.046, 0.153, 0.068, 0.271, boot, C);
    s.box(base, 0, -0.077, -0.047, 0.154, 0.033, 0.277, "191b1c");
    s.rod(base, [0, 0.038, 0], [0, -0.034, -0.086], 0.073, 0.078, boot, C, 8);
  });
  const shoulder = make((s) => {
    s.profile(
      base,
      [
        [-0.262, 0.089, 0.085],
        [-0.22, 0.085, 0.091],
        [-0.093, 0.094, 0.103],
        [0.021, 0.091, 0.104],
        [0.069, 0.062, 0.064],
      ],
      8,
      "dedbd3",
      C,
    );
    s.rod(base, [0, -0.31, 0], [0, -0.21, 0], 0.054, 0.064, "b6a095", C);
    for (let j = 0; j < 6; j++) {
      const m = at(base, 0, 0, 0, 0, (j * TAU) / 6);
      s.rod(m, [0, -0.211, -0.069], [0.029, -0.279 - (j % 3) * 0.015, -0.064], 0.041, 0.003, "bdb1a3", C, 5);
    }
  });
  const pad = make((s) => {
    s.profile(
      base,
      [
        [-0.177, 0.105, 0.111],
        [-0.107, 0.128, 0.141],
        [-0.009, 0.138, 0.148],
        [0.064, 0.093, 0.119],
        [0.081, 0.06, 0.089],
      ],
      10,
      "394045",
      mat.graphite,
    );
    s.rod(base, [0, -0.142, 0], [0, -0.119, 0], 0.13, 0.137, "292828", mat.carbon, 10);
    for (const d of [-1, 1])
      s.rod(
        base,
        [d * 0.041, 0.023, -0.088],
        [d * 0.113, 0.145, -0.116],
        0.031,
        0.004,
        "995337",
        mat.basalt,
        7,
      );
    s.box(base, 0, -0.044, -0.142, 0.131, 0.013, 0.016, "de761e", mat.light);
  });
  const forearm = make((s) => {
    s.profile(
      base,
      [
        [-0.287, 0.042, 0.047],
        [-0.206, 0.046, 0.05],
        [-0.093, 0.069, 0.067],
        [0.027, 0.054, 0.056],
      ],
      8,
      "948879",
      C,
    );
    s.rod(base, [0, -0.22, 0], [0.004, -0.196, 0.001], 0.052, 0.056, "714634", C);
    for (const d of [-1, 1])
      strand(
        s,
        [
          [d * 0.014, -0.274, -0.034, 0.07],
          [d * 0.037, -0.174, -0.041, 0.51],
          [d * 0.039, -0.092, -0.056, 1.2],
          [d * 0.021, -0.022, -0.043, 0.24],
        ],
        0.016,
        "a47b65",
        mat.carapace,
        0.8,
        4,
        6,
      );
    s.rod(base, [-0.006, -0.113, -0.042], [0.007, -0.061, -0.044], 0.022, 0.015, "60342a", C);
  });
  const palm = make((s) => {
    s.oval(base, 0, -0.057, 0.004, 0.055, 0.077, 0.035, bone, C, 6);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.023;
      s.rod(
        base,
        [x, -0.076, 0],
        [x * 1.39, -0.153 + 0.008 * Math.abs(i - 1), 0.013],
        0.014,
        0.011,
        "8d7366",
        C,
        5,
      );
      s.rod(
        base,
        [x * 1.39, -0.153 + 0.008 * Math.abs(i - 1), 0.013],
        [x * 1.41, -0.176 + 0.012 * Math.abs(i - 1), -0.021],
        0.012,
        0.007,
        blood,
        C,
        5,
      );
    }
    s.rod(base, [0.038, -0.042, 0], [0.08, -0.101, -0.031], 0.022, 0.012, bone, C, 5);
  }, false);
  // Exposed tissue on the left shoulder, a runner's torn hazard suit,
  // overlapping ceramic plates and an acid sac have different silhouettes.
  const mutations = Array.from({ length: 4 }, (_, id) =>
    make((s) => {
      if (id === 0) {
        s.oval(base, 0.177, 0.48, -0.076, 0.113, 0.114, 0.116, "8e5841", mat.carapace, 9);
        for (let j = 0; j < 5; j++) {
          const x = 0.006 + j * 0.041,
            y = 0.281 + j * 0.043;
          strand(
            s,
            [
              [x - 0.064, y + 0.074, -0.117, 0.23],
              [x, y, -0.167, 0.71],
              [x + 0.043, y + 0.064, -0.15, 0.74],
              [x + 0.11, y + 0.137, -0.05, 0.02],
            ],
            0.025,
            "7f4632",
            mat.carapace,
            0.81,
            5,
            6,
          );
          s.rod(
            base,
            [0.163, 0.488 + j * 0.014, 0.024 * j],
            [0.366 - j * 0.042, 0.612 + 0.052 * j, 0.039 * j],
            0.048,
            0.002,
            "cab399",
            mat.carapace,
            6,
          );
          s.oval(
            base,
            x + 0.034,
            y + 0.046,
            -0.151,
            0.011,
            0.012,
            0.011,
            j % 2 ? "e8510c" : "f58421",
            mat.light,
            5,
          );
        }
      } else if (id === 1) {
        for (let i = 0; i < 5; i++) {
          const z = 0.006 + i * 0.049;
          s.rod(
            base,
            [-0.083, 0.504, z],
            [0.083, 0.822 - i * 0.053, z + 0.18],
            0.059,
            0.009,
            "db895d",
            mat.basalt,
            6,
          );
        }
        for (const d of [-1, 1]) {
          for (let i = 0; i < 3; i++)
            s.rod(
              base,
              [0.132 * d, 0.392 + 0.052 * i, -0.032],
              [d * (0.311 + 0.043 * i), 0.453 + 0.085 * i, 0.147],
              0.052,
              0.005,
              "d8814a",
              mat.carapace,
              6,
            );
          strand(
            s,
            [
              [d * 0.046, 0.268, -0.134, 0.14],
              [d * 0.136, 0.438, -0.128, 0.84],
              [d * 0.157, 0.531, -0.102, 0.96],
              [d * 0.136, 0.61, 0.013, 0.2],
            ],
            0.026,
            "a93508",
            C,
            0.68,
            5,
            7,
          );
        }
      } else if (id === 2) {
        for (let i = 0; i < 3; i++) {
          s.box(
            base,
            0,
            0.39 + 0.061 * i,
            -0.166,
            0.297 - i * 0.017,
            0.062,
            0.071,
            "353f46",
            mat.graphite,
            -0.167,
          );
          for (const d of [-1, 1]) {
            s.box(
              base,
              d * 0.091,
              0.372 + 0.061 * i,
              -0.201,
              0.124,
              0.014,
              0.014,
              "b45121",
              M,
              0,
              0,
              d * 0.23,
            );
            s.box(
              base,
              d * 0.189,
              0.324 + 0.081 * i,
              -0.075,
              0.101,
              0.087,
              0.128,
              "393c3d",
              mat.carbon,
              0.056,
              d * 0.16,
              d * 0.22,
            );
          }
        }
        s.box(base, 0, 0.46, -0.211, 0.106, 0.014, 0.009, "ff6614", mat.pulse);
      } else {
        for (const d of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const q = i * 0.047;
            s.oval(
              base,
              d * (0.118 + q),
              0.557 - q * 0.39,
              -0.09 + 0.6 * q,
              0.082,
              0.1 - i * 0.007,
              0.097,
              "497820",
              mat.lacquer,
              7,
            );
            s.oval(
              base,
              d * (0.127 + q),
              0.582 - q * 0.39,
              -0.18 + 0.6 * q,
              0.021,
              0.03,
              0.013,
              "99ec28",
              mat.pulse,
              6,
            );
          }
          strand(
            s,
            [
              [d * 0.046, 0.343, -0.143, 0.33],
              [d * 0.13, 0.451, -0.19, 0.82],
              [d * 0.212, 0.58, -0.137, 0.68],
              [d * 0.163, 0.724, 0.109, 0.09],
            ],
            0.036,
            "668439",
            mat.carapace,
            1.3,
            6,
            7,
          );
        }
        s.oval(base, 0, 0.383, -0.152, 0.118, 0.151, 0.089, "5da415", mat.lacquer, 10);
        s.oval(base, 0, 0.399, -0.237, 0.038, 0.08, 0.015, "adff2d", mat.pulse, 7);
      }
    }),
  );
  const claws = make((s) => {
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.047;
      strand(
        s,
        [
          [x, -0.065, 0.017, 0.97],
          [x * 1.39, -0.167, -0.012, 0.76],
          [x * 1.69, -0.241, -0.071, 0.39],
          [x * 1.74, -0.243, -0.115, 0.025],
        ],
        0.021,
        "cd9269",
        mat.basalt,
        0.91,
        5,
        6,
      );
    }
  }, false);
  const fist = make((s) => {
    s.profile(
      base,
      [
        [-0.34, 0.081, 0.083],
        [-0.297, 0.093, 0.122],
        [-0.214, 0.127, 0.118],
        [-0.083, 0.117, 0.111],
        [0.021, 0.071, 0.073],
      ],
      10,
      "ebd1b4",
      mat.basalt,
    );
    for (const d of [-1, 1]) {
      s.rod(base, [0.06 * d, -0.14, 0], [0.157 * d, 0.039, 0.085], 0.041, 0.002, "cab28d", mat.basalt);
      s.rod(base, [0.076 * d, -0.12, -0.063], [0.044 * d, -0.308, -0.093], 0.016, 0.007, "ff4c0b", mat.pulse);
    }
  });
  const boss = make((s) => {
    s.profile(
      base,
      [
        [0.089, 0.179, 0.161],
        [0.23, 0.238, 0.184],
        [0.427, 0.29, 0.219],
        [0.519, 0.318, 0.21],
        [0.612, 0.273, 0.162],
        [0.684, 0.143, 0.108],
      ],
      14,
      "ded1be",
      mat.basalt,
    );
    for (const d of [-1, 1]) {
      s.oval(base, 0.289 * d, 0.511, 0.025, 0.179, 0.179, 0.219, "efd4c3", mat.basalt, 12);
      for (let i = 0; i < 5; i++) {
        const h = d > 0 ? 1 : 0.79;
        const x = d * (0.19 + i * 0.048);
        strand(
          s,
          [
            [x, 0.518, 0.056, 1],
            [x * 1.09, 0.69 - 0.026 * i, 0.061, 0.82],
            [x * 1.23, h * (0.89 - 0.031 * i), 0.032 * i, 0.44],
            [x * 1.31, h * (1.023 - 0.049 * i), 0.034 + i * 0.049, 0.024],
          ],
          0.061,
          "f0c6aa",
          mat.basalt,
          0.78,
          7,
          8,
        );
        s.rod(
          base,
          [x, 0.528, -0.165],
          [x * 1.06, 0.601 - i * 0.012, -0.142],
          0.009,
          0.002,
          "ff5c10",
          mat.pulse,
        );
      }
      for (let i = 0; i < 5; i++) {
        const y = 0.231 + 0.06 * i;
        strand(
          s,
          [
            [d * 0.044, y - 0.056, -0.201, 0.24],
            [d * 0.155, y, -0.192, 1.14],
            [d * 0.226, y + 0.05, -0.14, 0.86],
            [d * 0.274, y + 0.091, 0.009, 0.12],
          ],
          0.042,
          "d9c0ad",
          mat.basalt,
          0.56,
          7,
          8,
        );
        strand(
          s,
          [
            [d * 0.04, y - 0.086, -0.201, 0.26],
            [d * 0.156, y - 0.028, -0.192, 0.99],
            [d * 0.227, y + 0.02, -0.14, 0.31],
          ],
          0.01,
          "ff5309",
          mat.pulse,
          1,
          5,
          5,
        );
      }
    }
    s.oval(base, 0, 0.413, -0.229, 0.107, 0.14, 0.057, "7f1f0a", mat.basalt);
    s.oval(base, 0, 0.413, -0.263, 0.078, 0.097, 0.039, "fc3c08", mat.pulse);
    s.oval(base, 0, 0.413, -0.299, 0.039, 0.067, 0.022, "ffd862", mat.light);
  });
  const wing = make((s) => {
    for (let i = 0; i < 3; i++) {
      const path = [
        [0.116, 0.48, 0.072, 0.36],
        [0.298, 0.567 - 0.051 * i, 0.129, 1.12],
        [0.443 + 0.049 * i, 0.757 - 0.146 * i, 0.144, 0.74],
        [0.413 + 0.069 * i, 0.949 - 0.216 * i, 0.183, 0.024],
      ];
      strand(s, path, 0.049, "cf98e2", mat.chitin, 0.43, 6, 9, [0, 0, 1]);
      strand(
        s,
        path.map(([x, y, z, w]) => [x - 0.006, y, z - 0.033, w]),
        0.009,
        "ff27c4",
        mat.pulse,
        0.8,
        5,
        8,
      );
    }
  }, false);

  return (game, frame, fx) => {
    for (const e of game.enemies) {
      const dx = e.x - frame.eye[0],
        dz = e.z - frame.eye[2],
        d = Math.hypot(dx, dz);
      if (d > 4 && dx * frame.z[0] + dz * frame.z[2] < -0.6 * d) continue;
      const b = e.pose || poseOf(e),
        id = e.type === 4 ? 2 : e.type;
      const near = d < 13 * e.size;
      const strength = clamp(e.glow / 0.088);
      const tint =
        e.frozen > 0 ? [0.56, 0.92, 1.49] : [1 + strength * 0.46, 1 + strength * 0.132, 1 + strength * 0.053];
      fx.ground(13, e.x, e.z, 1.64 * e.size, 1.38 * e.size, "0b0b0d", 0.92);
      if (e.type === 5) {
        agent(2, b, 0, game.time + e.id, tint, e.gait);
        if (near || e.prime || e.lunge) {
          const spread = 0.19 * Math.sin(game.time * 3 + e.id) + (e.lunge ? 0.63 : e.prime ? 0.4 : 0);
          for (const side of [-1, 1])
            r.put(wing, at(b.torso, 0, 0, 0, 0, -spread * side, 0, side, 1, 1), tint);
        }
        if (!e.dead) {
          for (const d of [-1, 1]) {
            fx.sprite(11, point(b.head, 0.042 * d, 0.024, -0.107), 0.078, 0.05, "ff36aa", 0.71);
            fx.sprite(
              11,
              point(b.arms[d < 0 ? 0 : 1].hand, 0, -0.15, 0),
              0.36,
              0.4,
              "db29fc",
              e.lunge ? 0.92 : 0.26,
            );
          }
          if (e.prime || e.wind) {
            const t = e.prime ? 1 - e.prime / 0.47 : 1 - e.wind / types[5].wind;
            fx.ground(16, e.x, e.z, 1.8, 1.8, "ff45b2", 0.74, 0.054);
            fx.ground(16, e.x, e.z, 0.1 + 1.7 * t, 0.1 + 1.7 * t, "fb73fe", 0.76, 0.068);
            if (e.prime) {
              const start = [e.x, 0.087, e.z],
                v = [e.leapX, 0, e.leapZ];
              for (let i = 0; i < 7; i++) {
                const k = 0.6 + i * 0.63 + t * 0.24;
                fx.line(offset(start, v, k), offset(start, v, k + 0.33), 0.053, "fa398d", 0.79);
              }
            }
          }
          if (e.lunge) fx.sprite(11, point(b.torso, 0, 0.24, 0), 1.5, 1.53, "ef1bd4", 0.34);
        }
        continue;
      }
      const fatigues = ["fff9f1", "b8c9cb", "c7b494", "a1b8bd", "ffe0d2"];
      const torsoTint = !strength && !e.frozen && id === 0 ? fatigues[e.id % fatigues.length] : tint;
      r.put(chest[id], b.torso, torsoTint);
      r.put(pants, b.hips, tint);
      const detail = near || e.type === 4;
      r.put((detail ? heads : distantHeads)[e.type], b.head, tint);
      if (e.plate > 0) r.put(e.type === 4 ? warMask : visor, b.head, tint);
      if (e.type !== 4 && (detail || id === 3 || id === 2)) r.put(mutations[id], b.torso, tint);
      if (e.type === 4) r.put(boss, b.torso, tint);
      const sleeves = ["9b978d", "d36d29", "363c40", "687d3a"];
      for (const { shoulder: m, elbow, hand } of b.arms) {
        r.put(shoulder, m, strength || e.frozen > 0 ? tint : sleeves[id]);
        if (e.type === 2) r.put(pad, m, tint);
        r.put(forearm, elbow, tint);
        if (d < 18) r.put(palm, hand, tint);
        if (detail && (id === 1 || id === 3 || e.type === 4)) r.put(claws, hand, tint);
        if (e.type === 4) r.put(fist, elbow, tint);
      }
      for (const leg of b.legs) {
        r.put(thigh, leg.hip, tint);
        r.put(shin, leg.knee, tint);
        r.put(foot, leg.foot, tint);
      }
      if (e.dead) continue;
      if (e.wind > 0) {
        const size = e.type === 4 ? 9.6 : 2.1 * e.size;
        fx.ground(16, e.x, e.z, size, size, "ff3a08", 0.79, 0.064);
        fx.ground(
          16,
          e.x,
          e.z,
          size * (1 - e.wind / types[e.type].wind) + 0.01,
          size * (1 - e.wind / types[e.type].wind) + 0.01,
          "ff7a28",
          0.84,
          0.063,
        );
      }
      if (e.type === 3 || e.type === 4)
        fx.sprite(
          11,
          point(b.torso, 0, 0.409, e.type === 4 ? -0.332 : -0.262),
          e.size * 0.47,
          e.size * 0.46,
          e.type === 3 ? "c8ed25" : "ff3c0c",
          e.type === 4 ? 0.68 + 0.23 * Math.sin(game.time * (e.hp < e.max * 0.46 ? 21 : 6)) : 0.55,
        );
      for (const side of [-1, 1])
        fx.sprite(
          11,
          point(b.head, 0.057 * side, 0.102, e.plate > 0 ? -0.19 : -0.145),
          0.098 * e.size,
          0.061 * e.size,
          e.type === 3 ? "bfff39" : "ff491c",
          e.type === 4 ? 0.96 : 0.62,
        );
    }
  };
}
