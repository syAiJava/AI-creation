// Dense volleys reuse the sprite and line batches used by human gunfire.
function surgeEffects(r) {
  const crate = new Shape();
  crate.box(base, 0, 0.269, 0, 1.04, 0.491, 0.704, "143147", mat.graphite);
  crate.box(base, 0, 0.522, 0, 1.086, 0.103, 0.749, "215d77", mat.metal);
  for (const d of [-1, 1]) {
    crate.box(base, 0.357 * d, 0.278, 0, 0.09, 0.574, 0.773, "19202a", mat.carbon);
    crate.box(base, 0.357 * d, 0.579, 0, 0.061, 0.014, 0.644, "54eeff", mat.light);
    crate.box(base, 0, 0.293, d * 0.361, 0.36, 0.068, 0.034, "31eaff", mat.light);
    crate.box(base, 0, 0.293, d * 0.361, 0.068, 0.299, 0.034, "31eaff", mat.light);
    crate.box(base, d * 0.525, 0.294, 0, 0.026, 0.081, 0.561, "31d9ff", mat.light);
  }
  const mesh = r.mesh(crate);
  return (g, frame, fx) => {
    const kit = g.beacon,
      time = frame.time;
    if (kit?.active) {
      const { x, z } = kit;
      const y = 1.07 + 0.072 * Math.sin(time * 3.2);
      r.put(mesh, at(base, x, 0, z, 0, 0.32));
      fx.ground(16, x, z, 2.81, 2.81, "1bdcff", 0.68);
      fx.sprite(11, [x, 0.24, z], 2.1, 0.86, "2ebdff", 0.79);
      fx.sprite(11, [x, y, z], 0.8, 2.8, "20c4ff", 0.4);
      fx.sprite(11, [x, 1.95, z], 0.29, 4.44, "48bfff", 0.28);
      const pos = [x, y, z];
      for (const dir of [frame.x, frame.y])
        fx.line(offset(pos, dir, -0.216), offset(pos, dir, 0.216), 0.061, "77f9ff", 1);
      for (let i = 0; i < 7; i++) {
        const k = time * 1.41 + i * 2.61;
        fx.sprite(
          11,
          [x + 0.47 * Math.cos(k), (time * 0.56 + i * 0.27) % 1.75, z + 0.49 * Math.sin(k)],
          0.093,
          0.167,
          "6bfcff",
          0.85,
        );
      }
    }
    for (const { x, z } of g.danger ? strikePoints(g.danger) : []) {
      const h = g.danger;
      const f = 1 - h.t / h.life,
        diameter = h.r * 2;
      const a = 0.77 + 0.21 * Math.sin(time * 18);
      fx.ground(16, x, z, diameter, diameter, "ff3012", a, 0.076);
      fx.ground(16, x, z, diameter * f + 0.01, diameter * f + 0.01, "ff8a19", 0.94, 0.08);
      for (let i = 0; i < 14; i++) {
        const phi = (i * TAU) / 14;
        const pt = [x + h.r * 0.964 * Math.sin(phi), 0.076, z + h.r * 0.964 * Math.cos(phi)];
        fx.line(pt, offset(pt, [0, 1, 0], 0.18 + 0.39 * f), 0.042, "ff3814", a);
      }
      fx.sprite(11, [x, 0.38, z], diameter, 1.18, "ff3212", 0.31 * a);
      if (h.t < 0.45) {
        const tip = [x, (h.t / 0.45) * 16, z];
        fx.line(tip, offset(tip, [0, 1, 0], 3), 0.125, "ff6023", 1);
        fx.sprite(11, tip, 2.14, 2.14, "ff9126", 1);
      }
    }
    for (const { x, z, r, color, t } of g.rings) {
      const life = t / 0.47;
      const d = 0.01 + 2 * r * (1 - life * life);
      fx.ground(16, x, z, d, d, color, life * 0.86, 0.09);
      if (life > 0.58) fx.sprite(11, [x, 0.47, z], 2 * r * 0.71, r * 0.64, color, (life - 0.58) * 1.14);
    }
    for (const arc of g.arcs) {
      const fade = clamp(arc.t / 0.23),
        { a, b, hue, spin } = arc;
      let prev = a;
      for (let i = 1; i <= 7; i++) {
        let target = b;
        if (i !== 7) {
          const phase = spin + time * 33 + i * 8.44;
          const p = offset(a, sub(b, a), i / 7);
          target = [
            p[0] + Math.cos(phase) * 0.116,
            p[1] + Math.sin(phase) * 0.173,
            p[2] + Math.cos(1.17 * phase) * 0.16,
          ];
        }
        fx.line(prev, target, 0.043, hue, fade * 0.55);
        fx.line(prev, target, 0.014, "fffef1", fade);
        prev = target;
      }
      fx.sprite(11, b, 1.21, 1.21, hue, fade * 0.81);
    }
  };
}

