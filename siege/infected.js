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
  const heads = Array.from({ length: 4 }, (_, i) =>
    make((s) => {
      const hair = i === 1 ? "282423" : "413936";
      s.profile(
        base,
        [
          [-0.126, 0.056, 0.092, -0.026],
          [-0.097, 0.096, 0.11, -0.02],
          [-0.038, 0.113, 0.129, -0.016],
          [0.012, 0.123, 0.144, -0.004],
          [0.069, 0.126, 0.145, 0.006],
          [0.099, 0.124, 0.144, 0.016],
          [0.151, 0.106, 0.113, 0.026],
          [0.183, 0.07, 0.081, 0.023],
          [0.193, 0.005, 0.005, 0.023],
        ],
        24,
        bone,
        C,
        [mat.face, mat.feral, mat.scream, mat.devil][i],
        i === 2 ? "ffeadd" : "eee4cf",
      );
      for (const j of [-1, 1]) {
        s.oval(base, 0.121 * j, 0.026, 0.011, 0.021, 0.044, 0.023, bone, C, 6);
        s.oval(base, j * 0.056, 0.084, -0.12, 0.009, 0.004, 0.008, i === 2 ? "ff530a" : "ffd587", 10, 6);
      }
      // Brow, orbital hollows, nose and an irregular, close-cropped skull.

      s.profile(
        base,
        [
          [0.116, 0.124, 0.121, 0.046],
          [0.157, 0.102, 0.113, 0.036],
          [0.186, 0.069, 0.086, 0.03],
          [0.2, 0.01, 0.032, 0.027],
        ],
        12,
        hair,
        C,
      );
      for (let a = -4; a <= 4; a++)
        s.box(
          base,
          0.024 * a,
          0.146 - 0.004 * a * a,
          0.031 + 0.003 * a * a,
          0.025,
          0.039,
          0.077,
          hair,
          C,
          0,
          0,
          a * 0.117,
        );
      if (i === 3)
        for (const side of [-1, 1]) {
          for (let j = 0; j < 3; j++)
            s.rod(
              base,
              [0.078 * side, 0.122, 0.041 * j],
              [side * (0.13 + j * 0.017), 0.281 - j * 0.03, 0.097 + j * 0.051],
              0.038,
              0.0024,
              "f7b684",
              mat.carapace,
              8,
            );
        }
      if (i === 2) {
        s.profile(
          base,
          [
            [0.148, 0.152, 0.181, 0.023],
            [0.181, 0.158, 0.181, 0.023],
            [0.247, 0.125, 0.137, 0.021],
            [0.266, 0.07, 0.106, 0.03],
          ],
          12,
          "3b3c38",
          M,
        );
        s.box(base, 0, 0.142, -0.108, 0.285, 0.037, 0.18, "484945", M, -0.075);
        s.box(base, 0, 0.185, -0.163, 0.076, 0.07, 0.029, "171a1d", M);
        for (let j of [-1, 1])
          s.box(base, j * 0.133, 0.083, 0.015, 0.051, 0.166, 0.174, "474238", M, 0.04, 0, j * -0.11);
      }
    }),
  );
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
  });
  const pad = make((s) => {
    s.box(base, 0, -0.039, 0.009, 0.213, 0.196, 0.282, "343a3c", M);
    s.box(base, 0, -0.044, -0.139, 0.19, 0.029, 0.012, "ba6029", M);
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
  const boss = make((s) => {
    for (const j of [-1, 1]) {
      s.box(base, j * 0.246, 0.559, 0, 0.236, 0.206, 0.281, "443d35", M, 0.11, 0, -0.34 * j);
      for (let i = 0; i < 3; i++) {
        s.rod(
          base,
          [j * 0.25, 0.57, i * 0.087 - 0.08],
          [j * (0.36 + i * 0.042), 0.75 - 0.02 * i, i * 0.095 - 0.12],
          0.037,
          0.009,
          "a98462",
          M,
          6,
        );
      }
      s.box(base, j * 0.13, 0.424, -0.159, 0.132, 0.034, 0.039, "ff5820", 10, 0, 0, 0.25 * j);
    }
    s.oval(base, 0, 0.35, -0.179, 0.092, 0.092, 0.058, "ff560b", 10);
    s.oval(base, 0, 0.35, -0.233, 0.042, 0.042, 0.016, "ffea8a", 10);
  });
  return (game, frame, fx) => {
    for (const e of game.enemies) {
      const dx = e.x - frame.eye[0],
        dz = e.z - frame.eye[2],
        d = Math.hypot(dx, dz);
      if (d > 4 && dx * frame.z[0] + dz * frame.z[2] < -0.6 * d) continue;
      const b = e.pose || poseOf(e),
        id = e.type === 4 ? 2 : e.type;
      const strength = clamp(e.glow / 0.088);
      const tint =
        e.frozen > 0 ? [0.56, 0.92, 1.49] : [1 + strength * 0.46, 1 + strength * 0.132, 1 + strength * 0.053];
      fx.ground(13, e.x, e.z, 1.64 * e.size, 1.38 * e.size, "0b0b0d", 0.92);
      if (e.type === 5) {
        agent(2, b, 0, game.time + e.id, tint, e.gait);
        if (!e.dead) {
          for (const d of [-1, 1]) {
            fx.sprite(11, point(b.head, 0.042 * d, 0.024, -0.107), 0.121, 0.079, "ff36aa", 0.95);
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
      r.put(chest[id], b.torso, tint);
      r.put(pants, b.hips, tint);
      r.put(heads[e.type === 4 ? 3 : id === 2 ? 2 : e.id % 2], b.head, tint);
      if (e.type === 4) r.put(boss, b.torso, tint);
      const sleeves = ["9b978d", "d36d29", "363c40", "687d3a"];
      for (const { shoulder: m, elbow, hand } of b.arms) {
        r.put(shoulder, m, strength || e.frozen > 0 ? tint : sleeves[id]);
        if (id === 2) r.put(pad, m, tint);
        r.put(forearm, elbow, tint);
        if (d < 21) r.put(palm, hand, tint);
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
          point(b.torso, 0, 0.424, -0.242),
          e.size * 0.47,
          e.size * 0.46,
          e.type === 3 ? "c8ed25" : "ff3c0c",
          0.55,
        );
      for (const side of [-1, 1])
        fx.sprite(
          11,
          point(b.head, 0.056 * side, 0.084, -0.124),
          0.062 * e.size,
          0.037 * e.size,
          "ff491c",
          e.type === 4 ? 0.96 : 0.37,
        );
    }
  };
}
