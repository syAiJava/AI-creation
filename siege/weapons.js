// Independent visual kick, muzzle impulse, spread, rate and material response.
const guns = [
  {
    name: "AK47",
    model: "AK47",
    skin: "赤金焚凰",
    brief: "重击连射 · 穿甲",
    mag: 36,
    damage: 42,
    rate: 0.087,
    reload: 1.64,
    pierce: 3,
    spread: 0.0052,
    kick: 0.019,
    impulse: 1.12,
    zoom: 1.42,
    barrel: 0.723,
    bloom: 0.0068,
    color: "ff5625",
  },
  {
    name: "MC1",
    model: "MC1",
    skin: "霆光苍隼",
    brief: "稳定速射 · 电弧",
    mag: 45,
    damage: 34,
    rate: 0.067,
    reload: 1.48,
    pierce: 2,
    spread: 0.0042,
    kick: 0.0128,
    impulse: 0.82,
    zoom: 1.51,
    barrel: 0.659,
    bloom: 0.0042,
    color: "24e3ff",
  },
  {
    name: "巴雷特",
    model: "巴雷特",
    skin: "耀世狮王",
    brief: "贯穿狙击 · 震爆",
    mag: 10,
    damage: 286,
    rate: 0.55,
    reload: 2.01,
    pierce: 10,
    spread: 0.002,
    kick: 0.081,
    impulse: 2.65,
    zoom: 2.35,
    barrel: 0.929,
    bloom: 0.011,
    color: "ffba29",
  },
  {
    name: "加特林",
    model: "加特林",
    skin: "极光星环",
    brief: "旋转六管 · 弹幕",
    mag: 220,
    damage: 32,
    rate: 0.042,
    reload: 3.31,
    pierce: 2,
    spread: 0.008,
    kick: 0.0115,
    impulse: 0.77,
    zoom: 1.27,
    barrel: 0.785,
    bloom: 0.0048,
    color: "e557ff",
  },
];
function newWeapons(r) {
  const alloy = "58626b",
    dark = "24282b",
    black = "0d1014",
    trim = "606668",
    gold = "e5a645",
    white = "cac5af";
  const S = mat.graphite,
    P = mat.metal,
    L = mat.light,
    C = mat.carbon;
  const paint = [
    { pattern: mat.phoenix, enamel: "961416", rim: "ffb529", lamp: "ff2814", tone: "ffffff" },
    { pattern: mat.thunder, enamel: "11377f", rim: "ffc458", lamp: "16e1ff", tone: "ffffff" },
    { pattern: mat.lion, enamel: "54301a", rim: "ffb922", lamp: "ff9d09", tone: "ffffff" },
    { pattern: mat.brocade, enamel: "461476", rim: "ffbd3c", lamp: "df3dff", tone: "ffffff" },
  ];
  function tube(s, m, z1, z2, y, rad, col = dark, x = 0, sides = 14, k = S) {
    s.rod(m, [x, y, z1], [x, y, z2], rad, rad, col, k, sides);
  }
  function screw(s, m, x, y, z, rad) {
    tube(s, m, z, z - 0.003, y, rad, black, x, 8);
    tube(s, m, z - 0.003, z - 0.004, y, rad * 0.65, trim, x, 6);
    s.box(m, x, y, z - 0.005, rad * 0.97, 0.00096, 0.001, black, 0, 0, 0, 3);
  }
  // Octagonal extrusions give the receiver, optic and rails bevels that read
  // as polished edges as the gun recoils. Both versions use real hollow sights.
  function sleeve(s, m, z1, z2, y, rx, ry, bevel, color, inner = 0, k = S, detail = false) {
    const outline = (z, scale) =>
      [
        [-rx + bevel, ry],
        [rx - bevel, ry],
        [rx, ry - bevel],
        [rx, -ry + bevel],
        [rx - bevel, -ry],
        [-rx + bevel, -ry],
        [-rx, -ry + bevel],
        [-rx, ry - bevel],
      ].map(([x, v]) => [x * scale, v * scale + y, z]);
    const p = outline(z1, 1),
      q = outline(z2, 1),
      u = outline(z1, inner),
      v = outline(z2, inner);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      s.quad(m, [p[j], p[i], q[i], q[j]], i % 2 ? shade(color, 1.27) : color, k);
      s.quad(m, [u[i], u[j], p[j], p[i]], detail ? shade(color, 1.33) : color, k);
      s.quad(m, [q[i], q[j], v[j], v[i]], color, k);
      if (inner) s.quad(m, [u[i], u[j], v[j], v[i]], black, S);
    }
  }
  function sight(s, id) {
    const m = at(base, 0, 0.096, 0.132),
      skin = paint[id];
    if (id === 2) {
      const ring = (a, b, r, t, col, n = 28) => {
        for (let j = 0; j < n; j++) {
          const p = at(m, 0, 0, 0, 0, 0, (TAU * j) / n);
          s.box(
            p,
            0,
            r - t * 0.5,
            (a + b) / 2,
            2.05 * r * Math.tan(PI / n),
            t,
            b - a,
            col,
            col === skin.lamp ? mat.pulse : col === skin.rim ? mat.gold : S,
          );
        }
      };
      ring(-0.056, 0.159, 0.045, 0.008, skin.enamel);
      ring(-0.062, -0.033, 0.05, 0.009, alloy);
      ring(-0.063, -0.06, 0.048, 0.002, skin.rim);
      ring(-0.064, -0.063, 0.044, 0.002, skin.lamp);
      ring(0.107, 0.121, 0.048, 0.005, skin.rim);
      for (let i = 0; i < 5; i++)
        s.box(m, -0.044, 0.011, 0.012 + i * 0.017, 0.006, 0.026, 0.006, skin.rim, mat.gold, 0.38);
      ring(0.14, 0.179, 0.047, 0.006, alloy);
      for (let i = 0; i < 30; i++) {
        const a = (TAU * i) / 30;
        s.box(m, Math.sin(a) * 0.05, Math.cos(a) * 0.05, -0.047, 0.004, 0.003, 0.024, black, S, 0, 0, -a);
      }
      s.rod(m, [0, 0.032, 0.051], [0, 0.065, 0.051], 0.024, 0.023, alloy, S, 16);
      s.rod(m, [-0.059, 0, 0.051], [-0.036, 0, 0.051], 0.022, 0.022, dark, S, 16);
      for (const x of [-1, 1]) {
        s.box(m, 0.024 * x, 0, 0.075, 0.026, 0.00059, 0.001, black);
        s.box(m, 0, 0.024 * x, 0.075, 0.00059, 0.026, 0.001, black);
      }
      return;
    }
    const col = skin.enamel;
    sleeve(s, m, -0.032, 0.027, 0, 0.046, 0.042, 0.016, col, 0.814, S, true);
    sleeve(s, m, -0.035, -0.032, 0, 0.047, 0.043, 0.016, skin.rim, 0.957, mat.gold);
    sleeve(s, m, -0.0351, -0.034, 0, 0.044, 0.04, 0.014, skin.enamel, 0.92, S);
    sleeve(s, m, -0.036, -0.034, 0, 0.0403, 0.0367, 0.012, skin.lamp, 0.98, mat.pulse);
    sleeve(s, m, 0.018, 0.023, 0, 0.047, 0.043, 0.016, skin.rim, 0.98, mat.gold);
    for (const d of [-1, 1]) {
      s.box(m, d * 0.043, 0.004, -0.004, 0.009, 0.028, 0.055, skin.tone, skin.pattern);
      // Fitted sight housing and an illuminated battery strip.
      for (let j = 0; j < 4; j++)
        s.box(
          m,
          d * 0.042,
          -0.013 + j * 0.0052,
          -0.039,
          0.008,
          0.002,
          0.0021,
          j === 3 ? skin.lamp : skin.rim,
          j === 3 ? mat.pulse : mat.gold,
        );
      s.box(m, d * 0.04, 0.016, -0.0349, 0.003, 0.018, 0.002, skin.lamp, mat.pulse);
      s.box(m, d * 0.035, 0.03, -0.0351, 0.011, 0.003, 0.001, skin.rim, mat.gold, 0, 0, -d * 0.62);
      s.box(m, d * 0.042, -0.031, -0.039, 0.015, 0.003, 0.003, skin.rim, mat.gold);
      for (let j = 0; j < 3; j++)
        s.box(
          m,
          d * (0.031 + 0.003 * j),
          0.037 - 0.004 * j,
          -0.0357,
          0.004,
          0.002,
          0.001,
          skin.rim,
          mat.gold,
          0,
          0,
          -0.7 * d,
        );
    }
    sleeve(s, m, -0.028, 0.021, 0, 0.038, 0.0349, 0.013, black, 0.942, S);
    for (const side of [-1, 1]) {
      s.box(m, side * 0.043, -0.023, -0.004, 0.014, 0.042, 0.071, col, S);
      s.box(m, side * 0.046, -0.046, -0.004, 0.02, 0.019, 0.074, dark, S);
      screw(s, m, side * 0.043, -0.023, -0.04, 0.0042);
      s.box(m, 0.038 * side, -0.002, -0.033, 0.002, 0.007, 0.001, "8d9994", P);
    }
    s.rod(m, [-0.051, -0.014, 0], [-0.061, -0.014, 0], 0.012, 0.012, black, P, 16);
    s.rod(m, [-0.056, -0.014, 0], [-0.058, -0.014, 0], 0.0126, 0.0126, skin.rim, mat.gold, 16);
    s.rod(m, [-0.061, -0.014, 0], [-0.062, -0.014, 0], 0.008, 0.008, skin.rim, mat.gold, 8);
    s.rod(m, [-0.062, -0.014, 0], [-0.063, -0.014, 0], 0.0045, 0.0045, skin.lamp, mat.pulse, 8);
    s.box(m, 0, -0.047, -0.006, 0.081, 0.024, 0.065, dark, S);
    s.box(m, 0, -0.046, -0.04, 0.054, 0.014, 0.004, black, S);
    for (let i = -1; i <= 1; i++)
      s.box(m, i * 0.015, -0.046, -0.043, 0.011, 0.007, 0.001, i === 0 ? "c68d37" : "444749", P);
    s.box(m, 0, -0.046, -0.044, 0.005, 0.001, 0.001, "fff6dc", L);
    for (let i = -1; i <= 1; i += 2) {
      s.box(m, 0.015 * i, -0.046, -0.044, 0.005, 0.001, 0.001, white);
      if (i === 1) s.box(m, 0.015 * i, -0.046, -0.044, 0.001, 0.005, 0.001, white);
    }
    for (let j = 0; j < 4; j++) s.box(m, -0.044, 0.013 - j * 0.006, -0.002, 0.011, 0.003, 0.038, black, S);
  }
  // A swept, faceted blade. The two slopes catch different reflections,
  // with a separate raised spine and a fine luminous lower edge.
  function crest(s, side, root, tip, width, col, light) {
    const [x, y, z] = root;
    const [dx, dy, dz] = sub(tip, root);
    const len = Math.hypot(dy, dz),
      v = dz / len,
      u = -dy / len;
    const track = (t, d, b) => [side * (x + dx * t + b), y + dy * t + v * d, z + dz * t + u * d];
    let p = track(0, 0, 0),
      q = p,
      h = p;
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const bend = -Math.sin(PI * t) * width * 0.28;
      const w = width * (0.95 + 0.49 * Math.sin(PI * t)) * Math.sqrt(1 - t);
      const a = track(t, bend + w, 0),
        b = track(t, bend - w, 0),
        c = track(t, bend, 0.012 * (1 - t) + 0.002);
      s.quad(base, [p, a, c, h], col, mat.lacquer, UV, [side, 0.57 * v, 0.57 * u]);
      s.quad(base, [h, c, b, q], "ffbd54", mat.gold, UV, [side, -0.47 * v, -0.47 * u]);
      if (i > 1 && i < 8) {
        const edge = track(t, bend + w * 0.86, 0.003);
        const cut = track(t - 0.067, bend + w * 0.18, 0.012 * (1 - t) + 0.002);
        s.rod(base, edge, cut, 0.00055, 0.0013, "ffd07a", mat.gold, 4);
      }
      s.rod(base, p, a, 0.0028, 0.0022, "ffc150", mat.gold, 5);
      s.rod(base, h, c, 0.0024, 0.002, light, mat.pulse, 5);
      h = c;
      p = a;
      q = b;
    }
  }
  function magazine(id) {
    const s = new Shape(),
      skin = paint[id];
    if (id === 3) {
      // The drum feeds a short belt of individually modelled rounds.
      const drum = (a, b, r, c, k) => s.rod(base, [a, -0.1, 0], [b, -0.1, 0], r, r, c, k, 28);
      drum(-0.105, 0.105, 0.101, black, C);
      for (const d of [-1, 1]) {
        drum(d * 0.095, d * 0.103, 0.105, skin.rim, mat.gold);
        drum(d * 0.104, d * 0.112, 0.093, skin.enamel, mat.lacquer);
        drum(d * 0.112, d * 0.114, 0.074, skin.lamp, mat.aurora);
        drum(d * 0.114, d * 0.119, 0.068, "393556", S);
        drum(d * 0.119, d * 0.126, 0.029, skin.rim, mat.gold);
        drum(d * 0.126, d * 0.127, 0.017, "ebccff", mat.pulse);
        for (let i = 0; i < 16; i++) {
          const a = (TAU * i) / 16;
          const m = at(base, 0.12 * d, -0.1, 0, a);
          s.box(m, 0, 0.047, 0, 0.006, 0.038, 0.008, i % 2 ? black : skin.rim, i % 2 ? C : mat.gold, 0.34);
          s.box(m, 0, 0.084, 0, 0.006, 0.018, 0.005, "e84cff", mat.aurora);
        }
      }
      for (let i = 0; i < 7; i++) {
        const a = (0.98 * i) / 6;
        const x = -0.141 + 0.075 * Math.sin(a),
          y = -0.084 + 0.105 * Math.sin(a) - 0.029 * Math.cos(a);
        tube(s, base, -0.034, 0.036, y, 0.011, gold, x, 10, mat.gold);
        s.rod(base, [x, y, 0.036], [x, y, 0.062], 0.009, 0.0017, "df8030", mat.gold, 9);
      }
    } else if (id === 0) {
      // Curved AK magazine with matching swept ribs.
      const joint = (t, x, q = 0) => [
        x,
        -0.007 - 0.37 * Math.sin(0.664 * t) + q * Math.sin(0.664 * t),
        0.365 * (1 - Math.cos(0.664 * t)) + q * Math.cos(0.664 * t),
      ];
      for (let j = 0; j < 10; j++) {
        const t = j / 10,
          n = t + 0.1;
        for (const d of [-1, 1]) {
          const a = (u, l) => joint(u, d * 0.028, l);
          s.quad(base, [a(t, 0.044), a(t, -0.044), a(n, -0.044), a(n, 0.044)], skin.enamel, mat.lacquer, UV, [
            d,
            0,
            0,
          ]);
          s.quad(
            base,
            [
              joint(t, -0.028, d * 0.044),
              joint(t, 0.028, d * 0.044),
              joint(n, 0.028, d * 0.044),
              joint(n, -0.028, d * 0.044),
            ],
            dark,
            C,
          );
          for (const k of [-2, -1, 0, 1, 2]) {
            const rim = Math.abs(k) === 2;
            s.rod(
              base,
              a(t, k * 0.019),
              a(n, k * 0.019),
              rim ? 0.0037 : 0.0028,
              rim ? 0.0037 : 0.0028,
              rim ? gold : k === 0 ? skin.lamp : black,
              rim ? mat.gold : k === 0 ? mat.pulse : C,
              5,
            );
          }
        }
      }
      for (const [t, c, k] of [
        [0.24, black, S],
        [0.95, gold, mat.gold],
        [1, black, C],
      ])
        s.box(base, ...joint(t, 0), 0.067, 0.017, 0.103, c, k, -0.664 * t);
    } else {
      const heavy = id === 2;
      const m = at(base, 0, 0, 0, heavy ? 0.08 : -0.12);
      const h = heavy ? 0.147 : 0.204,
        w = heavy ? 0.121 : 0.072;
      s.box(m, 0, -h / 2, 0, 0.062, h, w, skin.enamel, mat.lacquer);
      for (const d of [-1, 1]) {
        for (let i = -1; i < 2; i++)
          s.box(
            m,
            0.031 * d,
            -h * 0.5,
            i * w * 0.32,
            0.007,
            h * 0.86,
            0.009,
            i ? black : skin.lamp,
            i ? C : mat.pulse,
          );
        s.box(m, 0.034 * d, -h * 0.59, 0, 0.005, h * 0.32, w * 0.92, skin.tone, skin.pattern);
        for (const j of [-1, 1])
          s.box(m, 0.034 * d, -h * 0.59 + j * h * 0.16, 0, 0.006, 0.003, w * 0.94, skin.rim, mat.gold);
      }
      s.box(m, 0, -h + 0.021, 0, 0.068, 0.011, w + 0.008, gold, mat.gold);
      s.box(m, 0, -h, 0, 0.069, 0.029, w + 0.015, black, C);
    }
    return { hand: r.mesh(s, "hand"), world: r.mesh(s) };
  }
  function rotaryCluster() {
    const s = new Shape();
    tube(s, base, 0.33, 0.752, 0, 0.024, "584473", 0, 12, S);
    for (let i = 0; i < 6; i++) {
      const m = at(base, 0, 0, 0, 0, 0, (i * TAU) / 6);
      tube(s, m, 0.321, 0.785, 0.051, 0.017, "292537", 0, 14, S);
      tube(s, m, 0.34, 0.718, 0.068, 0.003, "d874ff", 0, 8, mat.aurora);
      for (const z of [0.398, 0.588, 0.746]) tube(s, m, z, z + 0.012, 0.051, 0.02, gold, 0, 14, mat.gold);
      tube(s, m, 0.755, 0.786, 0.051, 0.019, "2d263a", 0, 12, C);
      tube(s, m, 0.787, 0.788, 0.051, 0.011, "ff58ff", 0, 12, mat.aurora);
      tube(s, m, 0.789, 0.79, 0.051, 0.008, "100c12", 0, 12);
    }
    for (const z of [0.343, 0.501, 0.697]) {
      tube(s, base, z, z + 0.043, 0, 0.078, black, 0, 28, C);
      for (const n of [0, 0.036]) tube(s, base, z + n, z + n + 0.007, 0, 0.081, "ffd054", 0, 28, mat.gold);
      tube(s, base, z + 0.017, z + 0.026, 0, 0.081, "ffffff", 0, 28, mat.aurora);
      for (let i = 0; i < 12; i++) {
        const m = at(base, 0, 0, 0, 0, 0, (i * TAU) / 12);
        s.box(
          m,
          0,
          0.078,
          z + 0.022,
          0.011,
          0.013,
          0.044,
          i % 2 ? "483771" : "cb963b",
          i % 2 ? mat.lacquer : mat.gold,
          0,
          0.18,
        );
      }
    }
    return { hand: r.mesh(s, "hand"), world: r.mesh(s) };
  }
  const mags = guns.map((_, i) => magazine(i)),
    barrels = rotaryCluster();

  const worldBodies = [];
  function body(id) {
    const len = guns[id].barrel;
    const skin = paint[id];
    const color = skin.enamel;
    // The same side plates and gilded bevels appear in the hands and in
    // the world. UVs run from muzzle to stock so the motif faces forward.
    const plate = (side, x, y, z, w, h, tile = skin.pattern, tone = skin.tone) => {
      const a = z + w * 0.5,
        b = z - w * 0.5,
        c = y + h * 0.5,
        d = y - h * 0.5;
      const atSide = (height, depth) => [side * x, height, depth];
      s.quad(m, [atSide(c, a), atSide(c, b), atSide(d, b), atSide(d, a)], tone, tile, UV, [side, 0, 0]);
    };
    const s = new Shape(),
      m = base;
    const B = (...args) => s.box(m, ...args);
    // Padded butt, recoil pad, lower comb, sling and inset retaining pins.
    B(0, -0.028, -0.174, 0.081, 0.131, 0.019, black, C, 0.109);
    B(0, -0.034, -0.188, 0.076, 0.128, 0.016, dark, C, 0.109);
    B(0, -0.052, -0.114, 0.062, 0.032, 0.124, dark, C, -0.34);
    B(0, -0.033, -0.087, 0.058, 0.042, 0.124, color, S);
    for (let j = 0; j < 7; j++) B(0, -0.081 + 0.017 * j, -0.204 + 0.00186 * j, 0.075, 0.006, 0.009, black, S);
    for (const d of [-1, 1]) {
      B(d * 0.034, -0.048, -0.107, 0.003, 0.009, 0.123, skin.rim, mat.gold, -0.29);
      B(d * 0.036, -0.043, -0.05, 0.008, 0.028, 0.045, dark, C);
      for (const z of [-0.155, -0.031]) {
        s.rod(m, [d * 0.037, -0.025, z], [d * 0.045, -0.025, z], 0.006, 0.005, trim, P, 8);
      }
    }
    // Rear buffer, stock comb, receiver and takedown pins.
    sleeve(s, m, -0.173, 0.009, -0.006, 0.039, 0.039, 0.012, color, 0, mat.lacquer);
    sleeve(s, m, -0.172, -0.166, -0.006, 0.04, 0.04, 0.012, skin.rim, 0, mat.gold);
    // Wrap the comb instead of stamping a flat colour on the stock.
    s.quad(
      m,
      [
        [-0.027, 0.034, -0.011],
        [0.027, 0.034, -0.011],
        [0.027, 0.034, -0.166],
        [-0.027, 0.034, -0.166],
      ],
      skin.tone,
      skin.pattern,
    );
    for (const d of [-1, 1]) {
      plate(
        d,
        0.04,
        -0.006,
        -0.095,
        0.146,
        0.055,
        id === 3 ? mat.lacquer : mat.brocade,
        id === 3 ? skin.enamel : "b5804d",
      );
      for (let k = 0; k < 3; k++) {
        B(
          d * 0.041,
          0.001,
          -0.122 + 0.025 * k,
          0.008,
          0.056,
          0.008,
          k === 2 ? skin.rim : black,
          k === 2 ? mat.gold : C,
          0.55,
        );
      }
      B(0.041 * d, 0.021, -0.101, 0.006, 0.005, 0.122, skin.lamp, id === 3 ? mat.aurora : mat.pulse);
      B(d * 0.029, 0.034, -0.091, 0.004, 0.004, 0.15, skin.rim, mat.gold);
      B(d * 0.036, 0.026, -0.088, 0.009, 0.003, 0.156, skin.rim, mat.gold, 0, 0, -d * 0.765);
    }
    tube(s, m, -0.13, 0.031, 0.004, 0.029, black);
    for (let j = 0; j < 3; j++) {
      sleeve(
        s,
        m,
        -0.059 + j * 0.017,
        -0.055 + j * 0.017,
        -0.006,
        0.041,
        0.041,
        0.012,
        j === 1 ? skin.rim : black,
        0,
        j === 1 ? mat.gold : S,
      );
    }
    sleeve(s, m, -0.012, 0.278, -0.003, 0.037, 0.047, 0.011, color);
    sleeve(s, m, -0.022, 0.018, 0.004, 0.038, 0.043, 0.012, color);
    sleeve(s, m, -0.016, 0, 0.003, 0.039, 0.043, 0.012, black);
    sleeve(s, m, -0.019, -0.016, 0.003, 0.04, 0.044, 0.012, skin.rim, 0.916, mat.gold);
    s.card(at(m, 0, 0.005, -0.0221), 0.057, 0.062, skin.tone, skin.pattern);
    for (const d of [-1, 1]) {
      B(d * 0.033, 0.003, -0.022, 0.005, 0.058, 0.005, skin.rim, mat.gold);
      B(d * 0.036, 0.007, -0.024, 0.002, 0.046, 0.003, skin.lamp, mat.pulse);
    }
    for (const d of [-1, 1]) {
      B(d * 0.0345, 0.04, 0.138, 0.006, 0.004, 0.257, skin.rim, mat.gold, 0, 0, -0.71 * d);
      B(d * 0.038, -0.038, 0.13, 0.006, 0.004, 0.239, skin.rim, mat.gold);
      B(d * 0.038, 0.004, 0.128, 0.003, 0.064, 0.246, black, mat.carbon);
      plate(d, 0.0406, 0.006, 0.085, 0.128, 0.058, mat.lacquer, color);
      plate(d, 0.0397, -0.014, 0.203, 0.123, 0.082, mat.brocade, "bd8859");
      B(d * 0.041, -0.033, 0.135, 0.003, 0.002, 0.218, skin.lamp, mat.light);
      for (let j = 0; j < 4; j++)
        B(d * 0.042, 0.022, 0.186 + j * 0.018, 0.006, 0.027, 0.009, skin.rim, mat.gold, 0.33);
    }
    sleeve(s, m, 0.024, 0.25, -0.042, 0.036, 0.027, 0.009, dark);
    for (let i = 0; i < 3; i++) screw(s, m, (i - 1) * 0.022, 0.003, -0.023, 0.005);
    B(0, -0.112, 0.036, 0.046, 0.145, 0.059, black, C, 0.28);
    B(0, -0.176, 0.019, 0.052, 0.017, 0.068, trim, S, 0.28);
    for (let n = 0; n < 5; n++)
      B(0, -0.111 - 0.011 * n, 0.046 - 0.003 * n, 0.049, 0.005, 0.055, dark, S, 0.28);
    B(0, -0.066, 0.124, 0.017, 0.026, 0.035, skin.rim, mat.gold, -0.44);
    B(0, -0.038, 0.211, 0.059, 0.089, 0.112, alloy, S, -0.044);
    for (const d of [-1, 1]) {
      B(0.03 * d, -0.068, 0.208, 0.009, 0.033, 0.084, color, S);
      B(0.032 * d, -0.081, 0.207, 0.008, 0.005, 0.082, skin.rim, mat.gold);
    }
    B(0, -0.105, 0.133, 0.02, 0.009, 0.132, black, S);
    B(0, -0.073, 0.186, 0.018, 0.043, 0.011, dark, S);
    for (const k of [-1, 1]) {
      B(k * 0.036, 0.006, 0.129, 0.009, 0.029, 0.21, shade(color, 0.79), S);
      B(k * 0.041, 0.006, 0.195, 0.004, 0.018, 0.104, black, S);
      B(k * 0.043, 0.009, 0.203, 0.003, 0.009, 0.086, trim, P);
      B(k * 0.042, 0.014, 0.144, 0.024, 0.008, 0.028, alloy, P);
      B(k * 0.041, -0.026, 0.082, 0.006, 0.004, 0.098, skin.rim, mat.gold);
      for (let j = 0; j < 3; j++) B(k * 0.041, -0.028, 0.117 + j * 0.03, 0.004, 0.005, 0.019, black);
    }
    // Indexed upper rails, characteristic sights and a separate forward
    // assembly per weapon. Side art is UV-mapped once over each broad plate.
    const top = [0.248, 0.469, 0.557, 0.257][id];
    B(0, 0.043, top / 2, 0.047, 0.012, top, black, S);
    for (const d of [-1, 1]) {
      B(d * 0.026, 0.05, 0.046, 0.003, 0.004, 0.097, skin.rim, mat.gold);
      for (let j = 0; j < 3; j++)
        B(
          d * 0.022,
          0.056,
          0.009 + j * 0.0135,
          0.007,
          0.001,
          0.004,
          skin.lamp,
          id === 3 ? mat.aurora : mat.pulse,
        );
    }
    for (let n = 0; n < top - 0.006; n += 0.0135)
      B(0, 0.051, n, 0.055, 0.009, 0.008, n < 0.1 ? dark : shade(color, 1.12), S);
    for (const d of [-1, 1]) {
      B(d * 0.024, 0.045, top * 0.5, 0.005, 0.005, top, skin.rim, mat.gold);
      B(d * 0.041, 0.038, 0.117, 0.006, 0.005, 0.229, skin.lamp, id === 3 ? mat.aurora : mat.pulse);
      for (let i = 0; i < 4; i++)
        B(d * 0.042, 0.027, 0.033 + i * 0.013, 0.005, 0.014, 0.008, skin.rim, mat.gold, 0.36);
      const rx = d * 0.046;
      // Embossed receiver medallion bordered with gold retaining studs.
      plate(d, 0.046, 0.003, 0.118, 0.121, 0.084);
      for (const edge of [-1, 1]) {
        B(rx, 0.003, 0.118 + 0.062 * edge, 0.005, 0.088, 0.005, gold, mat.gold);
        B(rx, 0.003 + 0.043 * edge, 0.118, 0.005, 0.004, 0.128, gold, mat.gold);
        s.rod(
          m,
          [rx, 0.029, 0.222 + 0.023 * edge],
          [rx + d * 0.009, 0.029, 0.222 + 0.023 * edge],
          0.007,
          0.006,
          skin.rim,
          mat.gold,
          8,
        );
      }
    }
    B(0, 0.057, 0.146, 0.067, 0.016, 0.098, black, S);
    B(-0.032, 0.054, 0.146, 0.008, 0.012, 0.112, skin.rim, mat.gold);
    sight(s, id);
    if (id === 3) {
      // Motor casing stays still while the six tubes and collars turn.
      tube(s, m, 0.211, 0.34, -0.029, 0.082, color, 0, 26, mat.lacquer);
      for (let j = 0; j < 4; j++)
        tube(s, m, 0.221 + 0.033 * j, 0.229 + 0.033 * j, -0.029, 0.086, skin.rim, 0, 26, mat.gold);
      for (let i = 0; i < 12; i++) {
        const axle = at(m, 0, -0.029, 0, 0, 0, (i * TAU) / 12);
        s.box(axle, 0, 0.083, 0.284, 0.012, 0.009, 0.106, "ffffff", mat.aurora, 0, 0.14);
      }
      for (const d of [-1, 1]) {
        plate(d, 0.087, -0.026, 0.27, 0.112, 0.1, mat.brocade);
        B(0.09 * d, -0.03, 0.268, 0.012, 0.02, 0.115, black, C);
        B(0.098 * d, -0.03, 0.268, 0.008, 0.009, 0.101, "f9adff", mat.aurora);
        crest(s, d, [0.09, 0.0, 0.285], [0.083, 0.09, 0.201], 0.014, color, skin.lamp);
        crest(s, d, [0.083, 0.009, 0.278], [0.075, 0.033, 0.123], 0.021, color, skin.lamp);
      }
      B(-0.06, -0.117, 0.309, 0.173, 0.023, 0.046, dark, C);
      tube(s, m, 0.245, 0.4, -0.11, 0.024, black, -0.12, 14, C);
    } else if (id === 0) {
      tube(s, m, 0.24, len, -0.004, 0.015, alloy);
      tube(s, m, 0.271, 0.515, 0.028, 0.014, black);
      tube(s, m, 0.356, 0.503, 0.028, 0.016, gold, 0, 14, mat.gold);
      s.rod(m, [0, 0.027, 0.505], [0, -0.005, 0.548], 0.014, 0.019, dark, S, 14);
      sleeve(s, m, 0.263, 0.447, -0.008, 0.039, 0.04, 0.01, color, 0, mat.lacquer);
      for (const d of [-1, 1]) {
        plate(d, 0.042, -0.009, 0.349, 0.162, 0.074);
        // Splayed feathers form the phoenix's swept crown.
        for (let j = 0; j < 4; j++) {
          crest(
            s,
            d,
            [0.043, 0.002 - 0.008 * j, 0.428 + 0.008 * j],
            [0.047 + 0.013 * j, 0.104 - 0.029 * j, 0.271 - 0.032 * j],
            0.012 + 0.001 * j,
            j % 2 ? "ad160a" : color,
            j % 2 ? "ff611b" : "ff2916",
          );
        }
        for (const z of [0.286, 0.426]) B(d * 0.041, -0.002, z, 0.009, 0.079, 0.009, skin.rim, mat.gold);
        s.rod(m, [d * 0.02, 0.013, 0.447], [d * 0.009, 0.018, 0.55], 0.005, 0.003, skin.lamp, mat.pulse, 8);
      }
      // Vented compensator and triangular front sight.
      for (const z of [0.548, 0.608, 0.636]) tube(s, m, z, z + 0.013, -0.004, 0.022, gold, 0, 12, mat.gold);
      B(0, 0.026, 0.629, 0.02, 0.068, 0.016, black, S, -0.12);
      s.rod(m, [0, 0.01, 0.591], [0, 0.049, 0.63], 0.009, 0.006, skin.rim, mat.gold);
      for (const d of [-1, 1])
        B(0.012 * d, 0.065, 0.635, 0.006, 0.029, 0.014, skin.rim, mat.gold, -0.13, 0, d * 0.39);
      B(0, 0.061, 0.635, 0.007, 0.02, 0.01, skin.lamp, mat.pulse);
      tube(s, m, 0.652, len, -0.004, 0.019, black);
      for (let i = 0; i < 3; i++)
        tube(s, m, 0.666 + i * 0.021, 0.674 + i * 0.021, -0.004, 0.022, skin.rim, 0, 14, mat.gold);
    } else if (id === 1) {
      sleeve(s, m, 0.241, 0.495, -0.004, 0.042, 0.046, 0.014, "1541a0", 0, mat.lacquer);
      for (const d of [-1, 1]) {
        plate(d, 0.044, -0.002, 0.351, 0.164, 0.085);
        for (const v of [-1, 1]) {
          B(d * 0.046, 0.028 * v, 0.382, 0.011, 0.013, 0.205, "d4e4eb", P, 0.12 * v);
          B(d * 0.052, 0.025 * v, 0.382, 0.007, 0.006, 0.2, skin.lamp, mat.pulse, 0.12 * v);
        }
        for (let i = 0; i < 3; i++) {
          B(
            d * 0.047,
            0,
            0.428 + i * 0.022,
            0.018,
            0.068,
            0.011,
            i === 1 ? gold : dark,
            i === 1 ? mat.gold : C,
            -0.54,
          );
          crest(
            s,
            d,
            [0.048, 0.012 - i * 0.011, 0.425],
            [0.067 - i * 0.004, 0.082 - i * 0.039, 0.304 - 0.029 * i],
            0.011,
            "1b63d9",
            "30f6ff",
          );
        }
      }
      // Suppressor and exposed induction bands.
      tube(s, m, 0.481, len, 0, 0.027, black, 0, 18, C);
      for (const z of [0.5, 0.525, 0.601, 0.642]) tube(s, m, z, z + 0.009, 0, 0.029, gold, 0, 18, mat.gold);
      for (const z of [0.513, 0.582, 0.628]) tube(s, m, z, z + 0.009, 0, 0.028, "43eaff", 0, 18, mat.pulse);
      for (let n = 0; n < 10; n++)
        s.box(
          at(m, 0, 0, 0, 0, 0, (n * TAU) / 10),
          0,
          0.027,
          0.555,
          0.009,
          0.007,
          0.044,
          color,
          mat.lacquer,
          0,
          0.17,
        );
    } else {
      // Heavy receiver, barrel fluting, folded bipod and slotted rectangular brake.
      sleeve(s, m, 0.263, 0.562, -0.011, 0.044, 0.05, 0.012, color, 0, mat.lacquer);
      tube(s, m, 0.533, len, 0, 0.021, "4c4944", 0, 18);
      for (const d of [-1, 1]) {
        plate(d, 0.047, -0.009, 0.348, 0.144, 0.103);
        for (let j = 0; j < 5; j++) {
          B(d * 0.046, -0.002, 0.436 + j * 0.025, 0.009, 0.049, 0.014, black, C, -0.32);
          B(d * 0.052, -0.003, 0.437 + j * 0.025, 0.005, 0.036, 0.004, skin.lamp, mat.pulse, -0.32);
        }
        for (const y of [-0.052, 0.039]) B(d * 0.046, y, 0.415, 0.008, 0.01, 0.29, gold, mat.gold);
        crest(s, d, [0.053, -0.034, 0.423], [0.064, 0.076, 0.247], 0.015, "523219", skin.lamp);
        s.rod(m, [d * 0.02, -0.038, 0.544], [d * 0.034, -0.06, 0.804], 0.009, 0.007, dark, S, 9);
        B(d * 0.034, -0.06, 0.797, 0.022, 0.024, 0.029, gold, mat.gold);
      }
      for (const z of [0.553, 0.592, 0.794, 0.824]) tube(s, m, z, z + 0.013, 0, 0.025, gold, 0, 14, mat.gold);
      sleeve(s, m, 0.841, len, 0, 0.056, 0.039, 0.011, black, 0, C);
      for (const z of [0.844, 0.88, 0.918])
        sleeve(s, m, z, z + 0.009, 0, 0.058, 0.042, 0.012, skin.rim, 0.87, mat.gold);
      for (const d of [-1, 1])
        for (const z of [0.866, 0.902]) B(d * 0.057, 0, z, 0.004, 0.041, 0.023, "262228", S, -0.1);
      B(-0.059, -0.001, 0.072, 0.064, 0.022, 0.023, alloy, S);
      s.oval(m, -0.093, 0.002, 0.071, 0.018, 0.019, 0.019, gold, mat.gold);
      // Scope shroud with illuminated rails and gold-framed lion inlay.
      for (const d of [-1, 1]) {
        plate(d, 0.048, 0.095, 0.188, 0.099, 0.072);
        for (const h of [0.059, 0.132]) B(d * 0.048, h, 0.187, 0.007, 0.006, 0.106, gold, mat.gold);
        B(d * 0.052, 0.095, 0.247, 0.005, 0.063, 0.006, "ffcc5c", mat.pulse);
      }
    }
    if (id !== 3) {
      tube(s, m, len, len + 0.001, 0, id === 1 ? 0.021 : 0.014, gold, 0, 14, mat.gold);
      tube(s, m, len + 0.001, len + 0.002, 0, 0.011, black, 0, 14, C);
    }
    worldBodies.push(r.mesh(s));
    return r.mesh(s, "hand");
  }

  const bodies = guns.map((_, i) => body(i));
  function part(fn) {
    const s = new Shape();
    fn(s);
    return r.mesh(s, "hand");
  }
  const lenses = guns.map((w, i) => {
    const sheet = new Shape();
    if (i === 2) sheet.oval(base, 0, 0.096, 0.084, 0.035, 0.035, 0.002, "ffffff", 48, 24);
    else sheet.card(at(base, 0, 0.096, 0.12), 0.068, 0.06, "ffffff", 48);
    return r.mesh(sheet, "lens");
  });
  const left = part((s) => {
    const glove = "212634";
    s.rod(base, [-0.397, -0.589, -0.404], [-0.201, -0.216, -0.201], 0.076, 0.073, "252435", mat.leather, 16);
    s.rod(base, [-0.201, -0.216, -0.201], [-0.069, -0.072, -0.033], 0.073, 0.045, "252435", mat.leather, 16);
    s.rod(base, [-0.16, -0.171, -0.151], [-0.155, -0.165, -0.145], 0.071, 0.071, "8d5431", mat.gold, 16);
    s.rod(base, [-0.139, -0.148, -0.124], [-0.121, -0.127, -0.092], 0.069, 0.066, "201b23", mat.carbon, 16);
    s.rod(base, [-0.107, -0.109, -0.076], [-0.067, -0.066, -0.028], 0.063, 0.056, "502534", C, 12);
    s.rod(base, [-0.085, -0.085, -0.048], [-0.065, -0.065, -0.025], 0.058, 0.052, "d6a566", mat.gold, 12);
    const band = at(base, -0.125, -0.058, -0.033, 0.225, -0.18, -0.65);
    s.box(band, 0, -0.017, -0.005, 0.055, 0.046, 0.055, black, C);
    s.box(band, 0, 0, 0, 0.06, 0.018, 0.064, dark, S);
    s.box(band, 0, 0.01, 0, 0.047, 0.005, 0.049, black, 14);
    for (let i = 0; i < 3; i++)
      s.box(band, 0, 0.013, -0.01 + 0.007 * i, 0.031 - 0.003 * i, 0.002, 0.002, "67dfec", 10);
    s.oval(base, -0.05, -0.043, 0.005, 0.054, 0.049, 0.067, glove, C, 12);
    for (let i = 0; i < 4; i++) {
      const z = -0.02 + i * 0.024;
      s.rod(base, [-0.057, -0.069, z], [0.019, -0.071, z], 0.017, 0.016, glove, C, 8);
      s.rod(base, [0.02, -0.071, z], [0.051, -0.038, z], 0.016, 0.015, glove, C, 8);
      s.rod(base, [0.05, -0.041, z], [0.044, -0.002, z], 0.015, 0.012, black, C, 8);
      s.oval(base, -0.061, -0.033, z, 0.029, 0.032, 0.014, "232523", C, 7);
      s.box(base, -0.079, -0.017, z, 0.018, 0.032, 0.018, "74503a", mat.leather, -0.28, 0.02, -0.35);
    }
    s.rod(base, [-0.079, -0.036, -0.016], [-0.067, 0.001, 0.029], 0.024, 0.021, glove, C, 9);
    s.rod(base, [-0.067, 0.001, 0.029], [-0.042, 0.011, 0.067], 0.021, 0.016, glove, C, 9);
    s.oval(base, -0.044, 0.011, 0.068, 0.017, 0.018, 0.019, black, C, 8);
  });
  const bolt = part((s) => s.box(base, 0, 0, 0, 0.066, 0.012, 0.047, alloy, P));
  const flash = (() => {
    const s = new Shape();
    s.card(base, 1, 1, "ffffff", mat.flare);
    return r.mesh(s, "blast");
  })();
  const gleam = (() => {
    const s = new Shape();
    s.card(base, 1, 1, "ffffff", mat.glow);
    return r.mesh(s, "blast");
  })();
  const casing = part((s) => {
    tube(s, base, -0.024, 0.022, 0, 0.007, "b9883a", 0, 8, P);
    tube(s, base, -0.025, -0.022, 0, 0.008, "edc371", 0, 8, P);
    tube(s, base, 0.022, 0.025, 0, 0.005, "35250e", 0, 8);
  });
  return (game, frame, mount, fx) => {
    if (mount) {
      const id = frame.studio ? game.preview.gun : game.player.gun;
      r.put(worldBodies[id], mount);
      const angle = frame.studio ? frame.time * 1.43 : game.player.rotor;
      if (id === 3) r.put(barrels.world, at(mount, 0, -0.029, 0, 0, 0, angle));
      const grab =
        !frame.studio && game.player.reload > 0
          ? Math.sin(PI * clamp((1 - game.player.reload / game.player.loadTime - 0.1) / 0.72))
          : 0;
      r.put(mags[id].world, at(mount, 0, -0.034 - 0.19 * grab, 0.218 - 0.039 * grab, 0, 0, grab * 0.47));
      for (const z of [0.055, 0.33, 0.49]) {
        const x = id === 3 ? 0.087 : 0.054;
        for (const d of [-1, 1]) {
          const pt = point(mount, d * x, 0.024, z);
          const intensity = 0.5 + 0.31 * Math.sin(5.23 * frame.time - z * 10);
          fx.sprite(
            11,
            pt,
            frame.studio ? 0.21 : 0.34,
            0.15,
            guns[id].color,
            intensity * (frame.studio ? 0.62 : 0.82),
          );
        }
      }
      if (!frame.studio && game.player.flash > 0) {
        const muzzle = point(mount, 0, id === 3 ? -0.029 : 0, guns[id].barrel + 0.02),
          f = clamp(game.player.flash / 0.052);
        fx.sprite(11, muzzle, 0.86, 0.86, "ff8535", f * 0.9);
        fx.sprite(17, muzzle, 0.48, 0.48, "ffdd74", f, game.player.blastAngle);
      }
      return;
    }
    const p = game.player,
      id = p.gun,
      sight = p.aim,
      hip = 1 - sight;
    const kick = p.slide,
      lean = p.sway,
      drift = p.bob,
      speed = p.walk;
    const reload = p.reload > 0 ? 1 - p.reload / p.loadTime : 0;
    const lift = Math.sin(PI * reload),
      equip = clamp(p.equip / 0.25);
    const run = hip * speed,
      scale = Math.min(1, r.aspect / 0.84);
    let gun = at(
      base,
      (0.18 * scale + 0.011 * Math.sin(drift) * speed + lean) * hip - 0.025 * lift,
      -0.096 -
        hip * (0.089 + Math.sin(2 * drift) * 0.006 * speed + Math.sin(frame.time * 2.15) * 0.002) -
        0.21 * equip +
        0.056 * lift +
        0.013 * kick,
      0.238 + hip * 0.061 - 0.05 * kick - 0.035 * lift,
      -0.065 * hip - 0.102 * kick - 0.31 * lift + 0.6 * equip + 0.01 * Math.sin(drift) * run,
      -0.155 * hip * scale - 0.16 * lift - lean * 0.73,
      -0.053 * hip - 0.71 * lift + 0.026 * run * Math.sin(drift) + p.tilt * 0.022,
    );
    if (p.inspect > 0) {
      const progress = 1 - p.inspect / 2.36;
      const ease = (x) => x * x * (3 - 2 * x);
      const show = ease(clamp(Math.min(progress / 0.194, (1 - progress) / 0.215)));
      const distance = Math.max(0.77, (weaponLens(r.aspect) * 0.6) / r.aspect);
      gun = at(
        base,
        mix(0.18, 0.265, show),
        mix(-0.185, -0.096, show) + 0.026 * Math.sin(progress * 6.28),
        mix(0.296, distance, show),
        mix(-0.065, -0.21, show),
        mix(-0.155, -1.47 + 0.216 * Math.cos(progress * TAU), show),
        mix(-0.053, 0.03 - 0.33 * Math.cos(progress * TAU), show),
      );
    }
    r.put(bodies[id], gun);
    r.put(lenses[id], gun, null, 0.85);
    const grab = Math.sin(PI * clamp((reload - 0.1) / 0.72));
    r.put(mags[id].hand, at(gun, 0, -0.034 - 0.221 * grab, 0.218 - 0.039 * grab, 0, 0, grab * 0.47));
    if (id === 3) r.put(barrels.hand, at(gun, 0, -0.029, 0, 0, 0, p.rotor));
    // A few localized, additive highlights keep the sight picture clean.
    const energy = clamp(1 - p.aim);
    for (const d of [-1, 1]) {
      const parts = [
        [0.044, 0.031, 0.055],
        [0.047, 0.046, 0.125],
        [0.054, 0.025, 0.289],
        [0.045, 0.025, 0.446],
      ];
      if (id === 3) parts.push([0.07, 0.012, 0.49], [0.071, 0.018, 0.71]);
      for (const [x, y, z] of parts) {
        const pos = point(gun, x * d, y, z);
        const a = 0.52 + 0.37 * Math.sin(5.7 * frame.time - z * 11);
        r.put(gleam, at(base, ...pos, 0, 0, 0, 0.097, 0.079, 1), guns[id].color, a * 0.49 * energy);
      }
    }
    r.put(
      left,
      at(
        gun,
        (id === 3 ? -0.104 : 0) - 0.012 * grab,
        (id === 3 ? -0.098 : -0.016) - 0.175 * grab,
        (id === 3 ? 0.312 : 0.367) - 0.18 * grab,
        -0.35 * grab,
        0,
        -0.38 * grab,
      ),
    );
    r.put(bolt, at(gun, -0.012, 0.026, 0.065 - 0.045 * clamp(kick), 0, 0, 0));
    for (const shell of game.shells) {
      const t = shell.age;
      r.put(
        casing,
        at(base, 0.114 + t * 1.94, -0.112 + t * 1.65 - 4.2 * t * t, 0.489 - 0.36 * t, t * 19, t * 31, t * 7),
      );
    }
    if (p.flash > 0) {
      const pos = point(gun, 0, id === 3 ? -0.029 : 0, guns[id].barrel + 0.007);
      const t = clamp(p.flash / 0.052),
        m = 0.235 * (1.04 - 0.37 * t) * (id === 2 ? 1.5 : id === 3 ? 0.93 : 1);
      r.put(gleam, at(base, ...pos, 0, 0, 0, 0.62, 0.61, 1), guns[id].color, 0.5 * t);
      r.put(flash, at(base, ...pos, 0, 0, p.blastAngle, m * 1.43, m, 1), guns[id].color, t);
    }
    if (p.inspect > 0) return;
    const aimDot = point(gun, 0, 0.096, 0.142);
    r.put(gleam, at(base, ...aimDot, 0, 0, 0, 0.011, 0.011, 1), "ff2a0b", 1);
    r.put(gleam, at(base, ...aimDot, 0, 0, 0, 0.0035, 0.0035, 1), "fff6d5", 1);
    if (sight > 0.41 && id !== 2) {
      for (let j = 0; j < 12; j++) {
        const a = (j * PI) / 6;
        r.put(
          gleam,
          at(
            base,
            ...point(gun, 0.008 * Math.sin(a), 0.096 + 0.008 * Math.cos(a), 0.142),
            0,
            0,
            -a,
            0.003,
            0.0014,
            1,
          ),
          "ff4b17",
          sight * 0.91,
        );
      }
    }
  };
}