function worldEffects(r) {
  const surgeFX = surgeEffects(r);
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
    if (g.surge || g.online) surgeFX(g, frame, fx);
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
        (t.actor && t.actor !== g.id ? t.a : frame.muzzle) || t.a,
        t.end,
        t.gun === 2 ? 0.023 : 0.012,
        ["ff9651", "72e9ff", "ffdf8d", "e998ff"][t.gun],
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

// A teammate and their gun have different extents. Test each one in its
// own pose so a muzzle entering the edge of the view never disappears.
// Include the entire swept volume of its sun shadow down to street level.
function crewView(frame, aspect, shadows) {
  const { eye, x, z } = frame;
  const slope = aspect * Math.tan(frame.fov / 2);
  const side = (sign) => unit(offset([z[0] * slope, z[1] * slope, z[2] * slope], x, sign));
  const planes = [z, side(-1), side(1)].map((n) => {
    // Project along the sun direction in shaders.js from the highest
    // weapon tip to the ground, retaining casters just outside the view.
    const shadow = shadows ? Math.max(0, (-2.8 / 0.568) * (n[0] * 0.494 + n[1] * 0.568 + n[2] * 0.658)) : 0;
    return [n[0], n[1], n[2], dot(eye, n) - shadow];
  });
  return (px, py, pz, radius) => {
    for (const n of planes) if (px * n[0] + py * n[1] + pz * n[2] + radius < n[3]) return false;
    return true;
  };
}

function sceneRenderer(canvas, images) {
  const r = new Renderer(canvas, [images[0], images[1], placards(), ...images.slice(2), weaponStamps()]);
  const street = buildDistrict(r),
    agent = operatorRenderer(r),
    mob = infectedModels(r),
    fx = spriteFactory(r),
    effects = worldEffects(r),
    gun = newWeapons(r),
    room = fittingRoom(r, agent, gun, fx);
  return {
    r,
    draw(game, shadows = true) {
      if (game.mode === "armory") return showGun(r, gun, fx, game, shadows);
      if (game.mode === "wardrobe") return room(game);
      const view = game.camera(r.aspect);
      fx.frame = view;
      street(game, view, fx);
      mob(game, view, fx);
      const inView = game.allies?.length && crewView(view, r.aspect, shadows && r.hasDepth);
      for (const mate of game.allies || []) {
        const p = mate.p;
        const dist = Math.hypot(p.x - view.eye[0], p.z - view.eye[2]);
        // Do not fill the camera with a teammate when crossing paths.
        if (dist < 0.7) continue;
        const root = p.hp
          ? at(base, p.x, 0, p.z, 0, p.yaw + PI)
          : at(base, p.x, 0.26, p.z, PI * 0.48, p.yaw + PI, 0.06);
        const pose = agentPose(root, game.time, p);
        if (inView(p.x, p.hp ? 1 : 0.35, p.z, p.hp ? 1.39 : 2.1))
          agent(mate.hero, pose, mate.outfit, game.time, null, p.walk);
        contactShade(fx, pose, p.x, p.z, p.yaw, 1, dist < 12, !p.hp);
        if (p.hp) {
          const c = point(pose.gun, 0, 0, 0.42);
          if (inView(c[0], c[1], c[2], 1.2)) gun({ player: p, ionCells: mate.ion % 6 }, view, pose.gun, fx);
        } else fx.ground(13, p.x, p.z, 3.1, 3.1, "ff6421", 0.54);
      }
      if (view.third) {
        const p = game.player,
          pose = agentPose(at(base, p.x, 0, p.z, 0, p.yaw + PI), game.time, p);
        agent(game.hero || 0, pose, game.outfit, game.time, null, p.walk);
        contactShade(fx, pose, p.x, p.z, p.yaw, 1, true, false);
        view.muzzle = point(pose.gun, 0, 0, guns[p.gun].barrel);
        gun(game, view, pose.gun, fx);
      } else gun(game, view);
      effects(game, view, fx);
      r.paint(view, shadows);
      return view;
    },
  };
}
