// Coordinates are in metres. The street runs north (+Z), with X to the right and Y up.
// Affine transforms store three basis vectors, then a translation. Composition lets the
// same joint hierarchy drive visible limbs, weak points and weapon effects.
"use strict";
const PI = Math.PI,
  TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => {
  const s = 1 / (Math.hypot(...v) || 1);
  return [v[0] * s, v[1] * s, v[2] * s];
};
const offset = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const forward = (yaw, pitch) => [
  Math.sin(yaw) * Math.cos(pitch),
  Math.sin(pitch),
  Math.cos(yaw) * Math.cos(pitch),
];
const rightOf = (yaw) => [Math.cos(yaw), 0, -Math.sin(yaw)];
const deltaAngle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const base = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function point(m, x = 0, y = 0, z = 0) {
  return [
    m[0] * x + m[3] * y + m[6] * z + m[9],
    m[1] * x + m[4] * y + m[7] * z + m[10],
    m[2] * x + m[5] * y + m[8] * z + m[11],
  ];
}
function vector(m, x, y, z) {
  return [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
}
function join(a, b) {
  if (a === base) return b;
  const m = new Array(12);
  for (let i = 0; i < 12; i += 3)
    for (let j = 0; j < 3; j++) {
      m[i + j] = a[j] * b[i] + a[3 + j] * b[i + 1] + a[6 + j] * b[i + 2] + (i === 9 ? a[9 + j] : 0);
    }
  return m;
}
function at(m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  if (!(rx || ry || rz)) return join(m, [sx, 0, 0, 0, sy, 0, 0, 0, sz, x, y, z]);
  const a = Math.cos(rx),
    b = Math.sin(rx),
    c = Math.cos(ry),
    d = Math.sin(ry),
    e = Math.cos(rz),
    f = Math.sin(rz);
  return join(m, [
    (c * e + d * b * f) * sx,
    a * f * sx,
    (c * b * f - d * e) * sx,
    (d * b * e - c * f) * sy,
    a * e * sy,
    (d * f + c * b * e) * sy,
    d * a * sz,
    -b * sz,
    c * a * sz,
    x,
    y,
    z,
  ]);
}
// A unit-length model along Y can span an arbitrary bone or a ballistic segment.
function span(a, b, r = 1, w = r) {
  const y = sub(b, a),
    n = unit(y);
  const x = unit(cross(n, Math.abs(n[2]) < 0.96 ? [0, 0, 1] : [0, 1, 0])),
    z = cross(x, n);
  return [x[0] * r, x[1] * r, x[2] * r, ...y, z[0] * w, z[1] * w, z[2] * w, ...a];
}
const colors = new Map();
function rgb(hex) {
  if (Array.isArray(hex)) return hex;
  if (colors.has(hex)) return colors.get(hex);
  const v = parseInt(hex, 16),
    color = [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  colors.set(hex, color);
  return color;
}
const shade = (c, k) => rgb(c).map((n) => n * k);
const UV = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
const mat = {
  paint: 0,
  road: 1,
  stone: 2,
  steel: 3,
  cloth: 4,
  sign: 9,
  light: 10,
  glow: 11,
  smoke: 12,
  shadow: 13,
  glass: 14,
  fire: 15,
  ring: 16,
  flare: 17,
  stain: 18,
  ink: 19,
  metal: 20,
  graphite: 21,
  carbon: 23,
  ruined: 25,
  shattered: 26,
  caution: 27,
  shutter: 28,
  iris: 33,
  frost: 34,
  crimson: 35,
  arctic: 36,
  hair: 37,
  silk: 38,
  lace: 39,
  skin: 41,
  hosiery: 42,
  gilt: 43,
  satin: 44,
  leather: 45,
  visor: 48,
  flexArm: 49,
  flexLeg: 50,
  phoenix: 51,
  lion: 52,
  thunder: 53,
  eclipse: 54,
  gold: 55,
  pulse: 56,
  aurora: 57,
  lacquer: 58,
  blued: 64,
  rubber: 65,
  weave: 66,
  stamp: 67,
  roundLens: 68,
  weathered: 69,
  // Each group of four corresponds to one artist-authored atlas panel.
  infected: 70,
  predator: 71,
  rebreather: 72,
  cobra: 73,
  fieldJacket: 74,
  rescueSuit: 75,
  cuirass: 76,
  venom: 77,
  tyrant: 78,
  mutant: 79,
  caldera: 80,
  chitin: 81,
  hide: 82,
  twill: 83,
  shell: 84,
  horn: 85,
  guard: 86,
  scavenger: 87,
  patrolCoat: 88,
  cowl: 89,
  ripstop: 90,
  impactPlate: 91,
  wrapping: 92,
  scales: 93,
  looseHair: 94,
  ribbon: 95,
  flexBinding: 96,
  hunterSkin: 46,
  hunterArm: 59,
};
class Shape {
  constructor() {
    this.data = [];
    this.indices = [];
  }
  vertex(p, n, c, u, v, k) {
    this.data.push(...p, ...n, ...rgb(c), u, v, k);
  }
  quad(m, coords, c, k = 0, uv = UV, normal = null) {
    const first = this.data.length / 12;
    const p = coords.map((v) => point(m, ...v));
    const n = normal ? unit(vector(m, ...normal)) : unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
    for (let i = 0; i < 4; i++) this.vertex(p[i], n, c, ...uv[i], k);
    this.indices.push(first, first + 1, first + 2, first + 2, first + 3, first);
  }
  // -Z faces the camera. Top-left texel is (0,0).
  card(m, w, h, c = "ffffff", k = 0, uv = UV) {
    const x = w / 2,
      y = h / 2;
    this.quad(
      m,
      [
        [-x, y, 0],
        [x, y, 0],
        [x, -y, 0],
        [-x, -y, 0],
      ],
      c,
      k,
      uv,
    );
  }
  box(parent, x, y, z, w, h, d, c, k = 0, rx = 0, ry = 0, rz = 0) {
    const m = at(parent, x, y, z, rx, ry, rz),
      a = w / 2,
      b = h / 2,
      f = d / 2;
    const u = [-a, b, -f],
      v = [a, b, -f],
      p = [a, -b, -f],
      q = [-a, -b, -f],
      U = [-a, b, f],
      V = [a, b, f],
      P = [a, -b, f],
      Q = [-a, -b, f];
    this.quad(m, [u, v, p, q], c, k);
    this.quad(m, [V, U, Q, P], c, k);
    this.quad(m, [U, u, q, Q], c, k);
    this.quad(m, [v, V, P, p], c, k);
    this.quad(m, [U, V, v, u], c, k);
    this.quad(m, [q, p, P, Q], shade(c, 0.83), k);
  }
  // Cross sections: [height, x radius, z radius, z offset, x offset]. Blend
  // normals between neighbouring profiles.
  profile(m, layers, count, c, k = 0, front = 0, frontTint = "ffffff", smooth = true) {
    const low = layers[0][0],
      height = layers.at(-1)[0] - low;
    const rings = layers.map(([y, rx, rz = rx, dz = 0, dx = 0]) =>
      Array.from({ length: count }, (_, i) => {
        const a = (TAU * i) / count;
        return point(m, dx + rx * Math.sin(a), y, dz - rz * Math.cos(a));
      }),
    );
    const norms = rings.map((ring, j) =>
      ring.map((p, i) => {
        const dx = sub(ring[(i + 1) % count], ring[(i + count - 1) % count]);
        const dy = sub(rings[Math.min(j + 1, layers.length - 1)][i], rings[Math.max(0, j - 1)][i]);
        return unit(cross(dy, dx));
      }),
    );
    for (let j = 1; j < rings.length; j++) {
      for (let i = 0; i < count; i++) {
        const ii = (i + 1) % count;
        const a = i < count / 2 ? i : i - count;
        const face = front && Math.abs(a + 0.5) < count / 4;
        const p = [rings[j][i], rings[j][ii], rings[j - 1][ii], rings[j - 1][i]];
        const ns = [norms[j][i], norms[j][ii], norms[j - 1][ii], norms[j - 1][i]];
        const n = smooth ? null : unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
        const first = this.data.length / 12;
        for (let t = 0; t < 4; t++) {
          const u = 0.5 + 0.5 * Math.sin((TAU * (a + UV[t][0])) / count);
          const level = layers[j - UV[t][1]][0];
          const v = 1 - (level - low) / height;
          this.vertex(p[t], n || ns[t], face ? frontTint : c, u, v, face ? front : k);
        }
        this.indices.push(first, first + 1, first + 2, first + 2, first + 3, first);
      }
    }
    for (const j of [0, layers.length - 1]) {
      const n = unit(vector(m, 0, j ? 1 : -1, 0)),
        first = this.data.length / 12;
      for (let i = 0; i < count; i++) {
        this.vertex(rings[j][i], n, c, 0.5, 0.5, k);
        if (i >= 2) this.indices.push(first, first + i - 1, first + i);
      }
    }
  }
  rod(m, p, q, r, s, c, k = 0, n = 8, smooth = true) {
    this.profile(
      join(m, span(p, q)),
      [
        [0, r],
        [1, s],
      ],
      n,
      c,
      k,
      0,
      c,
      smooth,
    );
  }
  oval(m, x, y, z, w, h, d, c, k = 0, n = 10) {
    if(this.distant)n=4;
    const L = [];
    for (let i = 0; i < 7; i += this.distant ? 2 : 1) {
      const a = (i / 6 - 0.5) * PI,
        f = Math.max(0.015, Math.cos(a));
      L.push([h * Math.sin(a), w * f, d * f]);
    }
    this.profile(at(m, x, y, z), L, n, c, k);
  }
}

// Indexed patches share both vertices and normals. The last column has its
// own UVs so wrapping a texture never stretches a triangle across the seam.
function patchMesh(s, nx, ny, sample, c, kind, wrap = false, flip = false) {
  // Keep rings closed but skip intermediate samples on distant hunters.
  if(s.distant){
    nx=Math.min(nx,Math.max(wrap?4:2,Math.round(nx*.49)));
    ny=Math.min(ny,Math.max(2,Math.round(ny*.43)));
  }
  const start = s.data.length / 12;
  const rows = Array.from({ length: ny + 1 }, (_, j) =>
    Array.from({ length: nx + 1 }, (_, i) => sample(i / nx, j / ny)),
  );
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const idx = start + j * (nx + 1) + i;
      const a = rows[j],
        t = a[i];
      const dx = sub(a[i < nx ? i + 1 : wrap ? 1 : nx], a[i > 0 ? i - 1 : wrap ? nx - 1 : 0]);
      const dy = sub(rows[Math.min(j + 1, ny)][i], rows[Math.max(j - 1, 0)][i]);
      const n = unit(flip ? cross(dx, dy) : cross(dy, dx));
      s.vertex(t.slice(0, 3), n, t[5] || c, t[3] ?? i / nx, t[4] ?? 1 - j / ny, kind);
      if (i && j) s.indices.push(idx - nx - 2, idx - nx - 1, idx, idx, idx - 1, idx - nx - 2);
    }
}
