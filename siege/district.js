// Paint a compact, local decal atlas once. Only the WebGL canvas is on screen.
function placards() {
  const t = document.createElement("canvas");
  t.width = 2048;
  t.height = 1024;
  const g = t.getContext("2d"),
    rnd = seeded(8431);
  for (let i = 0; i < 16; i++) {
    g.save();
    g.translate((i % 4) * 512, Math.floor(i / 4) * 256);
    g.beginPath();
    g.rect(0, 0, 512, 256);
    g.clip();
    const ink = (v, x, y, size, color = "white", font = "Arial Black, sans-serif") => {
      g.fillStyle = color;
      g.textAlign = "center";
      g.font = "900 " + size + "px " + font;
      g.fillText(v, x, y, 475);
    };
    if (i === 0) {
      g.fillStyle = "#251f1b";
      g.fillRect(0, 0, 512, 256);
      g.fillStyle = "#f7ab33";
      for (let x = -256; x < 615; x += 180) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 96, 0);
        g.lineTo(x + 249, 256);
        g.lineTo(x + 153, 256);
        g.fill();
      }
    } else if (i <= 4) {
      g.fillStyle = ["", "#124d54", "#862b1b", "#344043", "#d19a35"][i];
      g.fillRect(0, 0, 512, 256);
      const c = i === 4 ? "#1a1914" : "#f5efd7";
      g.lineWidth = 7;
      g.strokeStyle = c;
      g.strokeRect(9, 9, 494, 238);
      ink(["", "北区检查站", "封 锁 区", "疏散通道", "禁止通行"][i], 256, 125, 86, c);
      ink(["", "CHECKPOINT   /   07", "QUARANTINE", "EVACUATION  →", "NO   ENTRY"][i], 256, 206, 49, c);
    } else if (i === 5) {
      g.strokeStyle = "#585956";
      g.lineWidth = 5;
      for (let k = -256; k < 768; k += 42) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k + 164, 256);
        g.moveTo(k, 0);
        g.lineTo(k - 164, 256);
        g.stroke();
      }
    } else if (i === 6) {
      ink("07", 254, 214, 246, "#f8dfaf");
    } else if (i === 7) {
      ink("NORTH", 256, 144, 112, "#99a8ae");
      ink("T R A N S I T", 256, 213, 46, "#c2b295");
    } else if (i === 8) {
      g.fillStyle = "#dfd7be";
      g.beginPath();
      g.moveTo(260, 3);
      g.lineTo(468, 114);
      g.lineTo(320, 114);
      g.lineTo(320, 252);
      g.lineTo(200, 252);
      g.lineTo(200, 114);
      g.lineTo(52, 114);
      g.fill();
    } else if (i === 9) {
      ink("MED", 255, 167, 115, "#c7d5d1");
    } else if (i < 13) {
      ink("N O R T H   T R A N S I T", 256, 112, 36, "#fff4cc");
      ink("S E C T O R   0 7", 256, 209, 49, "#b2e1ed");
    } else if (i === 13) {
      ink("危险", 256, 155, 151, "#f2ca6d");
      ink("DANGER", 256, 218, 54, "#f2ca6d");
    } else if (i === 14) {
      ink("撤 离", 256, 178, 146, "#dacfb2");
    } else {
      g.fillStyle = "#18211f";
      g.fillRect(0, 0, 512, 256);
      ink("N-07", 254, 194, 182, "#efca89");
    }
    g.globalCompositeOperation = "destination-out";
    for (let j = 0; j < 2400; j++) {
      g.globalAlpha = rnd() * 0.87;
      g.fillRect(rnd() * 512, rnd() * 256, 1 + rnd() * 6, 1 + rnd() * 3);
    }
    g.restore();
  }
  return t;
}
function sign(s, m, x, y, z, w, h, i, rx = 0, ry = 0, rz = 0, tint = "ffffff") {
  const u = i % 4,
    v = Math.floor(i / 4);
  s.card(
    at(m, x, y, z, rx, ry, rz),
    w,
    h,
    tint,
    mat.sign,
    UV.map(([a, b]) => [(u + 0.012 + 0.976 * a) / 4, (v + 0.012 + 0.976 * b) / 4]),
  );
}
// A rounded body shell, sloping greenhouse, separate pillars, recessed
// windows and blackened wheel arches for the abandoned cars on the avenue.
function sedan(s, m, paint) {
  const steel = mat.steel,
    black = "171e23",
    trim = "757776";
  function shell(rows, power, c, k) {
    const fn = (v) => Math.sign(v) * Math.abs(v) ** power;
    patchMesh(
      s,
      40,
      rows.length - 1,
      (u, v) => {
        const a = TAU * u,
          [y, x, z, off] = rows[Math.round(v * (rows.length - 1))];
        return point(m, x * fn(Math.sin(a)), y, off - z * fn(Math.cos(a)));
      },
      c,
      k,
      true,
    );
  }
  shell(
    [
      [0.225, 0.82, 2.16, 0],
      [0.272, 0.947, 2.24, 0],
      [0.38, 0.994, 2.29, 0],
      [0.56, 1.012, 2.31, 0],
      [0.7, 1.018, 2.285, 0],
      [0.803, 0.99, 2.22, -0.005],
      [0.852, 0.934, 2.04, 0.09],
      [0.891, 0.813, 1.53, 0.24],
      [0.898, 0.22, 0.48, 0.27],
    ],
    0.162,
    paint,
    mat.weathered,
  );
  shell(
    [
      [0.799, 0.925, 1.608, 0.177],
      [0.89, 0.918, 1.576, 0.192],
      [1.259, 0.808, 1.094, 0.223],
      [1.351, 0.766, 0.905, 0.231],
      [1.39, 0.628, 0.77, 0.223],
      [1.404, 0.14, 0.41, 0.22],
    ],
    0.226,
    black,
    mat.glass,
  );
  shell(
    [
      [1.299, 0.796, 1.016, 0.224],
      [1.362, 0.771, 0.921, 0.231],
      [1.41, 0.601, 0.82, 0.218],
      [1.424, 0.27, 0.48, 0.22],
      [1.426, 0.008, 0.013, 0.21],
    ],
    0.36,
    paint,
    mat.weathered,
  );
  const box = (...a) => s.box(m, ...a);
  const tube = (a, b, n, col, k = steel) => s.rod(m, a, b, n, n, col, k, 8);
  for (const i of [-1, 1]) {
    const panel = (points, c, k) => {
      s.quad(
        m,
        points.map(([z, y]) => [i * (0.938 - (y - 0.865) * 0.276), y, z]),
        c,
        k,
        UV,
        [i, 0.23, 0],
      );
    };
    panel(
      [
        [-0.674, 1.302],
        [0.14, 1.302],
        [0.16, 0.876],
        [-1.271, 0.876],
      ],
      "afbfcb",
      mat.shattered,
    );
    panel(
      [
        [0.22, 1.308],
        [1.083, 1.305],
        [1.484, 0.887],
        [0.232, 0.877],
      ],
      "88847c",
      mat.shattered,
    );
    tube([i * 0.933, 0.863, -1.38], [i * 0.773, 1.33, -0.728], 0.041, paint);
    tube([i * 0.927, 0.871, 1.69], [i * 0.765, 1.323, 1.17], 0.083, paint);
    tube([i * 0.941, 0.86, 0.17], [i * 0.818, 1.311, 0.17], 0.046, black);
    tube([i * 0.94, 0.85, -1.39], [i * 0.94, 0.877, 1.55], 0.024, trim);
    box(i * 1.005, 0.49, 0, 0.024, 0.062, 2.74, black, steel, -0.011);
    box(i * 1.02, 0.53, 0, 0.014, 0.012, 2.74, trim, steel);
    box(i * 0.989, 0.291, 0, 0.035, 0.07, 2.4, black, steel);
    for (const z of [-1.06, 0.165, 1.19]) {
      box(i * 1.019, 0.627, z, 0.006, 0.291, 0.011, black, steel);
      box(i * 1.012, 0.388, z, 0.008, 0.215, 0.013, black, steel);
      if (z > 0) box(i * 1.025, 0.745, z - 0.169, 0.028, 0.043, 0.21, trim, steel);
    }
    box(i * 1.032, 0.888, -0.977, 0.187, 0.047, 0.043, black, steel);
    s.oval(m, i * 1.129, 0.938, -0.961, 0.121, 0.077, 0.092, paint, steel, 10);
    box(i * 0.845, 0.625, -2.264, 0.198, 0.109, 0.027, "b4aea1", mat.glass);
    for (const side of [-1, 1]) {
      const z = side * 1.54;
      s.rod(m, [i * 0.915, 0.36, z], [i * 1.029, 0.36, z], 0.449, 0.437, "080d11", mat.cloth, 20);
      for (let j = 0; j < 10; j++) {
        const a = (j / 10) * PI;
        const p = (t) => [i * 1.028, 0.355 + 0.441 * Math.sin(t), z + 0.441 * Math.cos(t)];
        tube(p(a), p(a + PI / 10), 0.016, shade(paint, 0.64));
      }
    }
  }
  for (const i of [-1, 1]) {
    for (let j = 0; j < 6; j++)
      box(0, 0.547 + j * 0.035, 2.326 * i, 1.127, 0.011, 0.028, i > 0 ? black : trim, steel);
    box(0, 0.44, 2.377 * i, 0.547, 0.148, 0.019, "b8b29c", steel);
    box(0, 0.442, 2.391 * i, 0.405, 0.068, 0.009, black, steel);
  }
}
function coverModel(s, o) {
  const { type, x, z, w, h, d, turn } = o,
    m = at(base, x, 0, z, 0, (turn * PI) / 2);
  const B = (...args) => s.box(m, ...args);
  const S = mat.steel,
    C = mat.stone;
  const black = "232b30",
    edge = "707572";
  if (type === "wall") {
    B(0, 0.14, 0, w, 0.28, d, "88867f", C);
    B(0, 0.62, 0, w, 0.86, 0.4, "908f87", C);
    for (const i of [-1, 1]) {
      B(0, 0.38, i * 0.195, w, 0.42, 0.225, "8c8879", C, -i * 0.42);
      const face = at(m, 0, 0, 0, 0, i < 0 ? 0 : PI);
      s.card(at(face, 0, 0.824, -0.206), w - 0.025, 0.444, "ddd3c2", mat.caution, [
        [0, 0],
        [1, 0],
        [1, 0.47],
        [0, 0.47],
      ]);
      s.quad(
        face,
        [
          [-w * 0.496, 0.602, -0.207],
          [w * 0.496, 0.602, -0.207],
          [w * 0.496, 0.231, -0.382],
          [-w * 0.496, 0.231, -0.382],
        ],
        "c3c0ba",
        mat.caution,
        [
          [0, 0.47],
          [1, 0.47],
          [1, 0.96],
          [0, 0.96],
        ],
      );
      for (const side of [-1, 1]) B(side * 1.11, 1.064, i * 0.052, 0.18, 0.049, 0.09, black, S);
      for (const a of [-1, 1]) B(a * 1.2, 0.06, i * 0.36, 0.24, 0.13, 0.02, "333334");
    }
  } else if (type === "freight") {
    const color = x > 0 ? "854133" : "465e63";
    const width = d,
      depth = w;
    B(0, h * 0.5, 0, width, h, depth, color, S);
    for (const i of [-1, 1]) {
      for (let q = -width * 0.5 + 0.13; q < width * 0.5; q += 0.29)
        B(q, h * 0.5, i * (depth * 0.5 + 0.035), 0.144, h - 0.26, 0.095, shade(color, 1.12), S);
      for (const y of [0.11, h - 0.11])
        B(0, y, i * depth * 0.5, width + 0.06, 0.175, 0.23, shade(color, 0.8), S);
      sign(s, m, -0.75, 1.7, i * (depth * 0.5 + 0.1), 2.6, 1.1, 7, 0, i < 0 ? 0 : PI);
      sign(s, m, 2.3, 1.8, i * (depth * 0.5 + 0.1), 0.93, 0.78, 6, 0, i < 0 ? 0 : PI);
      for (const l of [-1, -0.37, 0.37, 1])
        B(i * (width * 0.5 + 0.03), h * 0.5, l, 0.09, h - 0.1, 0.085, edge, S);
    }
  } else if (type === "crate") {
    B(0, h * 0.5, 0, w, h, d, "5f604b", S);
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) B(i * w * 0.5, h * 0.5, j * d * 0.5, 0.13, h, 0.12, "262c27", S);
      for (const y of [0.14, h - 0.14]) {
        B(0, y, i * d * 0.5, w + 0.12, 0.12, 0.11, black, S);
        B(i * w * 0.5, y, 0, 0.12, 0.12, d + 0.1, black, S);
      }
      for (const j of [-1, 1]) B(j * w * 0.26, h * 0.5, i * d * 0.5, 0.13, h, 0.14, black, S);
      sign(s, m, 0, h * 0.63, i * (d * 0.5 + 0.02), 0.73, 0.37, 13, 0, i === -1 ? 0 : PI);
    }
  } else {
    const van = type === "van",
      L = van ? 5.6 : 4.6,
      W = van ? 2.6 : 2.05,
      H = van ? 0.74 : 0.57;
    const paint = van ? "b7ae9c" : x > 0 ? "484e4d" : "574139";
    const tires = "171816";
    if (van) {
      B(0, H, 0, W, H * 0.98, L, paint, S);
      B(0, H + 0.3, 0, W * 0.96, 0.15, L * 0.98, paint, S);
      s.card(at(m, 0, 2.084, -2.13), 2.23, 0.779, "cad2d3", mat.shattered);
      B(0, 1.8, 1, W, 1.72, 3.6, paint, S);
      B(0, 1.4, -1.35, W * 0.95, 0.74, 1.83, paint, S);
      B(0, 2.1, -1.36, W * 0.92, 0.79, 1.5, black, mat.glass);
      B(0, 2.53, -1.3, W * 0.99, 0.14, 1.6, paint, S);
      for (let i of [-1, 1]) {
        B(i * 1.232, 1.31, -1.472, 0.047, 0.047, 0.256, black, S);
        B(i * 1.316, 1.846, 1.1, 0.009, 1.512, 0.017, black, S);
        for (const z of [-0.27, -1.95]) B(i * 1.235, 1.339, z, 0.031, 1.07, 0.022, black, S);
        B(i * 1.146, 2.07, -2.15, 0.116, 0.94, 0.12, paint, S, 0.21);
        B(i * 1.304, 1.39, 1, 0.02, 0.33, 3.54, "aa331c", S);
        B(i * 1.314, 2.03, 1.73, 0.035, 0.68, 0.22, "b03521");
        B(i * 1.316, 2.03, 1.73, 0.035, 0.22, 0.68, "b03521");
        sign(s, m, i * 1.31, 2.01, 0.41, 1.33, 0.58, 9, 0, (-i * PI) / 2);
        B(i * 0.47, 2.71, -1.66, 0.53, 0.16, 0.34, i === 1 ? "b41919" : "264f8b", S);
        B(i * 1.33, 1.81, -2.16, 0.22, 0.35, 0.17, black, S);
      }
    } else {
      sedan(s, m, paint);
    }
    for (const i of [-1, 1]) {
      B(0, H - 0.14, i * L * 0.5, W * 0.904, 0.26, 0.135, black, S);
      B(0, H + 0.13, i * L * 0.5, W * 0.55, 0.16, 0.06, black, S);
      for (const j of [-1, 1]) {
        B(j * W * 0.367, H + 0.146, i * L * 0.5, W * 0.19, 0.17, 0.076, i > 0 ? "85291a" : "b1a995", S);
        const y = van ? 0.45 : 0.36,
          z = j * L * 0.335;
        s.rod(m, [i * (W * 0.5 - 0.31), y, z], [i * (W * 0.5 + 0.03), y, z], y, y, tires, 4, 14);
        s.rod(
          m,
          [i * (W * 0.5 + 0.03), y, z],
          [i * (W * 0.5 + 0.074), y, z],
          y * 0.61,
          y * 0.61,
          edge,
          S,
          12,
        );
        for (let k = 0; k < 10; k++) {
          const a = (k * PI) / 5;
          B(
            i * (W * 0.5 + 0.09),
            y + y * 0.324 * Math.cos(a),
            z + y * 0.324 * Math.sin(a),
            0.029,
            y * 0.542,
            0.025,
            edge,
            S,
            a + 0.1,
          );
        }
        s.rod(
          m,
          [i * (W * 0.5 + 0.09), y, z],
          [i * (W * 0.5 + 0.12), y, z],
          y * 0.18,
          y * 0.139,
          edge,
          mat.metal,
          10,
        );
        s.rod(m, [i * (W * 0.5 + 0.074), y, z], [i * (W * 0.5 + 0.09), y, z], y * 0.4, y * 0.4, black, S, 10);
      }
    }
  }
}

