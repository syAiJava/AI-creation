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
// Stride distance is one full left/right cycle in body lengths. A foot in
// stance cancels the root's travel. Fast runners have a short flight phase.
const fieldStride = { length: 2.76, stance: 0.249, lift: 0.342 };
const strides = [
  { length: 1.31, stance: 0.57, lift: 0.135, tilt: 0.194, swing: 0.48 },
  { length: 1.98, stance: 0.36, lift: 0.266, tilt: 0.417, swing: 0.98 },
  { length: 1.19, stance: 0.598, lift: 0.12, tilt: 0.199, swing: 0.39 },
  { length: 1.37, stance: 0.554, lift: 0.15, tilt: 0.318, swing: 0.56 },
  { length: 1.22, stance: 0.61, lift: 0.129, tilt: 0.246, swing: 0.47 },
  { length: 1.86, stance: 0.386, lift: 0.231, tilt: 0.244, swing: 0.84 },
];
function smoothMotion(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
// t runs from touchdown to the next touchdown. The return curve matches
// both the position and ground speed at lift-off and at the heel strike.
function bootPath(t, stride, side, amount, width, reach, lateral = 0) {
  const contact = stride.stance;
  const pass = clamp((t - contact) / (1 - contact));
  const rise = Math.sin(PI * pass);
  const lift = rise * rise * (1.32 - 0.64 * pass);
  const swing = t - 0.5 * contact - pass * pass * (3 - 2 * pass);
  const heel = smoothMotion(1 - Math.min(t / 0.096, (1 - t) / 0.115));
  const push = smoothMotion((t - contact + 0.13) / 0.18) * smoothMotion((0.69 - pass) * 2.8);
  const roll = (heel * 0.139 - push * 0.39) * amount * reach;
  const c = Math.cos(roll),
    sn = Math.sin(roll);
  const pivot = roll > 0 ? 0.085 : -0.194;
  // Roll about the heel or toe, not about the airborne ankle.
  const advance = stride.length * amount * swing;
  return {
    x: side * (width + lift * 0.034 * amount) + lateral * advance,
    y: 0.089 * c + pivot * sn + stride.lift * lift * amount,
    z: reach * advance + 0.089 * sn + pivot * (1 - c),
    roll,
  };
}

// Solve both chains in the actor's local frame. Limit the pelvis height
// before solving the knees so a long stride never pulls a boot off the floor.
function settlePelvis(pelvis, feet, width) {
  let ceiling = Infinity;
  for (let i = 0; i < 2; i++) {
    const f = feet[i],
      s = i ? width : -width;
    const dx = pelvis[9] + s * pelvis[0] - f.x;
    const dz = pelvis[11] + s * pelvis[2] - f.z;
    const maxHeight = f.y + Math.sqrt(Math.max(0.01, 0.822 ** 2 - dx * dx - dz * dz)) - s * pelvis[1];
    ceiling = Math.min(ceiling, maxHeight);
  }
  const gap = Math.max(0, 0.046 - Math.abs(pelvis[10] - ceiling));
  pelvis[10] = Math.min(pelvis[10], ceiling) - (gap * gap) / (4 * 0.046);
}
function plantedLegs(root, pelvis, feet, width) {
  const thigh = 0.416,
    shin = 0.409;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    const f = feet[i];
    const x = pelvis[9] + s * width * pelvis[0];
    const y = pelvis[10] + s * width * pelvis[1];
    const z = pelvis[11] + s * width * pelvis[2];
    const dx = x - f.x,
      dy = y - f.y,
      dz = z - f.z;
    const h = Math.sqrt(dx * dx + dy * dy) || 0.0001;
    const d = Math.sqrt(h * h + dz * dz);
    const a = dx / h,
      b = dy / h;
    const cos = clamp((d * d + thigh * thigh - shin * shin) / (2 * d * thigh), -1, 1);
    const sin = Math.sqrt(1 - cos * cos);
    const ly = (h * cos - dz * sin) / d,
      lz = (dz * cos + h * sin) / d;
    const ky = (h - thigh * ly) / shin,
      kz = (dz - thigh * lz) / shin;
    const hip = join(root, [b, -a, 0, a * ly, b * ly, lz, -a * lz, -b * lz, ly, x, y, z]);
    const knee = join(root, [
      b,
      -a,
      0,
      a * ky,
      b * ky,
      kz,
      -a * kz,
      -b * kz,
      ky,
      x - thigh * a * ly,
      y - thigh * b * ly,
      z - thigh * lz,
    ]);
    const foot = at(root, f.x, f.y, f.z, f.roll, -s * 0.087);
    feet[i] = { hip, knee, foot };
  }
  return feet;
}

