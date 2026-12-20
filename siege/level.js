// The visual models and simulation use the same footprint, height and boundaries.
const borderX = 18.6,
  borderZ = 23;
const objects = [
  // type, X, Z, full width, full depth, height, rotation (quarter turns)
  ["sedan", -6.7, -4.1, 4.6, 2.05, 1.43, 1],
  ["wall", 5.6, -3.8, 3.1, 0.72, 1.06, 0],
  ["wall", 8.9, -3.8, 3.1, 0.72, 1.06, 0],
  ["van", 12.85, -10.8, 2.6, 5.6, 2.7, 0],
  ["freight", -14.8, -11.7, 3, 6.7, 3, 1],
  ["wall", -10, -15.9, 3.1, 0.72, 1.06, 0],
  ["wall", 4.5, -19.5, 3.1, 0.72, 1.06, 0],
  ["freight", 14.4, 2.4, 3.1, 7.7, 3, 1],
  ["crate", -11.7, 2, 2, 2, 1.85, 0],
  ["crate", 9.65, 5.3, 1.8, 1.8, 1.5, 0],
  ["wall", -6.8, 6.1, 3.1, 0.72, 1.06, 0],
  ["wall", -10.1, 6.1, 3.1, 0.72, 1.06, 0],
  ["sedan", 6.9, 9, 4.6, 2.05, 1.43, 1],
  ["van", -13.7, 13.6, 2.6, 5.6, 2.7, 0],
  ["crate", -5.65, 16, 2, 2, 1.85, 0],
  ["wall", 0.7, 18.9, 3.1, 0.72, 1.06, 0],
  ["wall", 12.2, 15.85, 3.1, 0.72, 1.06, 0],
].map(([type, x, z, w, d, h, turn]) => ({
  type,
  x,
  z,
  w,
  d,
  h,
  turn,
  l: x - w / 2,
  r: x + w / 2,
  b: z - d / 2,
  t: z + d / 2,
}));
const fires = [
  [-7.87, 1.35, -4.26],
  [7.96, 1.47, 9.2],
  [-16.8, 1, 18.2],
];
const drums = [
  [-3.4, 5.9],
  [5.2, 4.35],
  [-9, -9.6],
  [11.03, -14.8],
  [-2.8, 16.5],
  [11.5, 9.9],
  [-13, 6.45],
  [4.5, -18],
];
const entryPoints = [
  [-2, 22],
  [4.5, 22],
  [-9.5, 22],
  [10, 22],
  [-17.8, 9],
  [17.8, 9],
  [-17.8, -3],
  [17.8, -5],
  [-6, -22],
  [9, -22],
  [17.8, 17.9],
  [-17.8, -17.8],
];
// Horizontal separation against the nearest face even when close to a corner.
function resolveWalls(e, r) {
  e.x = clamp(e.x, -borderX + r, borderX - r);
  e.z = clamp(e.z, -borderZ + r, borderZ - r);
  for (const o of objects) {
    if (e.x <= o.l - r || e.x >= o.r + r || e.z <= o.b - r || e.z >= o.t + r) continue;
    const dx = e.x - clamp(e.x, o.l, o.r),
      dz = e.z - clamp(e.z, o.b, o.t);
    const ds = dx * dx + dz * dz;
    if (ds >= r * r) continue;
    if (ds > 1e-8) {
      const m = r / Math.sqrt(ds) - 1;
      e.x += dx * m;
      e.z += dz * m;
    } else {
      const s = [e.x - o.l, o.r - e.x, e.z - o.b, o.t - e.z];
      const i = s.indexOf(Math.min(...s));
      if (i === 0) e.x = o.l - r;
      else if (i === 1) e.x = o.r + r;
      else if (i === 2) e.z = o.b - r;
      else e.z = o.t + r;
    }
  }
}
function blockDistance(a, v, o, pad = 0) {
  let near = 0,
    far = 1e4;
  for (let i = 0; i < 3; i++) {
    const min = (i === 0 ? o.l : i === 1 ? 0 : o.b) - pad;
    const max = (i === 0 ? o.r : i === 1 ? o.h : o.t) + pad;
    if (Math.abs(v[i]) < 1e-7) {
      if (a[i] < min || a[i] > max) return Infinity;
      continue;
    }
    const t1 = (min - a[i]) / v[i],
      t2 = (max - a[i]) / v[i];
    near = Math.max(near, Math.min(t1, t2));
    far = Math.min(far, Math.max(t1, t2));
    if (far < near) return Infinity;
  }
  return near;
}
function levelDistance(a, v) {
  let best = v[1] < 0 ? -a[1] / v[1] : 110;
  for (const i of [0, 2]) {
    const rad = (i ? borderZ : borderX) + 0.19;
    const t = (Math.sign(v[i]) * rad - a[i]) / v[i];
    if (t > 0 && a[1] + v[1] * t < 5.3) best = Math.min(best, t);
  }
  for (const obj of objects) best = Math.min(best, blockDistance(a, v, obj));
  return best;
}