// Layered silhouettes, damaged towers, tumbled concrete and leaning posts break
// the horizon without putting decorative geometry in the playable lanes.
function skyline(r) {
  const far = new Shape(),
    s = new Shape(),
    rnd = seeded(1628);
  const wall = ["756f68", "4c585d", "84827b", "636969", "665e59"],
    iron = "333c3d";
  for (let q = 0; q < 48; q++) {
    const yaw = (q * TAU) / 48,
      dist = 45 + rnd() * 54;
    const m = at(base, dist * Math.sin(yaw), 0, dist * Math.cos(yaw), 0, yaw);
    const h = 11 + Math.floor(rnd() * 32),
      w = 7 + rnd() * 10,
      b = wall[q % 5];
    far.box(m, 0, h / 2, 0, w, h, 8, b, 2);
    far.box(m, -w * 0.18, h + 1, 0, w * 0.46, 2, 6, shade(b, 0.8));
    const bands = Math.max(1, Math.round(h / w));
    for (let i = 0; i < bands; i++) {
      far.card(
        at(m, 0, (h * (i + 0.5)) / bands, -4.026),
        w,
        h / bands,
        q % 3 === 0 ? "a3a8ab" : q % 3 === 1 ? "e1dcd5" : "bdc1bb",
        mat.ruined,
      );
      for (const j of [-1, 1])
        far.card(
          at(m, j * (w * 0.5 + 0.04), (h * (i + 0.5)) / bands, 0, 0, (-j * PI) / 2),
          8,
          h / bands,
          "98989a",
          mat.ruined,
        );
    }
    for (let i = 0; i < w; i += 2.35) {
      far.box(m, i - w / 2, h + 0.83, -3.91, 0.074, rnd() * 3.31, 0.097, iron);
      for (let j = 4; j < h - 1; j += 3) if (rnd() < 0.75) rnd();
    }
    if (q % 3 === 1)
      for (let i = 0; i < 5; i++) {
        far.box(m, 1 + i * 0.4, h + 1, -2, 0.055, 4 + rnd() * 2, 0.052, iron);
      }
  }
  for (const side of [-1, 1]) {
    for (let f = 0; f < 5; f++) {
      const z = (f - 2) * 14;
      const m = at(base, side * (23.8 + rnd() * 3), 0, z, 0, (side * PI) / 2);
      const c = wall[(f + (side > 0 ? 1 : 0)) % 5],
        floors = 3 + Math.floor(rnd() * 6);
      const B = (...args) => s.box(m, ...args);
      B(0, 2, 3.2, 14, 4, 7, c, 2);
      B(0, 1.1, -0.36, 14, 2.2, 0.31, "454e4f", 2);
      const levels = Array.from({ length: 5 }, () => floors - Math.floor(rnd() * 3));
      for (let l = 0; l < 5; l++) {
        const x = (l - 2) * 2.8,
          top = levels[l] * 3.1 + 3.9;
        B(x - 1.3, top * 0.5, 0.8, 0.28, top, 2.16, shade(c, 0.86), 2);
        for (let j = 0; j < 3; j++)
          B(
            x - 1.4 + j * 0.12,
            top + 0.29,
            -0.08,
            0.031,
            rnd() * 2.2,
            0.042,
            iron,
            3,
            0.18 * rnd(),
            0,
            -0.21 + rnd() * 0.6,
          );
        for (let i = 0; i < levels[l]; i++) {
          const y = 3.9 + 3.1 * i,
            broken = i === levels[l] - 1 || rnd() < 0.09;
          B(x, y, 2.64, 2.91, 0.31, 6.16, shade(c, 1.14), 2);
          if (broken) {
            B(x, y + 0.2 + rnd() * 0.34, 0.3, 2 * rnd(), 0.54, 1.36, c, 2, rnd() * 0.5, rnd(), rnd() * 0.6);
            B(x, y + 1, 4, 2.74, 1.91, 0.13, "201e1c");
          } else {
            B(x, y + 1.5, 0.99, 2.84, 3.05, 2.19, c, 2);
            const brokenPane = rnd() < 0.32;
            s.card(
              at(m, x, y + 1.59, -0.116),
              1.87,
              1.83,
              brokenPane ? "eaf2f8" : "263238",
              brokenPane ? mat.shattered : 14,
            );
            B(x, y + 0.63, -0.18, 2, 0.14, 0.31, "66696a", 2);
            B(x - 0.18, y + 1.56, -0.16, 0.07, 1.84, 0.095, iron, 3);
            if (rnd() < 0.45) B(x, y + 1.811, -0.18, 1.84, 0.086, 0.074, iron, 3);
            if (rnd() < 0.26) {
              B(x - 0.63, y + 0.51, -0.45, 0.86, 0.62, 0.4, "87867e", 3, 0.05, 0, 0.13);
              B(x - 0.81, y + 0.55, -0.667, 0.38, 0.36, 0.056, "333638");
            }
          }
        }
      }
      for (const x of [-2, 3]) {
        B(x, 2, -0.4, 3.89, 4, 0.35, "3e4546", 3);
        s.card(at(m, x, 1.93, -0.586), 3.708, 3.81, "c4c7cc", mat.shutter);
        B(x, 3.74, -0.63, 4.31, 0.244, 0.267, iron, 3);
      }
      if (f % 2 === 0) sign(s, m, 0, 5.34, -0.85, 4.33, 1.69, f === 2 ? 6 : 7);
    }
  }
  // The broken ends of the concrete flyover leave a gap of daylight over gate 07.
  for (const side of [-1, 1]) {
    const m = at(base, 0, 0, side * 26.6, 0, side > 0 ? 0 : PI);
    for (const i of [-1, 1]) {
      const start = i > 0 ? 12.5 : -1.1,
        x = start + i * 16;
      const b = at(m, x, 7.3, 0, 0, 0, 0.026 * i);
      s.box(b, 0, 0, 0, 32, 1.5, 7.8, "676761", 2);
      s.box(b, 0, 1, -3.8, 32, 0.66, 0.32, "89877c", 2);
      s.box(b, 0, 0.5, -3.98, 32, 0.13, 0.16, "353536", 3);
      for (let j = -15; j < 16; j += 2.6) s.box(b, j, 1.57, -3.8, 0.07, 0.79, 0.07, iron);
      s.box(b, 0, 1.92, -3.8, 32, 0.099, 0.08, iron);
      for (let j = 0; j < 26; j++) {
        s.box(
          b,
          -i * (15.7 + rnd() * 0.98),
          0.49 - rnd(),
          -3.85 + rnd() * 7.4,
          1.18 + rnd(),
          0.07,
          0.09,
          iron,
          3,
          rnd() * 0.2,
          rnd() * 0.39,
          i * rnd() * 1.15,
        );
      }
    }
    for (const x of [-17, -5, 16]) {
      s.box(m, x, 3, 0, 2.38, 6, 3, "75746f", 2);
      s.box(m, x, 6, 0, 4, 1.45, 5.96, "5f605e", 2);
    }
    for (let x = -18; x < 19; x += 4) {
      const closed = Math.abs(x) > 6;
      s.box(m, x, 1.4, -2.38, 4, 2.8, 0.37, closed ? "505a5a" : "323735", 3);
      s.box(m, x - 1.98, 2.2, -2.55, 0.11, 4.46, 0.13, iron, 3);
      sign(s, m, x, 3.42, -2.55, 4, 1.33, 5);
      if (closed) sign(s, m, x, 1.18, -2.589, 3.93, 0.34, 0);
    }
    s.box(m, 0, 3.98, -2.58, 11.2, 2.1, 0.53, "302e28", 3);
    sign(s, m, 0, 3.91, -2.875, 7, 1.88, side > 0 ? 1 : 3);
    for (const i of [-1, 1]) {
      sign(s, m, i * 4.49, 4, -2.88, 1.6, 1.26, 6);
      s.box(m, i * 5.2, 5.13, -2.58, 0.25, 0.32, 0.25, "ff330a", mat.light);
      s.box(m, i * 5.56, 1.71, -2.67, 0.25, 3.4, 0.43, "454033", 3);
    }
  }
  for (const side of [-1, 1]) {
    const m = at(base, side * 19, 0, 0, 0, (side * PI) / 2);
    for (let z = -24; z <= 24; z += 4) {
      s.box(m, z, 0.94, 0, 3.97, 1.96, 0.31, "636567", 2);
      s.box(m, z - 1.99, 2.06, -0.15, 0.106, 4.1, 0.15, "262c28", 3);
      s.box(m, z, 3.78, -0.14, 4, 0.115, 0.124, "3d4241", 3);
      sign(s, m, z, 2.84, -0.15, 4, 1.85, 5);
      if ((z / 4) % 3 === 0) sign(s, m, z, 1.21, -0.164, 2.44, 1.19, 2);
    }
    for (let j = 0; j < 4; j++) {
      const z = -22 + j * 14,
        lean = j % 3 === 0 ? -0.092 : 0.034;
      const pole = at(m, z, 0, -0.39, 0, 0, lean);
      s.rod(pole, [0, 0, 0], [0, 10.5, 0], 0.165, 0.094, "555756", 3);
      for (let q = 0; q < 2; q++) s.box(pole, 0, 9.7 + q * 0.64, 0, 0.122, 0.15, 3, iron, 3);
      s.box(pole, 0, 7.3, -1.88, 0.15, 0.12, 4, iron, 3, -0.18);
      s.box(pole, 0, 7.66, -3.69, 0.48, 0.2, 1, "565757", 3);
      s.box(pole, 0, 7.53, -3.7, 0.38, 0.069, 0.82, "fff4ce", 10);
      if (j === 3) continue;
      for (let wire = 0; wire < 4; wire++) {
        const p = (t) => [
          z + 14 * t - 10 * mix(lean, (j + 1) % 3 === 0 ? -0.092 : 0.034, t),
          10.3 - (0.89 + 0.29 * wire) * Math.sin(PI * t),
          -1.51 + 0.66 * wire,
        ];
        for (let l = 0; l < 9; l++) s.rod(m, p(l / 9), p((l + 1) / 9), 0.022, 0.022, "1b201f", 0, 4);
      }
    }
  }
  brokenRail(s);
  return [r.mesh(far, "solid", false), r.mesh(s)];
}