// Wind-up, contact and recovery share a continuous timeline. The damage
// frame stays authoritative, even for an interrupted attack or a slow boss.
function attackPhase(e) {
  if (e.wind > 0) return clamp(1 - e.wind / types[e.type].wind);
  if (e.swipe > 0) return 2 - clamp(e.swipe / 0.319);
  return 0;
}
function attackLayers(e) {
  const hunter = e.type === 5,
    boss = e.type === 4,
    fast = hunter || e.type === 1;
  const attack = attackPhase(e);
  const wind = attack <= 1 ? attack : 0;
  const recover = attack > 1 ? 2 - attack : 0;
  const pivot = boss ? 0.67 : fast ? 0.49 : 0.55;
  const load = smoothMotion(wind / pivot);
  const release = smoothMotion((wind - pivot) / (1 - pivot));
  const back = load * (1 - release);
  const strike = Math.max(release, smoothMotion(recover), smoothMotion(e.dive || 0));
  const follow = 16 * (recover * (1 - recover)) ** 2;
  const coil = hunter && e.prime > 0 ? smoothMotion(1 - e.prime / 0.47) : 0;
  const spring = hunter && e.lunge > 0 ? smoothMotion((0.39 - e.lunge) / 0.126) : 0;
  const crouch = coil + (e.lunge > 0 ? 1 - spring : 0);
  if (!e.unwind) return { back, strike, follow, crouch };
  const w = smoothMotion(e.unwind);
  return {
    back: mix(back, e.fromBack, w),
    strike: mix(strike, e.fromStrike, w),
    follow: mix(follow, e.fromFollow, w),
    crouch: mix(crouch, e.fromCrouch, w),
  };
}

