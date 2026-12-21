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
    const foot = at(root, f.x, f.y, f.z, f.roll, -s * 0.087 + (f.yaw || 0));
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
  const clock = cycle - Math.floor(cycle);
  const clip = travelClips[id];
  const walk = sampleMotion(clip, clock, travelFrame);
  const opposite = sampleMotion(clip, clock < 0.5 ? clock + 0.5 : clock - 0.5, otherFrame, 8);
  const offset = Math.sin(e.id * 912.77),
    lead = e.id & 1 ? 1 : -1;
  const breath = Math.sin(phase * 0.61 + e.id * 1.27);
  const fall = e.dead > 0 ? fallMotion(e) : null;
  const fade = fall ? fall.weight : 0,
    stand = 1 - fade;
  const down = fall ? fall.row : restFrame;
  const tumble = e.hitSide || 0;
  const rollSide = Math.abs(tumble) > 0.24 ? Math.sign(tumble) : lead;
  const hit = reaction(e);
  const { back, strike, follow, crouch } = e.layers || attackLayers(e);
  const leap = hunter ? e.air || 0 : 0;
  const brace = clamp(back + strike + crouch + leap);
  const unsteady = clamp(-hit[3] * 7);
  const gait = clamp(e.gait) * (1 - 0.68 * unsteady) * (1 - 0.75 * brace);
  const bank = e.bank || 0,
    turnSign = Math.sign(bank);
  const bend =
    Math.abs(bank) > 0.001 ? sampleMotion(motionLibrary.pivot, Math.abs(bank), turnFrame) : emptyTurn;
  const sight = e.look || 0;
  const headLead =
    Math.abs(sight) > 0.001
      ? Math.sign(sight) * sampleMotion(motionLibrary.pivot, Math.abs(sight), recoilLook)[0]
      : 0;
  const root = at(
    base,
    e.x,
    leap * 0.29 * size +
      (fall ? (e.lift || 0) * Math.sin(PI * clamp(fall.t / 0.55)) - Math.max(0, e.dead - 1.86) * 0.55 : 0),
    e.z,
    0,
    e.yaw,
    0,
    size,
  );
  const width = hunter ? 0.091 : 0.109;
  const hips = at(
    base,
    walk[0] * gait + lead * (back - strike) * 0.035 + turnSign * bend[5] + hit[4] * 0.092,
    0.88 +
      walk[1] * gait +
      0.006 * breath +
      hit[3] +
      bend[4] -
      (crouch * 0.192 + (boss ? 0.152 : 0.076) * strike + 0.044 * follow + 0.029 * back),
    (back - 1.34 * strike) * 0.053 + hit[1] * 0.109,
    0,
    walk[2] * gait + lead * (back - strike) * 0.13 + turnSign * bend[2],
    walk[3] * gait + 0.019 * offset + hit[4] * 0.27,
  );
  const feet = [];
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    const u = i ? clock : clock < 0.5 ? clock + 0.5 : clock - 0.5;
    const f = bootPath(u, stride, s, gait, (hunter ? 0.114 : heavy ? 0.183 : 0.144) + 0.07 * brace, 1);
    const outside = turnSign === s,
      pull = hit[6 + i];
    const pass = clamp((u - stride.stance) / (1 - stride.stance));
    const swing = Math.sin(PI * pass) ** 2;
    f.z += s * (0.061 * (1 - gait) + lead * (0.087 * brace - 0.229 * leap)) + pull;
    f.y +=
      leap * (0.224 - s * lead * 0.058) +
      Math.abs(pull) * 0.38 +
      bend[7] * (outside ? 0.22 : 1) * (gait * swing);
    f.roll += (i ? walk : opposite)[14] * swing * gait - leap * (0.47 - s * lead * 0.193);
    f.yaw = gait * turnSign * bend[8] * (outside ? -0.29 : 0.68);
    f.x += gait * turnSign * bend[5] * (outside ? -1.1 : 1.2);
    plantTurn(e, f, s, gait);
    feet.push(f);
  }
  settlePelvis(hips, feet, width);
  const legs = plantedLegs(fall ? base : root, hips, feet, width);
  if (fall) {
    // Death is a transfer of weight to the knee or seat, then ribs, then
    // head. Keep travel from the bullet in the game collision simulation.
    const tilt = down[2] * fade;
    const lean = (-tumble * 0.31 + 0.083 * lead) * Math.sin(fall.t * PI);
    const hip = at(
      base,
      mix(hips[9], tumble * 0.35 + offset * 0.044, fade),
      mix(hips[10], down[0] + (heavy && !fall.kneel ? 0.021 : 0), fade),
      mix(hips[11], down[1] * (0.96 + 0.045 * offset), fade),
      tilt,
      (walk[2] * gait + lead * (back - strike) * 0.13 + turnSign * bend[2]) * stand +
        rollSide * down[11] * 0.42 * fade,
      (walk[3] * gait + 0.019 * offset + hit[4] * 0.27) * stand + lean,
    );
    dropLegs(root, hip, legs, width, fall, lead, offset);
    for (let i = 0; i < 12; i++) hips[i] = hip[i];
  }
  const hipWorld = join(root, hips);
  const twist = lead * ((spit ? 0.14 : 0.38) * strike - 0.24 * back + 0.129 * follow);
  const tilt =
    -stride.tilt +
    walk[4] * gait +
    0.015 * breath +
    hit[1] -
    0.259 * crouch -
    0.365 * leap +
    (boss ? 0.43 : spit ? 0.34 : 0.188) * back -
    (boss ? 0.62 : spit ? 0.23 : 0.271) * strike -
    0.085 * follow;
  const contact = fall
    ? smoothMotion((fall.t - (fall.kneel ? 0.805 : 0.656)) / (fall.kneel ? 0.185 : 0.287))
    : 0;
  const pitch = mix(tilt, down[3] - down[2], fade) + (fall?.prone ? -0.076 : -0.042) * contact;
  const yaw = mix(walk[5] * gait + twist + turnSign * bend[1] + hit[2], rollSide * down[11] * 0.58, fade);
  const roll = mix(
    walk[6] * gait + 0.052 * offset + lead * 0.126 * (back - strike) + hit[4] + turnSign * bend[3],
    -rollSide * (0.048 + 0.22 * Math.abs(tumble)) * (1 - 0.78 * fade),
    fade,
  );
  // Split the back at L2. Keep the virtual rib cage origin at hip
  // height for existing atlas coordinates and combat attachment points.
  const spine = at(hipWorld, 0, 0, 0, pitch * 0.47, yaw * 0.36, roll * 0.42);
  const torso = at(hipWorld, 0, 0, 0, pitch, yaw, roll);
  for (let j = 0; j < 3; j++) torso[9 + j] += 0.218 * (spine[3 + j] - torso[3 + j]);
  const head = at(
    torso,
    0,
    hunter ? 0.706 : 0.719,
    hunter ? -0.034 : -0.093,
    mix(
      -0.61 * (tilt - hit[1]) + 0.12 * leap + hit[0] + walk[7] * gait + 0.024 * breath + 0.12 * back,
      down[4],
      fade,
    ),
    mix(
      -0.49 * walk[5] * gait - 0.84 * twist + headLead - hit[2] * 0.35,
      rollSide * (fall?.prone ? 0.98 : 0.52),
      fade,
    ),
    mix(offset * 0.088 + hit[5] - 0.64 * walk[6] * gait - 0.4 * turnSign * bend[3], rollSide * 0.081, fade),
    heavy ? 0.967 : 0.922,
    0.92,
    0.922,
  );

  if (fall)
    head[10] = Math.max(
      0.144 * size + root[10],
      mix(head[10], (0.148 + (heavy ? 0.018 : 0)) * size + root[10], contact),
    );
  const arms = [];
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      attacking = lead === s || boss;
    const arc = i ? walk : opposite;
    const loose = fast ? 0.31 : heavy ? 0.4 : spit ? 0.47 : 0.64;
    const rest = mix(loose, arc[8], gait) + 0.15 * s * offset + 0.035 * breath + (spit ? 0.127 : 0);
    const loaded = boss ? 2.783 : spit ? 0.152 : attacking ? -0.44 : 1.112;
    const swipeAngle = boss ? 1.357 : spit ? 0.085 : attacking ? 1.843 : -0.183;
    const flail = hit[8 + i];
    const reach =
      rest * (1 - back - strike) +
      loaded * back +
      swipeAngle * strike +
      flail -
      crouch * 0.957 +
      leap * (1.127 + s * lead * 0.414) -
      (attacking ? 0.49 : 0.21) * follow;
    const spread = (attacking ? 0.64 : 0.136) * back + (spit ? 0.561 : 0.141) * strike;
    const clavicle = (arc[12] * gait + 0.042 * back + (attacking ? 0.023 : -0.028) * strike) * stand;
    const drive = (arc[13] * gait - (attacking ? 0.061 : -0.023) * strike + 0.043 * hit[2] * s) * stand;
    const looseArm = s === rollSide ? 1 : -1;
    const shoulder = at(
      torso,
      s * (hunter ? 0.177 : heavy ? 0.2808 : 0.24),
      (hunter ? 0.462 : 0.48) + clavicle,
      (hunter ? 0.001 : 0.01) + drive,
      mix(reach, down[8] + looseArm * (0.083 + 0.05 * offset), fade),
      s *
        mix(
          -0.092 - 0.21 * back + (boss ? 0.129 : attacking ? 0.488 : -0.18) * strike + 0.244 * follow,
          (fall?.prone ? 0.14 : -0.08) * looseArm,
          fade,
        ),
      s *
        mix(
          mix(0.21, arc[11], gait) +
            0.06 * s * offset +
            spread +
            0.46 * crouch +
            leap * 0.32 +
            0.55 * Math.abs(flail) +
            bend[6] * (s === turnSign ? 0.98 : -0.18),
          down[10] + looseArm * (0.187 + offset * 0.063),
          fade,
        ),
    );
    const flex = mix(fast ? 0.81 : 0.56, arc[9], gait) + 0.061 * s * offset + 0.042 * breath;
    if (fall) restSegment(shoulder, 0.306, (boss ? 0.128 : 0.086) * size + root[10], contact * 0.94);
    const elbow = at(
      shoulder,
      0,
      -0.306,
      0,
      mix(
        Math.max(
          0.038,
          mix(flex + 0.26 * back, attacking ? 0.131 : 0.571, strike) +
            hit[10 + i] +
            0.216 * follow -
            0.235 * leap,
        ),
        Math.max(0.035, down[9] + looseArm * 0.093),
        fade,
      ),
      0,
      -s * mix(0.213 + 0.112 * back, 0.083, fade),
    );
    if (fall) restSegment(elbow, 0.36, (boss ? 0.118 : 0.079) * size + root[10], contact);
    const hand = at(
      elbow,
      0,
      -0.261,
      0,
      mix(mix(-0.341, arc[10], gait) - 0.14 * back + 0.414 * strike - 0.3 * flail, -0.065, fade),
      s * mix(1.048 - 0.357 * strike, 1.29, fade),
      s * mix(0.19 + 0.089 * breath, 0.04, fade),
    );
    arms.push({ shoulder, elbow, hand });
  }
  return { hips: hipWorld, spine, torso, head, legs, arms, landing: fall ? fall.landing : -1 };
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