// A derailed commuter train bridges the broken approach. All of its
// geometry is beyond the perimeter, leaving the playable road unchanged.
function brokenRail(s) {
  const steel = mat.steel,
    carbon = mat.graphite;
  for (let car = 0; car < 2; car++) {
    const m = car
      ? at(base, -17.72, 9.98, 26.15, 0, -0.025, 0.008)
      : at(base, -4.1, 9.43, 25.39, -0.065, 0.084, -0.124);
    const B = (...a) => s.box(m, ...a);
    B(0, -1.31, 0, 13, 0.31, 2.81, "221e1a", steel);
    B(0, -0.76, 0, 13.15, 0.93, 3.17, "858579", steel);
    B(0, 0.26, 0, 13.17, 1.39, 3.08, "252b30", carbon);
    B(0, 1.14, 0, 13.1, 0.42, 3.08, "747c78", steel);
    B(0, 1.34, 0, 12.98, 0.19, 2.8, "64695e", steel);
    B(0, -0.51, -1.626, 13.19, 0.216, 0.053, "167c88", steel);
    B(0, -0.682, -1.631, 13.22, 0.079, 0.057, "d78829", steel);
    B(0.24, 1.52, 0.15, 4.48, 0.24, 2.14, "464f54", steel);
    for (const d of [-1, 1]) {
      B(d * 4.4, 1.482, 0.24, 1.84, 0.16, 1.71, "454644", steel);
      for (let j = 0; j < 2; j++) {
        const x = d * (3.92 + j * 1.28);
        s.rod(m, [x, -1.43, -1.28], [x, -1.43, 1.28], 0.371, 0.371, "1c1e23", steel, 12);
        s.rod(m, [x, -1.43, -1.29], [x, -1.43, -1.34], 0.223, 0.222, "625545", steel, 12);
      }
    }
    for (let j = 0; j < 8; j++) {
      const x = -5.76 + 1.58 * j;
      B(x + 0.776, 0.329, -1.57, 0.16, 1.272, 0.074, "72766e", steel);
      if (j === 1 || j === 5) {
        B(x, -0.085, -1.619, 1.44, 2.221, 0.108, "315965", steel);
        for (const d of [-1, 1]) B(x + 0.31 * d, 0.406, -1.676, 0.49, 0.867, 0.029, "1a232a", mat.glass);
        B(x, -0.146, -1.68, 0.054, 2.24, 0.024, "252829", carbon);
      } else {
        B(x, 0.31, -1.556, 1.326, 1.005, 0.048, "374048", mat.glass);
        if ((j + car) % 3) sign(s, m, x, 0.31, -1.583, 1.324, 1.004, 5, 0.01);
        if (j % 3 === 2) B(x, 0.736, -1.62, 1.12, 0.039, 0.044, "ffc56c", mat.light);
      }
    }
    sign(s, m, -0.982, -0.928, -1.654, 2.31, 0.48, 10);
    if (!car) {
      B(6.47, 0.091, 0, 0.44, 2.53, 3.17, "b68335", steel, 0.0, 0.0, 0.105);
      B(6.73, 0.348, 0, 0.046, 1.3, 2.83, "222d32", mat.glass, 0, 0, 0.105);
      B(6.69, -0.71, 0, 0.23, 0.26, 3.06, "25222a", carbon);
      B(6.494, -0.713, -1.605, 0.27, 0.16, 0.068, "fff7b1", mat.light);
      for (let j = 0; j < 4; j++) {
        s.rod(
          m,
          [6.162 - j * 0.38, -1.061, -1.08],
          [6.61 - j * 0.67, -2.56 - 0.812 * j, -1.12],
          0.03,
          0.021,
          "1d1e26",
          carbon,
          5,
        );
      }
    }
  }
  // Luminous wayfinding above the checkpoint, with alternating hazard bars.
  for (const d of [-1, 1]) {
    const m = at(base, 0, 0, d * 26.6, 0, d > 0 ? 0 : PI);
    for (let k = 0; k < 3; k++) {
      s.box(m, d * (4.05 + k * 0.52), 5.11, -2.86, 0.371, 0.065, 0.073, "ff852d", mat.light);
    }
    for (const v of [-1, 1]) {
      s.box(m, v * 3.65, 3.99, -2.879, 0.052, 1.87, 0.053, "5cdafa", mat.light);
      s.box(m, v * 5.495, 3.99, -2.879, 0.055, 1.87, 0.053, "5cdafa", mat.light);
      s.box(m, 0, 3.96 + v * 0.983, -2.879, 7.18, 0.052, 0.057, "5cdafa", mat.light);
      s.box(m, v * 5.544, 1.612, -2.929, 0.12, 2.72, 0.081, "ffa12c", mat.light);
      for (const y of [1, 1.52, 2.04]) s.box(m, v * 5.544, y, -2.982, 0.132, 0.149, 0.043, "35342d", steel);
    }
  }
}

