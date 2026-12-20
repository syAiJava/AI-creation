// Fine geometry for the equipment preview, viewmodel and shoulder camera.
// Local drawing units are thousandths of a world unit. The barrel points +Z.
// Each part builds into the existing static mesh. Only the magazine, action
// and rotary cluster need independent transforms in the running game.
function metalwork(s) {
  const m = at(base, 0, 0, 0, 0, 0, 0, 0.001);
  const steel = mat.blued,
    black = "10141c",
    silver = "9ba9b8";
  const box = (...args) => s.box(m, ...args);
  const rod = (a, b, r, c, k = steel, n = 12, r2 = r) => s.rod(m, a, b, r, r2, c, k, n);
  const line = (d, x, points, r, c, k = steel, n = 6) => {
    for (let i = 1; i < points.length; i++) {
      const [z, y] = points[i - 1],
        [b, h] = points[i];
      rod([x * d, y, z], [x * d, h, b], r, c, k, n);
    }
  };
  // Extrude a convex [depth,height] profile with a narrow, lit chamfer.
  // Both end caps are UV mapped across the whole face rather than per triangle.
  function slab(
    poly,
    x,
    half,
    color,
    k = steel,
    fillet = 1.5,
    edgeColor = color,
    edgeKind = k,
    window = [0, 0, 1, 1],
  ) {
    const n = poly.length;
    const zs = poly.map((q) => q[0]),
      ys = poly.map((q) => q[1]);
    const zMax = Math.max(...zs),
      yMax = Math.max(...ys);
    const w = zMax - Math.min(...zs),
      h = yMax - Math.min(...ys);
    const signed = poly.reduce((acc, [z, y], i) => acc + z * ys[(i + 1) % n] - y * zs[(i + 1) % n], 0);
    const bevel = Math.min(fillet, half * 0.94, w * 0.24, h * 0.24);
    const out = poly.map(([z, y], i) => {
      const [a, b] = poly[(i + 1) % n],
        r = Math.hypot(a - z, b - y) * Math.sign(signed);
      return [(b - y) / r, (z - a) / r];
    });
    const inner = poly.map(([z, y], i) => {
      const [u, v] = out[(i + n - 1) % n],
        [a, b] = out[i];
      const f = bevel / Math.max(0.54, 1 + u * a + v * b);
      return [z - (u + a) * f, y - (v + b) * f];
    });
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const [a, b] = out[i];
      const rim = (d, j) => [x + d * (half - bevel), ys[j], zs[j]];
      const cap = (d, j) => [x + d * half, inner[j][1], inner[j][0]];
      const exterior = k >= 51 && k <= 54;
      s.quad(
        m,
        [rim(-1, i), rim(1, i), rim(1, next), rim(-1, next)],
        exterior ? black : color,
        exterior ? steel : k,
        UV,
        [0, b, a],
      );
      if (bevel > 0)
        for (const d of [-1, 1]) {
          s.quad(m, [rim(d, i), rim(d, next), cap(d, next), cap(d, i)], edgeColor, edgeKind, UV, [d, b, a]);
        }
    }
    for (const d of [-1, 1]) {
      const first = s.data.length / 12;
      for (let j = 0; j < n; j++) {
        const [z, y] = inner[j];
        const u = mix(window[0], window[2], (zMax - z) / w),
          v = mix(window[1], window[3], (yMax - y) / h);
        s.vertex(point(m, x + d * half, y, z), [d, 0, 0], color, u, v, k);
        if (j > 1) s.indices.push(first, first + j - 1, first + j);
      }
    }
  }
  function pin(d, x, y, z, r = 4, ring = silver) {
    const center = (h) => [d * (x + h * r), y, z];
    rod(center(-0.36), center(0.04), r * 1.24, black, mat.rubber, 12);
    rod(center(0.04), center(0.28), r, ring, steel, 12, r * 0.87);
    rod(center(0.28), center(0.31), r * 0.52, "080a11", mat.rubber, 6);
    rod(center(0.31), center(0.33), r * 0.32, "353c43", steel, 6);
  }
  // Thin type and alignment marks share a small alpha texture.
  function stamp(d, x, y, z, w, h, row, tint = "ddd9c5") {
    const uv = UV.map(([u, v]) => [d < 0 ? u : 1 - u, (row + 0.025 + 0.95 * v) / 8]);
    s.quad(
      m,
      [
        [x * d, y + h / 2, z + w / 2],
        [x * d, y + h / 2, z - w / 2],
        [x * d, y - h / 2, z - w / 2],
        [x * d, y - h / 2, z + w / 2],
      ],
      tint,
      mat.stamp,
      uv,
      [d, 0, 0],
    );
  }
  function rail(start, end, y, width = 40) {
    box(0, y - 4, (start + end) / 2, width * 0.81, 9, end - start, black, steel);
    for (let z = start + 6; z < end - 2; z += 12) {
      slab(
        [
          [z - 4, y - 1],
          [z - 4, y + 3],
          [z - 2, y + 5],
          [z + 3, y + 5],
          [z + 4, y + 3],
          [z + 4, y - 1],
        ],
        0,
        width / 2,
        "343e4b",
        steel,
        1.45,
        "86949f",
      );
    }
  }
  return { m, box, rod, slab, pin, line, stamp, rail };
}

