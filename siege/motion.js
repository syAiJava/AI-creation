// Keyframes from tools/motion.py. The same sampler, hit layers and leg
// constraints run on the browser and authoritative simulation. A sampled
// curve is scratch space: keep only matrices on each enemy.
const travelClips = [
  motionLibrary.pursuit,
  motionLibrary.sprint,
  motionLibrary.stomp,
  motionLibrary.pursuit,
  motionLibrary.stomp,
  motionLibrary.stalk,
];
const travelFrame = new Float32Array(15),
  otherFrame = new Float32Array(15);
const turnFrame = new Float32Array(9),
  fallFrame = new Float32Array(12);
const recoilLook = new Float32Array(9);
const emptyTurn = new Float32Array(9),
  hitFrame = new Float32Array(7);
const recoilFrame = new Float32Array(12),
  restFrame = new Float32Array(12);

function sampleMotion(clip, t, out, first = 0) {
  const f = clamp(t) * (clip.length - 1);
  const i = Math.min(f | 0, clip.length - 2),
    a = clip[i],
    b = clip[i + 1];
  for (let j = first; j < a.length; j++) out[j] = (a[j] + (b[j] - a[j]) * (f - i)) * 0.0001;
  return out;
}

// Rotate about the shortest arc. Gaze leads the sternum, which in turn
// leads the pelvis. Keep the telegraphed pounce vector independent of pose.
function steerInfected(e, heading, speed, dt) {
  const angle = deltaAngle(heading, e.yaw);
  const intent = clamp(angle * 1.24, -1, 1);
  e.look = damp(e.look || 0, intent, 31, dt);
  e.bank = damp(e.bank, intent, e.heavy ? 7 : 10, dt);
  const limit = (e.heavy ? 6.3 : e.type === 5 ? 12 : 9.7) * dt;
  const delta = clamp(angle * (1 - Math.exp(-speed * dt)), -limit, limit);
  e.yaw += delta;
  // Let the eyes settle as the target nears the centre of the view.
  const remaining = Math.abs(angle - delta);
  e.look = clamp(e.look, -remaining, remaining);
  // When stopped, plant the outside foot in world space. Step through
  // with the other, then collect the trailing foot under the hips.
  if (!e.pivot && e.gait < 0.62 && Math.abs(angle) > 0.42) {
    e.pivot = Math.sign(angle) * 0.0001;
    e.turnArc = 0;
  }
  if (e.pivot) {
    const side = Math.sign(e.pivot);
    const t = Math.abs(e.pivot) + dt / (e.heavy ? 0.43 : 0.339);
    e.pivot = t >= 1 ? 0 : t * side;
    e.turnArc = e.pivot ? (e.turnArc || 0) + delta : 0;
  }
}

const transferFrame = new Float32Array(4);
function plantTurn(e, f, s, gait) {
  if (!e.pivot) return;
  const j = s * Math.sign(e.pivot) < 0 ? 0 : 2;
  const row = sampleMotion(motionLibrary.stepTurn, Math.abs(e.pivot), transferFrame, j);
  const turn = clamp(e.turnArc, -1.8, 1.8);
  const influence = 1 - smoothMotion(gait);
  const angle = turn * (row[j] - 1) * influence;
  const c = Math.cos(angle),
    sn = Math.sin(angle),
    x = f.x;
  f.x = c * x + sn * f.z;
  f.z = c * f.z - sn * x;
  f.y += row[j + 1] * influence * clamp(Math.abs(turn) * 1.7);
  f.yaw += angle;
}
const reactionLength = 0.38;
function reaction(e) {
  if (!(e.flinch > 0)) return restFrame;
  const age = reactionLength - e.flinch;
  const leg = e.hitZone === "leg",
    arm = e.hitZone === "arm",
    head = e.hitZone === "head";
  const clip = leg
    ? motionLibrary.legHit
    : arm
      ? motionLibrary.armHit
      : head
        ? motionLibrary.headHit
        : motionLibrary.chestHit;
  const h = sampleMotion(clip, age / reactionLength, hitFrame);
  const out = recoilFrame,
    sign = e.strike || 1;
  const k = Math.min(1.37, e.hitForce || 0) * (e.type === 4 ? 0.47 : e.heavy ? 0.76 : 1);
  const side = k * (e.hitSide || 0);
  const front = k * (e.hitFront ?? 1);
  const twist = h[2] * k * sign;
  out[0] = h[0] * front;
  out[1] = h[1] * (leg ? k : front);
  out[2] = -twist * (e.hitFront < 0 ? -1 : 1);
  out[3] = h[3] * k;
  out[4] = -side * (h[2] + h[1] * 0.43) - twist * (leg ? 0.8 : 0.28);
  out[5] = -side * h[0] - twist * 0.35;
  for (let i = 0; i < 2; i++) {
    const struck = (i ? 1 : -1) === sign;
    out[6 + i] = h[4] * k * (struck ? 1 : -0.11) * (front < 0 ? -1 : 1);
    out[8 + i] = h[5] * (struck ? 1 : arm ? -0.19 : 0.34) * (arm ? k : front);
    out[10 + i] = h[6] * (struck ? 1 : 0.51) * k;
  }
  // Repeated fire starts from the old deflection instead of snapping
  // through a frame of neutral pose. Cross-fade the response over 85 ms.
  if (e.carry && age < 0.085) {
    const t = smoothMotion(age / 0.085);
    for (let j = 0; j < out.length; j++) out[j] = mix(e.carry[j], out[j], t);
  }
  return out;
}
function beginReaction(e) {
  e.carry = e.flinch > 0 ? reaction(e).slice() : null;
  e.flinch = reactionLength;
}

