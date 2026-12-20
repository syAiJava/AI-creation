// Independent visual kick, muzzle impulse, spread, rate and material response.
const guns = [
  {
    name: "突击步枪",
    model: "XR-36",
    brief: "中距连射",
    mag: 36,
    damage: 36,
    pellets: 1,
    rate: 0.081,
    reload: 1.62,
    pierce: 2,
    spread: 0.006,
    kick: 0.014,
    impulse: 1,
    zoom: 1.42,
    barrel: 0.701,
  },
  {
    name: "战术霰弹枪",
    model: "HS-08",
    brief: "近战击退",
    mag: 8,
    damage: 26,
    pellets: 12,
    rate: 0.455,
    reload: 1.91,
    pierce: 2,
    spread: 0.106,
    kick: 0.058,
    impulse: 2.2,
    zoom: 1.19,
    barrel: 0.716,
  },
  {
    name: "重型步枪",
    model: "MK-05",
    brief: "远距贯穿",
    mag: 7,
    damage: 188,
    pellets: 1,
    rate: 0.55,
    reload: 2.05,
    pierce: 8,
    spread: 0.002,
    kick: 0.074,
    impulse: 2.55,
    zoom: 2.35,
    barrel: 0.866,
  },
];
function newWeapons(r) {
  const alloy = "414951",
    dark = "24282b",
    black = "0d1014",
    trim = "606668",
    gold = "c68532",
    white = "cac5af";
  const S = mat.steel,
    P = mat.metal,
    L = mat.light,
    C = mat.cloth;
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
    const m = at(base, 0, 0.096, 0.132);
    if (id === 2) {
      const ring = (a, b, r, t, col, n = 28) => {
        for (let j = 0; j < n; j++) {
          const p = at(m, 0, 0, 0, 0, 0, (TAU * j) / n);
          s.box(p, 0, r - t * 0.5, (a + b) / 2, 2.05 * r * Math.tan(PI / n), t, b - a, col, S);
        }
      };
      ring(-0.056, 0.159, 0.045, 0.008, dark);
      ring(-0.062, -0.033, 0.05, 0.009, alloy);
      ring(-0.063, -0.06, 0.048, 0.002, gold);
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
    const col = id ? "644731" : "354047";
    sleeve(s, m, -0.032, 0.027, 0, 0.046, 0.042, 0.016, col, 0.814, S, true);
    sleeve(s, m, -0.033, -0.031, 0, 0.045, 0.041, 0.016, dark, 0.94, S);
    sleeve(s, m, -0.028, 0.021, 0, 0.038, 0.0349, 0.013, black, 0.942, S);
    for (const side of [-1, 1]) {
      s.box(m, side * 0.043, -0.023, -0.004, 0.014, 0.042, 0.071, col, S);
      s.box(m, side * 0.046, -0.046, -0.004, 0.02, 0.019, 0.074, dark, S);
      screw(s, m, side * 0.043, -0.023, -0.04, 0.0042);
      s.box(m, 0.038 * side, -0.002, -0.033, 0.002, 0.007, 0.001, "8d9994", P);
    }
    s.rod(m, [-0.051, -0.014, 0], [-0.061, -0.014, 0], 0.012, 0.012, black, P, 16);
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
  function body(id) {
    const heavy = id === 2,
      scatter = id === 1,
      len = guns[id].barrel;
    const color = heavy ? "555044" : scatter ? "664330" : alloy;
    const s = new Shape(),
      m = base;
    const B = (...args) => s.box(m, ...args);
    // Rear buffer, stock comb, receiver and takedown pins.
    sleeve(s, m, -0.166, 0.009, -0.006, 0.039, 0.039, 0.012, dark);
    tube(s, m, -0.13, 0.031, 0.004, 0.029, black);
    for (let j = 0; j < 4; j++)
      sleeve(s, m, -0.088 + j * 0.015, -0.084 + j * 0.015, -0.008, 0.041, 0.042, 0.012, "171c1f");
    sleeve(s, m, -0.012, 0.278, -0.003, 0.037, 0.047, 0.011, color);
    sleeve(s, m, -0.022, 0.018, 0.004, 0.038, 0.043, 0.012, alloy);
    sleeve(s, m, -0.016, 0.0, 0.003, 0.039, 0.043, 0.012, black);
    sleeve(s, m, 0.024, 0.25, -0.042, 0.036, 0.027, 0.009, dark);
    for (let i = 0; i < 3; i++) screw(s, m, (i - 1) * 0.022, 0.003, -0.023, 0.005);
    B(0, -0.091, 0.038, 0.048, 0.116, 0.078, dark, C, 0.3);
    B(0, -0.094, 0.142, 0.022, 0.008, 0.116, black, S);
    B(0, -0.073, 0.186, 0.018, 0.043, 0.011, dark, S);
    for (const k of [-1, 1]) {
      B(k * 0.036, 0.006, 0.129, 0.009, 0.029, 0.21, shade(color, 0.79), S);
      B(k * 0.041, 0.006, 0.166, 0.004, 0.022, 0.123, black, S);
      B(k * 0.043, 0.009, 0.172, 0.003, 0.014, 0.098, trim, P);
      B(k * 0.042, 0.014, 0.082, 0.024, 0.008, 0.036, alloy, P);
      B(k * 0.04, -0.018, 0.08, 0.008, 0.004, 0.066, gold, P);
      for (let j = 0; j < 3; j++) B(k * 0.041, -0.028, 0.117 + j * 0.03, 0.004, 0.005, 0.019, black);
    }
    sign(s, m, -0.041, -0.021, 0.193, 0.078, 0.029, 10 + id, 0, PI / 2);
    // Top accessory rail, repeated machined transverse teeth and optic riser.
    const top = heavy ? 0.544 : scatter ? 0.288 : 0.536;
    B(0, 0.043, top / 2, 0.047, 0.012, top, black, S);
    for (let n = 0; n < top - 0.006; n += 0.0135) B(0, 0.051, n, 0.055, 0.009, 0.008, shade(color, 1.16), P);
    B(0, 0.057, 0.146, 0.067, 0.016, 0.098, black, S);
    B(-0.032, 0.054, 0.146, 0.008, 0.012, 0.112, alloy, S);
    sight(s, id);
    // Gas tube, heat shield, shroud, barrel and distinct muzzle brakes.
    tube(s, m, 0.249, len, 0.002, heavy ? 0.017 : 0.014, alloy);
    if (scatter) {
      tube(s, m, 0.26, 0.675, -0.044, 0.019, dark);
      tube(s, m, 0.26, 0.679, 0.005, 0.024, black);
      for (const z of [0.31, 0.58, 0.667]) B(0, -0.02, z, 0.051, 0.092, 0.019, dark, P);
      tube(s, m, 0.66, 0.72, 0.005, 0.028, alloy);
    } else {
      sleeve(s, m, 0.266, 0.546, -0.004, 0.036, 0.044, 0.008, heavy ? "655b45" : "353f43");
      sleeve(s, m, 0.274, 0.289, 0, 0.038, 0.047, 0.01, "15191b");
      for (const k of [-1, 1]) {
        for (let j = 0; j < 7; j++) {
          B(k * 0.0366, 0.019, 0.312 + j * 0.033, 0.003, 0.016, 0.0235, black);
          B(k * 0.037, -0.017, 0.31 + j * 0.033, 0.005, 0.013, 0.019, black);
        }
        B(k * 0.041, 0.001, 0.395, 0.012, 0.013, 0.187, alloy, S);
      }
      for (let i = 0; i < 3; i++)
        sleeve(
          s,
          m,
          0.494 + 0.012 * i,
          0.499 + 0.012 * i,
          -0.001,
          0.037,
          0.045,
          0.008,
          i === 0 ? gold : black,
        );
      tube(s, m, 0.543, 0.58, 0.004, 0.021, dark);
      tube(s, m, 0.592, len - 0.029, 0.003, 0.012, black);
      tube(s, m, len - 0.073, len, 0.003, 0.019, dark);
      for (let j = 0; j < 4; j++)
        tube(s, m, len - 0.059 + j * 0.014, len - 0.051 + j * 0.014, 0.003, 0.021, alloy);
      B(0, 0.042, 0.523, 0.022, 0.044, 0.018, dark, S);
      B(0, 0.064, 0.523, 0.009, 0.009, 0.011, gold);
      // Compact left-hand illuminator with protected tailcap.
      B(-0.041, 0.002, 0.454, 0.038, 0.034, 0.092, black, S);
      tube(s, m, 0.385, 0.546, 0.009, 0.018, dark, -0.062, 12);
      tube(s, m, 0.386, 0.406, 0.009, 0.02, alloy, -0.062, 12);
      tube(s, m, 0.376, 0.389, 0.009, 0.012, black, -0.062, 12);
      tube(s, m, 0.372, 0.375, 0.009, 0.008, "6f5542", -0.062, 12);
    }
    if (heavy) {
      B(-0.059, -0.001, 0.072, 0.064, 0.022, 0.023, alloy, S);
      s.oval(m, -0.093, 0.002, 0.071, 0.018, 0.019, 0.019, dark, S);
    }
    return r.mesh(s, "hand");
  }
  const bodies = guns.map((_, i) => body(i));
  function part(fn) {
    const s = new Shape();
    fn(s);
    return r.mesh(s, "hand");
  }
  const mag = part((s) => {
    s.box(base, 0, -0.105, 0.005, 0.049, 0.204, 0.087, alloy, S, -0.13);
    for (let j = 0; j < 4; j++)
      s.box(base, -0.024, -0.113, -0.019 + j * 0.019, 0.004, 0.159, 0.006, black, S, -0.13);
    s.box(base, 0, -0.18, 0.013, 0.053, 0.025, 0.091, "b97627", C, -0.13);
    s.box(base, 0, -0.206, 0.016, 0.059, 0.018, 0.096, black, S, -0.12);
  });
  const pump = part((s) => {
    sleeve(s, base, -0.087, 0.087, -0.039, 0.039, 0.044, 0.017, "805637");
    for (let i = 0; i < 11; i++)
      sleeve(s, base, -0.079 + i * 0.015, -0.074 + i * 0.015, -0.039, 0.04, 0.046, 0.017, "332822");
  });
  const left = part((s) => {
    const glove = "343633";
    s.rod(base, [-0.245, -0.241, -0.243], [-0.069, -0.072, -0.033], 0.08, 0.047, "5a5a47", C, 12);
    s.rod(base, [-0.107, -0.109, -0.076], [-0.067, -0.066, -0.028], 0.063, 0.056, "383831", C, 12);
    s.rod(base, [-0.085, -0.085, -0.048], [-0.065, -0.065, -0.025], 0.058, 0.052, "20211f", S, 12);
    const band = at(base, -0.125, -0.058, -0.033, 0.225, -0.18, -0.65);
    s.box(band, 0, 0, 0, 0.06, 0.018, 0.064, dark, S);
    s.box(band, 0, 0.01, 0, 0.047, 0.005, 0.049, black, 14);
    for (let i = 0; i < 3; i++)
      s.box(band, 0, 0.013, -0.01 + 0.007 * i, 0.031 - 0.003 * i, 0.002, 0.002, "79bea3", 10);
    s.oval(base, -0.05, -0.043, 0.005, 0.054, 0.049, 0.067, glove, C, 12);
    for (let i = 0; i < 4; i++) {
      const z = -0.02 + i * 0.024;
      s.rod(base, [-0.057, -0.069, z], [0.019, -0.071, z], 0.017, 0.016, glove, C, 8);
      s.rod(base, [0.02, -0.071, z], [0.051, -0.038, z], 0.016, 0.015, glove, C, 8);
      s.rod(base, [0.05, -0.041, z], [0.044, -0.002, z], 0.015, 0.012, black, C, 8);
      s.oval(base, -0.061, -0.033, z, 0.029, 0.032, 0.014, "232523", C, 7);
      s.box(base, -0.079, -0.017, z, 0.018, 0.032, 0.018, "3b3a32", C, -0.28, 0.02, -0.35);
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
  return (game, frame) => {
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
    const gun = at(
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
    r.put(bodies[id], gun);
    const grab = Math.sin(PI * clamp((reload - 0.1) / 0.72));
    const pumpZ = id === 1 ? 0.1 * Math.sin(PI * clamp((game.clock - p.lastShot - 0.058) / 0.284)) : 0;
    if (id === 1) r.put(pump, at(gun, 0, 0, 0.422 - pumpZ));
    r.put(
      mag,
      at(gun, 0, -0.034 - 0.221 * grab, 0.218 - 0.039 * grab, 0, 0, grab * 0.47, id === 1 ? 1.21 : 1, 1, 1),
    );
    r.put(
      left,
      at(
        gun,
        -0.012 * grab,
        -0.016 - 0.175 * grab,
        0.367 - 0.18 * grab - pumpZ,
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
      const pos = point(gun, 0, 0, guns[id].barrel + 0.007);
      const t = clamp(p.flash / 0.052),
        m = 0.26 * (1.04 - 0.37 * t) * (id === 0 ? 1 : 1.49);
      r.put(gleam, at(base, ...pos, 0, 0, 0, 0.62, 0.61, 1), "ff861c", 0.56 * t);
      r.put(flash, at(base, ...pos, 0, 0, p.blastAngle, m * 1.43, m, 1), "ff7e11", t);
    }
    const aimDot = point(gun, 0, 0.096, 0.142);
    r.put(gleam, at(base, ...aimDot, 0, 0, 0, 0.011, 0.011, 1), "ff2a0b", 1);
    r.put(gleam, at(base, ...aimDot, 0, 0, 0, 0.0035, 0.0035, 1), "fff6d5", 1);
  };
}