// Etch the small, legible identifiers once for all viewing distances.
function weaponStamps() {
  const sheet = document.createElement("canvas");
  sheet.width = 512;
  sheet.height = 1024;
  const c = sheet.getContext("2d");
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const [i, words] of [
    "AK47",
    "M4A1",
    "BARRETT",
    "GATLING",
    "S E C T O R   0 7",
    "F R O S T F I R E",
    "S   •   1   •   A",
    "R X   /   0 7",
  ].entries()) {
    c.font = "900 " + (i < 4 ? "italic 109px Arial" : "73px Arial");
    c.fillText(words, 256, 64 + i * 128, 478);
    if (i < 2) {
      c.fillRect(14, 46 + i * 128, 43, 9);
      c.fillRect(455, 46 + i * 128, 43, 9);
      c.fillRect(14, 64 + i * 128, 43, 4);
      c.fillRect(455, 64 + i * 128, 43, 4);
    }
  }
  return sheet;
}

// Hollow, tapered lens cell. The clear aperture is part of the geometry,
// so it can be sighted through even at an angle or during weapon recoil.
function opticTube(s, axis) {
  const unitDir = Array.from({ length: 40 }, (_, i) => [
    Math.cos((i * TAU) / 40),
    Math.sin((i * TAU) / 40),
    0,
  ]);
  return (a, b, r, t, c, k = mat.blued, r2 = r) => {
    for (let i = 0; i < unitDir.length; i++) {
      const v = unitDir[i],
        w = unitDir[(i + 1) % unitDir.length];
      const p = (R, z) => [R * v[0], R * v[1], z],
        q = (R, z) => [R * w[0], R * w[1], z];
      const n = unit([0.5 * (v[0] + w[0]), 0.5 * (v[1] + w[1]), (r - r2) / (b - a)]);
      s.quad(axis, [p(r, a), q(r, a), q(r2, b), p(r2, b)], c, k, UV, n);
      s.quad(
        axis,
        [p(r2 - t, b), q(r2 - t, b), q(r - t, a), p(r - t, a)],
        "0d1119",
        mat.rubber,
        UV,
        n.map((v) => -v),
      );
      s.quad(axis, [p(r, a), q(r, a), q(r - t, a), p(r - t, a)], c, k, UV, [0, 0, -1]);
      s.quad(axis, [p(r2, b), q(r2, b), q(r2 - t, b), p(r2 - t, b)], c, k, UV, [0, 0, 1]);
    }
  };
}