// Cancel damage immediately, but let the in-flight pose yield to the hit.
// Capturing the individual weights avoids playing the wind-up backwards.
function releaseAttack(e) {
  if (e.wind || e.swipe || e.prime || e.lunge) {
    const layers = attackLayers(e);
    e.fromBack = layers.back;
    e.fromStrike = layers.strike;
    e.fromFollow = layers.follow;
    e.fromCrouch = layers.crouch;
    e.unwind = 1;
  }
  e.wind = e.swipe = e.prime = e.lunge = e.dive = 0;
}
function poseOf(e) {
  const id = e.type,
    stride = strides[id],
    hunter = id === 5,
    boss = id === 4;
  const fast = hunter || id === 1,
    heavy = id === 2 || boss,
    spit = id === 3;
  const size = e.size,
    phase = e.step,
    cycle = phase / TAU;
  const beat = phase - PI * stride.stance,
    wave = Math.sin(beat),
    drive = Math.cos(beat);
  const offset = Math.sin(e.id * 912.77);
  const lead = e.id & 1 ? 1 : -1;
  const breath = Math.sin(phase * 0.61 + e.id * 1.27);
  const fallen = clamp(e.dead / (heavy ? 0.53 : 0.455));
  const fall = smoothMotion(fallen),
    stand = 1 - fall;
  const hitTime = e.hitZone === "head" ? 0.233 : 0.173;
  const response = smoothMotion((hitTime - e.flinch + 0.003) / 0.068);
  const stumble = response * smoothMotion(e.flinch / (hitTime - 0.046));
  const unsteady = smoothMotion((e.reel || 0) / 0.124) * response;
  const recoil = stumble * (e.hitForce || 0) * (boss ? 0.68 : 1);
  const snap = recoil * (e.hitZone === "head" ? 1.25 : 0.43);
  const front = e.hitFront ?? 1,
    sidePull = (e.hitSide || 0) * recoil,
    hit = e.strike;
  const { back, strike, follow, crouch } = e.layers || attackLayers(e);
  const leap = hunter ? e.air || 0 : 0;
  const brace = clamp(back + strike + crouch + leap);
  const gait = clamp(e.gait) * stand * (1 - 0.81 * unsteady) * (1 - 0.75 * brace);
  const sway = wave * gait,
    weight = drive * gait;
  const bank = (e.bank || 0) * gait;
  const hang = Math.sin(fallen * PI),
    tuck = smoothMotion((fallen - 0.22) / 0.78);
  let root = at(
    base,
    e.x,
    (leap * 0.29 - fall * 0.69 + 0.13 * hang) * size +
      hang * (e.lift || 0) -
      Math.max(0, e.dead - 1.86) * 0.55,
    e.z,
    0,
    e.yaw,
    0,
    size,
  );
  const width = hunter ? 0.091 : 0.109;
  const hips = at(
    base,
    weight * (heavy ? 0.044 : 0.032) + lead * (back - strike) * 0.035 - sidePull * 0.044,
    0.88 +
      (fast ? 0.057 : 0.035) * gait * (drive * drive - 0.59) +
      0.006 * breath -
      (unsteady * 0.057 + crouch * 0.192 + (boss ? 0.152 : 0.076) * strike + 0.044 * follow + 0.029 * back),
    (back - strike * 1.34) * 0.053 + 0.029 * recoil * front,
    0,
    -0.145 * sway + lead * (back - strike) * 0.13,
    -0.046 * weight - bank * 0.04 + 0.021 * offset,
  );
  const feet = [];
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    const u = cycle + (i ? 0 : 0.5);
    const f = bootPath(
      u - Math.floor(u),
      stride,
      s,
      gait,
      (hunter ? 0.114 : heavy ? 0.183 : 0.144) + 0.07 * brace,
      1,
    );
    f.z +=
      s * (0.061 * (1 - gait) + lead * (0.087 * brace - 0.229 * leap)) +
      unsteady * front * 0.138 * s +
      fall * (0.124 + 0.092 * s);
    f.y += leap * (0.224 - s * lead * 0.058) + fall * (0.045 + s * offset * 0.02);
    f.x += s * tuck * (0.116 + 0.072 * offset);
    f.roll -= leap * (0.47 - s * lead * 0.193) + tuck * 0.19;
    feet.push(f);
  }
  settlePelvis(hips, feet, width);
  // Pivot the whole solved pose about the pelvis on a kill. Preserve the
  // velocity and direction of the shot as the body settles.
  if (fall > 0) {
    const dir = front < -0.36 ? -1 : 1;
    const center = at(
      root,
      hips[9],
      hips[10],
      hips[11],
      dir * (fall * 1.49 + 0.063 * Math.sin(fallen * TAU)),
      offset * 0.14 * fall,
      fall * (offset * 0.19 - (e.hitSide || 0) * 0.33),
    );
    root = at(center, -hips[9], -hips[10], -hips[11]);
  }
  const legs = plantedLegs(root, hips, feet, width);
  const hipWorld = join(root, hips);

  const twist = lead * ((spit ? 0.14 : 0.38) * strike - 0.24 * back + 0.129 * follow);
  const tilt =
    -stride.tilt +
    gait * (fast ? -0.062 : -0.023) +
    0.041 * weight +
    0.015 * breath +
    0.31 * recoil * front -
    0.259 * crouch -
    0.365 * leap +
    (boss ? 0.43 : spit ? 0.34 : 0.188) * back -
    (boss ? 0.62 : spit ? 0.23 : 0.271) * strike -
    0.085 * follow +
    fall * (stride.tilt - 0.09);
  const torso = at(
    hipWorld,
    0,
    0,
    0,
    tilt,
    0.317 * sway + twist + 0.165 * bank + hit * 0.28 * stumble,
    -0.094 * weight +
      0.048 * offset +
      lead * 0.126 * (back - strike) +
      0.15 * hit * stumble -
      0.19 * bank -
      0.184 * sidePull,
    heavy ? 1.17 : 1,
    1,
    1,
  );
  const head = at(
    torso,
    0,
    hunter ? 0.706 : 0.719,
    hunter ? -0.034 : -0.093,
    -0.61 * tilt +
      0.12 * leap +
      0.34 * snap * front +
      0.048 * gait * Math.sin(beat * 2 - 0.79) +
      0.024 * breath +
      0.12 * back,
    -0.104 * sway - twist * 0.84 + bank * 0.15 + hit * snap * 0.21,
    offset * 0.088 - hit * 0.28 * stumble + 0.061 * weight + sidePull * 0.12,
    heavy ? 0.826 : 0.922,
    0.92,
    0.922,
  );
  const arms = [];
  for (const s of [-1, 1]) {
    // The elbow follows the clavicle, the wrist trails the forearm. The
    // off arm counterbalances a swipe instead of duplicating the strike.
    const attacking = lead === s || boss;
    const counter = s * Math.sin(beat - 0.18) * gait;
    const late = s * Math.sin(beat - 0.73) * gait;
    const flail = hit === s ? stumble * 0.49 + recoil * (e.hitZone === "arm" ? 0.67 : 0.16) : 0;
    const loose = fast ? 0.37 : heavy ? 0.485 : spit ? 0.46 : 0.708;
    const rest = loose + 0.17 * s * offset + counter * stride.swing + breath * 0.04;
    const loaded = boss ? 2.783 : spit ? 0.152 : attacking ? -0.44 : 1.112;
    const contact = boss ? 1.357 : spit ? 0.085 : attacking ? 1.843 : -0.183;
    const reach =
      rest * (1 - back - strike) +
      loaded * back +
      contact * strike +
      flail -
      crouch * 0.957 +
      leap * (1.127 + s * lead * 0.414) -
      (attacking ? 0.49 : 0.21) * follow;
    const spread = (attacking ? 0.64 : 0.136) * back + (spit ? 0.561 : 0.141) * strike;
    const shoulder = at(
      torso,
      s * (hunter ? 0.177 : 0.24),
      (hunter ? 0.462 : 0.48) + 0.021 * s * weight + 0.042 * back + (attacking ? 0.023 : -0.028) * strike,
      (hunter ? 0.001 : 0.01) - 0.029 * counter - (attacking ? 0.061 : -0.023) * strike,
      mix(reach, 0.19 + offset * s * 0.36, tuck),
      s * (-0.092 - 0.21 * back + (boss ? 0.129 : attacking ? 0.488 : -0.18) * strike + 0.244 * follow),
      s *
        (0.179 +
          0.08 * s * offset +
          0.096 * late +
          spread +
          0.46 * crouch +
          leap * 0.32 +
          tuck * (0.58 + 0.21 * offset) +
          flail * 0.6),
    );
    const flex = (fast ? 0.81 : 0.556) + 0.084 * s * offset + 0.28 * late + 0.051 * breath;
    const elbow = at(
      shoulder,
      0,
      -0.306,
      0,
      mix(flex + 0.26 * back, attacking ? 0.131 : 0.571, strike) +
        0.29 * stumble +
        0.216 * follow -
        0.235 * leap,
      0,
      -s * (0.213 + 0.112 * back),
    );
    const hand = at(
      elbow,
      0,
      -0.261,
      0,
      -0.341 - 0.247 * s * gait * Math.sin(beat - 1.283) - 0.14 * back + 0.414 * strike,
      s * (1.048 - 0.357 * strike),
      s * (0.19 + 0.089 * breath),
    );
    arms.push({ shoulder, elbow, hand });
  }
  return { hips: hipWorld, torso, head, legs, arms };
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
