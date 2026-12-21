// Soft body occlusion is separate from boot contact. These are all
// instances in the existing ground pass, including with shadows disabled.
function contactShade(fx, pose, x, z, yaw, size, near, lying, air = 0) {
  if (lying) {
    const shade = (joint, y, w, density) => {
      const q = point(joint, 0, y, 0),
        gap = Math.max(0, q[1] / size - 0.14);
      if (gap < 0.5)
        fx.ground(
          13,
          q[0],
          q[2],
          size * w,
          size * w,
          "12121a",
          density * (1 - smoothMotion(gap / 0.5)),
          0.021,
        );
    };
    shade(pose.hips, 0, near ? 1.3 : 1.72, 0.68);
    shade(pose.torso, 0.414, near ? 1.25 : 1.72, 0.78);
    if (near) {
      shade(pose.head, 0, 0.7, 0.75);
      for (let i = 0; i < 2; i++) {
        shade(pose.legs[i].knee, -0.05, 0.86, 0.65);
        shade(pose.legs[i].foot, 0, 0.63, 0.61);
        shade(pose.arms[i].elbow, -0.134, 0.65, 0.69);
      }
    }
    return;
  }
  const opacity = (near ? 0.38 : 0.55) * (1 - 0.82 * air);
  fx.ground(13, x, z, size * 1.38, size * 1.03, "181723", opacity, 0.022, yaw);
  if (!near) return;
  for (const { foot } of pose.legs) {
    const sole = point(foot, 0, -0.085, -0.055);
    const gap = Math.max(0, sole[1] / size);
    if (gap > 0.265) continue;
    fx.ground(
      13,
      sole[0],
      sole[2],
      (0.369 + gap) * size,
      (0.63 + gap) * size,
      "13121b",
      0.91 * (1 - smoothMotion(gap / 0.265)),
      0.019,
      yaw,
    );
  }
}

