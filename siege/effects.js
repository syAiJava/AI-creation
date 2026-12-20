function worldEffects(r) {
  const s = new Shape();
  s.box(base, 0, 0, 0, 0.49, 0.317, 0.215, "34443f", 3);
  for (let i of [-1, 1]) {
    s.box(base, 0, 0, i * 0.11, 0.189, 0.057, 0.011, "7dffb0", 10);
    s.box(base, 0, 0, i * 0.11, 0.057, 0.189, 0.011, "7dffb0", 10);
    s.box(base, 0.173 * i, 0, 0, 0.028, 0.33, 0.227, "171f21", 3);
  }
  const supplies = r.mesh(s);
  const smear = new Shape();
  smear.card(base, 1, 1, "3d0e09", 18);
  const pool = r.mesh(smear, "mist");
  const f = new Shape();
  f.box(base, 0, 0, 0, 1, 1, 1, "ffffff");
  const pieces = r.mesh(f, "mist");
  const sheet = new Shape();
  sheet.card(base, 1, 1, "ffffff", 47);
  const scar = r.mesh(sheet, "mist");
  const brass = new Shape();
  brass.rod(base, [0, -0.027, 0], [0, 0.026, 0], 0.008, 0.009, "dc9c35", mat.gilt, 9);
  brass.rod(base, [0, -0.03, 0], [0, -0.025, 0], 0.011, 0.011, "ffedbb", mat.gilt, 9);
  const shell = r.mesh(brass);
  return (g, frame, fx) => {
    for (const m of g.marks) {
      r.put(
        scar,
        at(base, ...m.pos, m.normal[1] ? PI / 2 : 0, Math.atan2(-m.normal[0], -m.normal[2]), m.angle, m.size),
        null,
        clamp(m.t),
      );
    }
    if (frame.third)
      for (const b of g.shells) {
        const t = b.age,
          p = offset(b.origin, b.vel, t);
        p[1] -= 6.3 * t * t;
        r.put(shell, at(base, ...p, b.spin + t * 27, t * 16, b.spin + t * 9));
        fx.sprite(11, p, 0.065, 0.065, "ffbb67", 0.58 * clamp(1 - t * 3.32));
      }
    for (const t of g.impacts) {
      const remain = t.t / t.life,
        fade = remain * remain;
      const w = (t.crit ? 0.69 : t.dead ? 0.51 : 0.31) * (1.06 - 0.57 * remain);
      const color = t.metal ? "85d2ff" : t.alien ? "ff55de" : t.crit ? "ffbb53" : "ff6323";
      const center = t.pos;
      fx.sprite(11, center, w * 1.86, w * 1.47, color, fade * 0.84);
      fx.sprite(17, center, w * 1.24, w * 0.73, "ffe3a2", fade, t.spin + remain * 0.36);
      for (let i = 0; i < (t.crit ? 9 : 5); i++) {
        const phi = t.spin + i * 2.39996;
        const dir = offset(
          frame.x.map((x) => x * Math.cos(phi)),
          frame.y,
          Math.sin(phi),
        );
        const dist = w * (0.37 + 0.47 * (1 - remain)) * (0.68 + 0.23 * Math.sin(i * 75.41));
        fx.line(
          offset(center, dir, dist * remain * 0.68),
          offset(center, dir, dist),
          0.013 * remain + 0.004,
          color,
          remain,
        );
      }
    }
    for (const t of g.tracers)
      fx.line(
        frame.muzzle || t.a,
        t.end,
        t.gun === 2 ? 0.023 : 0.012,
        t.gun === 2 ? "ffdec0" : "ffb45d",
        (t.t / t.ttl) ** 1.38 * 0.88,
      );
    for (const s of g.particles) {
      const f = s.t / s.life,
        v = s.pos,
        w = s.size,
        more = w * (1.5 - f);
      switch (s.kind) {
        case "red":
          fx.sprite(12, v, more, more, "791411", f * 0.96);
          break;
        case "powder":
          fx.sprite(12, v, more, more, "bab3a7", f * 0.74);
          break;
        case "dust":
          fx.sprite(12, v, more, more, "362e26", f * 0.9);
          break;
        case "frost":
          fx.sprite(11, v, more, more, "7ff3ff", f * 0.8);
          break;
        case "fireball":
          fx.sprite(11, v, more * 1.77, more * 1.77, "ff862d", f);
          fx.sprite(15, v, more, more, "ff660a", f);
          fx.sprite(17, v, more, more, "ffe490", f * f);
          break;
        case "flesh":
          r.put(
            pieces,
            at(base, ...v, s.life * 55 + f * 5, f * 2, 0, w * f, w * 1.7 * f, w * f),
            "76160d",
            Math.sqrt(f),
          );
          break;
        default:
          fx.line(v, offset(v, s.vel, -0.038), w * 0.44 * f, s.kind === "ice" ? "95faff" : "ffac33", f);
          fx.sprite(11, v, w * 5, w * 5, s.kind === "ice" ? "98ffee" : "ff862d", f * 0.84);
      }
    }
    for (const p of g.pools) {
      const scale = Math.min(1, (10 - p.t) * 2);
      if (scale > 0)
        r.put(
          pool,
          at(base, p.x, 0.027, p.z, PI / 2, p.angle, 0, 1.49 * scale, 1.17 * scale, 1),
          null,
          clamp(p.t) * 0.93,
        );
    }
    for (const s of g.shots) {
      fx.sprite(11, s.pos, 0.96, 0.96, "b3ff23", 1);
      fx.sprite(11, s.pos, 0.37, 0.37, "f5ffe1", 1);
      fx.line(s.pos, offset(s.pos, s.vel, -0.106), 0.035, "a3da29", 0.66);
    }
    for (const b of g.pickups) {
      const y = 0.405 + 0.056 * Math.sin(frame.time * 4.1);
      r.put(supplies, at(base, b.x, y, b.z, 0, frame.time * 1.09));
      fx.sprite(11, [b.x, y, b.z], 1.6, 0.94, "6affac", 0.39);
      fx.ground(16, b.x, b.z, 0.96, 0.96, "76ffbf", 0.68, 0.042);
    }
    if (g.shockwave > 0) {
      const f = g.shockwave / 0.49,
        d = 18 * (1 - f * f) + 0.03;
      for (let i = 0; i < 4; i++)
        fx.ground(16, g.pulseX, g.pulseZ, d, d, "61e4ff", f * 0.95, 0.11 + i * 0.22);
      for (let j = 0; j < 32; j++) {
        const x = g.pulseX + (Math.sin(j * 0.196) * d) / 2,
          z = g.pulseZ + (Math.cos(j * 0.196) * d) / 2;
        fx.sprite(11, [x, 0.56, z], 0.97, 2.3, "6eddff", f * 0.61);
      }
    }
  };
}
function sceneRenderer(canvas, images) {
  const r = new Renderer(canvas, [images[0], images[1], placards(), ...images.slice(2)]);
  const street = buildDistrict(r),
    agent = operatorRenderer(r),
    mob = infectedModels(r, agent),
    fx = spriteFactory(r),
    effects = worldEffects(r),
    gun = newWeapons(r),
    room = fittingRoom(r, agent, gun, fx);
  return {
    r,
    draw(game, shadows = true) {
      if (game.mode === "wardrobe") return room(game);
      const view = game.camera(r.aspect);
      fx.frame = view;
      street(game, view, fx);
      mob(game, view, fx);
      if (view.third) {
        const p = game.player,
          pose = agentPose(at(base, p.x, 0, p.z, 0, p.yaw + PI), game.time, p);
        agent(game.hero || 0, pose, game.outfit, game.time, null, p.walk);
        fx.ground(13, p.x, p.z, 1.44, 1.27, "08070a", 0.86);
        view.muzzle = point(pose.gun, 0, 0, guns[p.gun].barrel);
        gun(game, view, pose.gun, fx);
      } else gun(game, view);
      effects(game, view, fx);
      r.paint(view, shadows);
      return view;
    },
  };
}
