// The visible joints and ray collision volumes are evaluated from one pose.
// +X is the character's anatomical left. At yaw 0 it faces south (-Z).
const types = [
  { name: "感染者", hp: 78, speed: 1.85, scale: 1, reward: 100, damage: 9, wind: 0.46 },
  { name: "疾行者", hp: 62, speed: 3.72, scale: 0.94, reward: 140, damage: 8, wind: 0.32 },
  { name: "重装感染者", hp: 235, speed: 1.45, scale: 1.18, reward: 285, damage: 17, wind: 0.72 },
  { name: "腐蚀者", hp: 102, speed: 1.76, scale: 0.98, reward: 180, damage: 11, wind: 0.8 },
  { name: "破城者", hp: 2110, speed: 1.42, scale: 1.78, reward: 1800, damage: 24, wind: 1.1 },
  { name: "变异猎手", hp: 91, speed: 2.91, scale: 1.025, reward: 195, damage: 12, wind: 0.38 },
];
function poseOf(e) {
  const phase = e.step,
    wave = Math.sin(phase),
    side = Math.sin(e.id * 912.77);
  const size = e.size,
    fallen = clamp(e.dead / 0.46),
    fall = Math.sin((fallen * PI) / 2);
  const stumble = clamp(e.flinch / 0.2),
    hunter = e.type === 5,
    fast = e.type === 1 || hunter,
    heavy = e.type === 2 || e.type === 4;
  const unsteady = clamp((e.reel || 0) / 0.14);
  const gait = clamp(e.gait) * (1 - fall) * (1 - 0.81 * unsteady);
  const charge = e.wind > 0 ? 1 - e.wind / types[e.type].wind : 0;
  const swing = clamp(e.swipe / 0.32),
    hit = e.strike;
  const recoil = stumble * (e.hitForce || 0),
    snap = recoil * (e.hitZone === "head" ? 1.25 : 0.43);
  const sidePull = (e.hitSide || 0) * recoil;
  const front = e.hitFront ?? 1;
  const telegraph = hunter && e.prime > 0 ? 1 - e.prime / 0.47 : 0;
  const leap = hunter && e.lunge > 0 ? Math.sin((PI * e.lunge) / 0.39) : 0;
  const spin = side * (0.03 + fall * 0.31) + 0.06 * wave * gait;
  const hips = at(
    base,
    e.x,
    0.91 * size -
      fall * size * 0.73 +
      (leap * 0.315 - telegraph * 0.196) * size +
      Math.sin(fallen * PI) * (0.13 * size + (e.lift || 0)) -
      unsteady * 0.029 * size +
      0.028 * gait * size * Math.cos(phase * 2) -
      Math.max(0, e.dead - 1.86) * 0.55,
    e.z,
    fall * (front < -0.36 ? -1.48 : 1.49) + 0.11 * recoil * front,
    e.yaw,
    fall * (side * 0.15 - (e.hitSide || 0) * 0.33) - 0.168 * sidePull,
    size,
  );
  const torso = at(
    hips,
    0,
    0,
    0,
    (hunter
      ? -0.195 - 0.365 * leap - 0.261 * telegraph
      : fast
        ? -0.39
        : e.type === 3
          ? -0.31
          : e.type === 4
            ? -0.22
            : -0.165) -
      0.083 * wave * gait +
      recoil * front * 0.31 -
      0.16 * swing +
      0.14 * charge,
    -0.16 * wave * gait + spin * 0.55 + hit * 0.34 * stumble,
    spin + hit * 0.16 * stumble,
    heavy ? 1.17 : 1,
    1,
    1,
  );
  const head = at(
    torso,
    0,
    hunter ? 0.706 : 0.719,
    hunter ? -0.034 : -0.093,
    (e.type === 3 ? 0.273 : fast ? 0.195 : 0.12) +
      0.3 * leap +
      0.21 * telegraph +
      0.385 * snap * front +
      0.093 * Math.sin(phase * 2),
    0.05 * wave + hit * snap * 0.27,
    side * 0.127 - hit * 0.3 * stumble,
    heavy ? 0.826 : 0.922,
    0.92,
    0.922,
  );
  const legs = [],
    arms = [];
  for (const s of [-1, 1]) {
    const swingLeg = s * wave * gait;
    const hip = at(
      hips,
      s * (hunter ? 0.091 : 0.109),
      0,
      0,
      0.097 +
        telegraph * 0.57 +
        leap * (s * 0.93 - 0.4) +
        swingLeg * (fast ? 0.84 : 0.59) +
        unsteady * s * 0.26 * front +
        fall * (0.29 + s * 0.22),
      s * 0.09,
      s * (0.082 + fall * 0.37),
    );
    const bend =
      0.174 + 1.1 * telegraph + 0.53 * leap + Math.max(0, -s * Math.cos(phase)) * (fast ? 0.97 : 0.65) * gait;
    const knee = at(hip, 0, -0.416, 0, -bend);
    const foot = at(knee, 0, -0.409, 0, 0.096 + 0.3 * Math.max(0, -swingLeg), 0, -0.083 * s);
    legs.push({ hip, knee, foot });
    const reach = hunter
      ? 0.483 - 0.939 * swingLeg - 0.87 * telegraph + leap * (0.985 + s * 0.39)
      : (s > 0 ? 0.72 : 0.92) + s * side * 0.33 - swingLeg * (fast ? 1.22 : 0.61);
    const lift = e.type === 4 ? charge * 2.41 : charge * 1.2;
    const flail = hit === s ? stumble * 0.71 + recoil * (e.hitZone === "arm" ? 0.67 : 0.19) : 0;
    const shoulder = at(
      torso,
      s * (hunter ? 0.177 : 0.24),
      hunter ? 0.462 : 0.48,
      hunter ? 0.001 : 0.01,
      reach + flail + lift + 0.57 * swing - fall * 1.21,
      -s * 0.064,
      s *
        (0.19 +
          0.46 * telegraph +
          leap * 0.294 +
          0.187 * Math.cos(phase + s) +
          charge * 0.37 +
          fall * 0.72 +
          flail * 0.6),
    );
    const elbow = at(
      shoulder,
      0,
      -0.306,
      0,
      (hunter ? 0.41 : 0.58) + 0.19 * Math.sin(s + phase) + s * 0.079 + stumble * 0.29,
      0,
      -s * 0.16,
    );
    const hand = at(elbow, 0, -0.261, 0, -0.35 - 0.31 * Math.cos(phase), s * 1.06, s * 0.19);
    arms.push({ shoulder, elbow, hand });
  }
  return { hips, torso, head, legs, arms };
}
// Broad phase first, then ray/sphere intersection along each animated segment.
// Padding is deliberately small, so an aimed shot cannot hit through concrete.
function targetsOf(e) {
  const pose = e.pose || poseOf(e),
    s = e.size,
    balls = [];
  function ball(m, y, z, r, zone, side = 0) {
    balls.push({ p: point(m, 0, y, z), radius: r * s, zone, side });
  }
  ball(pose.head, 0.027, -0.014, e.type === 5 ? 0.135 : 0.152, "head");
  ball(pose.torso, 0.446, -0.017, e.type === 5 ? 0.19 : 0.236, "body");
  ball(pose.torso, 0.177, 0, 0.194, "body");
  ball(pose.hips, -0.014, 0, 0.19, "body");
  for (let i = 0; i < 2; i++) {
    const a = pose.arms[i],
      b = pose.legs[i],
      sign = i * 2 - 1;
    for (const y of [-0.035, -0.174, -0.3]) ball(a.shoulder, y, 0, 0.093, "arm", sign);
    for (const y of [-0.118, -0.252]) ball(a.elbow, y, 0, 0.08, "arm", sign);
    for (const y of [-0.157, -0.323]) ball(b.hip, y, 0, 0.123, "leg", sign);
    for (const y of [-0.055, -0.204, -0.354]) ball(b.knee, y, 0, 0.093, "leg", sign);
  }
  return balls;
}
function sphereEntry(a, v, p, r) {
  const x = p[0] - a[0],
    y = p[1] - a[1],
    z = p[2] - a[2],
    t = x * v[0] + y * v[1] + z * v[2];
  if (t < -r) return Infinity;
  const d = r * r - x * x - y * y - z * z + t * t;
  return d < 0 ? Infinity : Math.max(0.01, t - Math.sqrt(d));
}