// Each part is authored once in joint space and instanced for the entire horde.
function infectedModels(r) {
  function make(build, cast = true) {
    const s = new Shape();
    build(s);
    return r.mesh(s, "solid", cast);
  }
  const faces = (far) => Array.from({ length: 5 }, (_, k) => make((s) => infectedHead(s, k, far, false)));
  const heads = faces(false),
    distantHeads = faces(true);
  for (const v of [1, 2]) {
    heads.push(make((s) => infectedHead(s, 0, false, false, v)));
    distantHeads.push(make((s) => infectedHead(s, 0, true, false, v)));
  }
  const visor = make((s) => infectedHead(s, 2, false, true));
  const farVisor = make((s) => infectedHead(s, 2, true, true));
  const bodies = (far) =>
    Array.from({ length: 7 }, (_, model) =>
      r.mesh(skinnedBody(model < 5 ? model : 0, model < 5 ? 0 : model - 4, null, far)),
    );
  const skins = bodies(false),
    crowd = bodies(true);
  const huntMeshes = [true, false].map((far) => {
    const hunter = operatorParts({ mesh: (s) => s }, 2, true, far);
    return { body: r.mesh(skinnedBody(5, 0, hunter, far)), head: r.mesh(hunter.head) };
  });
  const crests = [3, 4].map((i) => make((s) => infectedCrest(s, i)));
  const crown = make(tyrantCrown);
  const guard = make(appendGuard);
  const mantles = [crests[1], make((s) => chiefMantle(s, false)), make((s) => chiefMantle(s, true))];
  const talons = make(chiefTalons);
  const signals = bossProfiles.map((b) => b.glow);
  const clothes = ["fff8f0", "b0cbd2", "c4b39f", "d8bfc6", "e1dbd2"];
  const wing = make(hunterWing, false);

  // Depth of field and aim determine where geometry helps. Pick from
  // visible actors before queuing any draws so spawn order cannot evict
  // the player’s target. Reuse the ranking records across frames.
  const visible = [],
    candidates = [],
    history = new WeakMap();
  const rank = (a, b) => a.score - b.score || a.e.id - b.e.id;
  return (game, frame, fx, inView) => {
    const slope = Math.tan(frame.fov * 0.5);
    const range = Math.min(18, 3.7 / slope),
      horizontal = slope * r.aspect;
    visible.length = candidates.length = 0;
    for (const e of game.enemies) {
      const dx = e.x - frame.eye[0],
        dz = e.z - frame.eye[2],
        dy = e.size - frame.eye[1];
      const d = Math.hypot(dx, dz),
        ahead = dx * frame.z[0] + dy * frame.z[1] + dz * frame.z[2];
      const across = Math.abs(dx * frame.x[0] + dy * frame.x[1] + dz * frame.x[2]);
      if (d > 4 && (ahead < -2 * e.size || across > Math.max(0, ahead) * horizontal + 3.8 * e.size)) continue;
      let v = history.get(e);
      if (!v) {
        v = { e, near: false, d: 0, score: 0 };
        history.set(e, v);
      }
      v.d = d;
      visible.push(v);
      const focus = game.target?.e === e;
      if (focus || e.type === 4 || d < range * e.size * (v.near ? 1.06 : 1)) {
        const angle = across / Math.max(0.65, ahead * horizontal);
        const distance = d / e.size;
        v.score =
          focus || e.type === 4
            ? -10
            : (distance + angle * 1.65 + (ahead < 0 ? 15 : 0)) *
              (v.near ? 0.87 : 1) *
              (e.dead > 0.38 ? 1.18 : 1);
        candidates.push(v);
      }
      v.near = false;
    }
    const budget = r.viewportWidth < 760 ? 10 : 18;
    if (candidates.length > budget) candidates.sort(rank);
    for (let i = 0; i < Math.min(budget, candidates.length); i++) candidates[i].near = true;
    for (const { e, d, near } of visible) {
      const b = e.pose || poseOf(e),
        id = e.type;
      const strength = clamp(e.glow / 0.088);
      const tint =
        e.frozen > 0 ? [0.56, 0.92, 1.49] : [1 + strength * 0.46, 1 + strength * 0.132, 1 + strength * 0.053];
      const slot = e.bossSlot || 0;
      if (slot && !e.frozen) {
        tint[0] *= slot === 1 ? 1.13 : 0.67;
        tint[1] *= slot === 1 ? 0.84 : 1.12;
        tint[2] *= slot === 1 ? 1.57 : 1.72;
      }
      contactShade(fx, b, e.x, e.z, e.yaw, e.size, near || (!e.dead && d < 9 * e.size), e.dead > 0.23, e.air);
      if ((near || id === 4) && b.landing >= 0 && b.landing < 0.24) {
        const t = b.landing / 0.24,
          radius = e.size * (0.46 + 0.93 * Math.sqrt(t));
        const center = point(b.torso, 0.0, 0.24, 0);
        const strength = (1 - t) ** 2 * (id === 4 ? 0.86 : 0.51);
        for (const side of [-1, 1]) {
          const q = [
            center[0] + side * radius * 0.27,
            e.size * (0.04 + 0.083 * t),
            center[2] + side * radius * 0.16,
          ];
          fx.sprite(12, q, radius, 0.42 * radius, "a99986", strength, e.id + side * t);
        }
      }
      if (e.type === 5) {
        const hunt = huntMeshes[near ? 1 : 0];
        r.skin(hunt.body, b, tint);
        r.put(hunt.head, b.head, tint);
        if (d < 13 * e.size || e.prime || e.lunge) {
          const still = smoothMotion((e.dead - 0.066) / 0.42);
          const sweep = 0.106 * Math.sin(game.time * 3 + e.id) + 0.112 * Math.sin(e.step - 0.755) * e.gait;
          const spread = mix(sweep + (e.lunge ? 0.63 : e.prime ? 0.4 : 0) + 0.177 * strength, 0.64, still);
          for (const side of [-1, 1])
            r.put(wing, at(b.torso, 0, 0, 0, 0, -spread * side, 0, side, 1, 1), tint);
        }
        if (!e.dead) {
          for (const d of [-1, 1]) {
            fx.sprite(11, point(b.head, 0.042 * d, 0.024, -0.107), 0.046, 0.026, "ff36aa", 0.21);
            fx.sprite(
              11,
              point(b.arms[d < 0 ? 0 : 1].hand, 0, -0.15, 0),
              0.36,
              0.4,
              "db29fc",
              e.lunge ? 0.92 : 0.26,
            );
          }
          if (e.prime || e.wind) {
            const t = e.prime ? 1 - e.prime / 0.47 : 1 - e.wind / types[5].wind;
            fx.ground(16, e.x, e.z, 1.8, 1.8, "ff45b2", 0.74, 0.054);
            fx.ground(16, e.x, e.z, 0.1 + 1.7 * t, 0.1 + 1.7 * t, "fb73fe", 0.76, 0.068);
            if (e.prime) {
              const start = [e.x, 0.087, e.z],
                v = [e.leapX, 0, e.leapZ];
              for (let i = 0; i < 7; i++) {
                const k = 0.6 + i * 0.63 + t * 0.24;
                fx.line(offset(start, v, k), offset(start, v, k + 0.33), 0.053, "fa398d", 0.79);
              }
            }
          }
          if (e.lunge) fx.sprite(11, point(b.torso, 0, 0.24, 0), 1.5, 1.53, "ef1bd4", 0.34);
        }
        continue;
      }
      // The pelvis follows a falling body more closely than its simulation
      // origin. Preserve contact effects, attack warnings and large bosses.
      if (id < 4 && !e.wind && inView && !inView(b.hips[9], b.hips[10], b.hips[11], 1.72 * e.size)) continue;
      const variant = id === 0 ? e.id % 3 : 0,
        model = variant ? 4 + variant : id;
      const detail = near || id === 4;
      const phase = attackPhase(e);
      const effort = e.frozen || e.dead ? 0 : 0.5 + 0.5 * Math.sin(e.step * 0.642 + e.id);
      const snarl = e.frozen
        ? 0
        : e.dead
          ? 0.39
          : clamp(0.22 * effort + Math.sin((phase * PI) / 2) ** 2 + strength * 0.53);
      const jacket = id === 0 ? clothes[e.id % clothes.length] : null;
      r.skin((detail ? skins : crowd)[model], b, tint, effort, jacket);
      r.put(
        id === 2 && e.plate > 0 ? (detail ? visor : farVisor) : (detail ? heads : distantHeads)[model],
        b.head,
        tint,
        1 - snarl,
      );
      if (id === 4 && e.plate > 0) r.put(crown, b.head, tint);
      if (id === 3) r.put(crests[0], b.torso, tint);
      if (id === 4) r.put(mantles[slot], at(b.torso, 0, 0, 0, 0, 0, 0, 1.17, 1, 1), tint);
      const scale = id === 2 ? 1.09 : 1;
      for (let i = 0; i < 2; i++) {
        const { shoulder, elbow, hand } = b.arms[i];
        if (slot === 1) r.put(talons, hand, tint);
        const { knee } = b.legs[i];
        if ((near || d < 9 * e.size) && (id === 2 || variant === 1)) {
          const s = i ? 1 : -1;
          if (id === 2) {
            r.put(
              guard,
              at(shoulder, s * 0.086, -0.029, -0.111, -0.113, -s * 0.68, s * 0.18, 1.14, 1.09, 1.25),
              tint,
            );
          }
          if (id === 2 || i === 1)
            r.put(
              guard,
              at(
                elbow,
                0,
                -0.094,
                id === 2 ? -0.116 : -0.073,
                -0.073,
                -s * 0.178,
                0,
                id === 2 ? 0.83 : 0.653,
              ),
              tint,
            );
          if (id === 2 || !i) r.put(guard, at(knee, 0, -0.057, -0.115, -0.19, 0, 0, scale, 1.16, 1.08), tint);
        }
      }
      if (e.dead) continue;
      if (id === 4 && e.stage > 1) {
        const enraged = e.stage === 3;
        const hue = slot ? signals[slot] : enraged ? "ff3514" : "ffa41c";
        for (const { hand } of b.arms) {
          const pos = point(hand, 0, -0.1, 0);
          const heat = (enraged ? 0.51 : 0.29) + 0.12 * Math.sin(game.time * 14 + pos[0]);
          fx.sprite(11, pos, 1.1, 1.28, hue, heat);
          if (enraged) {
            for (let i = 0; i < 5; i++) {
              const t = (game.time * 1.87 + i * 0.2) % 1;
              const spark = offset(pos, [Math.sin(i * 9) * 0.42, 1, Math.cos(i * 9) * 0.42], t);
              fx.sprite(11, spark, 0.06, 0.16, slot ? hue : "ffb639", 1 - t);
            }
          }
        }
      }
      if (e.wind > 0) {
        const size = e.type === 4 ? 9.6 : 2.1 * e.size;
        fx.ground(16, e.x, e.z, size, size, "ff3a08", 0.79, 0.064);
        fx.ground(
          16,
          e.x,
          e.z,
          size * (1 - e.wind / types[e.type].wind) + 0.01,
          size * (1 - e.wind / types[e.type].wind) + 0.01,
          "ff7a28",
          0.84,
          0.063,
        );
      }
      if (e.type === 3 || e.type === 4)
        fx.sprite(
          11,
          point(b.torso, 0, 0.428, e.type === 4 ? -0.38 : -0.305),
          e.size * 0.33,
          e.size * 0.32,
          e.type === 3 ? "c8ed25" : signals[slot],
          e.type === 4 ? 0.23 + 0.095 * Math.sin(game.time * (e.hp < e.max * 0.46 ? 21 : 6)) : 0.16,
        );
    }
  };
}