function fallMotion(e) {
  const back = (e.hitFront ?? 1) > -0.17;
  const kneel = e.type === 4 || (e.heavy && back) || (e.hitZone === "leg" && !(e.id & 1));
  const clip = kneel ? motionLibrary.buckle : back ? motionLibrary.fallBack : motionLibrary.fallFront;
  const duration = (kneel ? 0.932 : back ? 0.773 : 0.826) * (0.967 + (e.id % 5) * 0.016);
  const t = clamp(e.dead / duration);
  const row = sampleMotion(clip, t, fallFrame);
  const landing = e.dead - duration * (kneel ? 0.83 : back ? 0.61 : 0.73);
  return { row, t, landing, prone: kneel || !back, kneel, weight: smoothMotion((t - 0.033) / 0.31) };
}

// Switch from the stride's solved stance to the FK fall. Rebuild joints
// from their parent and lengths, not linearly interpolated world positions.
// The knee and boot stop on the street independently of the pelvis.
function dropLegs(root, pelvis, legs, width, fall, lead, offset) {
  const { t, row, prone, weight } = fall;
  const release = smoothMotion((t - 0.063) / 0.307);
  const splay = smoothMotion((t - 0.117) / 0.48);
  let raise = 0;
  for (let i = 0; i < 2; i++) {
    const { hip, knee, foot } = legs[i];
    const s = i ? 1 : -1,
      loose = s === lead;
    const flex = splay * (loose ? 0.162 + 0.06 * offset : -0.023);
    const x = width * s;
    const y = pelvis[10] + x * pelvis[1];
    const spread = s * splay * (loose ? 0.37 : 0.18);
    const hipRoll = mix(-Math.asin(clamp(hip[3], -1, 1)), spread, release);
    const lowerRoll = mix(-Math.asin(clamp(knee[3], -1, 1)), spread * 0.4, release);
    const pitch = mix(Math.atan2(-foot[7], foot[4]), row[7] + s * offset * splay * 0.13, weight);
    const sn = Math.sin(pitch),
      cs = Math.cos(pitch);
    const clearance = 0.089 * Math.abs(cs) + (sn > 0 ? 0.085 : -0.198) * sn + 0.009 * splay;
    let a = mix(Math.atan2(hip[5], hip[4]), row[5] + flex * (prone ? -0.31 : 1), release);
    let b = mix(Math.atan2(knee[5], knee[4]), row[6] - flex * (prone ? 1.17 : 0.82), release);
    const shinLength = 0.409 * Math.cos(lowerRoll);
    if (!prone && t > 0.17) {
      // While a heel trails the seat, lift the thigh to let the shin
      // rotate through vertical. Never snap between the two IK branches.
      const h = (y - clearance - shinLength * Math.cos(b)) / (0.416 * Math.cos(hipRoll));
      if (h < 1) a = mix(a, Math.max(a, Math.acos(Math.max(-1, h))), smoothMotion((t - 0.17) / 0.14));
    }
    const top = at(base, pelvis[9] + x * pelvis[0], y, pelvis[11] + x * pelvis[2], a, 0, hipRoll);
    const ky = y - 0.416 * top[4];
    const planted = smoothMotion((t - (fall.kneel ? 0.85 : 0.71)) / (fall.kneel ? 0.15 : 0.26));
    if (planted > 0) {
      const contact = Math.acos(clamp((ky - clearance) / shinLength, -1, 1));
      b = mix(b, prone ? -contact : contact, planted);
    }
    const shin = at(base, top[9] - 0.416 * top[3], ky, top[11] - 0.416 * top[5], b, 0, lowerRoll);
    const sole = at(
      base,
      shin[9] - 0.409 * shin[3],
      ky - 0.409 * shin[4],
      shin[11] - 0.409 * shin[5],
      pitch,
      -s * (0.087 + splay * 0.126),
      s * flex,
    );
    raise = Math.max(raise, 0.093 - ky, clearance - sole[10]);
    legs[i] = { hip: join(root, top), knee: join(root, shin), foot: join(root, sole) };
  }
  // One correction for both legs preserves chain lengths during contact.
  if (raise > 0) {
    pelvis[10] += raise;
    for (const { hip, knee, foot } of legs) {
      hip[10] += raise * root[4];
      knee[10] += raise * root[4];
      foot[10] += raise * root[4];
    }
  }
}

// Swing a joint around the horizontal axis perpendicular to its bone,
// preserving axial rotation and length. Lower the trailing arm after impact.
function restSegment(bone, length, clearance, weight) {
  const span = Math.hypot(bone[3], bone[5]);
  if (span < 1e-6) return;
  const len = Math.hypot(span, bone[4]),
    v = bone[4] / len,
    h = span / len;
  const limit = (bone[10] - clearance) / (length * len);
  if (limit >= 1 || (!weight && v <= limit)) return;
  const y = clamp(Math.min(limit, mix(v, limit, weight * smoothMotion((1 - limit) / 0.47))), -0.9999, 0.9999);
  if (Math.abs(y - v) < 1e-6) return;
  const x = Math.sqrt(1 - y * y),
    c = x * h + y * v,
    s = y * h - x * v;
  const dx = bone[3] / span,
    dz = bone[5] / span;
  for (let i = 0; i < 9; i += 3) {
    const a = bone[i] * dx + bone[i + 2] * dz,
      b = bone[i + 1];
    const shift = (c - 1) * a - s * b;
    bone[i] += dx * shift;
    bone[i + 2] += dz * shift;
    bone[i + 1] = s * a + c * b;
  }
}