function evacFlight(r) {
  const s = new Shape(),
    metal = mat.steel;
  const body = "313d40",
    rail = "232526",
    gold = "c99439";
  // Longitudinal fuselage, engine pods, canopy, tail boom and landing gear.
  s.profile(
    at(base, 0, 0, 0, 0, 0, -PI / 2),
    [
      [-3.66, 0.33, 0.3, -0.0, -0.35],
      [-2.47, 0.86, 0.82, 0, -0.16],
      [-1.35, 1.074, 1.11],
      [1.274, 1.132, 1.19],
      [2.21, 0.83, 0.95, 0, 0.084],
      [2.94, 0.423, 0.587, 0, 0.255],
      [3.2, 0.16, 0.21, 0, 0.32],
    ],
    14,
    body,
    metal,
  );
  s.oval(base, 1.801, 0.246, 0, 1.206, 0.844, 1.041, "25333a", mat.glass, 14);
  s.rod(base, [-2.5, 0.16, 0], [-8.2, 0.99, 0], 0.53, 0.16, body, metal, 12);
  s.box(base, -8.22, 1.55, 0, 0.714, 2.01, 0.155, body, metal, 0, 0, 0.38);
  s.box(base, -7.19, 0.929, 0, 0.56, 0.103, 3.1, body, metal);
  s.rod(base, [0, 1.07, 0], [0, 1.87, 0], 0.13, 0.101, rail, metal);
  s.box(base, 0, 1.22, 0, 2.14, 0.388, 1.13, rail, metal);
  for (const d of [-1, 1]) {
    s.rod(base, [-2.48, 0.86, 0.624 * d], [0.635, 0.946, 0.624 * d], 0.323, 0.397, body, metal, 11);
    s.rod(base, [-2.601, 0.866, 0.624 * d], [-2.47, 0.866, 0.624 * d], 0.246, 0.261, rail, metal, 9);
    s.box(base, 0.08, 0.14, d * 1.089, 2.11, 1.51, 0.094, body, metal);
    s.box(base, 0.073, 0.482, d * 1.147, 1.983, 0.65, 0.046, "18232c", mat.glass);
    s.box(base, 0.106, 0.481, d * 1.18, 0.074, 0.666, 0.036, rail, metal);
    s.box(base, 0.075, -0.284, d * 1.147, 2.11, 0.196, 0.043, gold, metal);
    s.rod(base, [0.857, 0.962, 0.738 * d], [2.722, -0.348, 0.754 * d], 0.055, 0.067, rail, metal);
    s.rod(base, [1.306, 0.912, 0.212 * d], [2.948, -0.316, 0.256 * d], 0.049, 0.057, rail, metal);
    s.rod(base, [-1.79, -0.5, 0.827 * d], [-2.104, -1.404, 1.313 * d], 0.074, 0.059, rail, metal);
    s.rod(base, [-2.115, -1.457, 1.21 * d], [-2.115, -1.457, 1.446 * d], 0.286, 0.286, rail, metal, 12);
    s.box(base, -1.693, -0.211, 1.37 * d, 0.88, 0.087, 1.62, body, metal);
    s.rod(base, [-5.54, 0.6, 0], [-5.753, 0.635, 0], 0.347, 0.338, gold, metal);
  }
  s.oval(base, 2.39, -0.673, 0, 0.319, 0.198, 0.206, "ffda99", mat.light, 8);
  const rotor = new Shape();
  for (let j = 0; j < 4; j++) {
    const hub = at(base, 0, 0, 0, 0, (j * PI) / 2);
    rotor.box(hub, 3.281, 0, 0, 6.547, 0.069, 0.28, rail, metal, 0, 0.049);
    rotor.box(hub, 6.528, 0, -0.162, 0.34, 0.073, 0.28, gold, metal, 0, 0.049);
  }
  const craft = r.mesh(s, "solid", false),
    spin = r.mesh(rotor, "solid", false);
  return (time, fx) => {
    const t = time * 0.108 - 0.341;
    const m = at(base, 33 * Math.sin(t), 15.07 + 0.79 * Math.sin(t * 5), 32 * Math.cos(t), 0.081, t, -0.046);
    r.put(craft, m);
    r.put(spin, at(m, 0, 1.82, 0, 0, time * 15.7));
    r.put(spin, at(at(m, -8.363, 1.943, -0.21, PI / 2), 0, 0, 0, 0, time * 35, 0, 0.158));
    if (time % 1.3 < 0.19) fx.sprite(11, point(m, -8.55, 2.568, 0), 1.96, 1.966, "ff310d", 0.97);
    fx.sprite(11, point(m, 2.5, -0.72, 0), 1.63, 0.91, "fff4c1", 0.83);
  };
}

