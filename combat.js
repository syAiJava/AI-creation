// Time and coordinates come exclusively from the game simulation, so pauses,
// low refresh rates and focus changes affect enemies and hero equally.
const aimAt = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
function project(a, angle, length) {
  return {
    x: a.x + Math.cos(angle) * length,
    y: a.y + Math.sin(angle) * length,
  };
}
function lineDistance(p, a, b) {
  const x = b.x - a.x,
    y = b.y - a.y;
  const t = Math.min(
    1,
    Math.max(0, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1)),
  );
  return Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y);
}
function shoot(
  f,
  angle,
  speed,
  count = 1,
  spread = 0,
  color = "#fc285d",
  power = 2,
) {
  for (let i = 0; i < count; i++) {
    const a = angle + spread * (i - (count - 1) / 2);
    shots.push({
      x: f.x,
      y: f.y,
      kind: f.kind,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      color,
      power,
    });
  }
}
function field(type, at, radius, delay, life, power, extra = {}) {
  stage.hazards.push({
    type,
    x: at.x,
    y: at.y,
    radius,
    delay,
    warning: delay,
    life,
    duration: life,
    power,
    ...extra,
  });
}
function validHazard(h) {
  if (h.type === "arc") return h.owner.hp > 0 && h.end.hp > 0;
  if (h.type === "spore") return true;
  return !h.owner || h.owner.hp > 0;
}
function inField(o, h) {
  if (h.type === "wave") return Math.abs(distance(o, h) - waveRadius(h)) < 8;
  return (h.end ? lineDistance(o, h, h.end) : distance(o, h)) < h.radius;
}
function waveRadius(h) {
  return 12 + 300 * (1 - h.life / h.duration);
}
function tickFields(dt) {
  let kills = false;
  for (const h of stage.hazards) {
    if (!validHazard(h)) {
      h.life = 0;
      continue;
    }
    if (h.delay > 0) {
      h.delay -= dt;
      if (h.delay > 0) continue;
      if (h.type === "vent" || h.type === "breath") tone(130, 40, 0.4);
      else if (h.type === "arc") tone(440, 90, 0.19);
      else if (h.type === "wave") tone(230, 38, 0.46);
    }
    h.life -= dt;
    if (inField(hero, h)) damage(h.power);
    if (mode !== "play") return;
    // One hit per monster, even if it stays in the fire for the whole eruption.
    if (h.type === "vent")
      for (const f of foes) {
        if (f.hp && inField(f, h) && !h.scorched.has(f)) {
          h.scorched.add(f);
          hitFoe(f, 5, "#ffb64b");
          if (f.hp === 0) kills = true;
        }
      }
  }
  if (stage.hazards.length)
    stage.hazards = stage.hazards.filter((h) => h.life > 0);
  if (kills) finishHits();
}
const vents = [128, 240, 352];
function tickStage(dt) {
  stage.clock += dt;
  if (stage.breakTime > 0) {
    stage.breakTime = Math.max(0, stage.breakTime - dt);
    if (stage.breakTime <= 0) {
      foes = waveEnemies(level, ++stage.wave);
      for (const f of foes) burst(f, "#ffb75d");
      stage.timer = 1.1;
      updateObjective();
    }
    return;
  }
  stage.timer -= dt;
  if (stage.info.mechanism === "vents" && stage.timer <= 0) {
    const lanes = [[1], [0, 2], [0, 1], [1, 2]][stage.cycle++ % 4];
    for (const lane of lanes) {
      const x = vents[lane];
      field("vent", { x, y: 65 }, 20, 1.15, 0.82, 2, {
        end: { x, y: 250 },
        scorched: new Set(),
      });
    }
    stage.timer = stage.wave === 0 ? 3.45 : 2.95;
  } else if (stage.info.mechanism === "circuit") {
    const cores = foes.filter((f) => f.kind === "core");
    if (stage.timer <= 0 && cores.length) {
      if (cores.length > 1) {
        const i = stage.cycle % cores.length;
        const a = cores[i],
          b = cores[(i + 1) % cores.length];
        field("arc", a, 10, 1.1, 1.2, 2, { owner: a, end: b });
      } else field("pulse", cores[0], 55, 0.98, 0.24, 2, { owner: cores[0] });
      stage.cycle++;
      stage.timer = 2.55;
    }
    stage.spawn -= dt;
    if (stage.spawn <= 0) {
      if (foes.length - cores.length < 3) {
        const d = createFoe(
          ["drone", hero.x < 240 ? 414 : 66, 102],
          stage.cycle,
        );
        burst(d, "#ffe079");
        foes.push(d);
      }
      stage.spawn = 3.7;
    }
  }
  tickFields(dt);
}
// Approach, wind up, strike. The original enemies retain their attack timings.
function pursue(f, dt) {
  const d = distance(hero, f) || 0.01;
  if ((f.boss || (f.kind === "bat" && level > 1)) && (f.shotDelay -= dt) <= 0) {
    f.shotDelay = !f.boss ? 3 : f.hp <= f.max / 2 ? 1.35 : 2;
    shoot(f, aimAt(f, hero), 76, f.boss ? 5 : 1, 0.48);
    tone(200, 490, 0.2);
  }
  if (f.boss && f.hp <= f.max / 2) return;
  if (f.wind > 0) {
    f.wind -= dt;
    if (f.wind <= 0) {
      f.rest = 0.8;
      if (d < f.range) damage(f.boss ? 3 : 1);
    }
  } else if (f.rest <= 0) {
    if (d < f.range - 6) f.wind = f.boss ? 0.83 : 0.52;
    else {
      f.x += ((hero.x - f.x) / d) * f.speed * dt;
      f.y += ((hero.y - f.y) / d) * f.speed * dt;
      for (const other of foes) {
        const gap = distance(other, f);
        if (gap && gap < 27) {
          f.x += ((f.x - other.x) / gap) * dt * 36;
          f.y += ((f.y - other.y) / gap) * dt * 36;
        }
      }
      bound(f);
    }
  }
}
function targetHero() {
  return { x: hero.x, y: hero.y };
}
function startMotion(f, end, warning, duration) {
  f.action = {
    from: { x: f.x, y: f.y },
    end,
    warning,
    delay: warning,
    duration,
    progress: 0,
  };
  f.face = end.x >= f.x ? 1 : -1;
}
function moveFoe(f, dt) {
  const a = f.action;
  if (a.delay > 0) {
    a.delay -= dt;
    return;
  }
  a.progress = Math.min(1, a.progress + dt / a.duration);
  let u = a.progress;
  if (f.boss) u = u * u * (3 - 2 * u);
  f.x = a.from.x + (a.end.x - a.from.x) * u;
  f.y = a.from.y + (a.end.y - a.from.y) * u;
  if (f.kind === "boar" && !a.hit && distance(f, hero) < 20) {
    a.hit = true;
    damage(2);
  }
  if (a.progress < 1) return;
  if (f.kind === "frog") {
    burst(f, "#bcec4e");
    if (distance(f, hero) < 30) damage(2);
  }
  if (f.kind === "boar") burst(f, "#fba667");
  f.action = null;
}
function leap(f) {
  if (f.kind === "frog") {
    startMotion(f, targetHero(), 0.54, 0.42);
    f.timer = 1.18;
  } else {
    const angle = aimAt(f, hero);
    const end = project(f, angle, distance(f, hero) + 68);
    bound(end);
    if (distance(f, end) < 16) {
      end.x = f.x < 240 ? f.x + 72 : f.x - 72;
    }
    startMotion(f, end, 0.82, Math.max(0.24, distance(f, end) / 335));
    f.timer = 1.22;
  }
}
function mothAttack(f) {
  const enraged = f.hp <= f.max / 2;
  const n = f.cycle++;
  if (n % 3 === 0) {
    const count = enraged ? 12 : 9;
    shoot(f, aimAt(f, hero), enraged ? 86 : 71, count, tau / count, "#66dfff");
    tone(860, 390, 0.24);
    f.timer = 1.1;
  } else if (n % 3 === 1) {
    const point = targetHero();
    for (const sign of [0, 1, -1]) {
      const at = { x: point.x + sign * 54, y: point.y };
      if (at.x >= 28 && at.x <= 452)
        field("ice", at, 25, 0.86 + 0.13 * Math.abs(sign), 0.38, 2, {
          owner: f,
        });
    }
    f.timer = enraged ? 0.88 : 1.2;
  } else {
    const sites = [
      [90, 111],
      [380, 198],
      [110, 209],
      [394, 104],
      [240, 132],
    ];
    const candidates = sites.filter(
      ([x, y]) =>
        distance(f, { x, y }) > 88 &&
        !foes.some((other) => other !== f && distance(other, { x, y }) < 65),
    );
    const [x, y] = candidates[Math.floor(n / 3) % candidates.length] || [
      240, 154,
    ];
    startMotion(f, { x, y }, 0.23, 0.68);
    f.timer = 0.85;
  }
}
function dragonAttack(f) {
  const enraged = f.hp <= f.max / 2;
  const n = f.cycle++ % 5;
  if (n === 0 || n === 3) {
    const angle = aimAt(f, hero);
    const directions = [angle];
    if (enraged)
      directions.push(
        angle + Math.PI / 2,
        angle - Math.PI / 2,
        angle + Math.PI,
      );
    for (const a of directions)
      field("breath", f, 18, 1.06, 0.61, 3, {
        owner: f,
        end: project(f, a, 490),
      });
    tone(90, 220, 0.4);
    f.timer = 1.95;
  } else if (n === 1) {
    field("wave", f, 8, 0.72, 1.8, 2, { owner: f });
    f.timer = 1.45;
  } else if (n === 2) {
    const end = { x: hero.x < 240 ? 374 : 106, y: hero.y < 156 ? 192 : 112 };
    startMotion(f, end, 0.33, 0.78);
    f.timer = 0.7;
  } else {
    const at = targetHero();
    field("meteor", at, 33, 0.95, 0.5, 2, { owner: f });
    if (enraged) {
      for (let i = 0; i < 5; i++) {
        const p = project(at, (i * tau) / 5 + stage.clock, 74);
        if (p.x > 24 && p.x < 456 && p.y > 65 && p.y < 251)
          field("meteor", p, 28, 1.25, 0.5, 2, { owner: f });
      }
    }
    shoot(f, aimAt(f, hero), 90, enraged ? 7 : 5, 0.48, "#ff6367");
    f.timer = 1.86;
  }
}
function tickFoe(f, dt) {
  f.hit -= dt;
  if (f.freeze > 0) {
    f.freeze -= dt;
    return;
  }
  f.motion += dt;
  f.rest -= dt;
  if (f.range) {
    pursue(f, dt);
    return;
  }
  if (f.action) {
    moveFoe(f, dt);
    return;
  }
  f.face = hero.x >= f.x ? 1 : -1;
  f.timer -= dt;
  if (f.kind === "ember" || f.kind === "drone") {
    const d = distance(f, hero);
    const angle = aimAt(f, hero);
    const speed = f.kind === "drone" ? 51 : 31;
    const approach = Math.min(1, Math.max(-0.6, (d - 94) / 50));
    const strafe = Math.cos(f.motion * 1.6);
    f.x += speed * dt * (Math.cos(angle) * approach - Math.sin(angle) * strafe);
    f.y += speed * dt * (Math.sin(angle) * approach + Math.cos(angle) * strafe);
    bound(f);
  }
  if (f.timer > 0) return;
  switch (f.kind) {
    case "cap":
      field("spore", targetHero(), 31, 1, 2.65, 1, { owner: f });
      f.timer = 3.55;
      break;
    case "boar":
    case "frog":
      leap(f);
      break;
    case "ember":
      shoot(f, aimAt(f, hero), 78, 3, 0.34, "#ff8042", 1);
      f.timer = 2.95;
      break;
    case "drone":
      shoot(f, aimAt(f, hero), 94, 1, 0, "#ffd44e", 1);
      f.timer = 2.55;
      break;
    case "core":
      shoot(f, aimAt(f, hero), 64, 3, 0.57, "#ffbd54", 1);
      f.timer = 4.4;
      break;
    case "mirage":
      shoot(f, aimAt(f, hero), 69, 1, 0, "#ab8fff", 1);
      f.timer = 2.7;
      break;
    case "moth":
      mothAttack(f);
      break;
    case "dragon":
      dragonAttack(f);
      break;
  }
}
