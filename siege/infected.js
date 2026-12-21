// Each part is authored once in joint space and instanced for the entire horde.
function infectedModels(r, agent) {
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
  const bodies = (far) => Array.from({ length: 5 }, (_, k) => make((s) => infectedTrunk(s, k, far)));
  const chest = bodies(false),
    distantChest = bodies(true);
  for (const v of [1, 2]) {
    chest.push(make((s) => infectedTrunk(s, 0, false, v)));
    distantChest.push(make((s) => infectedTrunk(s, 0, true, v)));
  }
  const each = (fn) => Array.from({ length: 5 }, (_, i) => make((s) => fn(s, i)));
  const upper = each(infectedArm),
    lower = each(infectedElbow);
  const palm = [false, true].map((long) => make((s) => infectedFingers(s, long), false));
  const legs = Array.from({ length: 3 }, (_, k) =>
    Array.from({ length: 4 }, (_, i) => make((s) => infectedLeg(s, i, k))),
  );
  const crests = [3, 4].map((i) => make((s) => infectedCrest(s, i)));
  const crown = make(tyrantCrown);
  const mantles = [crests[1], make((s) => chiefMantle(s, false)), make((s) => chiefMantle(s, true))];
  const talons = make(chiefTalons);
  const signals = bossProfiles.map((b) => b.glow);
  const crowd = Array.from({ length: 7 }, (_, k) => make((s) => crowdJoint(s, k), k !== 6));
  const sleeveTone = ["eee6dd", "ff8433", "858c9c", "459e9d", "814552", "7793c4", "a09b7f"];
  const armTone = ["f1e4d8", "dc866e", "838590", "63958f", "8e5963", "acbfdc", "b3a59f"];
  const altDye = ["ffffff", "7185a8", "a1a283"];
  const clothes = ["fff8f0", "b0cbd2", "c4b39f", "d8bfc6", "e1dbd2"];
  const pants = ["797a80", "714634", "a9b6c8", "508284", "794c55"];
  const gloves = ["dbc3bb", "ca7761", "897c73", "59988b", "835660"];
  const weight = [1, 1, 1.09, 1.04, 1.26],
    grip = [1, 1.06, 1.18, 1.16, 1.81];
  const wing = make((s) => {
    for (let i = 0; i < 3; i++) {
      const path = [
        [0.116, 0.48, 0.072, 0.36],
        [0.298, 0.567 - 0.051 * i, 0.129, 1.12],
        [0.443 + 0.049 * i, 0.757 - 0.146 * i, 0.144, 0.74],
        [0.413 + 0.069 * i, 0.949 - 0.216 * i, 0.183, 0.024],
      ];
      strand(s, path, 0.049, "cf98e2", mat.chitin, 0.43, 6, 9, [0, 0, 1]);
      strand(
        s,
        path.map(([x, y, z, w]) => [x - 0.006, y, z - 0.033, w]),
        0.009,
        "ff27c4",
        mat.pulse,
        0.8,
        5,
        8,
      );
    }
  }, false);

  return (game, frame, fx) => {
    const slope = Math.tan(frame.fov * 0.5);
    const range = Math.min(18, 3.7 / slope);
    const horizontal = slope * r.aspect;
    for (const e of game.enemies) {
      const dx = e.x - frame.eye[0],
        dz = e.z - frame.eye[2],
        d = Math.hypot(dx, dz);
      if (d > 4) {
        const dy = e.size - frame.eye[1];
        const ahead = dx * frame.z[0] + dy * frame.z[1] + dz * frame.z[2];
        const across = dx * frame.x[0] + dy * frame.x[1] + dz * frame.x[2];
        // Leave room for long weapons, wings and sunset shadows.
        if (ahead < -2 * e.size || Math.abs(across) > Math.max(0, ahead) * horizontal + 3.8 * e.size) continue;
      }
      const b = e.pose || poseOf(e),
        id = e.type;
      const near = d < range * e.size;
      const strength = clamp(e.glow / 0.088);
      const tint =
        e.frozen > 0 ? [0.56, 0.92, 1.49] : [1 + strength * 0.46, 1 + strength * 0.132, 1 + strength * 0.053];
      const slot = e.bossSlot || 0;
      if (slot && !e.frozen) {
        tint[0] *= slot === 1 ? 1.13 : 0.67;
        tint[1] *= slot === 1 ? 0.84 : 1.12;
        tint[2] *= slot === 1 ? 1.57 : 1.72;
      }
      fx.ground(13, e.x, e.z, 1.64 * e.size, 1.38 * e.size, "0b0b0d", 0.92);
      if (e.type === 5) {
        agent(2, b, 0, game.time + e.id, tint, e.gait);
        if (d < 13 * e.size || e.prime || e.lunge) {
          const spread = 0.19 * Math.sin(game.time * 3 + e.id) + (e.lunge ? 0.63 : e.prime ? 0.4 : 0);
          for (const side of [-1, 1]) r.put(wing, at(b.torso, 0, 0, 0, 0, -spread * side, 0, side, 1, 1), tint);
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
      const variant = id === 0 ? e.id % 3 : 0,
        model = variant ? 4 + variant : id;
      const dyed = (dye) =>
        !e.frozen && !strength
          ? dye
          : rgb(dye).map((k, i) => k * Math.min(tint[i], 1) + Math.max(0, tint[i] - 1));
      const cloth = dyed(pants[id]);
      const detail = near || id === 4;
      r.put(
        (detail ? chest : distantChest)[model],
        b.torso,
        id === 0 ? dyed(clothes[e.id % clothes.length]) : tint,
      );
      r.put(
        id === 2 && e.plate > 0 ? (detail ? visor : farVisor) : (detail ? heads : distantHeads)[model],
        b.head,
        tint,
      );
      if (id === 4 && e.plate > 0) r.put(crown, b.head, tint);
      if (id === 3) r.put(crests[0], b.torso, tint);
      if (id === 4) r.put(mantles[slot], b.torso, tint);
      const family = detail ? legs[id < 2 ? 0 : id === 2 ? 1 : 2] : crowd;
      const scale = weight[id],
        g = grip[id];
      const sleeve = detail ? (variant ? dyed(altDye[variant]) : tint) : dyed(sleeveTone[model]);
      const wrist = detail && !variant ? tint : dyed(armTone[model]);
      const glove = dyed(gloves[id]);
      r.put(family[0], scale === 1 ? b.hips : at(b.hips, 0, 0, 0, 0, 0, 0, scale, 1, scale), cloth);
      for (let i = 0; i < 2; i++) {
        const { shoulder, elbow, hand } = b.arms[i];
        r.put(detail ? upper[id] : crowd[4], shoulder, sleeve);
        r.put(detail ? lower[id] : crowd[5], elbow, wrist);
        r.put(
          detail ? palm[id === 0 || id === 2 ? 0 : 1] : crowd[6],
          at(hand, 0, 0, 0, 0, 0, 0, i ? -g : g, g, g),
          glove,
        );
        if (slot === 1) r.put(talons, hand, tint);
        const { hip, knee, foot } = b.legs[i];
        r.put(family[1], scale === 1 ? hip : at(hip, 0, 0, 0, 0, 0, 0, scale, 1, scale), cloth);
        r.put(family[2], scale === 1 ? knee : at(knee, 0, 0, 0, 0, 0, 0, scale, 1, scale), cloth);
        r.put(family[3], scale === 1 ? foot : at(foot, 0, 0, 0, 0, 0, 0, scale, 1, scale), cloth);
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