function buildDistrict(r) {
  const backdrop = skyline(r),
    helicopter = evacFlight(r);
  const s = new Shape(),
    decals = new Shape(),
    rnd = seeded(9245);
  const floor = (x, z, w, d, c, k = 0, y = 0.012, yaw = 0) =>
    s.card(at(base, x, y, z, PI / 2, yaw), w, d, c, k);
  s.box(base, 0, -0.19, 0, 72, 0.38, 66, "798084", mat.road);
  for (const side of [-1, 1]) {
    for (let i = -23; i < 23; i += 3.6) {
      for (const line of [0.115, 7.42]) {
        const near = line < 1;
        const length = near ? 3.53 : 1.89;
        floor(line * side, i, 0.088, length, near ? "b49859" : "9c9b8d", 2);
        for (let k = 0; k < 13; k++)
          floor(
            (line + (rnd() - 0.5) * 0.084) * side,
            i + length * (rnd() - 0.5),
            rnd() * 0.112,
            rnd() * 0.19,
            "4a4842",
            1,
            0.015,
          );
      }
    }
    for (let i = -22; i < 24; i += 2.05) {
      s.box(base, side * 17.2, 0.062, i, 3.4, 0.13, 2, "686965", 2);
      s.box(base, side * 15.53, 0.06, i, 0.18, 0.2, 2, "898579", 2);
    }
    for (const i of [-6, 12]) sign(s, base, 3.31 * side, 0.016, i, 1.54, 3.9, 8, PI / 2, side > 0 ? 0 : PI);
    for (let i = 0; i < 5; i++)
      s.box(
        base,
        side * (14 + rnd() * 4),
        0.34,
        18 + rnd() * 3,
        1.1 + rnd(),
        0.57 + rnd(),
        1.2,
        "615e55",
        2,
        rnd(),
        rnd(),
        rnd(),
      );
  }
  for (let x = -9; x <= 9; x += 1.1) floor(x, 13, 0.5, 2.5, "919186", 2, 0.016);
  for (let i = 0; i < 1100; i++) {
    const x = (rnd() - 0.5) * 36,
      z = (rnd() - 0.5) * 45,
      sz = 0.019 + Math.pow(rnd(), 3) * (0.034 + (0.18 * Math.abs(x)) / 18);
    if (i % 10 === 0)
      floor(
        x,
        z,
        0.13 + rnd() * 0.19,
        0.11 + rnd() * 0.26,
        rnd() > 0.5 ? "9f907d" : "5b5552",
        2,
        0.021,
        rnd() * 6,
      );
    else
      s.box(
        base,
        x,
        0.013,
        z,
        sz * 1.56,
        sz * 0.52,
        sz,
        rnd() > 0.5 ? "5a5450" : "302f2e",
        2,
        rnd() * 0.5,
        rnd() * 6,
        rnd(),
      );
  }
  for (const o of objects) {
    coverModel(s, o);
    decals.card(at(base, o.x, 0.023, o.z, PI / 2), o.w * 1.85 + 0.7, o.d * 1.85 + 0.7, "090b0d", mat.shadow);
    for (let i = 0; i < 8; i++) {
      const x = o.x + (rnd() - 0.5) * (o.w + 2),
        z = o.z + (rnd() - 0.5) * (o.d + 2);
      s.box(
        base,
        x,
        0.065,
        z,
        0.09 + rnd() * 0.32,
        0.12,
        0.11 + rnd() * 0.14,
        "4a4640",
        2,
        0.47,
        rnd() * PI,
        0.21,
      );
    }
  }
  for (const [x, z] of [
    [-2.4, -4.2],
    [4.7, 6.87],
    [-12.7, 4.87],
    [13.7, -5.7],
    [2.4, 12.8],
    [8, 14.8],
  ]) {
    const m = at(base, x, 0, z);
    s.box(m, 0, 0.037, 0, 0.46, 0.065, 0.46, "222321");
    s.rod(m, [0, 0.063, 0], [0, 0.69, 0], 0.195, 0.041, "df5019", 3, 9);
    s.rod(m, [0, 0.34, 0], [0, 0.464, 0], 0.138, 0.098, "f5edce", 0, 9);
  }
  for (const [x, z] of [
    [-7, -1.7],
    [8.4, 11.2],
    [-1.24, 1.44],
    [10.5, -7.24],
    [-8, 9.7],
  ])
    decals.card(at(base, x, 0.025, z, PI / 2, rnd() * 6), 2.5, 3.7, "3d1612", mat.stain);
  const barrel = new Shape();
  barrel.rod(base, [0, 0.018, 0], [0, 1.19, 0], 0.41, 0.41, "b93a19", 3, 18);
  for (const y of [0.05, 0.46, 0.83, 1.16])
    barrel.rod(base, [0, y - 0.032, 0], [0, y + 0.025, 0], 0.431, 0.431, "3c302b", 3, 18);
  barrel.rod(base, [0, 0.5, 0], [0, 0.8, 0], 0.414, 0.414, "e49a23", 3, 18);
  barrel.rod(base, [0.23, 1.19, 0.09], [0.23, 1.22, 0.09], 0.068, 0.068, "2a2b28");
  for (let i = 0; i < 4; i++) {
    const m = at(base, 0, 0, 0, 0, (i * PI) / 2);
    sign(barrel, m, 0, 0.26, -0.415, 0.33, 0.23, 13);
    barrel.box(m, 0, 1, -0.402, 0.183, 0.13, 0.025, "ffb527", 10);
  }
  const structures = r.mesh(s),
    art = r.mesh(decals, "mist"),
    tank = r.mesh(barrel);
  const dust = seeded(642);
  const embers = Array.from({ length: 120 }, () => [dust() * 38 - 19, dust() * 9, dust() * 46 - 23]);
  fires.forEach((p, i) => r.lights.set(p, i * 3));
  return (game, frame, fx) => {
    for (const b of backdrop) r.put(b);
    r.put(structures);
    r.put(art, base, null, 0.86);
    for (const b of game.barrels)
      if (b.hp > 0) {
        r.put(tank, at(base, b.x, 0, b.z));
        fx.ground(13, b.x, b.z, 1.67, 1.37, "13100f", 0.93);
      }
    const t = frame.time;
    helicopter(t, fx);
    for (const side of [-1, 1]) {
      fx.sprite(11, [side * 3.661, 4.961, 23.597], 1.56, 0.56, "38cdff", 0.42);
      fx.sprite(11, [side * 5.271, 5.137, 23.577], 2.066, 1.376, "ff4108", 0.51 + 0.44 * Math.sin(t * 7.86));
    }
    for (let j = 0; j < 6; j++) {
      const fall = (j * 0.618 + t * 0.916) % 1;
      fx.sprite(
        11,
        [1.81 + 0.54 * Math.sin(j * 74.88 + fall * 3), 7.732 - 3.75 * fall, 23.553],
        0.098,
        0.446,
        "ff9e43",
        0.897 * (1 - fall),
        j * 0.111,
      );
    }
    const blink = Math.floor(t * 4) % 4;
    if (blink % 2 === 0)
      for (const o of objects)
        if (o.type === "van") {
          const on = blink === 0 ? 1 : -1;
          const tip = [o.x + on * 0.47, 2.79, o.z - 1.66];
          fx.sprite(11, tip, 1.56, 0.8, on === 1 ? "ff2116" : "2688ff", 0.83);
          fx.sprite(11, tip, 0.8, 0.17, on === 1 ? "ff6d45" : "83adff", 0.97);
        }
    for (const [x, y, z] of fires) {
      for (let i = 0; i < 9; i++) {
        const a = t * 0.29 + i / 9,
          life = a - Math.floor(a),
          w = life * 4.85 + 2.21;
        fx.sprite(
          12,
          [x + life * life * 4 + 0.77 * Math.sin(i * 0.91 + life), y + 0.52 + life * 9, z],
          w,
          w * 1.3,
          "302e2e",
          0.89 - life * 0.86,
          i * 1.77,
        );
      }
      fx.sprite(11, [x, y + 0.28, z], 5.42, 5, "ff7517", 0.36 + Math.sin(22 * t) * 0.06);
      for (let j = 0; j < 6; j++) {
        const size = 1.7 + Math.sin(j * 54 + t * 8) * 0.33;
        fx.sprite(
          15,
          [x + Math.cos(j) * 0.52, y - 0.31 + size * 0.25, z + Math.sin(j) * 0.53],
          1.01,
          size,
          "ff5911",
          0.87,
          Math.sin(j * 2) * 0.3,
        );
      }
      for (let i = 0; i < 11; i++) {
        const h = (t * 1.29 + i * 0.93) % 2.6;
        fx.sprite(
          11,
          [x + 0.71 * Math.sin(i + h), y + h, z + 0.37 * Math.cos(i)],
          0.043,
          0.21,
          "ffbd41",
          1,
          0.4,
        );
      }
    }
    for (const [x, y, z] of embers)
      fx.sprite(11, [x + Math.sin(t * 0.65 + y), (y + t * 0.36) % 9, z], 0.043, 0.066, "ff8845", 0.79);
  };
}
function spriteFactory(r) {
  const quads = {};
  for (const k of [11, 12, 13, 15, 16, 17, 18, 19]) {
    const s = new Shape();
    s.card(base, 1, 1, "ffffff", k);
    quads[k] = r.mesh(s, [12, 13, 18, 19].includes(k) ? "mist" : "light");
  }
  const rod = new Shape();
  rod.box(base, 0, 0.5, 0, 1, 1, 1, "ffffff", 10);
  const ray = r.mesh(rod, "light");
  const fx = {
    frame: null,
    ground(k, x, z, w, h, c, a, y = 0.038, yaw = 0) {
      r.put(quads[k], at(base, x, y, z, PI / 2, yaw, 0, w, h, 1), c, a);
    },
    sprite(k, p, w, h, c, a, angle = 0) {
      const f = fx.frame;
      const v = sub(p, f.eye);
      if (dot(v, f.z) < -0.1) return;
      r.put(quads[k], at([...f.x, ...f.y, ...f.z, ...p], 0, 0, 0, 0, 0, angle, w, h, 1), c, a);
    },
    line(from, to, width, c, a) {
      r.put(ray, span(from, to, width), c, a);
    },
  };
  return fx;
}
